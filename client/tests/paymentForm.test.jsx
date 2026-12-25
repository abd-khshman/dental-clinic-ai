import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { getClinicToday, isRefundTooLarge, isZeroMoney } from '../src/validation.js';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const SECRETARY = {
  id: '2',
  name: 'Test Secretary',
  email: 'secretary@clinic.test',
  role: 'secretary',
};
const PATIENT = {
  id: '9',
  file_number: 'B-20',
  full_name: 'ليلى حسن',
  phone: null,
  medical_notes: null,
};
const PAYMENT = {
  id: '3',
  type: 'payment',
  amount: '80.000',
  payment_date: '2026-03-24',
  note: 'نقداً',
  created_by_name: 'Test Doctor',
};
const SERVER_ERROR = 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.';
const REFUND_WARNING = 'المرجع أكبر مما دفعه المريض. تأكد من المبلغ قبل الحفظ.';

// The answer of GET /api/patients/9/balance. The balance itself is not checked here.
function balanceAnswer(paymentsTotal, refundsTotal = '0.000') {
  return {
    status: 200,
    body: {
      balance: '0.000',
      visits_total: '0.000',
      payments_total: paymentsTotal,
      refunds_total: refundsTotal,
    },
  };
}

function paymentsAnswer(...payments) {
  return { status: 200, body: { payments } };
}

// Opens the page of patient 9, who paid 80 once, and then one of the forms.
// Returns the answers, so a test can change them before saving, and the fake fetch.
async function openForm(buttonName, dialogName, saveAnswers) {
  const answers = {
    'GET /api/auth/me': { status: 200, body: { user: SECRETARY } },
    'GET /api/patients/9': { status: 200, body: { patient: PATIENT } },
    'GET /api/patients/9/balance': balanceAnswer('80.000'),
    'GET /api/patients/9/visits': { status: 200, body: { visits: [] } },
    'GET /api/patients/9/payments': paymentsAnswer(PAYMENT),
    ...saveAnswers,
  };
  const fakeFetch = fakeApi(answers);
  renderApp('/patients/9');
  await userEvent.click(await screen.findByRole('button', { name: buttonName }));
  screen.getByRole('dialog', { name: dialogName });
  return { answers, fakeFetch };
}

// saveAnswer is what POST /api/patients/9/payments gets.
function openAddForm(saveAnswer) {
  return openForm('إضافة دفعة', 'إضافة دفعة', { 'POST /api/patients/9/payments': saveAnswer });
}

// saveAnswer is what PATCH /api/payments/3 gets.
function openEditForm(saveAnswer) {
  return openForm('تعديل دفعة 80.000 د.أ، 24 آذار 2026', 'تعديل الدفعة', {
    'PATCH /api/payments/3': saveAnswer,
  });
}

// The bodies of the POST and PATCH requests that were sent.
function getSentPayments(fakeFetch) {
  return fakeFetch.mock.calls
    .filter(([, options]) => options.body)
    .map(([, options]) => JSON.parse(options.body));
}

// Replaces what is in the input.
async function fill(label, text) {
  await userEvent.clear(screen.getByLabelText(label));
  await userEvent.type(screen.getByLabelText(label), text);
}

function chooseType(name) {
  return userEvent.click(screen.getByRole('radio', { name }));
}

function pressSave() {
  return userEvent.click(screen.getByRole('button', { name: 'حفظ' }));
}

