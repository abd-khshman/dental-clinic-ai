import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { findChanges, logAudit } from '../audit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idSchema } from '../validation.js';

const CLINIC_TIMEZONE = 'Asia/Amman';
const OLDEST_VISIT_DATE = '2000-01-01'; // also catches typing mistakes such as 0206-01-15

// Today's date at the clinic, e.g. "2026-01-15". The en-CA format is year-month-day.
function getClinicToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: CLINIC_TIMEZONE });
}

// Dates written as year-month-day sort correctly as text, so >= and <= work here.
function isAllowedVisitDate(date) {
  return date >= OLDEST_VISIT_DATE && date <= getClinicToday();
}

// Writes a cost the way the database returns it: "25.5" and "025.50" both become "25.500".
// Without this, sending "25.5" for a saved "25.500" would look like a change.
function normalizeCost(cost) {
  const [whole, decimals = ''] = cost.split('.');
  return `${Number(whole)}.${decimals.padEnd(3, '0')}`; // Number() only removes zeros at the start
}

const visitSchema = z.object({
  visit_date: z.iso
    .date()
    .refine(isAllowedVisitDate, `Must be between ${OLDEST_VISIT_DATE} and today`),
  treatment: z.string().trim().min(1).max(1000),
  // Text, not a number, so it stays exact. The limits match NUMERIC(10,3) in the database.
  cost: z
    .string()
    .regex(/^\d{1,7}(\.\d{1,3})?$/, 'Must be text like "25.500"')
    .transform(normalizeCost),
});

const updateSchema = visitSchema.partial(); // same rules, but every field may be left out

export const visitsRouter = Router();

// This router is mounted on /api, so requireAuth is added to each route.
// visitsRouter.use(requireAuth) would also ask for a login on /api/health.

visitsRouter.get('/patients/:id/visits', requireAuth, async (req, res) => {
  const patientId = idSchema.safeParse(req.params.id);
  if (!patientId.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  // Checked separately, because an empty list alone cannot tell us
  // whether the patient has no visits or does not exist.
  const found = await pool.query('SELECT id FROM patients WHERE id = $1 AND deleted_at IS NULL', [
    patientId.data,
  ]);
  if (found.rowCount === 0) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  // Newest first. On the same day, the visit added last comes first.
  const result = await pool.query(
    `SELECT visits.id, visits.patient_id, visits.visit_date, visits.treatment, visits.cost,
            visits.created_by, users.name AS created_by_name,
            visits.created_at, visits.updated_at
     FROM visits
     JOIN users ON users.id = visits.created_by
     WHERE visits.patient_id = $1 AND visits.deleted_at IS NULL
     ORDER BY visits.visit_date DESC, visits.id DESC`,
    [patientId.data],
  );

  res.json({ visits: result.rows });
});

visitsRouter.post('/patients/:id/visits', requireAuth, async (req, res) => {
  const patientId = idSchema.safeParse(req.params.id);
  if (!patientId.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  const input = visitSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      error: 'Invalid visit data',
      fields: z.flattenError(input.error).fieldErrors,
    });
  }

  const { visit_date, treatment, cost } = input.data;

  const visit = await withTransaction(async (client) => {
    // FOR UPDATE locks the patient, so nobody can delete them until we finish.
    const found = await client.query(
      'SELECT id FROM patients WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
      [patientId.data],
    );
    if (found.rowCount === 0) return null;

    const result = await client.query(
      `INSERT INTO visits (patient_id, visit_date, treatment, cost, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, patient_id, visit_date, treatment, cost, created_by, created_at, updated_at`,
      [patientId.data, visit_date, treatment, cost, req.user.id],
    );
    const newVisit = result.rows[0];

    await logAudit(client, {
      userId: req.user.id,
      action: 'create',
      entity: 'visit',
      entityId: newVisit.id,
    });

    return newVisit;
  });

  if (!visit) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  res.status(201).json({ visit });
});

visitsRouter.patch('/visits/:id', requireAuth, async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid visit id' });
  }

  const input = updateSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      error: 'Invalid visit data',
      fields: z.flattenError(input.error).fieldErrors,
    });
  }
  if (Object.keys(input.data).length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  const visit = await withTransaction(async (client) => {
    // The JOIN hides visits of deleted patients.
    // FOR UPDATE OF visits locks only the visit, so another edit has to wait until we finish.
    const found = await client.query(
      `SELECT visits.id, visits.patient_id, visits.visit_date, visits.treatment, visits.cost,
              visits.created_by, visits.created_at, visits.updated_at
       FROM visits
       JOIN patients ON patients.id = visits.patient_id
       WHERE visits.id = $1 AND visits.deleted_at IS NULL AND patients.deleted_at IS NULL
       FOR UPDATE OF visits`,
      [id.data],
    );
    const oldVisit = found.rows[0];
    if (!oldVisit) return null;

    const changes = findChanges(oldVisit, input.data);
    if (Object.keys(changes).length === 0) return oldVisit;

    // Start from the old values and replace only what was sent.
    const newVisit = { ...oldVisit, ...input.data };

    const updated = await client.query(
      `UPDATE visits
       SET visit_date = $1, treatment = $2, cost = $3, updated_at = now()
       WHERE id = $4
       RETURNING id, patient_id, visit_date, treatment, cost, created_by, created_at, updated_at`,
      [newVisit.visit_date, newVisit.treatment, newVisit.cost, id.data],
    );

    await logAudit(client, {
      userId: req.user.id,
      action: 'update',
      entity: 'visit',
      entityId: id.data,
      changes,
    });

    return updated.rows[0];
  });

  if (!visit) {
    return res.status(404).json({ error: 'Visit not found' });
  }

  res.json({ visit });
});

// Soft delete: the row stays in the database, but the app no longer shows it.
visitsRouter.delete('/visits/:id', requireAuth, requireRole('doctor'), async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid visit id' });
  }

  const wasDeleted = await withTransaction(async (client) => {
    // FROM patients works like a JOIN here: it hides visits of deleted patients.
    const result = await client.query(
      `UPDATE visits
       SET deleted_at = now(), updated_at = now()
       FROM patients
       WHERE visits.id = $1 AND visits.deleted_at IS NULL
         AND patients.id = visits.patient_id AND patients.deleted_at IS NULL`,
      [id.data],
    );
    if (result.rowCount === 0) return false; // not found, or already deleted

    await logAudit(client, {
      userId: req.user.id,
      action: 'delete',
      entity: 'visit',
      entityId: id.data,
    });

    return true;
  });

  if (!wasDeleted) {
    return res.status(404).json({ error: 'Visit not found' });
  }

  res.status(204).end();
});
