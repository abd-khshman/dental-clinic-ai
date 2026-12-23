import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { logAudit } from '../audit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const UNIQUE_VIOLATION = '23505'; // PostgreSQL error code

const patientSchema = z.object({
  file_number: z.string().trim().min(1).max(50),
  full_name: z.string().trim().min(1).max(200),
  phone: z.string().trim().max(30).nullish(), // nullish = may be missing or null
  medical_notes: z.string().trim().max(5000).nullish(),
});

const updateSchema = patientSchema.partial(); // same rules, but every field may be left out

const idSchema = z.coerce.number().int().positive(); // for :id in the URL

const PAGE_SIZE = 20;

const listSchema = z.object({
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).default(1), // coerce: URL values arrive as text
});

// $1 is the search text. translate() swaps letters one by one (أ إ آ -> ا, ة -> ه, ى -> ي)
// on both sides, so "احمد" also finds "أحمد".
const SEARCH_CONDITION = `
  deleted_at IS NULL
  AND (
    translate(full_name, 'أإآةى', 'اااهي') ILIKE translate($1, 'أإآةى', 'اااهي')
    OR file_number ILIKE $1
    OR phone ILIKE $1
  )`;

// Returns only the fields that are really different,
// e.g. { phone: { old: '0790000000', new: '0791234567' } }
function findChanges(oldPatient, newValues) {
  const changes = {};

  for (const field of Object.keys(newValues)) {
    const newValue = newValues[field] || null; // empty text becomes NULL
    if (newValue !== oldPatient[field]) {
      changes[field] = { old: oldPatient[field], new: newValue };
    }
  }

  return changes;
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

  const patientsResult = await pool.query(
    `SELECT id, file_number, full_name, phone, created_at
     FROM patients
     WHERE ${SEARCH_CONDITION}
     ORDER BY id DESC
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
    throw error; // anything else goes to the error handler in index.js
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
