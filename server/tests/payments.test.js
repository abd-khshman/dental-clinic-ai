import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { loginAs, request, startTestApp, stopTestApp } from './helpers.js';
import { pool } from '../src/db.js'; // keep after helpers.js, which chooses the test database

const VALID_PAYMENT = { type: 'payment', amount: '25.500', payment_date: '2026-01-15' };

let doctor; // login cookies, sent with the requests
let secretary;
let patient; // the payments in this file belong to this patient

before(async () => {
  await startTestApp();
  doctor = await loginAs('doctor');
  secretary = await loginAs('secretary');
  patient = await createPatient('P-1');
});
after(stopTestApp);

async function createPatient(fileNumber) {
  const response = await request('POST', '/api/patients', {
    cookie: secretary,
    body: { file_number: fileNumber, full_name: 'Test Patient' },
  });
  assert.equal(response.status, 201);
  return response.body.patient;
}

function addPayment(patientId, body) {
  return request('POST', `/api/patients/${patientId}/payments`, { cookie: secretary, body });
}

function listPayments(patientId) {
  return request('GET', `/api/patients/${patientId}/payments`, { cookie: secretary });
}

async function countPayments() {
  const result = await pool.query('SELECT count(*)::int AS total FROM payments');
  return result.rows[0].total;
}

test('every payments endpoint returns 401 without login', async () => {
  const endpoints = [
    ['GET', '/api/patients/1/payments'],
    ['POST', '/api/patients/1/payments'],
    ['PATCH', '/api/payments/1'],
    ['DELETE', '/api/payments/1'],
  ];

  for (const [method, path] of endpoints) {
    const response = await request(method, path);
    assert.equal(response.status, 401, `${method} ${path}`);
  }
});

describe('GET /api/patients/:id/payments', () => {
  test('returns payments and refunds, newest date first, then the last added first', async () => {
    const { id } = await createPatient('P-ORDER');
    // Added in a mixed order, so sorting by id alone would fail.
    await addPayment(id, { ...VALID_PAYMENT, payment_date: '2026-01-10', note: 'Middle, first' });
    await addPayment(id, { ...VALID_PAYMENT, payment_date: '2026-01-20', note: 'Newest' });
    await addPayment(id, { ...VALID_PAYMENT, payment_date: '2026-01-05', note: 'Oldest' });
    await addPayment(id, {
      ...VALID_PAYMENT,
      type: 'refund',
      payment_date: '2026-01-10',
      note: 'Middle, second',
    });

    const response = await listPayments(id);

    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.payments.map((payment) => [payment.type, payment.note]),
      [
        ['payment', 'Newest'],
        ['refund', 'Middle, second'],
        ['payment', 'Middle, first'],
        ['payment', 'Oldest'],
      ],
    );
  });

  test('returns the payment details with the name of who added it', async () => {
    const { id } = await createPatient('P-DETAILS');
    const added = await request('POST', `/api/patients/${id}/payments`, {
      cookie: doctor,
      body: { ...VALID_PAYMENT, note: 'Cash' },
    });

    const { payments } = (await listPayments(id)).body;

    assert.deepEqual(payments, [{ ...added.body.payment, created_by_name: 'Test Doctor' }]);
  });

  test('does not include deleted payments or payments of other patients', async () => {
    const first = await createPatient('P-FIRST');
    const second = await createPatient('P-SECOND');
    const kept = (await addPayment(first.id, VALID_PAYMENT)).body.payment;
    const deleted = (await addPayment(first.id, VALID_PAYMENT)).body.payment;
    await addPayment(second.id, VALID_PAYMENT);
    await pool.query('UPDATE payments SET deleted_at = now() WHERE id = $1', [deleted.id]);

    const { payments } = (await listPayments(first.id)).body;

    assert.deepEqual(
      payments.map((payment) => payment.id),
      [kept.id],
    );
  });

  test('a patient without payments returns an empty list', async () => {
    const { id } = await createPatient('P-EMPTY');

    const response = await listPayments(id);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { payments: [] });
  });

  test('unknown or deleted patient returns 404, invalid id returns 400', async () => {
    const deleted = await createPatient('P-DELETED-LIST');
    await addPayment(deleted.id, VALID_PAYMENT);
    await request('DELETE', `/api/patients/${deleted.id}`, { cookie: doctor });

    assert.equal((await listPayments(999999)).status, 404);
    assert.equal((await listPayments(deleted.id)).status, 404);
    assert.equal((await listPayments('abc')).status, 400);
  });
});

