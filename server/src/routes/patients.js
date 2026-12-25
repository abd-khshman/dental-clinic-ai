import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { findChanges, logAudit } from '../audit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idSchema } from '../validation.js';

const UNIQUE_VIOLATION = '23505'; // PostgreSQL error code

// "٠٧٩ ١٢٣-٤٥٦٧" -> "0791234567", so every phone is saved in the same form.
function cleanPhone(phone) {
  return phone
    // Each digit is replaced by its position in this text: ٧ is at position 7.
    .replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit))
    .replace(/[\s-]/g, ''); // spaces and dashes
}

// The phone is cleaned first, and then pipe() checks the clean one.
const phoneSchema = z
  .string()
  .transform(cleanPhone)
  .pipe(z.string().regex(/^(07\d{8})?$/, 'Must be 07 and 8 more digits')); // ? = may be empty

const patientSchema = z.object({
  file_number: z.string().trim().min(1).max(50),
  full_name: z.string().trim().min(1).max(200),
  phone: phoneSchema.nullish(), // nullish = may be missing or null
  medical_notes: z.string().trim().max(5000).nullish(),
});

const updateSchema = patientSchema.partial(); // same rules, but every field may be left out

const PAGE_SIZE = 24; // fills whole rows of 2 or 3 cards

const listSchema = z.object({
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).default(1), // coerce: URL values arrive as text
});

// translate() swaps characters one by one: أ إ آ -> ا, ة -> ه, ى -> ي, and ٠-٩ -> 0-9.
// It is used on both the saved value and the search text, so "احمد" also finds "أحمد",
// and "٠٧٩" also finds "079".
function normalized(sqlValue) {
  return `translate(${sqlValue}, 'أإآةى٠١٢٣٤٥٦٧٨٩', 'اااهي0123456789')`;
}

// $1 is the search text.
const SEARCH_CONDITION = `
  deleted_at IS NULL
  AND (
    ${normalized('full_name')} ILIKE ${normalized('$1')}
    OR ${normalized('file_number')} ILIKE ${normalized('$1')}
    OR ${normalized('phone')} ILIKE ${normalized('$1')}
  )`;

// The SQL for one patient's balance and its totals. patientId is '$1' or a column name.
// The inner SELECT computes the three totals, and the outer one computes the balance from them.
// SUM of no rows is NULL, so COALESCE turns it into 0.000 (a plain 0 would be returned as "0").
function balanceQuery(patientId) {
  return `
    SELECT visits_total - payments_total + refunds_total AS balance,
           visits_total, payments_total, refunds_total
    FROM (
      SELECT
        (SELECT COALESCE(SUM(cost), 0.000) FROM visits
         WHERE patient_id = ${patientId} AND deleted_at IS NULL) AS visits_total,
        (SELECT COALESCE(SUM(amount), 0.000) FROM payments
         WHERE patient_id = ${patientId} AND deleted_at IS NULL AND type = 'payment') AS payments_total,
        (SELECT COALESCE(SUM(amount), 0.000) FROM payments
         WHERE patient_id = ${patientId} AND deleted_at IS NULL AND type = 'refund') AS refunds_total
    ) AS totals`;
}

export const patientsRouter = Router();

patientsRouter.use(requireAuth); // every route in this file needs a login

patientsRouter.get('/', async (req, res) => {
  const input = listSchema.safeParse(req.query);
  if (!input.success) {
    return res.status(400).json({ error: 'Invalid search or page' });
  }

  const { search, page } = input.data;

  // % and _ are wildcards in ILIKE. The backslash makes them normal characters.
  const escapedSearch = search.replace(/[\\%_]/g, '\\$&');
  const pattern = `%${escapedSearch}%`; // % on both sides = "contains"

  const countResult = await pool.query(
    `SELECT count(*)::int AS total FROM patients WHERE ${SEARCH_CONDITION}`,
    [pattern],
  );

  // LATERAL lets the inner query use the current patient (patients.id), like running it once for
  // each patient. LEFT JOIN keeps the patients who have no visits.
  const patientsResult = await pool.query(
    `SELECT patients.id, file_number, full_name, phone, patients.created_at,
            last_visit.visit_date AS last_visit_date,
            last_visit.treatment AS last_treatment,
            money.balance
     FROM patients
     LEFT JOIN LATERAL (
       SELECT visit_date, treatment FROM visits
       WHERE patient_id = patients.id AND deleted_at IS NULL
       ORDER BY visit_date DESC, id DESC
       LIMIT 1
     ) AS last_visit ON true
     LEFT JOIN LATERAL (${balanceQuery('patients.id')}) AS money ON true
     WHERE ${SEARCH_CONDITION}
     ORDER BY patients.id DESC
     LIMIT $2 OFFSET $3`,
    [pattern, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );

  res.json({
    patients: patientsResult.rows,
    total: countResult.rows[0].total,
    page,
    pageSize: PAGE_SIZE,
  });
});

patientsRouter.get('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  const result = await pool.query(
    `SELECT id, file_number, full_name, phone, medical_notes, created_at, updated_at
     FROM patients
     WHERE id = $1 AND deleted_at IS NULL`,
    [id.data],
  );
  const patient = result.rows[0];

  if (!patient) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  res.json({ patient });
});

