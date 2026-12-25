import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { cleanMoney, getClinicToday, isValidDate, isValidMoney } from '../src/validation.js';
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
const VISIT = {
  id: '3',
  visit_date: '2026-03-24',
  treatment: 'حشوة',
  cost: '40.000',
  created_by_name: 'Test Doctor',
};
const SERVER_ERROR = 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.';

// The answer of GET /api/patients/9/balance, for a patient without payments.
function balanceAnswer(visitsTotal) {
  return {
    status: 200,
    body: {
      balance: visitsTotal,
      visits_total: visitsTotal,
      payments_total: '0.000',
      refunds_total: '0.000',
    },
  };
}

function visitsAnswer(...visits) {
  return { status: 200, body: { visits } };
}

// Opens the page of patient 9, who has one visit, and then one of the forms.
// Returns the answers, so a test can change them before saving, and the fake fetch.
async function openForm(buttonName, dialogName, saveAnswers) {
  const answers = {
    'GET /api/auth/me': { status: 200, body: { user: SECRETARY } },
    'GET /api/patients/9': { status: 200, body: { patient: PATIENT } },
    'GET /api/patients/9/balance': balanceAnswer('40.000'),
    'GET /api/patients/9/visits': visitsAnswer(VISIT),
    'GET /api/patients/9/payments': { status: 200, body: { payments: [] } },
    ...saveAnswers,
  };
  const fakeFetch = fakeApi(answers);
  renderApp('/patients/9');
  await userEvent.click(await screen.findByRole('button', { name: buttonName }));
  screen.getByRole('dialog', { name: dialogName });
  return { answers, fakeFetch };
}

// saveAnswer is what POST /api/patients/9/visits gets.
function openAddForm(saveAnswer) {
  return openForm('إضافة زيارة', 'إضافة زيارة', { 'POST /api/patients/9/visits': saveAnswer });
}

// saveAnswer is what PATCH /api/visits/3 gets.
function openEditForm(saveAnswer) {
  return openForm('تعديل زيارة 24.3.2026', 'تعديل الزيارة', { 'PATCH /api/visits/3': saveAnswer });
}

// The bodies of the POST and PATCH requests that were sent.
function getSentVisits(fakeFetch) {
  return fakeFetch.mock.calls
    .filter(([, options]) => options.body)
    .map(([, options]) => JSON.parse(options.body));
}

function getInput(label) {
  return within(screen.getByRole('dialog')).getByLabelText(label);
}

// Replaces what is in the input.
async function fill(label, text) {
  await userEvent.clear(getInput(label));
  await userEvent.type(getInput(label), text);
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

describe('adding a visit', () => {
  test('saves the visit, and shows it with the new balance', async () => {
    const { answers, fakeFetch } = await openAddForm({ status: 201, body: { visit: {} } });
    const newVisit = {
      ...VISIT,
      id: '4',
      visit_date: '2026-04-02',
      treatment: 'خلع',
      cost: '25.500',
    };
    answers['GET /api/patients/9/visits'] = visitsAnswer(newVisit, VISIT);
    answers['GET /api/patients/9/balance'] = balanceAnswer('65.500');

    await fill('التاريخ', '2026-04-02');
    await fill('العلاج', 'خلع');
    await fill('التكلفة (د.أ)', '٢٥٫٥'); // an Arabic keyboard
    await pressSave();

    await screen.findByText('2.4.2026');
    screen.getByText('25.500 د.أ');
    expect(getTotal('مجموع الزيارات')).toBe('65.500 د.أ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getSentVisits(fakeFetch)).toEqual([
      { visit_date: '2026-04-02', treatment: 'خلع', cost: '25.5' },
    ]);
  });

  test('the date starts as today, and a free visit is accepted', async () => {
    const { fakeFetch } = await openAddForm({ status: 201, body: { visit: {} } });
    expect(getInput('التاريخ').value).toBe(getClinicToday());

    await fill('العلاج', 'فحص');
    await fill('التكلفة (د.أ)', '0');
    await pressSave();

    await waitUntilClosed();
    expect(getSentVisits(fakeFetch)).toEqual([
      { visit_date: getClinicToday(), treatment: 'فحص', cost: '0' },
    ]);
  });

  test('empty fields show errors, and nothing is sent', async () => {
    const { fakeFetch } = await openAddForm();
    await userEvent.clear(getInput('التاريخ'));
    await fill('العلاج', '   '); // only spaces

    await pressSave();

    expect(screen.getAllByText('هذا الحقل مطلوب')).toHaveLength(3);
    expect(document.activeElement).toBe(getInput('التاريخ')); // the first wrong one
    expect(getSentVisits(fakeFetch)).toEqual([]);
  });

  test('a future date and a wrong cost show errors, and nothing is sent', async () => {
    const { fakeFetch } = await openAddForm();
    await fill('التاريخ', '2999-01-01');
    await fill('العلاج', 'خلع');
    await fill('التكلفة (د.أ)', '25,5');

    await pressSave();

    screen.getByText('اختر تاريخاً من سنة 2000 حتى اليوم');
    screen.getByText('اكتب مبلغاً مثل 25 أو 25.500');
    expect(getSentVisits(fakeFetch)).toEqual([]);
  });

  test.each([
    [500, SERVER_ERROR],
    [404, 'المريض غير موجود، أو تم حذفه.'], // deleted while the form was open
  ])('a %i shows "%s", and keeps what was typed', async (status, message) => {
    await openAddForm({ status });
    await fill('العلاج', 'خلع');
    await fill('التكلفة (د.أ)', '25');

    await pressSave();

    await screen.findByText(message);
    expect(getInput('العلاج').value).toBe('خلع');
    expect(screen.getByRole('button', { name: 'حفظ' }).disabled).toBe(false);
  });

  test('an expired login goes back to the login page', async () => {
    await openAddForm({ status: 401 });
    await fill('العلاج', 'خلع');
    await fill('التكلفة (د.أ)', '25');

    await pressSave();

    await screen.findByLabelText('كلمة السر');
  });

  // If the form stayed open, the user could save the same visit twice.
  test('after a save, if the new data does not load, only the page shows an error', async () => {
    const { answers, fakeFetch } = await openAddForm({ status: 201, body: { visit: {} } });
    answers['GET /api/patients/9/balance'] = { status: 500 };
    await fill('العلاج', 'خلع');
    await fill('التكلفة (د.أ)', '25');

    await pressSave();

    await screen.findByText(SERVER_ERROR);
    expect(screen.queryByRole('dialog')).toBeNull();

    answers['GET /api/patients/9/balance'] = balanceAnswer('65.000');
    await userEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));

    await screen.findByRole('heading', { name: 'ليلى حسن', level: 1 });
    expect(screen.queryByRole('dialog')).toBeNull(); // the form does not open again
    expect(getSentVisits(fakeFetch)).toHaveLength(1);
  });
});