describe('POST /api/patients/:id/payments', () => {
  test('saves the payment and writes an audit row', async () => {
    const response = await addPayment(patient.id, {
      type: 'payment',
      amount: '25.5',
      payment_date: '2026-01-15',
      note: ' دفعة أولى ',
      created_by: '1', // must be ignored: the user comes from the token
    });

    assert.equal(response.status, 201);
    const { payment } = response.body;
    assert.equal(payment.patient_id, patient.id);
    assert.equal(payment.type, 'payment');
    assert.equal(payment.amount, '25.500'); // text, always with 3 decimals
    assert.equal(payment.payment_date, '2026-01-15'); // the same day, with no time
    assert.equal(payment.note, 'دفعة أولى'); // spaces are removed
    assert.equal(payment.created_by, '2'); // user 2 = the secretary

    const audit = await pool.query(
      `SELECT user_id, action, changes FROM audit_log WHERE entity = 'payment' AND entity_id = $1`,
      [payment.id],
    );
    assert.deepEqual(audit.rows, [{ user_id: '2', action: 'create', changes: null }]);
  });

  test('saves a refund with an amount above 0', async () => {
    const response = await addPayment(patient.id, {
      ...VALID_PAYMENT,
      type: 'refund',
      amount: '20',
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.payment.type, 'refund');
    assert.equal(response.body.payment.amount, '20.000');
  });

  test('a missing or empty note is saved as null', async () => {
    for (const fields of [{}, { note: null }, { note: '   ' }]) {
      const response = await addPayment(patient.id, { ...VALID_PAYMENT, ...fields });
      assert.equal(response.status, 201, JSON.stringify(fields));
      assert.equal(response.body.payment.note, null, JSON.stringify(fields));
    }
  });

  test('accepts the smallest and largest amount', async () => {
    for (const amount of ['0.001', '9999999.999']) {
      const response = await addPayment(patient.id, { ...VALID_PAYMENT, amount });
      assert.equal(response.status, 201, `amount: ${amount}`);
      assert.equal(response.body.payment.amount, amount);
    }
  });

  test('missing fields return 400 and are named in the response', async () => {
    const response = await addPayment(patient.id, {});

    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(response.body.fields), ['type', 'amount', 'payment_date']);
  });

  test('invalid values return 400 and nothing is saved', async () => {
    const invalidFields = [
      { type: 'other' },
      { amount: 25.5 }, // a number, not text
      { amount: '0' },
      { amount: '0.000' },
      { amount: '-20' }, // money given back is a refund, not a negative amount
      { amount: '25.5555' }, // PostgreSQL would round it silently
      { amount: '10000000' }, // too large for NUMERIC(10,3)
      { amount: 'abc' },
      { payment_date: '2026-02-30' }, // not a real day
      { payment_date: '2026-01-15T10:00:00Z' }, // only a day, without a time
      { payment_date: '1999-12-31' }, // before the oldest allowed date
      { note: 'x'.repeat(1001) },
    ];
    const paymentsBefore = await countPayments();

    for (const fields of invalidFields) {
      const response = await addPayment(patient.id, { ...VALID_PAYMENT, ...fields });
      const message = JSON.stringify(fields).slice(0, 60);
      assert.equal(response.status, 400, message);
      assert.deepEqual(Object.keys(response.body.fields), Object.keys(fields), message);
    }

    assert.equal(await countPayments(), paymentsBefore);
  });

  test('"today" follows Jordan time', async (t) => {
    // 22:00 on January 1 in UTC is already 01:00 on January 2 in Jordan.
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T22:00:00Z') });

    const today = await addPayment(patient.id, { ...VALID_PAYMENT, payment_date: '2026-01-02' });
    const tomorrow = await addPayment(patient.id, { ...VALID_PAYMENT, payment_date: '2026-01-03' });

    assert.equal(today.status, 201);
    assert.equal(tomorrow.status, 400);
  });

  test('unknown patient returns 404, invalid id returns 400', async () => {
    assert.equal((await addPayment(999999, VALID_PAYMENT)).status, 404);
    assert.equal((await addPayment('abc', VALID_PAYMENT)).status, 400);
  });

  test('a deleted patient returns 404 and nothing is saved', async () => {
    const deleted = await createPatient('P-DELETED');
    await request('DELETE', `/api/patients/${deleted.id}`, { cookie: doctor });
    const paymentsBefore = await countPayments();

    const response = await addPayment(deleted.id, VALID_PAYMENT);

    assert.equal(response.status, 404);
    assert.equal(await countPayments(), paymentsBefore);
  });
});