// The balance is computed on every request and never stored.
patientsRouter.get('/:id/balance', async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  // Checked separately, because totals of zero cannot tell us
  // whether the patient has no visits and payments or does not exist.
  const found = await pool.query('SELECT id FROM patients WHERE id = $1 AND deleted_at IS NULL', [
    id.data,
  ]);
  if (found.rowCount === 0) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  const result = await pool.query(balanceQuery('$1'), [id.data]);

  res.json(result.rows[0]);
});

patientsRouter.post('/', async (req, res) => {
  const input = patientSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      error: 'Invalid patient data',
      fields: z.flattenError(input.error).fieldErrors,
    });
  }

  const { file_number, full_name, phone, medical_notes } = input.data;

  try {
    const patient = await withTransaction(async (client) => {
      const result = await client.query(
        `INSERT INTO patients (file_number, full_name, phone, medical_notes)
         VALUES ($1, $2, $3, $4)
         RETURNING id, file_number, full_name, phone, medical_notes, created_at, updated_at`,
        [file_number, full_name, phone || null, medical_notes || null], // empty text becomes NULL
      );
      const newPatient = result.rows[0];

      await logAudit(client, {
        userId: req.user.id,
        action: 'create',
        entity: 'patient',
        entityId: newPatient.id,
      });

      return newPatient;
    });

    res.status(201).json({ patient });
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return res.status(409).json({ error: 'This file number is already in use' });
    }
    throw error; // anything else goes to the error handler in app.js
  }
});

patientsRouter.patch('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  const input = updateSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      error: 'Invalid patient data',
      fields: z.flattenError(input.error).fieldErrors,
    });
  }
  if (Object.keys(input.data).length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  try {
    const patient = await withTransaction(async (client) => {
      // FOR UPDATE locks this row, so another edit has to wait until we finish.
      const found = await client.query(
        `SELECT id, file_number, full_name, phone, medical_notes, created_at, updated_at
         FROM patients
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [id.data],
      );
      const oldPatient = found.rows[0];
      if (!oldPatient) return null;

      const changes = findChanges(oldPatient, input.data);
      if (Object.keys(changes).length === 0) return oldPatient;

      // Start from the old values and replace only what changed.
      const newPatient = { ...oldPatient };
      for (const field of Object.keys(changes)) {
        newPatient[field] = changes[field].new;
      }

      const updated = await client.query(
        `UPDATE patients
         SET file_number = $1, full_name = $2, phone = $3, medical_notes = $4, updated_at = now()
         WHERE id = $5
         RETURNING id, file_number, full_name, phone, medical_notes, created_at, updated_at`,
        [
          newPatient.file_number,
          newPatient.full_name,
          newPatient.phone,
          newPatient.medical_notes,
          id.data,
        ],
      );

      await logAudit(client, {
        userId: req.user.id,
        action: 'update',
        entity: 'patient',
        entityId: id.data,
        changes,
      });

      return updated.rows[0];
    });

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    res.json({ patient });
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return res.status(409).json({ error: 'This file number is already in use' });
    }
    throw error;
  }
});

// Soft delete: the row stays in the database, but the app no longer shows it.
patientsRouter.delete('/:id', requireRole('doctor'), async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  const wasDeleted = await withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE patients
       SET deleted_at = now(), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL`,
      [id.data],
    );
    if (result.rowCount === 0) return false; // not found, or already deleted

    await logAudit(client, {
      userId: req.user.id,
      action: 'delete',
      entity: 'patient',
      entityId: id.data,
    });

    return true;
  });

  if (!wasDeleted) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  res.status(204).end();
});
