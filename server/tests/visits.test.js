import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { loginAs, request, startTestApp, stopTestApp } from './helpers.js';
import { pool } from '../src/db.js'; // keep after helpers.js, which chooses the test database

const VALID_VISIT = { visit_date: '2026-01-15', treatment: 'Filling', cost: '25.500' };

let doctor; // login cookies, sent with the requests
let secretary;
let patient; // the visits in this file belong to this patient

before(async () => {
  await startTestApp();
  doctor = await loginAs('doctor');
  secretary = await loginAs('secretary');
  patient = await createPatient('V-1');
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

function addVisit(patientId, body) {
  return request('POST', `/api/patients/${patientId}/visits`, { cookie: secretary, body });
}

function listVisits(patientId) {
  return request('GET', `/api/patients/${patientId}/visits`, { cookie: secretary });
}

async function countVisits() {
  const result = await pool.query('SELECT count(*)::int AS total FROM visits');
  return result.rows[0].total;
}

test('every visits endpoint returns 401 without login', async () => {
  const endpoints = [
    ['GET', '/api/patients/1/visits'],
    ['POST', '/api/patients/1/visits'],
    ['PATCH', '/api/visits/1'],
    ['DELETE', '/api/visits/1'],
  ];

  for (const [method, path] of endpoints) {
    const response = await request(method, path);
    assert.equal(response.status, 401, `${method} ${path}`);
  }
});

test('the health check still works without login', async () => {
  const response = await request('GET', '/api/health');

  assert.equal(response.status, 200);
});

describe('GET /api/patients/:id/visits', () => {
  test('returns the newest date first, and on the same day the last added first', async () => {
    const { id } = await createPatient('V-ORDER');
    // Added in a mixed order, so sorting by id alone would fail.
    await addVisit(id, { ...VALID_VISIT, visit_date: '2026-01-10', treatment: 'Middle, first' });
    await addVisit(id, { ...VALID_VISIT, visit_date: '2026-01-20', treatment: 'Newest' });
    await addVisit(id, { ...VALID_VISIT, visit_date: '2026-01-05', treatment: 'Oldest' });
    await addVisit(id, { ...VALID_VISIT, visit_date: '2026-01-10', treatment: 'Middle, second' });

    const response = await listVisits(id);

    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.visits.map((visit) => visit.treatment),
      ['Newest', 'Middle, second', 'Middle, first', 'Oldest'],
    );
  });

  test('returns the visit details with the name of who added it', async () => {
    const { id } = await createPatient('V-DETAILS');
    const added = await request('POST', `/api/patients/${id}/visits`, {
      cookie: doctor,
      body: VALID_VISIT,
    });

    const { visits } = (await listVisits(id)).body;

    assert.deepEqual(visits, [{ ...added.body.visit, created_by_name: 'Test Doctor' }]);
  });

  test('does not include deleted visits or visits of other patients', async () => {
    const first = await createPatient('V-FIRST');
    const second = await createPatient('V-SECOND');
    const kept = (await addVisit(first.id, VALID_VISIT)).body.visit;
    const deleted = (await addVisit(first.id, VALID_VISIT)).body.visit;
    await addVisit(second.id, VALID_VISIT);
    await pool.query('UPDATE visits SET deleted_at = now() WHERE id = $1', [deleted.id]);

    const { visits } = (await listVisits(first.id)).body;

    assert.deepEqual(
      visits.map((visit) => visit.id),
      [kept.id],
    );
  });

  test('a patient without visits returns an empty list', async () => {
    const { id } = await createPatient('V-EMPTY');

    const response = await listVisits(id);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { visits: [] });
  });

  test('unknown or deleted patient returns 404, invalid id returns 400', async () => {
    const deleted = await createPatient('V-DELETED-LIST');
    await addVisit(deleted.id, VALID_VISIT);
    await request('DELETE', `/api/patients/${deleted.id}`, { cookie: doctor });

    assert.equal((await listVisits(999999)).status, 404);
    assert.equal((await listVisits(deleted.id)).status, 404);
    assert.equal((await listVisits('abc')).status, 400);
  });
});

