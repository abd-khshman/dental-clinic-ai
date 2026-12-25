import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { loginAs, request, startTestApp, stopTestApp } from './helpers.js';
import { pool } from '../src/db.js'; // keep after helpers.js, which chooses the test database

let doctor; // login cookies, sent with the requests
let secretary;
let nextFileNumber = 1;

before(async () => {
  await startTestApp();
  doctor = await loginAs('doctor');
  secretary = await loginAs('secretary');
});
after(stopTestApp);

// Adds a patient through the API. Every call uses a new file number.
async function createPatient(fields = {}) {
  const body = { file_number: `T-${nextFileNumber}`, full_name: 'Test Patient', ...fields };
  nextFileNumber += 1;

  const response = await request('POST', '/api/patients', { cookie: secretary, body });
  assert.equal(response.status, 201);
  return response.body.patient;
}

async function addVisit(patientId, visitDate, treatment) {
  const response = await request('POST', `/api/patients/${patientId}/visits`, {
    cookie: secretary,
    body: { visit_date: visitDate, treatment, cost: '10' },
  });
  assert.equal(response.status, 201);
  return response.body.visit;
}

async function getAuditRows(patientId) {
  const result = await pool.query(
    `SELECT user_id, action, changes FROM audit_log
     WHERE entity = 'patient' AND entity_id = $1
     ORDER BY id`,
    [patientId],
  );
  return result.rows;
}

async function searchPatients(search, page = 1) {
  const query = new URLSearchParams({ search, page });
  const response = await request('GET', `/api/patients?${query}`, { cookie: secretary });
  assert.equal(response.status, 200);
  return response.body;
}

test('every patients endpoint returns 401 without login', async () => {
  const endpoints = [
    ['GET', '/api/patients'],
    ['GET', '/api/patients/1'],
    ['POST', '/api/patients'],
    ['PATCH', '/api/patients/1'],
    ['DELETE', '/api/patients/1'],
  ];

  for (const [method, path] of endpoints) {
    const response = await request(method, path);
    assert.equal(response.status, 401, `${method} ${path}`);
  }
});

describe('POST /api/patients', () => {
  test('saves the patient and writes an audit row', async () => {
    const response = await request('POST', '/api/patients', {
      cookie: secretary,
      body: { file_number: ' NEW-1 ', full_name: 'سارة خالد', phone: '' },
    });

    assert.equal(response.status, 201);
    const { patient } = response.body;
    assert.equal(patient.file_number, 'NEW-1'); // spaces are removed
    assert.equal(patient.full_name, 'سارة خالد');
    assert.equal(patient.phone, null); // empty text becomes null
    assert.deepEqual(await getAuditRows(patient.id), [
      { user_id: '2', action: 'create', changes: null }, // user 2 = the secretary
    ]);
  });

  test('a used file number returns 409', async () => {
    const existing = await createPatient();

    const response = await request('POST', '/api/patients', {
      cookie: secretary,
      body: { file_number: existing.file_number, full_name: 'Someone Else' },
    });

    assert.equal(response.status, 409);
  });

  test('missing fields return 400 and are named in the response', async () => {
    const response = await request('POST', '/api/patients', {
      cookie: secretary,
      body: { phone: '0790000000' },
    });

    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(response.body.fields), ['file_number', 'full_name']);
  });

  test('a phone with Arabic digits, spaces or dashes is saved in one form', async () => {
    for (const phone of ['٠٧٩١٢٣٤٥٦٧', '079 123 4567', ' 079-123-4567 ']) {
      const patient = await createPatient({ phone });
      assert.equal(patient.phone, '0791234567', `phone: ${phone}`);
    }
  });

  test('a wrong phone returns 400', async () => {
    const wrongPhones = [
      '079123456', // 9 digits
      '07912345678', // 11 digits
      '0691234567', // does not start with 07
      '+962791234567',
      '07912345ab',
    ];

    for (const phone of wrongPhones) {
      const response = await request('POST', '/api/patients', {
        cookie: secretary,
        body: { file_number: 'WRONG-PHONE', full_name: 'Must Not Be Saved', phone },
      });
      assert.equal(response.status, 400, `phone: ${phone}`);
      assert.deepEqual(Object.keys(response.body.fields), ['phone']);
    }
  });

  test('if the audit row fails, the patient is not saved either', async (t) => {
    t.mock.method(console, 'error', () => {}); // hide the expected error message
    // A valid token for a user who does not exist, so the audit row is refused.
    const token = jwt.sign({ userId: '999', role: 'doctor' }, process.env.JWT_SECRET);

    const response = await request('POST', '/api/patients', {
      cookie: `token=${token}`,
      body: { file_number: 'ROLLBACK-1', full_name: 'Must Not Be Saved' },
    });

    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'Something went wrong' }); // no details leaked
    const saved = await pool.query(`SELECT id FROM patients WHERE file_number = 'ROLLBACK-1'`);
    assert.equal(saved.rowCount, 0);
  });
});

