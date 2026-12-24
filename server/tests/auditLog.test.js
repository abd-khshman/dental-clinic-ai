import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { loginAs, request, startTestApp, stopTestApp } from './helpers.js';
import { pool } from '../src/db.js'; // keep after helpers.js, which chooses the test database

let doctor; // login cookies, sent with the requests
let secretary;

before(async () => {
  await startTestApp();
  doctor = await loginAs('doctor');
  secretary = await loginAs('secretary');
});
after(stopTestApp);

async function createPatient(fileNumber, fullName = 'Test Patient') {
  const response = await request('POST', '/api/patients', {
    cookie: secretary,
    body: { file_number: fileNumber, full_name: fullName },
  });
  assert.equal(response.status, 201);
  return response.body.patient;
}

async function addVisit(patientId) {
  const response = await request('POST', `/api/patients/${patientId}/visits`, {
    cookie: secretary,
    body: { visit_date: '2026-01-15', treatment: 'Filling', cost: '20' },
  });
  assert.equal(response.status, 201);
  return response.body.visit;
}

async function addPayment(patientId) {
  const response = await request('POST', `/api/patients/${patientId}/payments`, {
    cookie: secretary,
    body: { type: 'payment', amount: '20', payment_date: '2026-01-15' },
  });
  assert.equal(response.status, 201);
  return response.body.payment;
}

async function deleteAsDoctor(path) {
  const response = await request('DELETE', path, { cookie: doctor });
  assert.equal(response.status, 204);
}

// query holds the page and the filters, e.g. { page: 2, action: 'delete' }
async function getAuditLog(query = {}) {
  const path = `/api/audit-log?${new URLSearchParams(query)}`;
  const response = await request('GET', path, { cookie: doctor });
  assert.equal(response.status, 200);
  return response.body;
}

// Only what is needed to recognize an entry, e.g. "create visit 3"
function describeEntries(entries) {
  return entries.map((entry) => `${entry.action} ${entry.entity} ${entry.entity_id}`);
}

test('returns 401 without login, and 403 for the secretary', async () => {
  const withoutLogin = await request('GET', '/api/audit-log');
  const asSecretary = await request('GET', '/api/audit-log', { cookie: secretary });

  assert.equal(withoutLogin.status, 401);
  assert.equal(asSecretary.status, 403);
  assert.equal('entries' in asSecretary.body, false);
});

test('an entry shows the user, the patient and the old and new values', async () => {
  const patient = await createPatient('A-1', 'سارة خالد');
  const payment = await addPayment(patient.id);
  const edit = await request('PATCH', `/api/payments/${payment.id}`, {
    cookie: secretary,
    body: { amount: '25' },
  });
  assert.equal(edit.status, 200);

  const { entries } = await getAuditLog();

  const { id, created_at: createdAt, ...entry } = entries[0];
  assert.ok(id);
  assert.ok(createdAt);
  assert.deepEqual(entry, {
    action: 'update',
    entity: 'payment',
    entity_id: payment.id,
    changes: { amount: { old: '20.000', new: '25.000' } },
    user_id: '2', // user 2 = the secretary
    user_name: 'Test Secretary',
    patient_id: patient.id,
    patient_name: 'سارة خالد',
    patient_file_number: 'A-1',
    patient_is_deleted: false,
  });
});

test('patient, visit and payment entries each show their own patient', async () => {
  // Three patients, so the ids of the patients, visits and payments do not match by luck.
  const forPatient = await createPatient('B-1');
  const forVisit = await createPatient('B-2');
  const forPayment = await createPatient('B-3');
  const payment = await addPayment(forPayment.id);
  const visit = await addVisit(forVisit.id);

  const { entries } = await getAuditLog();

  // Newest first: visit, payment, then the three patients.
  const shown = entries
    .slice(0, 5)
    .map((entry) => [entry.entity, entry.entity_id, entry.patient_file_number]);
  assert.deepEqual(shown, [
    ['visit', visit.id, 'B-2'],
    ['payment', payment.id, 'B-3'],
    ['patient', forPayment.id, 'B-3'],
    ['patient', forVisit.id, 'B-2'],
    ['patient', forPatient.id, 'B-1'],
  ]);
});

test('deleted visits, payments and patients still appear with the patient name', async () => {
  const patient = await createPatient('C-1', 'Deleted Person');
  const visit = await addVisit(patient.id);
  const payment = await addPayment(patient.id);
  await deleteAsDoctor(`/api/visits/${visit.id}`);
  await deleteAsDoctor(`/api/payments/${payment.id}`);
  await deleteAsDoctor(`/api/patients/${patient.id}`);

  const { entries } = await getAuditLog();

  const shown = entries.slice(0, 6).map((entry) => [entry.action, entry.entity, entry.user_name]);
  assert.deepEqual(shown, [
    ['delete', 'patient', 'Test Doctor'],
    ['delete', 'payment', 'Test Doctor'],
    ['delete', 'visit', 'Test Doctor'],
    ['create', 'payment', 'Test Secretary'],
    ['create', 'visit', 'Test Secretary'],
    ['create', 'patient', 'Test Secretary'],
  ]);
  for (const entry of entries.slice(0, 6)) {
    assert.equal(entry.patient_name, 'Deleted Person');
    assert.equal(entry.patient_is_deleted, true);
  }
});