describe('POST /api/patients/:id/visits', () => {
  test('saves the visit and writes an audit row', async () => {
    const response = await addVisit(patient.id, {
      visit_date: '2026-01-15',
      treatment: ' حشوة ضرس ',
      cost: '25.5',
      created_by: '1', // must be ignored: the user comes from the token
    });

    assert.equal(response.status, 201);
    const { visit } = response.body;
    assert.equal(visit.patient_id, patient.id);
    assert.equal(visit.visit_date, '2026-01-15'); // the same day, with no time
    assert.equal(visit.treatment, 'حشوة ضرس'); // spaces are removed
    assert.equal(visit.cost, '25.500'); // text, always with 3 decimals
    assert.equal(visit.created_by, '2'); // user 2 = the secretary

    const audit = await pool.query(
      `SELECT user_id, action, changes FROM audit_log WHERE entity = 'visit' AND entity_id = $1`,
      [visit.id],
    );
    assert.deepEqual(audit.rows, [{ user_id: '2', action: 'create', changes: null }]);
  });

  test('accepts the smallest and largest cost', async () => {
    for (const [cost, saved] of [
      ['0', '0.000'],
      ['9999999.999', '9999999.999'],
    ]) {
      const response = await addVisit(patient.id, { ...VALID_VISIT, cost });
      assert.equal(response.status, 201, `cost: ${cost}`);
      assert.equal(response.body.visit.cost, saved);
    }
  });

  test('missing fields return 400 and are named in the response', async () => {
    const response = await addVisit(patient.id, {});

    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(response.body.fields), ['visit_date', 'treatment', 'cost']);
  });

  test('invalid values return 400 and nothing is saved', async () => {
    const invalidFields = [
      { cost: 25.5 }, // a number, not text
      { cost: '-1' },
      { cost: '25.5555' }, // PostgreSQL would round it silently
      { cost: '10000000' }, // too large for NUMERIC(10,3)
      { cost: 'abc' },
      { cost: '' },
      { treatment: '   ' },
      { treatment: 'x'.repeat(1001) },
      { visit_date: '2026-02-30' }, // not a real day
      { visit_date: '15/01/2026' },
      { visit_date: '1999-12-31' }, // before the oldest allowed date
      { visit_date: '0000-01-01' },
    ];
    const visitsBefore = await countVisits();

    for (const fields of invalidFields) {
      const response = await addVisit(patient.id, { ...VALID_VISIT, ...fields });
      const message = JSON.stringify(fields).slice(0, 60);
      assert.equal(response.status, 400, message);
      assert.deepEqual(Object.keys(response.body.fields), Object.keys(fields), message);
    }

    assert.equal(await countVisits(), visitsBefore);
  });

  test('"today" follows Jordan time', async (t) => {
    // 22:00 on January 1 in UTC is already 01:00 on January 2 in Jordan.
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T22:00:00Z') });

    const today = await addVisit(patient.id, { ...VALID_VISIT, visit_date: '2026-01-02' });
    const tomorrow = await addVisit(patient.id, { ...VALID_VISIT, visit_date: '2026-01-03' });

    assert.equal(today.status, 201);
    assert.equal(tomorrow.status, 400);
  });

  test('unknown patient returns 404, invalid id returns 400', async () => {
    assert.equal((await addVisit(999999, VALID_VISIT)).status, 404);
    assert.equal((await addVisit('abc', VALID_VISIT)).status, 400);
  });

  test('a deleted patient returns 404', async () => {
    const deleted = await createPatient('V-DELETED');
    await request('DELETE', `/api/patients/${deleted.id}`, { cookie: doctor });

    const response = await addVisit(deleted.id, VALID_VISIT);

    assert.equal(response.status, 404);
  });
});