describe('PATCH /api/payments/:id', () => {
  async function createPayment(patientId = patient.id) {
    const response = await addPayment(patientId, { ...VALID_PAYMENT, note: 'Cash' });
    assert.equal(response.status, 201);
    return response.body.payment;
  }

  function editPayment(id, body, cookie = secretary) {
    return request('PATCH', `/api/payments/${id}`, { cookie, body });
  }

  async function getUpdateAuditRows(paymentId) {
    const result = await pool.query(
      `SELECT user_id, changes FROM audit_log
       WHERE entity = 'payment' AND action = 'update' AND entity_id = $1`,
      [paymentId],
    );
    return result.rows;
  }

  test('changes only the sent field, and audits the old and new value', async () => {
    const payment = await createPayment(); // added by the secretary

    const response = await editPayment(payment.id, { amount: '30' }, doctor);

    assert.equal(response.status, 200);
    const { updated_at: updatedAt, ...edited } = response.body.payment;
    const { updated_at: oldUpdatedAt, ...original } = payment;
    assert.deepEqual(edited, { ...original, amount: '30.000' }); // created_by stays the secretary
    assert.ok(updatedAt > oldUpdatedAt);
    assert.deepEqual(await getUpdateAuditRows(payment.id), [
      { user_id: '1', changes: { amount: { old: '25.500', new: '30.000' } } }, // user 1 = the doctor
    ]);
  });

  test('the secretary can change a payment to a refund, and it is audited', async () => {
    const payment = await createPayment();

    const response = await editPayment(payment.id, { type: 'refund' });

    assert.equal(response.status, 200);
    assert.equal(response.body.payment.type, 'refund');
    assert.equal(response.body.payment.amount, '25.500');
    assert.deepEqual(await getUpdateAuditRows(payment.id), [
      { user_id: '2', changes: { type: { old: 'payment', new: 'refund' } } }, // user 2 = the secretary
    ]);
  });

  test('an empty or null note clears the note', async () => {
    for (const note of ['', null]) {
      const payment = await createPayment(); // its note is "Cash"

      const response = await editPayment(payment.id, { note });

      assert.equal(response.status, 200, `note: ${note}`);
      assert.equal(response.body.payment.note, null);
      assert.deepEqual(await getUpdateAuditRows(payment.id), [
        { user_id: '2', changes: { note: { old: 'Cash', new: null } } },
      ]);
    }
  });

  test('sending the same values writes no audit row, even if the amount is written differently', async () => {
    const payment = await createPayment(); // its amount is "25.500"

    for (const amount of ['25.500', '25.5', '025.50']) {
      const response = await editPayment(payment.id, { ...VALID_PAYMENT, note: 'Cash', amount });
      assert.equal(response.status, 200, `amount: ${amount}`);
      assert.deepEqual(response.body.payment, payment);
    }

    assert.deepEqual(await getUpdateAuditRows(payment.id), []);
  });

  test('invalid input returns 400', async () => {
    const payment = await createPayment();
    const other = await createPatient('P-OTHER');

    const invalidBodies = [
      {},
      { type: 'other' },
      { type: null },
      { amount: 30 },
      { amount: '0' },
      { payment_date: '2999-01-01' },
      { note: 'x'.repeat(1001) },
      { patient_id: other.id }, // not an editable field, so there is nothing to update
    ];
    for (const body of invalidBodies) {
      const response = await editPayment(payment.id, body);
      assert.equal(response.status, 400, `body: ${JSON.stringify(body).slice(0, 60)}`);
    }
    assert.equal((await editPayment('abc', { amount: '30' })).status, 400);
  });

  test('unknown or deleted payment returns 404', async () => {
    const deleted = await createPayment();
    await pool.query('UPDATE payments SET deleted_at = now() WHERE id = $1', [deleted.id]);

    assert.equal((await editPayment(999999, { amount: '30' })).status, 404);
    assert.equal((await editPayment(deleted.id, { amount: '30' })).status, 404);
  });

  test('a payment of a deleted patient returns 404 and does not change', async () => {
    const { id } = await createPatient('P-DELETED-EDIT');
    const payment = await createPayment(id);
    await request('DELETE', `/api/patients/${id}`, { cookie: doctor });

    const response = await editPayment(payment.id, { amount: '30' });

    assert.equal(response.status, 404);
    const saved = await pool.query('SELECT amount FROM payments WHERE id = $1', [payment.id]);
    assert.equal(saved.rows[0].amount, '25.500');
  });
});

