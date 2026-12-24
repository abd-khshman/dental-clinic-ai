import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const DOCTOR = { id: '1', name: 'Test Doctor', email: 'doctor@clinic.test', role: 'doctor' };
const SERVER_ERROR = 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.';

// Like one patient in the answer of the API. A test changes only what it checks.
function buildPatient(fields = {}) {
  return {
    id: '1',
    file_number: 'A-105',
    full_name: 'سارة خالد',
    phone: '0791234567',
    last_visit_date: '2026-01-15',
    last_treatment: 'حشوة',
    balance: '25.500',
    ...fields,
  };
}

// Opens the patients page. listAnswer is what GET /api/patients gets, without a search.
// Returns the answers, so a test can change one before the next request.
function openPatientsPage(listAnswer) {
  const answers = { 'GET /api/patients': listAnswer };
  openWithAnswers('/patients', answers);
  return answers;
}

// Returns the fake fetch, so a test can check what was sent.
function openWithAnswers(url, answers) {
  answers['GET /api/auth/me'] = { status: 200, body: { user: DOCTOR } };
  const fakeFetch = fakeApi(answers);
  renderApp(url);
  return fakeFetch;
}

function listOf(...patients) {
  return { status: 200, body: { patients, total: patients.length, page: 1, pageSize: 24 } };
}

// Finds the card by the name of the patient. Tests look for texts inside it only.
async function findCard(name) {
  const heading = await screen.findByRole('heading', { name });
  return within(heading.closest('li'));
}

function waitUntilGone(name) {
  return waitFor(() => expect(screen.queryByRole('heading', { name })).toBeNull());
}

describe('patient card', () => {
  test('shows the details of the patient', async () => {
    openPatientsPage(listOf(buildPatient()));

    const card = await findCard('سارة خالد');
    card.getByText('A-105');
    card.getByText('0791234567');
    card.getByText('15 كانون الثاني 2026');
    card.getByText('حشوة');
  });

  test.each([
    ['25.500', '25.500 د.أ', 'مستحق'],
    ['-10.000', '10.000 د.أ', 'رصيد للمريض'], // no minus sign, because the status explains it
    ['0.000', '0.000 د.أ', 'مسدّد'],
  ])('balance %s is shown as %s, %s', async (balance, amount, status) => {
    openPatientsPage(listOf(buildPatient({ balance })));

    const card = await findCard('سارة خالد');
    card.getByText(amount);
    card.getByText(status);
  });

  test('a patient without a phone and visits still has a card', async () => {
    openPatientsPage(
      listOf(buildPatient({ phone: null, last_visit_date: null, last_treatment: null })),
    );

    const card = await findCard('سارة خالد');
    expect(card.getAllByText('لا يوجد')).toHaveLength(2); // last visit and last treatment
  });

  test('only the first line of the treatment is shown', async () => {
    openPatientsPage(listOf(buildPatient({ last_treatment: 'حشوة\nبدون ألم' })));

    const card = await findCard('سارة خالد');
    card.getByText('حشوة'); // the full text, so a second line would fail the test
  });
});

describe('patients page', () => {
  test('shows a loading message while waiting for the patients', async () => {
    openPatientsPage('waiting');

    await screen.findByText('جارٍ التحميل');
  });

  test('the loading message disappears when the patients arrive', async () => {
    openPatientsPage(listOf(buildPatient()));

    await findCard('سارة خالد');
    expect(screen.queryByText('جارٍ التحميل')).toBeNull();
  });

  test('shows a message when there are no patients', async () => {
    openPatientsPage(listOf());

    await screen.findByText('لا يوجد مرضى بعد');
  });

  test('a failed request shows a message, and the user can try again', async () => {
    const answers = openPatientsPage('offline');
    await screen.findByText(SERVER_ERROR);

    answers['GET /api/patients'] = listOf(buildPatient());
    await userEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));

    await findCard('سارة خالد');
    expect(screen.queryByText(SERVER_ERROR)).toBeNull();
  });

  test('an expired login goes back to the login page', async () => {
    openPatientsPage({ status: 401 });

    await screen.findByLabelText('كلمة السر');
  });
});

describe('search', () => {
  const EVERYONE = listOf(buildPatient(), buildPatient({ id: '2', full_name: 'عمر قاسم' }));
  const ONLY_OMAR = listOf(buildPatient({ id: '2', full_name: 'عمر قاسم' }));

  function findSearchInput() {
    return screen.findByLabelText('ابحث بالاسم أو الهاتف أو رقم الملف');
  }

  test('is sent after the user stops typing, not with every key', async () => {
    const fakeFetch = openWithAnswers('/patients', {
      'GET /api/patients': EVERYONE,
      'GET /api/patients?search=omar': ONLY_OMAR,
    });
    await findCard('سارة خالد');
    const input = await findSearchInput();
    fakeFetch.mockClear();

    // fireEvent does not wait between the keys, so the result does not depend on a slow computer.
    for (const text of ['o', 'om', 'oma', 'omar ']) {
      fireEvent.change(input, { target: { value: text } });
    }
    expect(fakeFetch).not.toHaveBeenCalled();

    await waitUntilGone('سارة خالد');
    await findCard('عمر قاسم');
    expect(fakeFetch).toHaveBeenCalledTimes(1); // without the space at the end
  });

  test('a search in the URL works from the start', async () => {
    openWithAnswers('/patients?search=omar', { 'GET /api/patients?search=omar': ONLY_OMAR });

    await findCard('عمر قاسم');
    expect((await findSearchInput()).value).toBe('omar');
  });

  test('no results shows a message, and a button that clears the search', async () => {
    openWithAnswers('/patients?search=xyz', {
      'GET /api/patients': EVERYONE,
      'GET /api/patients?search=xyz': listOf(),
    });
    await screen.findByText('لا توجد نتائج مطابقة');

    await userEvent.click(screen.getByRole('button', { name: 'مسح البحث' }));

    await findCard('سارة خالد');
    expect((await findSearchInput()).value).toBe('');
  });

  test('the menu link shows everyone again', async () => {
    openWithAnswers('/patients?search=omar', {
      'GET /api/patients': EVERYONE,
      'GET /api/patients?search=omar': ONLY_OMAR,
    });
    await findCard('عمر قاسم');

    await userEvent.click(screen.getByRole('link', { name: 'المرضى' }));

    await findCard('سارة خالد');
    expect((await findSearchInput()).value).toBe('');
  });

  test('an old answer that arrives late is ignored', async () => {
    let sendOldAnswer;
    openWithAnswers('/patients', {
      'GET /api/patients': new Promise((resolve) => {
        sendOldAnswer = resolve;
      }),
      'GET /api/patients?search=omar': ONLY_OMAR,
    });
    fireEvent.change(await findSearchInput(), { target: { value: 'omar' } });
    await findCard('عمر قاسم');

    // act waits until React has finished with the late answer.
    await act(async () => {
      sendOldAnswer(EVERYONE);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(screen.queryByRole('heading', { name: 'سارة خالد' })).toBeNull();
  });
});