describe('GET /api/patients', () => {
  test('returns 24 per page, newest first, without repeating anyone', async () => {
    const createdIds = [];
    for (let i = 1; i <= 25; i += 1) {
      const patient = await createPatient({ full_name: `Paging ${i}` });
      createdIds.push(patient.id);
    }

    const page1 = await searchPatients('Paging', 1);
    const page2 = await searchPatients('Paging', 2);

    assert.equal(page1.total, 25);
    assert.equal(page1.patients.length, 24);
    assert.equal(page2.patients.length, 1);
    const listedIds = [...page1.patients, ...page2.patients].map((patient) => patient.id);
    assert.deepEqual(listedIds, createdIds.reverse());
  });

  test('search ignores Arabic letter forms', async () => {
    const patient = await createPatient({ full_name: 'أسامة مصطفى' });

    for (const search of ['اسامه', 'أسامة', 'مصطفي']) {
      const { patients } = await searchPatients(search);
      assert.deepEqual(
        patients.map((found) => found.id),
        [patient.id],
        `search: ${search}`,
      );
    }
  });

  test('search finds a phone or file number, and treats % as a normal character', async () => {
    const patient = await createPatient({ file_number: 'FIND-77', phone: '0785551234' });

    assert.equal((await searchPatients('5551')).patients[0].id, patient.id);
    assert.equal((await searchPatients('find-77')).patients[0].id, patient.id);
    assert.equal((await searchPatients('%')).total, 0);
  });

  test('search treats Arabic and Latin digits as the same', async () => {
    const latin = await createPatient({ file_number: 'DIGIT-2468', phone: '0771357924' });
    const arabic = await createPatient({ file_number: 'رقم-٩٦٤٢' });

    const cases = [
      ['٠٧٧١٣٥', latin], // Arabic digits find a phone saved in Latin digits
      ['٢٤٦٨', latin], // the same for a file number
      ['9642', arabic], // Latin digits find a file number saved in Arabic digits
    ];
    for (const [search, patient] of cases) {
      const { patients } = await searchPatients(search);
      assert.deepEqual(
        patients.map((found) => found.id),
        [patient.id],
        `search: ${search}`,
      );
    }
  });

  test('shows the last visit by date, and skips deleted visits', async () => {
    const patient = await createPatient({ full_name: 'Last Visit' });
    await addVisit(patient.id, '2026-03-10', 'Filling');
    await addVisit(patient.id, '2026-01-05', 'Added later, but older');

    const before = (await searchPatients('Last Visit')).patients[0];
    assert.equal(before.last_visit_date, '2026-03-10');
    assert.equal(before.last_treatment, 'Filling');

    // On the same day, the visit added last is the last visit.
    const newest = await addVisit(patient.id, '2026-03-10', 'Crown');
    const afterAdding = (await searchPatients('Last Visit')).patients[0];
    assert.equal(afterAdding.last_treatment, 'Crown');

    await request('DELETE', `/api/visits/${newest.id}`, { cookie: doctor });
    const afterDeleting = (await searchPatients('Last Visit')).patients[0];
    assert.equal(afterDeleting.last_treatment, 'Filling');
  });

  test('a patient without visits and payments is still in the list', async () => {
    await createPatient({ full_name: 'Nothing Yet' });

    const { patients } = await searchPatients('Nothing Yet');

    assert.equal(patients.length, 1);
    assert.equal(patients[0].last_visit_date, null);
    assert.equal(patients[0].last_treatment, null);
    assert.equal(patients[0].balance, '0.000');
  });

  test('does not include medical_notes', async () => {
    await createPatient({ full_name: 'Private Person', medical_notes: 'Allergy' });

    const { patients } = await searchPatients('Private Person');

    assert.equal(patients.length, 1);
    assert.equal('medical_notes' in patients[0], false);
  });

  test('an invalid page returns 400', async () => {
    for (const page of ['0', '-1', 'abc']) {
      const response = await request('GET', `/api/patients?page=${page}`, { cookie: secretary });
      assert.equal(response.status, 400, `page: ${page}`);
    }
  });
});