test('returns 20 per page, newest first, without repeating any entry', async () => {
  const { total: totalBefore } = await getAuditLog();
  const createdIds = [];
  for (let i = 1; i <= 21; i += 1) {
    const patient = await createPatient(`PAGE-${i}`);
    createdIds.push(patient.id);
  }

  const page1 = await getAuditLog({ page: 1 });
  const page2 = await getAuditLog({ page: 2 });

  assert.equal(page1.total, totalBefore + 21);
  assert.equal(page1.page, 1);
  assert.equal(page1.pageSize, 20);
  assert.equal(page1.entries.length, 20);
  assert.equal(page2.page, 2);
  const listedIds = [...page1.entries, page2.entries[0]].map((entry) => entry.entity_id);
  assert.deepEqual(listedIds, createdIds.reverse());
});

test('a page after the last one is empty, and an invalid page returns 400', async () => {
  assert.deepEqual((await getAuditLog({ page: 9999 })).entries, []);

  for (const page of ['0', '-1', 'abc']) {
    const response = await request('GET', `/api/audit-log?page=${page}`, { cookie: doctor });
    assert.equal(response.status, 400, `page: ${page}`);
  }
});

test('patient_id returns the patient with their visits and payments, even if deleted', async () => {
  const patient = await createPatient('D-1');
  const other = await createPatient('D-2');
  const visit = await addVisit(patient.id);
  await addVisit(other.id);
  const payment = await addPayment(patient.id);
  await addPayment(other.id);
  await deleteAsDoctor(`/api/patients/${patient.id}`);

  const { entries, total } = await getAuditLog({ patient_id: patient.id });

  assert.equal(total, 4); // the total counts only the filtered entries
  assert.deepEqual(describeEntries(entries), [
    `delete patient ${patient.id}`,
    `create payment ${payment.id}`,
    `create visit ${visit.id}`,
    `create patient ${patient.id}`,
  ]);
});

test('user_id, action and entity work alone and together', async () => {
  const { id } = await createPatient('E-1');
  const visit = await addVisit(id);
  const payment = await addPayment(id);
  await deleteAsDoctor(`/api/visits/${visit.id}`);
  await deleteAsDoctor(`/api/payments/${payment.id}`);

  const createdPatient = `create patient ${id}`;
  const createdVisit = `create visit ${visit.id}`;
  const createdPayment = `create payment ${payment.id}`;
  const deletedVisit = `delete visit ${visit.id}`;
  const deletedPayment = `delete payment ${payment.id}`;

  // user 1 = the doctor, user 2 = the secretary
  for (const [filters, expected] of [
    [{ user_id: 1 }, [deletedPayment, deletedVisit]],
    [{ user_id: 2 }, [createdPayment, createdVisit, createdPatient]],
    [{ action: 'delete' }, [deletedPayment, deletedVisit]],
    [{ action: 'update' }, []],
    [{ entity: 'patient' }, [createdPatient]],
    [{ entity: 'visit' }, [deletedVisit, createdVisit]],
    [{ user_id: 2, action: 'create', entity: 'payment' }, [createdPayment]],
    [{ user_id: 2, action: 'delete' }, []],
  ]) {
    // patient_id leaves out the entries of the other tests
    const { entries, total } = await getAuditLog({ patient_id: id, ...filters });
    assert.deepEqual(describeEntries(entries), expected, JSON.stringify(filters));
    assert.equal(total, expected.length, JSON.stringify(filters));
  }
});

test('from and to include both days, by Jordan time', async () => {
  const { id } = await createPatient('F-1');
  // Jordan is 3 hours ahead of UTC, so its January 15 starts at 21:00 UTC on January 14.
  const times = {
    'end of 14': '2026-01-14T20:59:59.000Z',
    'start of 15': '2026-01-14T21:00:00.000Z',
    'end of 15': '2026-01-15T20:59:59.000Z',
    'start of 16': '2026-01-15T21:00:00.000Z',
  };
  // Written directly, because the API always saves the current time.
  for (const time of Object.values(times)) {
    await pool.query(
      `INSERT INTO audit_log (user_id, action, entity, entity_id, created_at)
       VALUES (1, 'update', 'patient', $1, $2)`,
      [id, time],
    );
  }

  for (const [filters, expected] of [
    [{ from: '2026-01-15', to: '2026-01-15' }, ['end of 15', 'start of 15']],
    [{ from: '2026-01-15' }, ['start of 16', 'end of 15', 'start of 15']],
    [{ to: '2026-01-15' }, ['end of 15', 'start of 15', 'end of 14']],
    [{ from: '2026-01-16', to: '2026-01-14' }, []], // the wrong way around
  ]) {
    // action leaves out the "create" entry of the patient, which was added today
    const { entries } = await getAuditLog({ patient_id: id, action: 'update', ...filters });
    assert.deepEqual(
      entries.map((entry) => entry.created_at),
      expected.map((name) => times[name]),
      JSON.stringify(filters),
    );
  }
});

test('filters work together with pages', async () => {
  const { id } = await createPatient('G-1');
  for (let i = 1; i <= 21; i += 1) {
    await addVisit(id);
  }

  const page2 = await getAuditLog({ patient_id: id, entity: 'visit', page: 2 });

  assert.equal(page2.total, 21);
  assert.equal(page2.entries.length, 1);
});

test('an unknown patient or user returns an empty list', async () => {
  for (const filters of [{ patient_id: 999999 }, { user_id: 999999 }]) {
    const { entries, total } = await getAuditLog(filters);
    assert.deepEqual(entries, []);
    assert.equal(total, 0);
  }
});

test('an invalid filter returns 400', async () => {
  for (const query of [
    'patient_id=abc',
    'patient_id=0',
    'user_id=-1',
    'action=view',
    'entity=user',
    'from=15-01-2026',
    'from=2026-02-30',
    'to=2999-01-01', // in the future
  ]) {
    const response = await request('GET', `/api/audit-log?${query}`, { cookie: doctor });
    assert.equal(response.status, 400, query);
  }
});
