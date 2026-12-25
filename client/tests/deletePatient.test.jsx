import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router';
import { describe, expect, test } from 'vitest';
import { App } from '../src/App.jsx';
import { fakeApi } from './helpers.js';

const DOCTOR = { id: '1', name: 'Test Doctor', email: 'doctor@clinic.test', role: 'doctor' };
const LAYLA = {
  id: '9',
  file_number: 'B-20',
  full_name: 'ليلى حسن',
  phone: null,
  last_visit_date: null,
  last_treatment: null,
  balance: '0.000',
};
const OMAR = { ...LAYLA, id: '7', file_number: 'B-7', full_name: 'عمر قاسم' };
const ZERO = '0.000';

function listAnswer(...patients) {
  return { status: 200, body: { patients, total: patients.length, page: 1, pageSize: 24 } };
}

// The tests have no browser window, so this button does what the back button does.
function BackButton() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>back</button>;
}

// Searches for "B-", and opens the page of ليلى from the results.
// deleteAnswer is what DELETE /api/patients/9 gets.
// Returns the answers, so a test can change them before deleting, and the fake fetch.
async function openPatientFromSearch(deleteAnswer, user = DOCTOR) {
  const answers = {
    'GET /api/auth/me': { status: 200, body: { user } },
    'GET /api/patients?search=B-': listAnswer(LAYLA, OMAR),
    'GET /api/patients/9': { status: 200, body: { patient: { ...LAYLA, medical_notes: null } } },
    'GET /api/patients/9/balance': {
      status: 200,
      body: { balance: ZERO, visits_total: ZERO, payments_total: ZERO, refunds_total: ZERO },
    },
    'GET /api/patients/9/visits': { status: 200, body: { visits: [] } },
    'GET /api/patients/9/payments': { status: 200, body: { payments: [] } },
    'DELETE /api/patients/9': deleteAnswer,
  };
  const fakeFetch = fakeApi(answers);
  render(
    <MemoryRouter initialEntries={['/patients?search=B-']}>
      <App />
      <BackButton />
    </MemoryRouter>,
  );
  await userEvent.click(await screen.findByRole('link', { name: /ليلى حسن/ }));
  await screen.findByRole('heading', { name: 'ليلى حسن', level: 1 });
  return { answers, fakeFetch };
}

function press(name) {
  return userEvent.click(screen.getByRole('button', { name }));
}

// How many times this request was sent.
function countRequests(fakeFetch, method, url) {
  return fakeFetch.mock.calls.filter(
    ([sentUrl, options]) => sentUrl === url && options.method === method,
  ).length;
}

describe('deleting a patient', () => {
  // 404 = someone else has already deleted the patient. The result is the same.
  test.each([204, 404])('after a %i, the same search opens without the patient', async (status) => {
    const { answers, fakeFetch } = await openPatientFromSearch({ status });
    answers['GET /api/patients?search=B-'] = listAnswer(OMAR);

    await press('حذف المريض');
    const dialog = screen.getByRole('dialog', { name: 'حذف المريض؟' });
    within(dialog).getByText(/ملف ليلى حسن \(رقم B-20\)/);
    expect(countRequests(fakeFetch, 'DELETE', '/api/patients/9')).toBe(0);
    await press('حذف');

    await screen.findByText('عمر قاسم');
    expect(screen.getByRole('searchbox').value).toBe('B-');
    expect(screen.queryByText('ليلى حسن')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(countRequests(fakeFetch, 'DELETE', '/api/patients/9')).toBe(1);
  });

  test('the back button does not return to the deleted patient', async () => {
    const { answers, fakeFetch } = await openPatientFromSearch({ status: 204 });
    answers['GET /api/patients?search=B-'] = listAnswer(OMAR);
    await press('حذف المريض');
    await press('حذف');
    await screen.findByText('عمر قاسم');

    await press('back');

    await screen.findByText('عمر قاسم');
    expect(countRequests(fakeFetch, 'GET', '/api/patients/9')).toBe(1); // only the first time
  });

  test('cancel closes the message, and nothing is deleted', async () => {
    const { fakeFetch } = await openPatientFromSearch();

    await press('حذف المريض');
    await press('إلغاء');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    screen.getByRole('heading', { name: 'ليلى حسن', level: 1 });
    expect(countRequests(fakeFetch, 'DELETE', '/api/patients/9')).toBe(0);
  });

  test('a server error keeps the patient page and the message open', async () => {
    await openPatientFromSearch({ status: 500 });

    await press('حذف المريض');
    await press('حذف');

    await screen.findByText('تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.');
    screen.getByRole('dialog', { name: 'حذف المريض؟' });
    screen.getByRole('heading', { name: 'ليلى حسن', level: 1 });
  });

  test('a secretary does not see the button', async () => {
    await openPatientFromSearch(undefined, { ...DOCTOR, role: 'secretary' });

    screen.getByRole('button', { name: 'تعديل البيانات' });
    expect(screen.queryByRole('button', { name: 'حذف المريض' })).toBeNull();
  });
});
