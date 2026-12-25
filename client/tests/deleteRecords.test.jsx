import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const DOCTOR = { id: '1', name: 'Test Doctor', email: 'doctor@clinic.test', role: 'doctor' };
const PATIENT = {
  id: '9',
  file_number: 'B-20',
  full_name: 'ليلى حسن',
  phone: null,
  medical_notes: null,
};
const VISIT = {
  id: '3',
  visit_date: '2026-03-24',
  treatment: 'حشوة',
  cost: '40.000',
  created_by_name: 'Test Doctor',
};
const PAYMENT = {
  id: '4',
  type: 'payment',
  amount: '30.000',
  payment_date: '2026-03-24',
  note: null,
  created_by_name: 'Test Doctor',
};
const REFUND = { ...PAYMENT, id: '5', type: 'refund', amount: '10.000' };

const DELETE_VISIT = 'حذف زيارة 24.3.2026';
const DELETE_PAYMENT = 'حذف دفعة 30.000 د.أ، 24 آذار 2026';
const DELETE_REFUND = 'حذف مرجع 10.000 د.أ، 24 آذار 2026';

function balanceAnswer(balance) {
  const zero = '0.000';
  return {
    status: 200,
    body: { balance, visits_total: zero, payments_total: zero, refunds_total: zero },
  };
}

// Opens the page of patient 9, who has a visit, a payment and a refund.
// Returns the answers, so a test can change them before deleting, and the fake fetch.
async function openPage(deleteAnswers = {}, user = DOCTOR) {
  const answers = {
    'GET /api/auth/me': { status: 200, body: { user } },
    'GET /api/patients/9': { status: 200, body: { patient: PATIENT } },
    'GET /api/patients/9/balance': balanceAnswer('20.000'),
    'GET /api/patients/9/visits': { status: 200, body: { visits: [VISIT] } },
    'GET /api/patients/9/payments': { status: 200, body: { payments: [REFUND, PAYMENT] } },
    ...deleteAnswers,
  };
  const fakeFetch = fakeApi(answers);
  renderApp('/patients/9');
  await screen.findByRole('heading', { name: 'ليلى حسن', level: 1 });
  return { answers, fakeFetch };
}

function press(name) {
  return userEvent.click(screen.getByRole('button', { name }));
}

// The DELETE requests that were sent.
function getDeletedUrls(fakeFetch) {
  return fakeFetch.mock.calls
    .filter(([, options]) => options.method === 'DELETE')
    .map(([url]) => url);
}

function waitUntilClosed() {
  return waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('deleting a visit', () => {
  test('asks first, then deletes it and shows the new balance', async () => {
    const { answers, fakeFetch } = await openPage({ 'DELETE /api/visits/3': { status: 204 } });
    answers['GET /api/patients/9/visits'] = { status: 200, body: { visits: [] } };
    answers['GET /api/patients/9/balance'] = balanceAnswer('-20.000');

    await press(DELETE_VISIT);
    const dialog = screen.getByRole('dialog', { name: 'حذف الزيارة؟' });
    within(dialog).getByText(/زيارة 24\.3\.2026 بقيمة 40\.000 د\.أ/);
    expect(getDeletedUrls(fakeFetch)).toEqual([]); // nothing is sent before the answer

    await press('حذف');

    await screen.findByText('لا توجد زيارات مسجلة');
    screen.getByText('رصيد للمريض'); // the new balance is negative
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getDeletedUrls(fakeFetch)).toEqual(['/api/visits/3']);
  });

  test('cancel closes the message, and nothing is deleted', async () => {
    const { fakeFetch } = await openPage();

    await press(DELETE_VISIT);
    await press('إلغاء');

    await waitUntilClosed();
    screen.getByText('حشوة');
    expect(getDeletedUrls(fakeFetch)).toEqual([]);
  });

  // The result is what the doctor wanted, so it is not an error.
  test('a visit already deleted by someone else disappears', async () => {
    const { answers } = await openPage({ 'DELETE /api/visits/3': { status: 404 } });
    answers['GET /api/patients/9/visits'] = { status: 200, body: { visits: [] } };

    await press(DELETE_VISIT);
    await press('حذف');

    await screen.findByText('لا توجد زيارات مسجلة');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test.each([
    [500, 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.'],
    [403, 'ليس لديك صلاحية للحذف.'], // a secretary logged in from another tab
  ])('a %i shows "%s", and the user can try again', async (status, message) => {
    const { answers, fakeFetch } = await openPage({ 'DELETE /api/visits/3': { status } });

    await press(DELETE_VISIT);
    await press('حذف');
    await screen.findByText(message);
    screen.getByText('حشوة');

    answers['DELETE /api/visits/3'] = { status: 204 };
    await press('حذف');

    await waitUntilClosed();
    expect(getDeletedUrls(fakeFetch)).toHaveLength(2);
  });

  test('an expired login goes back to the login page', async () => {
    await openPage({ 'DELETE /api/visits/3': { status: 401 } });

    await press(DELETE_VISIT);
    await press('حذف');

    await screen.findByLabelText('كلمة السر');
  });
});

describe('deleting a payment or refund', () => {
  test.each([
    ['payment', DELETE_PAYMENT, 'حذف الدفعة؟', /دفعة 24 آذار 2026 بقيمة 30\.000 د\.أ/, 4, REFUND],
    ['refund', DELETE_REFUND, 'حذف المرجع؟', /مرجع 24 آذار 2026 بقيمة 10\.000 د\.أ/, 5, PAYMENT],
  ])('deletes the %s, and keeps the other', async (type, button, title, text, id, other) => {
    const { answers, fakeFetch } = await openPage({
      [`DELETE /api/payments/${id}`]: { status: 204 },
    });
    answers['GET /api/patients/9/payments'] = { status: 200, body: { payments: [other] } };
    answers['GET /api/patients/9/balance'] = balanceAnswer('77.000');

    await press(button);
    within(screen.getByRole('dialog', { name: title })).getByText(text);
    await press('حذف');

    await screen.findByText('77.000 د.أ');
    expect(screen.queryByRole('button', { name: button })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getDeletedUrls(fakeFetch)).toEqual([`/api/payments/${id}`]);
  });
});

test('a secretary sees no delete buttons, but can still edit', async () => {
  await openPage({}, { ...DOCTOR, role: 'secretary' });

  expect(screen.queryByRole('button', { name: /حذف/ })).toBeNull();
  expect(screen.getAllByRole('button', { name: /^تعديل (زيارة|دفعة|مرجع)/ })).toHaveLength(3);
});
