import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { findChanges, logAudit } from '../audit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { dateSchema, idSchema, moneySchema } from '../validation.js';

const paymentSchema = z.object({
  type: z.enum(['payment', 'refund']), // refund = money given back to the patient
  // moneySchema already turned "0" and "0.0" into "0.000", so one comparison is enough.
  amount: moneySchema.refine((amount) => amount !== '0.000', 'Must be more than 0'),
  payment_date: dateSchema,
  note: z.string().trim().max(1000).nullish(), // nullish = may be missing or null
});

const updateSchema = paymentSchema.partial(); // same rules, but every field may be left out

export const paymentsRouter = Router();

// This router is mounted on /api, so requireAuth is added to each route, like in visits.js.

paymentsRouter.get('/patients/:id/payments', requireAuth, async (req, res) => {
  const patientId = idSchema.safeParse(req.params.id);
  if (!patientId.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  // Checked separately, because an empty list alone cannot tell us
  // whether the patient has no payments or does not exist.
  const found = await pool.query('SELECT id FROM patients WHERE id = $1 AND deleted_at IS NULL', [
    patientId.data,
  ]);
  if (found.rowCount === 0) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  // Payments and refunds together, newest first. On the same day, the one added last comes first.
  const result = await pool.query(
    `SELECT payments.id, payments.patient_id, payments.type, payments.amount,
            payments.payment_date, payments.note,
            payments.created_by, users.name AS created_by_name,
            payments.created_at, payments.updated_at
     FROM payments
     JOIN users ON users.id = payments.created_by
     WHERE payments.patient_id = $1 AND payments.deleted_at IS NULL
     ORDER BY payments.payment_date DESC, payments.id DESC`,
    [patientId.data],
  );

  res.json({ payments: result.rows });
});

paymentsRouter.post('/patients/:id/payments',requireAuth, async (req, res) => {
  const patientId = idSchema.safeParse(req.params.id);
  if (!patientId.success) {
    return res.status(400).json({ error: 'Invalid patient id' });
  }

  const input = paymentSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      error: 'Invalid payment data',
      fields: z.flattenError(input.error).fieldErrors,
    });
  }

  const { type, amount, payment_date, note } = input.data;

  const payment = await withTransaction(async (client) => {
    // FOR UPDATE locks the patient, so nobody can delete them until we finish.
    const found = await client.query(
      'SELECT id FROM patients WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
      [patientId.data],
    );
    if (found.rowCount === 0) return null;

    const result = await client.query(
      `INSERT INTO payments (patient_id, type, amount, payment_date, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, patient_id, type, amount, payment_date, note,
                 created_by, created_at, updated_at`,
      [patientId.data, type, amount, payment_date, note || null, req.user.id], // empty note = NULL
    );
    const newPayment = result.rows[0];

    await logAudit(client, {
      userId: req.user.id,
      action: 'create',
      entity: 'payment',
      entityId: newPayment.id,
    });

    return newPayment;
  });

  if (!payment) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  res.status(201).json({ payment });
});

paymentsRouter.patch('/payments/:id', requireAuth, async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid payment id' });
  }

  const input = updateSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      error: 'Invalid payment data',
      fields: z.flattenError(input.error).fieldErrors,
    });
  }
  if (Object.keys(input.data).length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  const payment = await withTransaction(async (client) => {
    // The JOIN hides payments of deleted patients.
    // FOR UPDATE OF payments locks only the payment, so another edit has to wait until we finish.
    const found = await client.query(
      `SELECT payments.id, payments.patient_id, payments.type, payments.amount,
              payments.payment_date, payments.note,
              payments.created_by, payments.created_at, payments.updated_at
       FROM payments
       JOIN patients ON patients.id = payments.patient_id
       WHERE payments.id = $1 AND payments.deleted_at IS NULL AND patients.deleted_at IS NULL
       FOR UPDATE OF payments`,
      [id.data],
    );
    const oldPayment = found.rows[0];
    if (!oldPayment) return null;

    const changes = findChanges(oldPayment, input.data);
    if (Object.keys(changes).length === 0) return oldPayment;

    // Start from the old values and replace only what changed.
    // We copy from changes, not input.data, because there an empty note is already null.
    const newPayment = { ...oldPayment };
    for (const field of Object.keys(changes)) {
      newPayment[field] = changes[field].new;
    }

    const updated = await client.query(
      `UPDATE payments
       SET type = $1, amount = $2, payment_date = $3, note = $4, updated_at = now()
       WHERE id = $5
       RETURNING id, patient_id, type, amount, payment_date, note,
                 created_by, created_at, updated_at`,
      [newPayment.type, newPayment.amount, newPayment.payment_date, newPayment.note, id.data],
    );

    await logAudit(client, {
      userId: req.user.id,
      action: 'update',
      entity: 'payment',
      entityId: id.data,
      changes,
    });

    return updated.rows[0];
  });

  if (!payment) {
    return res.status(404).json({ error: 'Payment not found' });
  }

  res.json({ payment });
});

// Soft delete: the row stays in the database, but the app no longer shows it.
paymentsRouter.delete('/payments/:id', requireAuth, requireRole('doctor'), async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid payment id' });
  }

  const wasDeleted = await withTransaction(async (client) => {
    // FROM patients works like a JOIN here: it hides payments of deleted patients.
    const result = await client.query(
      `UPDATE payments
       SET deleted_at = now(), updated_at = now()
       FROM patients
       WHERE payments.id = $1 AND payments.deleted_at IS NULL
         AND patients.id = payments.patient_id AND patients.deleted_at IS NULL`,
      [id.data],
    );
    if (result.rowCount === 0) return false; // not found, or already deleted

    await logAudit(client, {
      userId: req.user.id,
      action: 'delete',
      entity: 'payment',
      entityId: id.data,
    });

    return true;
  });

  if (!wasDeleted) {
    return res.status(404).json({ error: 'Payment not found' });
  }

  res.status(204).end();
});
