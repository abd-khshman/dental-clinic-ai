import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { logAudit } from '../audit.js';
import { requireAuth } from '../middleware/auth.js';

const UNIQUE_VIOLATION = '23505'; // PostgreSQL error code

const patientSchema = z.object({
  file_number: z.string().trim().min(1).max(50),
  full_name: z.string().trim().min(1).max(200),
  phone: z.string().trim().max(30).nullish(), // nullish = may be missing or null
  medical_notes: z.string().trim().max(5000).nullish(),
});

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
