import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const DOCTOR = { id: '1', name: 'Test Doctor', email: 'doctor@clinic.test', role: 'doctor' };
const SERVER_ERROR = 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.';
const NOT_FOUND = 'المريض غير موجود، أو تم حذفه.';

// The answer of GET /api/patients/5. A test changes only what it checks.
function patientAnswer(fields = {}) {
  const patient = {
    id: '5',
    file_number: 'A-105',
    full_name: 'سارة خالد',
    phone: '0791234567',
    medical_notes: 'حساسية من البنسلين',
    ...fields,
  };
  return { status: 200, body: { patient } };
}

// The answer of GET /api/patients/5/balance.
function balanceAnswer(fields = {}) {
  const totals = {
    balance: '25.500',
    visits_total: '100.000',
    payments_total: '80.000',
    refunds_total: '5.500',
    ...fields,
  };
  return { status: 200, body: totals };
}

// The answer of GET /api/patients/5/visits. The API returns the newest visit first.
function visitsAnswer(...visits) {
  return { status: 200, body: { visits } };
}

function buildVisit(fields = {}) {
  return {
    id: '1',
    visit_date: '2026-03-24',
    treatment: 'حشوة',
    cost: '40.000',
    created_by_name: 'Test Secretary',
    ...fields,
  };
}

// The answer of GET /api/patients/5/payments. The API returns the newest payment first.
function paymentsAnswer(...payments) {
  return { status: 200, body: { payments } };
}

function buildPayment(fields = {}) {
  return {
    id: '1',
    type: 'payment',
    amount: '60.000',
    payment_date: '2026-01-15',
    note: 'نقداً',
    created_by_name: 'Test Secretary',
    ...fields,
  };
}

// Opens the page of patient 5. A test gives only the answers it checks.
// Returns the answers, so a test can change one before the next request.
function openPatientPage({
  patient = patientAnswer(),
  balance = balanceAnswer(),
  visits = visitsAnswer(),
  payments = paymentsAnswer(),
} = {}) {
  const answers = {
    'GET /api/auth/me': { status: 200, body: { user: DOCTOR } },
    'GET /api/patients/5': patient,
    'GET /api/patients/5/balance': balance,
    'GET /api/patients/5/visits': visits,
    'GET /api/patients/5/payments': payments,
  };
  fakeApi(answers);
  renderApp('/patients/5');
  return answers;
}

function findName() {
  return screen.findByRole('heading', { name: 'سارة خالد', level: 1 });
}

// What is written beside a title, on the lines above the table of visits.
function getSheetField(title) {
  return screen.getByText(title).nextElementSibling.textContent;
}

describe('patient details', () => {
  test('shows the name, file number, phone and medical notes', async () => {
    openPatientPage();

    await findName();
    // The number and phone are at the top of the page and on the sheet of visits. The notes are only on the sheet.
    expect(screen.getAllByText('A-105')).toHaveLength(2);
    expect(screen.getAllByText('0791234567')).toHaveLength(2);
    expect(screen.getAllByText('حساسية من البنسلين')).toHaveLength(1);
    expect(getSheetField('رقم الملف')).toBe('A-105');
    expect(getSheetField('اسم المريض')).toBe('سارة خالد');
    expect(getSheetField('رقم الهاتف')).toBe('0791234567');
    expect(getSheetField('الحالة الصحية')).toBe('حساسية من البنسلين');
  });

  test('a patient without a phone and medical notes still has a page', async () => {
    openPatientPage({ patient: patientAnswer({ phone: null, medical_notes: null }) });

    await findName();
    expect(getSheetField('رقم الهاتف')).toBe('لا يوجد');
    expect(getSheetField('الحالة الصحية')).toBe('لا يوجد');
  });

  test('the loading message disappears when the patient arrives', async () => {
    let sendAnswer;
    openPatientPage({
      patient: new Promise((resolve) => {
        sendAnswer = resolve;
      }),
    });
    await screen.findByText('جارٍ التحميل');

    sendAnswer(patientAnswer());

    await findName();
    expect(screen.queryByText('جارٍ التحميل')).toBeNull();
  });

  test('without a search before it, "back" opens the start of the list', async () => {
    openPatientPage();
    await findName();

    await userEvent.click(screen.getByRole('link', { name: 'رجوع إلى المرضى' }));

    await screen.findByRole('heading', { name: 'المرضى' });
  });
});

