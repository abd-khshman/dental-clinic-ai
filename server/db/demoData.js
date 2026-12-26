// Adds 30 fake patients with visits and payments, to try the app. Safe to run more than once.
import { logAudit } from '../src/audit.js';
import { pool, withTransaction } from '../src/db.js';

// The example questions on the assistant page use three of these names:
// وائل جرار, أحمد الطراونة and كريم نصار (client/src/i18n/translations.js).
const NAMES = [
  'هيثم الزعبي',
  'سمر حداد',
  'نادر الخطيب',
  'لينا عبيدات',
  'عمر الرواشدة',
  'دانا قاسم',
  'يزن المومني',
  'رغد الشريف',
  'كريم نصار',
  'سلمى بدران',
  'ماجد العبادي',
  'تالا منصور',
  'رامي سلامة',
  'جنى حمدان',
  'فادي عيسى',
  'أحمد الطراونة',
  'زينة القضاة',
  'محمود صالح',
  'خلود درويش',
  'لؤي النجار',
  'بتول عودة',
  'شادي الفايز',
  'تقى حجازي',
  'مهند عطية',
  'أسيل مصطفى',
  'إياد الحسن',
  'بيان شاهين',
  'حمزة العلي',
  'مها الصمادي',
  'وائل جرار',
];

// The patients take these in turn. Half of them have nothing to note.
const MEDICAL_NOTES = [
  null,
  'حساسية من اللاتكس',
  null,
  'سكري من النوع الثاني، ويتناول ميتفورمين',
  null,
  'حساسية من البنسلين',
  null,
  'ضغط دم مرتفع، ويتناول الأسبرين يومياً',
];

// The patients take these in turn, so the list shows every kind of balance.
const HISTORIES = [
  {
    // Owes 60
    visits: [
      { date: '2026-03-03', treatment: 'فحص وصورة أشعة', cost: '10.000' },
      { date: '2026-06-14', treatment: 'علاج عصب، قناة واحدة', cost: '90.000' },
    ],
    payments: [{ type: 'payment', date: '2026-06-14', amount: '40.000', note: 'نقداً' }],
  },
  {
    // Paid everything
    visits: [{ date: '2026-04-08', treatment: 'تنظيف وتلميع', cost: '25.000' }],
    payments: [{ type: 'payment', date: '2026-04-08', amount: '25.000', note: 'بطاقة' }],
  },
  {
    // A new patient
    visits: [],
    payments: [],
  },
  {
    // Paid 10 too much
    visits: [{ date: '2026-08-05', treatment: 'خلع سن', cost: '20.000' }],
    payments: [{ type: 'payment', date: '2026-08-05', amount: '30.000', note: null }],
  },
  {
    // Owes 25.250
    visits: [{ date: '2026-09-15', treatment: 'حشوة تجميلية', cost: '45.500' }],
    payments: [{ type: 'payment', date: '2026-09-15', amount: '20.250', note: 'دفعة أولى' }],
  },
  {
    // Owes 700, with a refund
    visits: [
      { date: '2026-02-11', treatment: 'فحص وصورة أشعة', cost: '10.000' },
      { date: '2026-07-22', treatment: 'زرعة سنية مع التاج النهائي', cost: '1250.000' },
    ],
    payments: [
      { type: 'payment', date: '2026-07-22', amount: '600.000', note: 'دفعة أولى' },
      { type: 'refund', date: '2026-07-29', amount: '40.000', note: 'إرجاع مبلغ زائد' },
    ],
  },
];

// index 0 -> DEMO-001. The number shows that the patient is fake.
function buildPatient(index) {
  const number = String(index + 1).padStart(3, '0');

  return {
    fileNumber: `DEMO-${number}`,
    fullName: NAMES[index],
    phone: index % 5 === 4 ? null : `0790000${number}`, // every fifth patient has no phone
    medicalNotes: MEDICAL_NOTES[index % MEDICAL_NOTES.length],
    history: HISTORIES[index % HISTORIES.length],
  };
}

async function findSecretaryId() {
  const result = await pool.query(`SELECT id FROM users WHERE role = 'secretary' ORDER BY id LIMIT 1`);
  if (result.rowCount === 0) {
    throw new Error('There is no secretary account. Run "npm run seed" first');
  }
  return result.rows[0].id;
}

// Runs an INSERT that returns the new id, and writes its audit row.
// Returns null if nothing was added.
async function insertWithAudit(client, userId, entity, sql, values) {
  const result = await client.query(sql, values);
  if (result.rowCount === 0) return null;

  const { id } = result.rows[0];
  await logAudit(client, { userId, action: 'create', entity, entityId: id });
  return id;
}

// Returns true if the patient was added, and false if the file number already exists.
async function addPatient(client, userId, patient) {
  const patientId = await insertWithAudit(
    client,
    userId,
    'patient',
    `INSERT INTO patients (file_number, full_name, phone, medical_notes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (file_number) DO NOTHING
     RETURNING id`,
    [patient.fileNumber, patient.fullName, patient.phone, patient.medicalNotes],
  );
  if (!patientId) return false;

  for (const visit of patient.history.visits) {
    await insertWithAudit(
      client,
      userId,
      'visit',
      `INSERT INTO visits (patient_id, visit_date, treatment, cost, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [patientId, visit.date, visit.treatment, visit.cost, userId],
    );
  }

  for (const payment of patient.history.payments) {
    await insertWithAudit(
      client,
      userId,
      'payment',
      `INSERT INTO payments (patient_id, type, amount, payment_date, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [patientId, payment.type, payment.amount, payment.date, payment.note, userId],
    );
  }

  return true;
}

try {
  const secretaryId = await findSecretaryId();
  let addedCount = 0;

  for (let index = 0; index < NAMES.length; index += 1) {
    // One transaction for each patient: saved with all of the visits and payments, or not at all.
    const wasAdded = await withTransaction((client) =>
      addPatient(client, secretaryId, buildPatient(index)),
    );
    if (wasAdded) addedCount += 1;
  }

  console.log(`Added ${addedCount} patients, skipped ${NAMES.length - addedCount}`);
} catch (error) {
  console.error('Demo data failed:', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
