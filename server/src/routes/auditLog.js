import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { CLINIC_TIMEZONE, dateSchema, idSchema } from '../validation.js';

const PAGE_SIZE = 20;

// Every filter may be left out.
const listSchema = z.object({
  patient_id: idSchema.optional(),
  user_id: idSchema.optional(),
  action: z.enum(['create', 'update', 'delete']).optional(),
  entity: z.enum(['patient', 'visit', 'payment']).optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  page: z.coerce.number().int().min(1).default(1), // coerce: URL values arrive as text
});

// Shared by the count and the list, so both always see the same rows.
//
// An audit row does not store its patient. A visit or payment row finds it through its own table.
// LEFT JOIN keeps the audit row even when it has no match: a visit row has no match in payments.
// Deleted rows are not skipped here: the audit log must also show what happened to them.
//
// A filter that was not sent is NULL, so its line is true for every row.
// created_at is a moment in time. AT TIME ZONE and ::date turn it into the day at the clinic.
const FILTERED_AUDIT_LOG = `
  FROM audit_log
  JOIN users ON users.id = audit_log.user_id
  LEFT JOIN visits ON audit_log.entity = 'visit' AND visits.id = audit_log.entity_id
  LEFT JOIN payments ON audit_log.entity = 'payment' AND payments.id = audit_log.entity_id
  LEFT JOIN patients ON patients.id = CASE audit_log.entity
    WHEN 'patient' THEN audit_log.entity_id
    WHEN 'visit' THEN visits.patient_id
    WHEN 'payment' THEN payments.patient_id
  END
  WHERE ($1::bigint IS NULL OR patients.id = $1)
    AND ($2::bigint IS NULL OR audit_log.user_id = $2)
    AND ($3::text IS NULL OR audit_log.action = $3)
    AND ($4::text IS NULL OR audit_log.entity = $4)
    AND ($5::date IS NULL OR (audit_log.created_at AT TIME ZONE $7::text)::date >= $5)
    AND ($6::date IS NULL OR (audit_log.created_at AT TIME ZONE $7::text)::date <= $6)`;

export const auditLogRouter = Router();

// Every route in this file is for the doctor only.
// There is only a GET route, so the API cannot change or delete audit rows.
auditLogRouter.use(requireAuth, requireRole('doctor'));

auditLogRouter.get('/', async (req, res) => {
  const input = listSchema.safeParse(req.query);
  if (!input.success) {
    return res.status(400).json({ error: 'Invalid filter or page' });
  }

  const { patient_id, user_id, action, entity, from, to, page } = input.data;

  // $1 to $7 in FILTERED_AUDIT_LOG. pg sends undefined as NULL.
  const filterValues = [patient_id, user_id, action, entity, from, to, CLINIC_TIMEZONE];

  const countResult = await pool.query(
    `SELECT count(*)::int AS total ${FILTERED_AUDIT_LOG}`,
    filterValues,
  );

  const entriesResult = await pool.query(
    `SELECT audit_log.id, audit_log.action, audit_log.entity, audit_log.entity_id,
            audit_log.changes, audit_log.created_at,
            audit_log.user_id, users.name AS user_name,
            patients.id AS patient_id, patients.full_name AS patient_name,
            patients.file_number AS patient_file_number,
            patients.deleted_at IS NOT NULL AS patient_is_deleted
     ${FILTERED_AUDIT_LOG}
     ORDER BY audit_log.id DESC
     LIMIT $8 OFFSET $9`,
    [...filterValues, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );

  res.json({
    entries: entriesResult.rows,
    total: countResult.rows[0].total,
    page,
    pageSize: PAGE_SIZE,
  });
});