describe('editing a visit', () => {
  test('starts with the saved data, and sends only the changed field', async () => {
    const { answers, fakeFetch } = await openEditForm({ status: 200, body: { visit: {} } });
    expect(getInput('التاريخ').value).toBe('2026-03-24');
    expect(getInput('العلاج').value).toBe('حشوة');
    expect(getInput('التكلفة (د.أ)').value).toBe('40.000');
    answers['GET /api/patients/9/visits'] = visitsAnswer({ ...VISIT, cost: '30.000' });
    answers['GET /api/patients/9/balance'] = balanceAnswer('30.000');

    await fill('التكلفة (د.أ)', '30');
    await pressSave();

    await waitUntilClosed();
    await waitFor(() => expect(getTotal('مجموع الزيارات')).toBe('30.000 د.أ'));
    expect(screen.queryByText('40.000 د.أ')).toBeNull();
    expect(getSentVisits(fakeFetch)).toEqual([{ cost: '30' }]);
  });

  test('without a change, the form closes and nothing is sent', async () => {
    const { fakeFetch } = await openEditForm();

    await pressSave();

    await waitUntilClosed();
    expect(getSentVisits(fakeFetch)).toEqual([]);
  });

  test('cancel closes the form, and "add visit" then opens an empty one', async () => {
    const { fakeFetch } = await openEditForm();
    await fill('العلاج', 'خلع');

    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    await waitUntilClosed();
    await userEvent.click(screen.getByRole('button', { name: 'إضافة زيارة' }));

    screen.getByRole('dialog', { name: 'إضافة زيارة' });
    expect(getInput('العلاج').value).toBe('');
    expect(getSentVisits(fakeFetch)).toEqual([]);
  });

  test('a visit deleted by someone else shows a message', async () => {
    await openEditForm({ status: 404 });
    await fill('العلاج', 'خلع');

    await pressSave();

    await screen.findByText('الزيارة غير موجودة، أو تم حذفها.');
  });
});

// The same rules as dateSchema and moneySchema in the API.
describe('date and money checks', () => {
  test('a date must be from 2000-01-01 to today', () => {
    expect(isValidDate('2000-01-01')).toBe(true);
    expect(isValidDate(getClinicToday())).toBe(true);
    expect(isValidDate('1999-12-31')).toBe(false);
    expect(isValidDate('0206-01-15')).toBe(false);
    expect(isValidDate('2999-01-01')).toBe(false);
  });

  test.each(['0', '25', '25.5', '25.500', '9999999.999', '٢٥٫٥', ' 25 '])(
    '"%s" is accepted',
    (money) => {
      expect(isValidMoney(money)).toBe(true);
    },
  );

  test.each(['', '-5', '25,5', '1,250', '25.', '.5', '25.1234', '12345678', 'abc', '1.2.3'])(
    '"%s" is refused',
    (money) => {
      expect(isValidMoney(money)).toBe(false);
    },
  );

  test('Arabic digits and spaces become text that the API accepts', () => {
    expect(cleanMoney(' ٢٥٫٥٠٠ ')).toBe('25.500');
  });
});