describe('patient balance', () => {
  // Finds an amount by the label above it.
  function getTotal(label) {
    return screen.getByText(label).nextElementSibling.textContent;
  }

  test('shows the balance, and the totals it comes from', async () => {
    openPatientPage();

    await findName();
    screen.getByText('25.500 د.أ');
    expect(getTotal('مجموع الزيارات')).toBe('100.000 د.أ');
    expect(getTotal('مجموع الدفعات')).toBe('80.000 د.أ');
    expect(getTotal('مجموع المرجع')).toBe('5.500 د.أ');
  });

  test.each([
    ['25.500', '25.500 د.أ', 'مستحق'],
    ['-10.000', '10.000 د.أ', 'رصيد للمريض'], // no minus sign, because the status explains it
    ['0.000', '0.000 د.أ', 'مسدّد'],
  ])('balance %s is shown as %s, %s', async (balance, amount, status) => {
    openPatientPage({ balance: balanceAnswer({ balance }) });

    await findName();
    screen.getByText(amount);
    screen.getByText(status);
  });

  test('if only the balance fails, the page shows the error and a retry button', async () => {
    const answers = openPatientPage({ balance: { status: 500 } });
    await screen.findByText(SERVER_ERROR);
    expect(screen.queryByRole('heading', { name: 'سارة خالد' })).toBeNull();

    answers['GET /api/patients/5/balance'] = balanceAnswer();
    await userEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));

    await findName();
    screen.getByText('25.500 د.أ');
  });
});

describe('visits', () => {
  test('shows the date, treatment, cost and who added the visit', async () => {
    openPatientPage({ visits: visitsAnswer(buildVisit()) });

    await findName();
    screen.getByText('24.3.2026');
    screen.getByText('حشوة');
    screen.getByText('40.000 د.أ');
    screen.getByText('أضافها: Test Secretary');
  });

  test('the oldest visit is first', async () => {
    openPatientPage({
      visits: visitsAnswer(
        buildVisit({ id: '3', visit_date: '2026-03-24' }),
        buildVisit({ id: '2', visit_date: '2026-02-10' }),
        buildVisit({ id: '1', visit_date: '2026-01-05' }),
      ),
    });

    await findName();
    const dates = screen.getAllByText(/^\d+\.\d+\.2026$/).map((cell) => cell.textContent);
    expect(dates).toEqual(['5.1.2026', '10.2.2026', '24.3.2026']);
  });

  test('each line of the treatment has its own line on the sheet', async () => {
    openPatientPage({ visits: visitsAnswer(buildVisit({ treatment: 'خلع\nتنظيف\nصورة أشعة' })) });

    await findName();
    const rows = ['خلع', 'تنظيف', 'صورة أشعة'].map((line) => screen.getByText(line).closest('tr'));
    expect(new Set(rows).size).toBe(3); // three different rows
    expect(screen.getAllByText('24.3.2026')).toHaveLength(1); // the date is not repeated
  });

  test('a free visit shows its zero cost', async () => {
    openPatientPage({ visits: visitsAnswer(buildVisit({ cost: '0.000' })) });

    await findName();
    const row = screen.getByText('حشوة').closest('tr');
    expect(row.textContent).toContain('0.000 د.أ');
  });

  test('a patient without visits gets a message', async () => {
    openPatientPage();

    await screen.findByText('لا توجد زيارات مسجلة');
  });
});

describe('payments', () => {
  // The receipts on the page, from top to bottom.
  async function findReceipts() {
    const title = await screen.findByRole('heading', { name: 'الدفعات' });
    return within(title.closest('section')).getAllByRole('listitem');
  }

  test('shows the amount, type, date, note and who added the payment', async () => {
    openPatientPage({ payments: paymentsAnswer(buildPayment()) });

    const [receipt] = await findReceipts();
    within(receipt).getByText('60.000 د.أ');
    within(receipt).getByText('دفعة');
    within(receipt).getByText('15 كانون الثاني 2026');
    within(receipt).getByText('نقداً');
    within(receipt).getByText('أضافها: Test Secretary');
  });

  test('a refund is marked as a refund, and the newest is first', async () => {
    openPatientPage({
      payments: paymentsAnswer(
        buildPayment({ id: '2', type: 'refund', amount: '5.000', payment_date: '2026-02-01' }),
        buildPayment({ id: '1' }),
      ),
    });

    const [first, second] = await findReceipts();
    within(first).getByText('مرجع');
    within(first).getByText('5.000 د.أ'); // no minus sign, because the badge explains it
    within(second).getByText('دفعة');
  });

  test('a payment without a note is still shown', async () => {
    openPatientPage({ payments: paymentsAnswer(buildPayment({ note: null })) });

    const [receipt] = await findReceipts();
    within(receipt).getByText('60.000 د.أ');
  });

  test('a patient without payments gets a message', async () => {
    openPatientPage();

    await screen.findByText('لا توجد دفعات مسجلة');
  });
});

describe('patient page errors', () => {
  // 404 = unknown or deleted. 400 = the id is not a number.
  test.each([404, 400])('a %i says that the patient does not exist', async (status) => {
    openPatientPage({ patient: { status } });

    await screen.findByText(NOT_FOUND);
    expect(screen.queryByRole('button', { name: 'إعادة المحاولة' })).toBeNull();
  });

  test.each(['offline', { status: 500 }])('after %o the user can try again', async (failure) => {
    const answers = openPatientPage({ patient: failure });
    await screen.findByText(SERVER_ERROR);

    answers['GET /api/patients/5'] = patientAnswer();
    await userEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));

    await findName();
    expect(screen.queryByText(SERVER_ERROR)).toBeNull();
  });

  test('an expired login goes back to the login page', async () => {
    openPatientPage({ patient: { status: 401 } });

    await screen.findByLabelText('كلمة السر');
  });
});
