import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { isValidPhone } from '../src/validation.js';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const DOCTOR = { id: '1', name: 'Test Doctor', email: 'doctor@clinic.test', role: 'doctor' };
const SAVED_PATIENT = {
  id: '9',
  file_number: 'B-20',
  full_name: 'ليلى حسن',
  phone: '0791234567',
  medical_notes: null,
};

// The answers that the page of patient 9 needs.
const ZERO = '0.000';
const PATIENT_PAGE_ANSWERS = {
  'GET /api/auth/me': { status: 200, body: { user: DOCTOR } },
  'GET /api/patients/9': { status: 200, body: { patient: SAVED_PATIENT } },
  'GET /api/patients/9/balance': {
    status: 200,
    body: { balance: ZERO, visits_total: ZERO, payments_total: ZERO, refunds_total: ZERO },
  },
  'GET /api/patients/9/visits': { status: 200, body: { visits: [] } },
  'GET /api/patients/9/payments': { status: 200, body: { payments: [] } },
};

// Opens the patients page, and then the form. saveAnswer is what POST /api/patients gets.
// Returns the fake fetch, so a test can check what was sent.
async function openAddForm(saveAnswer) {
  const fakeFetch = fakeApi({ ...PATIENT_PAGE_ANSWERS, 'POST /api/patients': saveAnswer });
  renderApp('/patients');
  await userEvent.click(await screen.findByRole('button', { name: 'إضافة مريض' }));
  screen.getByRole('dialog', { name: 'إضافة مريض' });
  return fakeFetch;
}

// Opens the page of patient 9, and then the form. saveAnswer is what PATCH /api/patients/9 gets.
async function openEditForm(saveAnswer) {
  const fakeFetch = fakeApi({ ...PATIENT_PAGE_ANSWERS, 'PATCH /api/patients/9': saveAnswer });
  renderApp('/patients/9');
  await userEvent.click(await screen.findByRole('button', { name: 'تعديل البيانات' }));
  screen.getByRole('dialog', { name: 'تعديل بيانات المريض' });
  return fakeFetch;
}

// The bodies of the POST and PATCH requests that were sent.
function getSentPatients(fakeFetch) {
  return fakeFetch.mock.calls
    .filter(([, options]) => options.body)
    .map(([, options]) => JSON.parse(options.body));
}

function waitUntilClosed() {
  return waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

function pressSave() {
  return userEvent.click(screen.getByRole('button', { name: 'حفظ' }));
}

async function fillAndSave() {
  await userEvent.type(screen.getByLabelText('رقم الملف'), 'B-20');
  await userEvent.type(screen.getByLabelText('الاسم'), 'ليلى حسن');
  await pressSave();
}

describe('adding a patient', () => {
  test('saves the patient, and opens the new page', async () => {
    const fakeFetch = await openAddForm({ status: 201, body: { patient: SAVED_PATIENT } });

    await fillAndSave();

    await screen.findByRole('heading', { name: 'ليلى حسن', level: 1 });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getSentPatients(fakeFetch)).toEqual([
      { file_number: 'B-20', full_name: 'ليلى حسن', phone: '', medical_notes: '' },
    ]);
  });

  test('empty required fields and a wrong phone show errors, and nothing is sent', async () => {
    const fakeFetch = await openAddForm();
    await userEvent.type(screen.getByLabelText('الاسم'), '   '); // only spaces
    await userEvent.type(screen.getByLabelText('الهاتف (اختياري)'), '123');

    await pressSave();

    expect(screen.getAllByText('هذا الحقل مطلوب')).toHaveLength(2);
    screen.getByText('اكتب رقماً من 10 خانات يبدأ بـ 07');
    expect(document.activeElement).toBe(screen.getByLabelText('رقم الملف')); // the first wrong one
    expect(getSentPatients(fakeFetch)).toEqual([]);
  });

  test('a used file number shows a message, and keeps what was typed', async () => {
    await openAddForm({ status: 409 });

    await fillAndSave();

    await screen.findByText('رقم الملف مستخدم، وقد يكون لمريض محذوف. اختر رقماً آخر');
    expect(document.activeElement).toBe(screen.getByLabelText('رقم الملف'));
    expect(screen.getByLabelText('الاسم').value).toBe('ليلى حسن');
  });

  test('a server error shows a message, and the user can save again', async () => {
    await openAddForm({ status: 500 });

    await fillAndSave();

    await screen.findByText('تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.');
    expect(screen.getByLabelText('الاسم').value).toBe('ليلى حسن');
    expect(screen.getByRole('button', { name: 'حفظ' }).disabled).toBe(false);
  });

  test('an expired login goes back to the login page', async () => {
    await openAddForm({ status: 401 });

    await fillAndSave();

    await screen.findByLabelText('كلمة السر');
  });

  test('cancel closes the form, and nothing is sent', async () => {
    const fakeFetch = await openAddForm();

    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));

    await waitUntilClosed();
    expect(getSentPatients(fakeFetch)).toEqual([]);
  });
});