describe('GET /api/patients/:id', () => {
  test('returns the patient with medical_notes', async () => {
    const patient = await createPatient({ medical_notes: 'Allergy' });

    const response = await request('GET', `/api/patients/${patient.id}`, { cookie: secretary });

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.patient, patient);
    assert.equal(response.body.patient.medical_notes, 'Allergy');
  });

  test('unknown id returns 404, invalid id returns 400', async () => {
    const unknown = await request('GET', '/api/patients/999999', { cookie: secretary });
    const invalid = await request('GET', '/api/patients/abc', { cookie: secretary });

    assert.equal(unknown.status, 404);
    assert.equal(invalid.status, 400);
  });
});

describe('PATCH /api/patients/:id', () => {
  function editPatient(id, body) {
    return request('PATCH', `/api/patients/${id}`, { cookie: secretary, body });
  }

  test('changes only the sent field, and audits the old and new value', async () => {
    const patient = await createPatient({ phone: '0790000000', medical_notes: 'Allergy' });

    const response = await editPatient(patient.id, { phone: '0791234567' });

    assert.equal(response.status, 200);
    const { updated_at: updatedAt, ...edited } = response.body.patient;
    const { updated_at: oldUpdatedAt, ...original } = patient;
    assert.deepEqual(edited, { ...original, phone: '0791234567' });
    assert.ok(updatedAt > oldUpdatedAt);

    const auditRows = await getAuditRows(patient.id);
    assert.deepEqual(auditRows[1], {
      user_id: '2',
      action: 'update',
      changes: { phone: { old: '0790000000', new: '0791234567' } },
    });
  });

  test('sending the same value writes no audit row', async () => {
    const patient = await createPatient({ phone: '0790000000' });

    // The second one is the same number, written in another way.
    for (const phone of ['0790000000', '079 000 0000']) {
      const response = await editPatient(patient.id, { phone });
      assert.equal(response.status, 200);
    }

    assert.equal((await getAuditRows(patient.id)).length, 1); // only the "create" row
  });

  test('an empty phone clears the saved one', async () => {
    for (const phone of ['', null]) {
      const patient = await createPatient({ phone: '0790000000' });

      const response = await editPatient(patient.id, { phone });

      assert.equal(response.status, 200);
      assert.equal(response.body.patient.phone, null);
    }
  });

  test('a used file number returns 409', async () => {
    const first = await createPatient();
    const second = await createPatient();

    const response = await editPatient(second.id, { file_number: first.file_number });

    assert.equal(response.status, 409);
  });

  test('invalid input returns 400', async () => {
    const patient = await createPatient();

    // deleted_at is not an editable field, so that body has nothing to update.
    for (const body of [{}, { full_name: '' }, { phone: '123' }, { deleted_at: null }]) {
      const response = await editPatient(patient.id, body);
      assert.equal(response.status, 400, `body: ${JSON.stringify(body)}`);
    }
  });

  test('unknown patient returns 404', async () => {
    const response = await editPatient(999999, { phone: '0790000000' });

    assert.equal(response.status, 404);
  });
});

describe('DELETE /api/patients/:id', () => {
  function deletePatient(id, cookie) {
    return request('DELETE', `/api/patients/${id}`, { cookie });
  }

  test('the secretary gets 403 and the patient stays', async () => {
    const patient = await createPatient();

    const response = await deletePatient(patient.id, secretary);

    assert.equal(response.status, 403);
    const stillThere = await request('GET', `/api/patients/${patient.id}`, { cookie: secretary });
    assert.equal(stillThere.status, 200);
  });

  test('the doctor can delete: hidden in the app, kept in the database', async () => {
    const patient = await createPatient({ full_name: 'Deleted Person' });

    const response = await deletePatient(patient.id, doctor);

    assert.equal(response.status, 204);

    const path = `/api/patients/${patient.id}`;
    assert.equal((await request('GET', path, { cookie: doctor })).status, 404);
    const edit = await request('PATCH', path, { cookie: doctor, body: { full_name: 'New Name' } });
    assert.equal(edit.status, 404);
    assert.equal((await searchPatients('Deleted Person')).total, 0);

    const saved = await pool.query('SELECT deleted_at FROM patients WHERE id = $1', [patient.id]);
    assert.ok(saved.rows[0].deleted_at);
    const auditRows = await getAuditRows(patient.id);
    assert.deepEqual(auditRows[1], { user_id: '1', action: 'delete', changes: null });
  });

  test('deleting twice returns 404', async () => {
    const patient = await createPatient();

    await deletePatient(patient.id, doctor);
    const response = await deletePatient(patient.id, doctor);

    assert.equal(response.status, 404);
  });
});
