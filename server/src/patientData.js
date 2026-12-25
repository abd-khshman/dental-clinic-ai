// The queries that read patients, balances, visits and payments.
// They know nothing about HTTP, so both the routes and the AI agent can use them.
// null = the patient does not exist or is deleted.

import { pool } from './db.js';

const PAGE_SIZE = 24; // fills whole rows of 2 or 3 cards

// translate() swaps characters one by one: أ إ آ -> ا, ة -> ه, ى -> ي, and ٠-٩ -> 0-9.
// It is used on both the saved value and the search text, so "احمد" also finds "أحمد",
// and "٠٧٩" also finds "079".
function normalized(sqlValue) {
  return `translate(${sqlValue}, 'أإآةى٠١٢٣٤٥٦٧٨٩', 'اااهي0123456789')`;
}

// $1 is the search text.
const SEARCH_CONDITION = `
  deleted_at IS NULL
  AND (
    ${normalized('full_name')} ILIKE ${normalized('$1')}
    OR ${normalized('file_number')} ILIKE ${normalized('$1')}
    OR ${normalized('phone')} ILIKE ${normalized('$1')}
  )`;

// The SQL for one patient's balance and its totals. patientId is '$1' or a column name.
// The inner SELECT computes the three totals, and the outer one computes the balance from them.
// SUM of no rows is NULL, so COALESCE turns it into 0.000 (a plain 0 would be returned as "0").
function balanceQuery(patientId) {
  return `
    SELECT visits_total - payments_total + refunds_total AS balance,
           visits_total, payments_total, refunds_total
    FROM (
      SELECT
        (SELECT COALESCE(SUM(cost), 0.000) FROM visits
         WHERE patient_id = ${patientId} AND deleted_at IS NULL) AS visits_total,
        (SELECT COALESCE(SUM(amount), 0.000) FROM payments
         WHERE patient_id = ${patientId} AND deleted_at IS NULL AND type = 'payment') AS payments_total,
        (SELECT COALESCE(SUM(amount), 0.000) FROM payments
         WHERE patient_id = ${patientId} AND deleted_at IS NULL AND type = 'refund') AS refunds_total
    ) AS totals`;
}

// One page of the patients whose name, file number or phone contains the search text, newest first.
export async function searchPatients({ search, page }) {
  // % and _ are wildcards in ILIKE. The backslash makes them normal characters.
  const escapedSearch = search.replace(/[\\%_]/g, '\\$&');
  const pattern = `%${escapedSearch}%`; // % on both sides = "contains"

  const countResult = await pool.query(
    `SELECT count(*)::int AS total FROM patients WHERE ${SEARCH_CONDITION}`,
    [pattern],
  );

  // LATERAL lets the inner query use the current patient (patients.id), like running it once for
  // each patient. LEFT JOIN keeps the patients who have no visits.
  const patientsResult = await pool.query(
    `SELECT patients.id, file_number, full_name, phone, patients.created_at,
            last_visit.visit_date AS last_visit_date,
            last_visit.treatment AS last_treatment,
            money.balance
     FROM patients
     LEFT JOIN LATERAL (
       SELECT visit_date, treatment FROM visits
       WHERE patient_id = patients.id AND deleted_at IS NULL
       ORDER BY visit_date DESC, id DESC
       LIMIT 1
     ) AS last_visit ON true
     LEFT JOIN LATERAL (${balanceQuery('patients.id')}) AS money ON true
     WHERE ${SEARCH_CONDITION}
     ORDER BY patients.id DESC
     LIMIT $2 OFFSET $3`,
    [pattern, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );

  return {
    patients: patientsResult.rows,
    total: countResult.rows[0].total,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getPatient(id) {
  const result = await pool.query(
    `SELECT id, file_number, full_name, phone, medical_notes, created_at, updated_at
     FROM patients
     WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  );

  return result.rows[0] ?? null;
}

// Used by the functions below, because totals of zero or an empty list cannot tell us
// whether the patient has no visits and payments or does not exist.
async function patientExists(id) {
  const result = await pool.query('SELECT id FROM patients WHERE id = $1 AND deleted_at IS NULL', [
    id,
  ]);
  return result.rowCount > 0;
}

// The balance is computed on every request and never stored.
export async function getPatientBalance(id) {
  if (!(await patientExists(id))) return null;

  const result = await pool.query(balanceQuery('$1'), [id]);
  return result.rows[0];
}

// Newest first. On the same day, the visit added last comes first.
export async function getPatientVisits(id) {
  if (!(await patientExists(id))) return null;

  const result = await pool.query(
    `SELECT visits.id, visits.patient_id, visits.visit_date, visits.treatment, visits.cost,
            visits.created_by, users.name AS created_by_name,
            visits.created_at, visits.updated_at
     FROM visits
     JOIN users ON users.id = visits.created_by
     WHERE visits.patient_id = $1 AND visits.deleted_at IS NULL
     ORDER BY visits.visit_date DESC, visits.id DESC`,
    [id],
  );
  return result.rows;
}

// Payments and refunds together, newest first. On the same day, the one added last comes first.
export async function getPatientPayments(id) {
  if (!(await patientExists(id))) return null;

  const result = await pool.query(
    `SELECT payments.id, payments.patient_id, payments.type, payments.amount,
            payments.payment_date, payments.note,
            payments.created_by, users.name AS created_by_name,
            payments.created_at, payments.updated_at
     FROM payments
     JOIN users ON users.id = payments.created_by
     WHERE payments.patient_id = $1 AND payments.deleted_at IS NULL
     ORDER BY payments.payment_date DESC, payments.id DESC`,
    [id],
  );
  return result.rows;
}
