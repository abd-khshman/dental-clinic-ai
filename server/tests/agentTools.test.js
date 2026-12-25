import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { loginAs, request, startTestApp, stopTestApp } from './helpers.js';
import { runTool, tools } from '../src/agent/tools.js';
import { pool } from '../src/db.js';

// These tests run the tools directly, as the agent does. The LLM is not used.

const PATIENT_TOOLS = [
  'get_patient',
  'get_patient_balance',
  'get_patient_visits',
  'get_patient_payments',
];

let secretary; // login cookie, used to add the data
let patient; // has one visit, one payment and one refund

before(async () => {
  await startTestApp();
  secretary = await loginAs('secretary');

  patient = await createPatient({
    file_number: 'A-1',
    full_name: 'أحمد خليل',
    phone: '0791234567',
    medical_notes: 'Penicillin allergy',
  });
  await add(`/api/patients/${patient.id}/visits`, {
    visit_date: '2026-01-15',
    treatment: 'Filling',
    cost: '50',
  });
  await add(`/api/patients/${patient.id}/payments`, {
    type: 'payment',
    amount: '30',
    payment_date: '2026-01-16',
    note: 'Cash',
  });
  await add(`/api/patients/${patient.id}/payments`, {
    type: 'refund',
    amount: '5.5',
    payment_date: '2026-01-17',
  });
});
after(stopTestApp);

async function add(path, body) {
  const response = await request('POST', path, { cookie: secretary, body });
  assert.equal(response.status, 201);
  return response.body;
}

async function createPatient(body) {
  return (await add('/api/patients', body)).patient;
}

test('search_patients finds a patient, and returns only the fields for the model', async () => {
  const result = await runTool('search_patients', { search: 'احمد' }); // without the hamza

  assert.deepEqual(result, {
    total: 1,
    patients: [
      {
        id: patient.id,
        file_number: 'A-1',
        full_name: 'أحمد خليل',
        phone: '0791234567',
        balance: '25.500',
        last_visit_date: '2026-01-15',
        last_treatment: 'Filling',
      },
    ],
  });
});

test('search_patients returns at most 24 patients, with the total of all the matches', async () => {
  for (let number = 1; number <= 25; number++) {
    await createPatient({ file_number: `MANY-${number}`, full_name: 'Test Patient' });
  }

  const result = await runTool('search_patients', { search: 'MANY-' });

  assert.equal(result.patients.length, 24); // the number in the description of the tool
  assert.equal(result.total, 25);
});

test('search_patients refuses an empty search, so the model cannot list all the patients', async () => {
  const result = await runTool('search_patients', { search: '  ' });

  assert.equal(result.error, 'Invalid arguments');
  assert.ok(result.fields.search);
});

test('search_documents refuses an empty search', async () => {
  const result = await runTool('search_documents', { search: '  ' });

  assert.equal(result.error, 'Invalid arguments');
  assert.ok(result.fields.search);
});

test('get_patient returns the details and the medical notes', async () => {
  assert.deepEqual(await runTool('get_patient', { patient_id: patient.id }), {
    id: patient.id,
    file_number: 'A-1',
    full_name: 'أحمد خليل',
    phone: '0791234567',
    medical_notes: 'Penicillin allergy',
  });
});

test('get_patient_balance returns the balance and its totals', async () => {
  assert.deepEqual(await runTool('get_patient_balance', { patient_id: patient.id }), {
    balance: '25.500',
    visits_total: '50.000',
    payments_total: '30.000',
    refunds_total: '5.500',
  });
});

test('get_patient_visits returns the visits, without the name of the staff', async () => {
  assert.deepEqual(await runTool('get_patient_visits', { patient_id: patient.id }), {
    visits: [{ visit_date: '2026-01-15', treatment: 'Filling', cost: '50.000' }],
  });
});

test('get_patient_payments returns payments and refunds, without the name of the staff', async () => {
  assert.deepEqual(await runTool('get_patient_payments', { patient_id: patient.id }), {
    payments: [
      { type: 'refund', amount: '5.500', payment_date: '2026-01-17', note: null },
      { type: 'payment', amount: '30.000', payment_date: '2026-01-16', note: 'Cash' },
    ],
  });
});

test('a patient without visits and payments gets empty lists, not an error', async () => {
  const { id } = await createPatient({ file_number: 'EMPTY', full_name: 'New Patient' });

  assert.deepEqual(await runTool('get_patient_visits', { patient_id: id }), { visits: [] });
  assert.deepEqual(await runTool('get_patient_payments', { patient_id: id }), { payments: [] });
});

