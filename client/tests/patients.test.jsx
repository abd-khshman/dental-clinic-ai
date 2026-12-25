import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router';
import { describe, expect, test } from 'vitest';
import { App } from '../src/App.jsx';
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

describe('opening a patient', () => {
  const OMAR = buildPatient({ id: '7', full_name: 'عمر قاسم' });

  test('the card opens the patient page, and "back" returns to the same search and page', async () => {
    const listAnswer = {
      status: 200,
      body: { patients: [OMAR], total: 30, page: 2, pageSize: 24 },
    };
    openWithAnswers('/patients?search=omar&page=2', {
      'GET /api/patients?search=omar&page=2': listAnswer,
      'GET /api/patients/7': {
        status: 200,
        body: { patient: { ...OMAR, medical_notes: null } },
      },
      'GET /api/patients/7/balance': {
        status: 200,
        body: {
          balance: '25.500',
          visits_total: '25.500',
          payments_total: '0.000',
          refunds_total: '0.000',
        },
      },
      'GET /api/patients/7/visits': { status: 200, body: { visits: [] } },
      'GET /api/patients/7/payments': { status: 200, body: { payments: [] } },
    });

    await userEvent.click(await screen.findByRole('link', { name: 'عمر قاسم' }));
    await screen.findByRole('heading', { name: 'عمر قاسم', level: 1 });

    await userEvent.click(screen.getByRole('link', { name: 'رجوع إلى المرضى' }));
    await findCard('عمر قاسم');
    expect(screen.getByRole('searchbox').value).toBe('omar');
    screen.getByText('25–30 من 30'); // page 2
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

describe('pages', () => {
  // One page of a long list. The name of the patient says which page it is.
  function pageOf(page, total) {
    const patients = [buildPatient({ id: String(page), full_name: `مريض من صفحة ${page}` })];
    return { status: 200, body: { patients, total, page, pageSize: 24 } };
  }

  function clickButton(name) {
    return userEvent.click(screen.getByRole('button', { name }));
  }

  // The numbers in the pager, with "…" where some are missing.
  function readPager() {
    const pager = screen.getByRole('navigation', { name: 'صفحات القائمة' });
    return pager.textContent;
  }

  test('the next and previous buttons open the other pages', async () => {
    openWithAnswers('/patients', {
      'GET /api/patients': pageOf(1, 30),
      'GET /api/patients?page=2': pageOf(2, 30),
    });
    await findCard('مريض من صفحة 1');
    screen.getByText('1–24 من 30');
    expect(screen.getByRole('button', { name: 'الصفحة السابقة' }).disabled).toBe(true);

    await clickButton('الصفحة التالية');
    await findCard('مريض من صفحة 2');
    screen.getByText('25–30 من 30');
    expect(screen.getByRole('button', { name: 'الصفحة التالية' }).disabled).toBe(true);

    await clickButton('الصفحة السابقة');
    await findCard('مريض من صفحة 1');
  });

  test('a page number keeps the search, and moves the focus to the title', async () => {
    openWithAnswers('/patients?search=omar', {
      'GET /api/patients?search=omar': pageOf(1, 60),
      'GET /api/patients?search=omar&page=3': pageOf(3, 60),
    });
    await findCard('مريض من صفحة 1');

    await clickButton('صفحة 3');

    await findCard('مريض من صفحة 3');
    expect(screen.getByRole('button', { name: 'صفحة 3' }).getAttribute('aria-current')).toBe('page');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'المرضى' }));
  });

  test('a new search starts at page 1', async () => {
    openWithAnswers('/patients?page=2', {
      'GET /api/patients?page=2': pageOf(2, 30),
      'GET /api/patients?search=omar': listOf(buildPatient({ full_name: 'عمر قاسم' })),
    });
    await findCard('مريض من صفحة 2');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'omar' } });

    await findCard('عمر قاسم');
  });

  test.each([
    [1, 7, '1234567'],
    [1, 21, '12…21'],
    [5, 21, '1…456…21'],
    [21, 21, '1…2021'],
  ])('page %i of %i shows %s', async (page, pageCount, expected) => {
    const query = page === 1 ? '' : `?page=${page}`;
    openWithAnswers(`/patients${query}`, {
      [`GET /api/patients${query}`]: pageOf(page, pageCount * 24),
    });
    await findCard(`مريض من صفحة ${page}`);

    expect(readPager()).toBe(expected);
  });

  test('one page shows the count without buttons', async () => {
    openPatientsPage(listOf(buildPatient()));
    await findCard('سارة خالد');

    screen.getByText('1–1 من 1');
    expect(screen.queryByRole('navigation', { name: 'صفحات القائمة' })).toBeNull();
  });

  test('a page after the last one opens the last page', async () => {
    openWithAnswers('/patients?page=99', {
      'GET /api/patients?page=99': {
        status: 200,
        body: { patients: [], total: 30, page: 99, pageSize: 24 },
      },
      'GET /api/patients?page=2': pageOf(2, 30),
    });

    await findCard('مريض من صفحة 2');
  });

  test.each(['abc', '0', '-1', '1.5'])('page=%s in the URL opens page 1', async (page) => {
    openWithAnswers(`/patients?page=${page}`, { 'GET /api/patients': pageOf(1, 30) });

    await findCard('مريض من صفحة 1');
  });
});

describe('back button', () => {
  // The tests have no browser window, so this button does what the back button does.
  function BackButton() {
    const navigate = useNavigate();
    return <button onClick={() => navigate(-1)}>back</button>;
  }

  function openWithBackButton(url, answers) {
    fakeApi({ 'GET /api/auth/me': { status: 200, body: { user: DOCTOR } }, ...answers });
    render(
      <MemoryRouter initialEntries={[url]}>
        <App />
        <BackButton />
      </MemoryRouter>,
    );
  }

  const PAGE_1 = {
    status: 200,
    body: { patients: [buildPatient()], total: 30, page: 1, pageSize: 24 },
  };
  const PAGE_2 = {
    status: 200,
    body: {
      patients: [buildPatient({ id: '2', full_name: 'عمر قاسم' })],
      total: 30,
      page: 2,
      pageSize: 24,
    },
  };

  test('returns to the page before', async () => {
    openWithBackButton('/patients', {
      'GET /api/patients': PAGE_1,
      'GET /api/patients?page=2': PAGE_2,
    });
    await findCard('سارة خالد');
    await userEvent.click(screen.getByRole('button', { name: 'صفحة 2' }));
    await findCard('عمر قاسم');

    await userEvent.click(screen.getByRole('button', { name: 'back' }));

    await findCard('سارة خالد');
  });

  test('returns to a search, and writes it in the search box again', async () => {
    openWithBackButton('/patients?search=omar', {
      'GET /api/patients': PAGE_1,
      'GET /api/patients?search=omar': listOf(buildPatient({ id: '2', full_name: 'عمر قاسم' })),
    });
    await findCard('عمر قاسم');
    await userEvent.click(screen.getByRole('link', { name: 'المرضى' }));
    await findCard('سارة خالد');

    await userEvent.click(screen.getByRole('button', { name: 'back' }));

    await findCard('عمر قاسم');
    expect(screen.getByRole('searchbox').value).toBe('omar');
  });
});