describe('PATCH /api/visits/:id', () => {
  async function createVisit(patientId = patient.id) {
    const response = await addVisit(patientId, VALID_VISIT);
    assert.equal(response.status, 201);
    return response.body.visit;
  }

  function editVisit(id, body, cookie = secretary) {
    return request('PATCH', `/api/visits/${id}`, { cookie, body });
  }

  async function getUpdateAuditRows(visitId) {
    const result = await pool.query(
      `SELECT user_id, changes FROM audit_log
       WHERE entity = 'visit' AND action = 'update' AND entity_id = $1`,
      [visitId],
    );
    return result.rows;
  }

  test('changes only the sent field, and audits the old and new value', async () => {
    const visit = await createVisit(); // added by the secretary

    const response = await editVisit(visit.id, { cost: '30' }, doctor);

    assert.equal(response.status, 200);
    const { updated_at: updatedAt, ...edited } = response.body.visit;
    const { updated_at: oldUpdatedAt, ...original } = visit;
    assert.deepEqual(edited, { ...original, cost: '30.000' }); // created_by stays the secretary
    assert.ok(updatedAt > oldUpdatedAt);
    assert.deepEqual(await getUpdateAuditRows(visit.id), [
      { user_id: '1', changes: { cost: { old: '25.500', new: '30.000' } } }, // user 1 = the doctor
    ]);
  });

  test('sending the same values writes no audit row, even if the cost is written differently', async () => {
    const visit = await createVisit(); // its cost is "25.500"

    for (const cost of ['25.500', '25.5', '025.50']) {
      const response = await editVisit(visit.id, { ...VALID_VISIT, cost });
      assert.equal(response.status, 200, `cost: ${cost}`);
      assert.deepEqual(response.body.visit, visit);
    }

    assert.deepEqual(await getUpdateAuditRows(visit.id), []);
  });

  test('invalid input returns 400', async () => {
    const visit = await createVisit();
    const other = await createPatient('V-OTHER');

    const invalidBodies = [
      {},
      { cost: 30 },
      { cost: null },
      { treatment: '' },
      { visit_date: '2999-01-01' },
      { patient_id: other.id }, // not an editable field, so there is nothing to update
    ];
    for (const body of invalidBodies) {
      const response = await editVisit(visit.id, body);
      assert.equal(response.status, 400, `body: ${JSON.stringify(body)}`);
    }
    assert.equal((await editVisit('abc', { cost: '30' })).status, 400);
  });

  test('unknown or deleted visit returns 404', async () => {
    const deleted = await createVisit();
    await pool.query('UPDATE visits SET deleted_at = now() WHERE id = $1', [deleted.id]);

    assert.equal((await editVisit(999999, { cost: '30' })).status, 404);
    assert.equal((await editVisit(deleted.id, { cost: '30' })).status, 404);
  });

  test('a visit of a deleted patient returns 404 and does not change', async () => {
    const { id } = await createPatient('V-DELETED-EDIT');
    const visit = await createVisit(id);
    await request('DELETE', `/api/patients/${id}`, { cookie: doctor });

    const response = await editVisit(visit.id, { cost: '30' });

    assert.equal(response.status, 404);
    const saved = await pool.query('SELECT cost FROM visits WHERE id = $1', [visit.id]);
    assert.equal(saved.rows[0].cost, '25.500');
  });
});

describe('DELETE /api/visits/:id', () => {
  async function createVisit(patientId) {
    const response = await addVisit(patientId, VALID_VISIT);
    assert.equal(response.status, 201);
    return response.body.visit;
  }

  function deleteVisit(id, cookie = doctor) {
    return request('DELETE', `/api/visits/${id}`, { cookie });
  }

  async function getSavedVisit(id) {
    const result = await pool.query('SELECT created_by, deleted_at FROM visits WHERE id = $1', [id]);
    return result.rows[0];
  }

  test('the secretary gets 403 and the visit stays', async () => {
    const { id: patientId } = await createPatient('V-DELETE-403');
    const visit = await createVisit(patientId);

    const response = await deleteVisit(visit.id, secretary);

    assert.equal(response.status, 403);
    assert.equal((await listVisits(patientId)).body.visits.length, 1);
  });

  test('the doctor can delete: hidden in the app, kept in the database', async () => {
    const { id: patientId } = await createPatient('V-DELETE');
    const visit = await createVisit(patientId); // added by the secretary

    const response = await deleteVisit(visit.id);

    assert.equal(response.status, 204);
    assert.deepEqual((await listVisits(patientId)).body.visits, []);

    const saved = await getSavedVisit(visit.id);
    assert.ok(saved.deleted_at);
    assert.equal(saved.created_by, '2'); // still the secretary
    const audit = await pool.query(
      `SELECT user_id, changes FROM audit_log
       WHERE entity = 'visit' AND action = 'delete' AND entity_id = $1`,
      [visit.id],
    );
    assert.deepEqual(audit.rows, [{ user_id: '1', changes: null }]); // user 1 = the doctor
  });

  test('deleting twice returns 404', async () => {
    const visit = await createVisit(patient.id);

    assert.equal((await deleteVisit(visit.id)).status, 204);
    assert.equal((await deleteVisit(visit.id)).status, 404);
  });

  test('a visit of a deleted patient returns 404 and is not deleted', async () => {
    const { id: patientId } = await createPatient('V-DELETE-PATIENT');
    const visit = await createVisit(patientId);
    await request('DELETE', `/api/patients/${patientId}`, { cookie: doctor });

    const response = await deleteVisit(visit.id);

    assert.equal(response.status, 404);
    assert.equal((await getSavedVisit(visit.id)).deleted_at, null);
  });

  test('unknown visit returns 404, invalid id returns 400', async () => {
    assert.equal((await deleteVisit(999999)).status, 404);
    assert.equal((await deleteVisit('abc')).status, 400);
  });
});