function waitUntilClosed() {
  return waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

// Finds a total of the balance by the label above it.
function getTotal(label) {
  return screen.getByText(label).nextElementSibling.textContent;
}

describe('adding a payment', () => {
  test('starts as a payment of today, and is shown with the new balance after saving', async () => {
    const { answers, fakeFetch } = await openAddForm({ status: 201, body: { payment: {} } });
    expect(screen.getByRole('radio', { name: 'دفعة' }).checked).toBe(true);
    expect(screen.getByLabelText('التاريخ').value).toBe(getClinicToday());
    const newPayment = { ...PAYMENT, id: '4', amount: '25.500', note: 'بطاقة' };
    answers['GET /api/patients/9/payments'] = paymentsAnswer(newPayment, PAYMENT);
    answers['GET /api/patients/9/balance'] = balanceAnswer('105.500');

    await fill('المبلغ (د.أ)', '٢٥٫٥'); // an Arabic keyboard
    await fill('ملاحظة (اختياري)', 'بطاقة');
    await pressSave();

    await screen.findByText('25.500 د.أ');
    screen.getByText('بطاقة');
    expect(getTotal('مجموع الدفعات')).toBe('105.500 د.أ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getSentPayments(fakeFetch)).toEqual([
      { type: 'payment', amount: '25.5', payment_date: getClinicToday(), note: 'بطاقة' },
    ]);
  });

  test('a refund is sent with its type', async () => {
    const { fakeFetch } = await openAddForm({ status: 201, body: { payment: {} } });

    await chooseType('مرجع');
    await fill('المبلغ (د.أ)', '10');
    await fill('التاريخ', '2026-04-02');
    await pressSave();

    await waitUntilClosed();
    expect(getSentPayments(fakeFetch)).toEqual([
      { type: 'refund', amount: '10', payment_date: '2026-04-02', note: '' },
    ]);
  });

  test('empty fields show errors, and nothing is sent', async () => {
    const { fakeFetch } = await openAddForm();
    await userEvent.clear(screen.getByLabelText('التاريخ'));

    await pressSave();

    expect(screen.getAllByText('هذا الحقل مطلوب')).toHaveLength(2);
    // The cursor is in the first wrong field
    expect(document.activeElement).toBe(screen.getByLabelText('المبلغ (د.أ)'));
    expect(getSentPayments(fakeFetch)).toEqual([]);
  });

  test.each([
    ['0', 'اكتب مبلغاً أكبر من صفر'],
    ['25,5', 'اكتب مبلغاً مثل 25 أو 25.500'],
  ])('the amount "%s" shows "%s", and nothing is sent', async (amount, message) => {
    const { fakeFetch } = await openAddForm();
    await fill('المبلغ (د.أ)', amount);

    await pressSave();

    screen.getByText(message);
    expect(getSentPayments(fakeFetch)).toEqual([]);
  });

  test('a future date shows an error, and nothing is sent', async () => {
    const { fakeFetch } = await openAddForm();
    await fill('المبلغ (د.أ)', '25');
    await fill('التاريخ', '2999-01-01');

    await pressSave();

    screen.getByText('اختر تاريخاً من سنة 2000 حتى اليوم');
    expect(getSentPayments(fakeFetch)).toEqual([]);
  });

  test.each([
    [500, SERVER_ERROR],
    [404, 'المريض غير موجود، أو تم حذفه.'], // deleted while the form was open
  ])('a %i shows "%s", and keeps what was typed', async (status, message) => {
    await openAddForm({ status });
    await fill('المبلغ (د.أ)', '25');

    await pressSave();

    await screen.findByText(message);
    expect(screen.getByLabelText('المبلغ (د.أ)').value).toBe('25');
    expect(screen.getByRole('button', { name: 'حفظ' }).disabled).toBe(false);
  });

  test('an expired login goes back to the login page', async () => {
    await openAddForm({ status: 401 });
    await fill('المبلغ (د.أ)', '25');

    await pressSave();

    await screen.findByLabelText('كلمة السر');
  });

  // If the form stayed open, the user could save the same payment twice.
  test('after a save, if the new data does not load, only the page shows an error', async () => {
    const { answers, fakeFetch } = await openAddForm({ status: 201, body: { payment: {} } });
    answers['GET /api/patients/9/payments'] = { status: 500 };
    await fill('المبلغ (د.أ)', '25');

    await pressSave();

    await screen.findByText(SERVER_ERROR);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getSentPayments(fakeFetch)).toHaveLength(1);
  });
});