test('an unknown or deleted patient is an error that the model can read', async () => {
  const deleted = await createPatient({ file_number: 'DELETED', full_name: 'Deleted Patient' });
  const doctor = await loginAs('doctor');
  const response = await request('DELETE', `/api/patients/${deleted.id}`, { cookie: doctor });
  assert.equal(response.status, 204);

  for (const name of PATIENT_TOOLS) {
    for (const patient_id of [999999, deleted.id]) {
      assert.deepEqual(await runTool(name, { patient_id }), { error: 'Patient not found' }, name);
    }
  }
  assert.equal((await runTool('search_patients', { search: 'DELETED' })).total, 0);
});

test('wrong arguments are an error that names the wrong field', async () => {
  for (const name of PATIENT_TOOLS) {
    for (const args of [{}, { patient_id: 'abc' }, { patient_id: -1 }]) {
      const result = await runTool(name, args);

      assert.equal(result.error, 'Invalid arguments', name);
      assert.ok(result.fields.patient_id, name);
    }
  }
});

// --- Preparing ---

const VISIT = { visit_date: '2026-01-20', treatment: 'Cleaning', cost: '25.5' };
const PAYMENT = { type: 'payment', amount: '20', payment_date: '2026-01-20', note: 'Cash' };

test('prepare_visit returns the clean values, with the patient from the database', async () => {
  const result = await runTool('prepare_visit', { patient_id: patient.id, ...VISIT });

  assert.deepEqual(result, {
    saved: false,
    patient: { id: patient.id, full_name: 'أحمد خليل', file_number: 'A-1' },
    visit: { visit_date: '2026-01-20', treatment: 'Cleaning', cost: '25.500' },
  });
});

test('prepare_payment prepares payments and refunds, and the note is optional', async () => {
  const payment = await runTool('prepare_payment', { patient_id: patient.id, ...PAYMENT });
  assert.deepEqual(payment, {
    saved: false,
    patient: { id: patient.id, full_name: 'أحمد خليل', file_number: 'A-1' },
    payment: { type: 'payment', amount: '20.000', payment_date: '2026-01-20', note: 'Cash' },
  });

  const refund = await runTool('prepare_payment', {
    patient_id: patient.id,
    ...PAYMENT,
    type: 'refund',
    note: undefined,
  });
  assert.equal(refund.payment.type, 'refund');
  assert.equal(refund.payment.note, null);
});

test('preparing does not write anything to the database', async () => {
  async function countRows() {
    const result = await pool.query(
      `SELECT (SELECT count(*) FROM visits) AS visits,
              (SELECT count(*) FROM payments) AS payments,
              (SELECT count(*) FROM audit_log) AS audit_log`,
    );
    return result.rows[0];
  }
  const rowsBefore = await countRows();

  await runTool('prepare_visit', { patient_id: patient.id, ...VISIT });
  await runTool('prepare_payment', { patient_id: patient.id, ...PAYMENT });

  assert.deepEqual(await countRows(), rowsBefore);
});

test('the prepare tools refuse the same values as the API, and name the wrong field', async () => {
  const wrongValues = [
    ['prepare_visit', VISIT, { cost: 25.5 }], // a number, not text
    ['prepare_visit', VISIT, { cost: undefined }],
    ['prepare_visit', VISIT, { treatment: ' ' }],
    ['prepare_visit', VISIT, { visit_date: '2999-01-01' }],
    ['prepare_payment', PAYMENT, { amount: '0' }],
    ['prepare_payment', PAYMENT, { amount: '-5' }],
    ['prepare_payment', PAYMENT, { type: 'gift' }],
    ['prepare_payment', PAYMENT, { payment_date: '2999-01-01' }],
  ];

  for (const [name, values, wrong] of wrongValues) {
    const result = await runTool(name, { patient_id: patient.id, ...values, ...wrong });

    const [field] = Object.keys(wrong);
    assert.equal(result.error, 'Invalid arguments', field);
    assert.deepEqual(Object.keys(result.fields), [field]);
  }
});

test('nothing is prepared for an unknown patient', async () => {
  for (const [name, values] of [
    ['prepare_visit', VISIT],
    ['prepare_payment', PAYMENT],
  ]) {
    assert.deepEqual(await runTool(name, { patient_id: 999999, ...values }), {
      error: 'Patient not found',
    });
  }
});

test('missing arguments and an unknown tool are errors too, and nothing is thrown', async () => {
  assert.equal((await runTool('get_patient', undefined)).error, 'Invalid arguments');
  assert.match((await runTool('delete_patient', { patient_id: 1 })).error, /Unknown tool/);
});

test('parameters (for the model) and schema (for us) have the same fields', () => {
  for (const { name, description, parameters, schema } of tools) {
    const fields = Object.keys(schema.shape).sort(); // sorted, because the order is not important
    // A field that accepts undefined may be left out.
    const required = fields.filter((field) => !schema.shape[field].safeParse(undefined).success);

    assert.ok(description, name);
    assert.deepEqual(Object.keys(parameters.properties).sort(), fields, name);
    assert.deepEqual([...parameters.required].sort(), required, name);
  }
});