describe('DELETE /api/payments/:id', () => {
  async function createPayment(patientId) {
    const response = await addPayment(patientId, VALID_PAYMENT);
    assert.equal(response.status, 201);
    return response.body.payment;
  }

  function deletePayment(id, cookie = doctor) {
    return request('DELETE', `/api/payments/${id}`, { cookie });
  }

  async function getSavedPayment(id) {
    const result = await pool.query('SELECT created_by, deleted_at FROM payments WHERE id = $1', [
      id,
    ]);
    return result.rows[0];
  }

  test('the secretary gets 403 and the payment stays', async () => {
    const { id: patientId } = await createPatient('P-DELETE-403');
    const payment = await createPayment(patientId);

    const response = await deletePayment(payment.id, secretary);

    assert.equal(response.status, 403);
    assert.equal((await listPayments(patientId)).body.payments.length, 1);
  });

  test('the doctor can delete: hidden in the app, kept in the database', async () => {
    const { id: patientId } = await createPatient('P-DELETE');
    const payment = await createPayment(patientId); // added by the secretary

    const response = await deletePayment(payment.id);

    assert.equal(response.status, 204);
    assert.deepEqual((await listPayments(patientId)).body.payments, []);

    const saved = await getSavedPayment(payment.id);
    assert.ok(saved.deleted_at);
    assert.equal(saved.created_by, '2'); // still the secretary
    const audit = await pool.query(
      `SELECT user_id, changes FROM audit_log
       WHERE entity = 'payment' AND action = 'delete' AND entity_id = $1`,
      [payment.id],
    );
    assert.deepEqual(audit.rows, [{ user_id: '1', changes: null }]); // user 1 = the doctor
  });

  test('deleting twice returns 404', async () => {
    const payment = await createPayment(patient.id);

    assert.equal((await deletePayment(payment.id)).status, 204);
    assert.equal((await deletePayment(payment.id)).status, 404);
  });

  test('a payment of a deleted patient returns 404 and is not deleted', async () => {
    const { id: patientId } = await createPatient('P-DELETE-PATIENT');
    const payment = await createPayment(patientId);
    await request('DELETE', `/api/patients/${patientId}`, { cookie: doctor });

    const response = await deletePayment(payment.id);

    assert.equal(response.status, 404);
    assert.equal((await getSavedPayment(payment.id)).deleted_at, null);
  });

  test('unknown payment returns 404, invalid id returns 400', async () => {
    assert.equal((await deletePayment(999999)).status, 404);
    assert.equal((await deletePayment('abc')).status, 400);
  });
});
