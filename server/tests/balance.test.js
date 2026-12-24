import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { loginAs, request, startTestApp, stopTestApp } from './helpers.js';

let doctor; // login cookies, sent with the requests
let secretary;

before(async () => {
  await startTestApp();
  doctor = await loginAs('doctor');
  secretary = await loginAs('secretary');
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

async function addVisit(patientId, cost) {
  const response = await request('POST', `/api/patients/${patientId}/visits`, {
    cookie: secretary,
    body: { visit_date: '2026-01-15', treatment: 'Filling', cost },
  });
  assert.equal(response.status, 201);
  return response.body.visit;
}

// type is 'payment' or 'refund'
async function addPayment(patientId, type, amount) {
  const response = await request('POST', `/api/patients/${patientId}/payments`, {
    cookie: secretary,
    body: { type, amount, payment_date: '2026-01-15' },
  });
  assert.equal(response.status, 201);
  return response.body.payment;
}

function getBalance(patientId, cookie = secretary) {
  return request('GET', `/api/patients/${patientId}/balance`, { cookie });
}

test('returns 401 without login', async () => {
  const response = await request('GET', '/api/patients/1/balance');

  assert.equal(response.status, 401);
});

test('balance = visits - payments + refunds, for both roles', async () => {
  const { id } = await createPatient('P-ALL');
  await addVisit(id, '60');
  await addVisit(id, '40');
  await addPayment(id, 'payment', '50');
  await addPayment(id, 'payment', '30');
  await addPayment(id, 'refund', '5.5');

  for (const cookie of [doctor, secretary]) {
    const response = await getBalance(id, cookie);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      balance: '25.500',
      visits_total: '100.000',
      payments_total: '80.000',
      refunds_total: '5.500',
    });
  }
});

test('the patient list shows the balance of each patient', async () => {
  const first = await createPatient('LIST-1');
  const second = await createPatient('LIST-2');
  await addVisit(first.id, '60');
  await addPayment(first.id, 'payment', '50');
  await addPayment(first.id, 'refund', '5.5');
  await addVisit(second.id, '20');

  const response = await request('GET', '/api/patients?search=LIST-', { cookie: secretary });

  assert.equal(response.status, 200);
  const balances = response.body.patients.map((patient) => [patient.id, patient.balance]);
  assert.deepEqual(balances, [
    [second.id, '20.000'], // newest patient first
    [first.id, '15.500'],
  ]);
  assert.equal((await getBalance(first.id)).body.balance, '15.500'); // the same as /balance
});

test('a patient without visits and payments gets "0.000" everywhere', async () => {
  const { id } = await createPatient('P-EMPTY');

  const response = await getBalance(id);

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    balance: '0.000',
    visits_total: '0.000',
    payments_total: '0.000',
    refunds_total: '0.000',
  });
});

test('the balance is negative when the patient paid too much', async () => {
  const { id } = await createPatient('P-NEGATIVE');
  await addVisit(id, '20');
  await addPayment(id, 'payment', '30.250');

  assert.equal((await getBalance(id)).body.balance, '-10.250');
});

test('decimals are exact', async () => {
  const { id } = await createPatient('P-DECIMALS');
  await addVisit(id, '0.1'); // in JavaScript, 0.1 + 0.2 is 0.30000000000000004
  await addVisit(id, '0.2');

  assert.equal((await getBalance(id)).body.balance, '0.300');
});

test('deleted visits, payments and refunds do not count', async () => {
  const { id } = await createPatient('P-DELETED-ROWS');
  await addVisit(id, '100');
  await addPayment(id, 'payment', '40');
  await addPayment(id, 'refund', '10');
  const visit = await addVisit(id, '7');
  const payment = await addPayment(id, 'payment', '3');
  const refund = await addPayment(id, 'refund', '2');

  for (const path of [
    `/api/visits/${visit.id}`,
    `/api/payments/${payment.id}`,
    `/api/payments/${refund.id}`,
  ]) {
    assert.equal((await request('DELETE', path, { cookie: doctor })).status, 204, path);
  }

  assert.deepEqual((await getBalance(id)).body, {
    balance: '70.000',
    visits_total: '100.000',
    payments_total: '40.000',
    refunds_total: '10.000',
  });
});

test('visits and payments of other patients do not count', async () => {
  const first = await createPatient('P-FIRST');
  const second = await createPatient('P-SECOND');
  await addVisit(first.id, '15');
  await addVisit(second.id, '100');
  await addPayment(second.id, 'payment', '40');
  await addPayment(second.id, 'refund', '10');

  assert.deepEqual((await getBalance(first.id)).body, {
    balance: '15.000',
    visits_total: '15.000',
    payments_total: '0.000',
    refunds_total: '0.000',
  });
});

test('the balance follows edits of visits and payments', async () => {
  const { id } = await createPatient('P-EDIT');
  const visit = await addVisit(id, '50');
  const payment = await addPayment(id, 'payment', '20');
  assert.equal((await getBalance(id)).body.balance, '30.000');

  const visitEdit = await request('PATCH', `/api/visits/${visit.id}`, {
    cookie: secretary,
    body: { cost: '60' },
  });
  assert.equal(visitEdit.status, 200);
  assert.equal((await getBalance(id)).body.balance, '40.000');

  const paymentEdit = await request('PATCH', `/api/payments/${payment.id}`, {
    cookie: secretary,
    body: { type: 'refund' },
  });
  assert.equal(paymentEdit.status, 200);
  assert.equal((await getBalance(id)).body.balance, '80.000'); // 60 - 0 + 20
});

test('unknown or deleted patient returns 404, invalid id returns 400', async () => {
  const deleted = await createPatient('P-DELETED');
  await addVisit(deleted.id, '25');
  await request('DELETE', `/api/patients/${deleted.id}`, { cookie: doctor });

  assert.equal((await getBalance(999999)).status, 404);
  assert.equal((await getBalance(deleted.id)).status, 404);
  assert.equal((await getBalance('abc')).status, 400);
});