describe('editing a patient', () => {
  test('starts with the saved data, and sends only the changed field', async () => {
    const edited = { ...SAVED_PATIENT, medical_notes: 'حساسية من البنسلين' };
    const fakeFetch = await openEditForm({ status: 200, body: { patient: edited } });
    expect(screen.getByLabelText('رقم الملف').value).toBe('B-20');
    expect(screen.getByLabelText('الاسم').value).toBe('ليلى حسن');
    expect(screen.getByLabelText('الهاتف (اختياري)').value).toBe('0791234567');
    const notesInput = screen.getByLabelText('الملاحظات الطبية (اختياري)');
    expect(notesInput.value).toBe(''); // null in the API

    await userEvent.type(notesInput, 'حساسية من البنسلين');
    await pressSave();

    await waitUntilClosed();
    // The page shows the new data, at the top and on the sheet of visits.
    expect(screen.getAllByText('حساسية من البنسلين')).toHaveLength(2);
    expect(getSentPatients(fakeFetch)).toEqual([{ medical_notes: 'حساسية من البنسلين' }]);
  });

  test('without a change, the form closes and nothing is sent', async () => {
    const fakeFetch = await openEditForm();

    await pressSave();

    await waitUntilClosed();
    expect(getSentPatients(fakeFetch)).toEqual([]);
  });

  test('the phone can be cleared', async () => {
    const edited = { ...SAVED_PATIENT, phone: null };
    const fakeFetch = await openEditForm({ status: 200, body: { patient: edited } });

    await userEvent.clear(screen.getByLabelText('الهاتف (اختياري)'));
    await pressSave();

    await waitUntilClosed();
    expect(screen.queryByText('0791234567')).toBeNull();
    expect(getSentPatients(fakeFetch)).toEqual([{ phone: '' }]);
  });

  test.each([
    [409, 'رقم الملف مستخدم، وقد يكون لمريض محذوف. اختر رقماً آخر'],
    [404, 'المريض غير موجود، أو تم حذفه.'], // deleted while the form was open
  ])('a %i shows "%s", and the form stays open', async (status, message) => {
    await openEditForm({ status });

    await userEvent.type(screen.getByLabelText('رقم الملف'), '1');
    await pressSave();

    await screen.findByText(message);
    expect(screen.getByLabelText('رقم الملف').value).toBe('B-201');
  });
});

// The same rules as the API. See "a wrong phone returns 400" in the server tests.
describe('phone check', () => {
  test.each(['', '0791234567', '٠٧٩١٢٣٤٥٦٧', '079 123 4567', ' 079-123-4567 '])(
    '"%s" is accepted',
    (phone) => {
      expect(isValidPhone(phone)).toBe(true);
    },
  );

  test.each(['079123456', '07912345678', '0691234567', '+962791234567', '07912345ab'])(
    '"%s" is refused',
    (phone) => {
      expect(isValidPhone(phone)).toBe(false);
    },
  );
});