describe('editing a payment', () => {
  test('starts with the saved data, and sends only the changed field', async () => {
    const { answers, fakeFetch } = await openEditForm({ status: 200, body: { payment: {} } });
    expect(screen.getByRole('radio', { name: 'دفعة' }).checked).toBe(true);
    expect(screen.getByLabelText('المبلغ (د.أ)').value).toBe('80.000');
    expect(screen.getByLabelText('التاريخ').value).toBe('2026-03-24');
    expect(screen.getByLabelText('ملاحظة (اختياري)').value).toBe('نقداً');
    answers['GET /api/patients/9/payments'] = paymentsAnswer({ ...PAYMENT, type: 'refund' });
    answers['GET /api/patients/9/balance'] = balanceAnswer('0.000', '80.000');

    await chooseType('مرجع');
    await pressSave();

    await screen.findByRole('button', { name: 'تعديل مرجع 80.000 د.أ، 24 آذار 2026' });
    expect(getTotal('مجموع المرجع')).toBe('80.000 د.أ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getSentPayments(fakeFetch)).toEqual([{ type: 'refund' }]);
  });

  test('the note can be cleared', async () => {
    const { fakeFetch } = await openEditForm({ status: 200, body: { payment: {} } });

    await userEvent.clear(screen.getByLabelText('ملاحظة (اختياري)'));
    await pressSave();

    await waitUntilClosed();
    expect(getSentPayments(fakeFetch)).toEqual([{ note: '' }]);
  });

  test('without a change, the form closes and nothing is sent', async () => {
    const { fakeFetch } = await openEditForm();

    await pressSave();

    await waitUntilClosed();
    expect(getSentPayments(fakeFetch)).toEqual([]);
  });

  test('a payment deleted by someone else shows a message', async () => {
    await openEditForm({ status: 404 });
    await fill('المبلغ (د.أ)', '25');

    await pressSave();

    await screen.findByText('الدفعة غير موجودة، أو تم حذفها.');
  });
});

describe('the warning for a large refund', () => {
  test('appears only for a refund above what was paid, and saving still works', async () => {
    const { fakeFetch } = await openAddForm({ status: 201, body: { payment: {} } });
    await fill('المبلغ (د.أ)', '80.001');
    expect(screen.queryByText(REFUND_WARNING)).toBeNull(); // still a payment

    await chooseType('مرجع');
    screen.getByText(REFUND_WARNING);

    await fill('المبلغ (د.أ)', '80');
    expect(screen.queryByText(REFUND_WARNING)).toBeNull(); // exactly what was paid

    await fill('المبلغ (د.أ)', '500');
    screen.getByText(REFUND_WARNING);
    await pressSave();

    await waitUntilClosed();
    expect(getSentPayments(fakeFetch)[0].amount).toBe('500');
  });

  // Paid 80, and 5 was given back, so 75 is left.
  const TOTALS = { payments_total: '80.000', refunds_total: '5.000' };

  test.each([
    ['75', undefined, false],
    ['75.001', undefined, true],
    // Editing the refund of 5: without it, 80 is left.
    ['80', { type: 'refund', amount: '5.000' }, false],
    ['80.001', { type: 'refund', amount: '5.000' }, true],
    // Turning a payment of 30 into a refund: without it, 45 is left.
    ['45', { type: 'payment', amount: '30.000' }, false],
    ['45.001', { type: 'payment', amount: '30.000' }, true],
  ])('a refund of %s, with the old payment %o: %s', (amount, oldPayment, expected) => {
    expect(isRefundTooLarge(amount, TOTALS, oldPayment)).toBe(expected);
  });

  // With floating-point numbers, 0.1 + 0.2 is not 0.3.
  test('small amounts are compared exactly', () => {
    const totals = { payments_total: '0.300', refunds_total: '0.100' };
    expect(isRefundTooLarge('0.2', totals)).toBe(false);
  });
});

test.each([
  ['0', true],
  ['0.000', true],
  ['٠', true],
  ['0.001', false],
  ['١٠', false],
])('is "%s" zero? %s', (money, expected) => {
  expect(isZeroMoney(money)).toBe(expected);
});
