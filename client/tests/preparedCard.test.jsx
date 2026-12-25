import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const SECRETARY = {
  id: '2',
  name: 'Test Secretary',
  email: 'secretary@clinic.test',
  role: 'secretary',
};
const PATIENT = { id: '9', full_name: 'ليلى حسن', file_number: 'B-20' };
const PAYMENT = { type: 'payment', amount: '20.000', payment_date: '2026-03-24', note: null };
const VISIT = { visit_date: '2026-03-24', treatment: 'تنظيف', cost: '25.500' };

const ASK = 'POST /api/assistant';
const GET_BALANCE = 'GET /api/patients/9/balance';
const SAVE_PAYMENT = 'POST /api/patients/9/payments';
const SAVE_VISIT = 'POST /api/patients/9/visits';

const FINAL_ANSWER = { role: 'assistant', text: 'راجعها واحفظها', toolCalls: [], raw: [] };

// The API's answer to a question for which the agent prepared something.
// values is { payment } or { visit }.
function preparedAnswer(values) {
  const name = values.visit ? 'prepare_visit' : 'prepare_payment';
  return {
    status: 200,
    body: {
      messages: [
        { role: 'assistant', text: '', toolCalls: [{ id: 'c1', name, arguments: {} }], raw: [] },
        { role: 'tool', callId: 'c1', name, result: { saved: false, patient: PATIENT, ...values } },
        FINAL_ANSWER,
      ],
    },
  };
}

// The API returns more fields than the model may know.
function savedAnswer(name, values) {
  return { status: 201, body: { [name]: { id: '3', patient_id: '9', created_by: '2', ...values } } };
}

// Opens the assistant page and asks one question. Returns the answers, so a test can change them,
// and the fake fetch, to check what was sent.
async function askForCard(values, otherAnswers) {
  const answers = {
    'GET /api/auth/me': { status: 200, body: { user: SECRETARY } },
    [ASK]: preparedAnswer(values),
    [GET_BALANCE]: {
      status: 200,
      body: {
        balance: '0.000',
        visits_total: '80.000',
        payments_total: '80.000',
        refunds_total: '0.000',
      },
    },
    ...otherAnswers,
  };
  const fakeFetch = fakeApi(answers);
  renderApp('/assistant');
  await userEvent.type(await screen.findByRole('textbox'), 'Question{Enter}');
  await screen.findByText(FINAL_ANSWER.text);
  return { answers, fakeFetch };
}

function pressReview() {
  return userEvent.click(screen.getByRole('button', { name: 'مراجعة وحفظ' }));
}

function pressSave() {
  return userEvent.click(screen.getByRole('button', { name: 'حفظ' }));
}

// The bodies that were sent to one endpoint, e.g. 'POST /api/assistant'.
function getSent(fakeFetch, endpoint) {
  return fakeFetch.mock.calls
    .filter(([url, options]) => `${options.method} ${url}` === endpoint)
    .map(([, options]) => JSON.parse(options.body));
}

test('a prepared payment is shown, and nothing is saved by itself', async () => {
  const { fakeFetch } = await askForCard({ payment: PAYMENT });

  screen.getByText('ليلى حسن، ملف B-20');
  screen.getByText('20.000 د.أ');
  screen.getByText('لم تُحفظ بعد');
  expect(getSent(fakeFetch, SAVE_PAYMENT)).toHaveLength(0);
});

test('a payment is reviewed in the form, and then saved', async () => {
  const { fakeFetch } = await askForCard(
    { payment: PAYMENT },
    { [SAVE_PAYMENT]: savedAnswer('payment', PAYMENT) },
  );

  await pressReview();
  const dialog = within(await screen.findByRole('dialog', { name: 'إضافة دفعة' }));
  dialog.getByText('ليلى حسن، ملف B-20'); // the form hides the card, so it has the name too
  expect(dialog.getByLabelText('المبلغ (د.أ)').value).toBe('20.000');
  expect(dialog.getByLabelText('التاريخ').value).toBe('2026-03-24');
  await pressSave();

  await screen.findByText('تم الحفظ');
  expect(getSent(fakeFetch, SAVE_PAYMENT)).toEqual([{ ...PAYMENT, note: '' }]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('button', { name: 'مراجعة وحفظ' })).toBeNull();
  const link = screen.getByRole('link', { name: 'فتح ملف المريض' });
  expect(link.getAttribute('href')).toBe('/patients/9');
});

test('a visit is reviewed in the form, and then saved', async () => {
  const { fakeFetch } = await askForCard(
    { visit: VISIT },
    { [SAVE_VISIT]: savedAnswer('visit', VISIT) },
  );
  screen.getByText('تنظيف');

  await pressReview();
  const dialog = within(await screen.findByRole('dialog', { name: 'إضافة زيارة' }));
  dialog.getByText('ليلى حسن، ملف B-20');
  expect(dialog.getByLabelText('العلاج').value).toBe('تنظيف');
  await pressSave();

  await screen.findByText('تم الحفظ');
  expect(getSent(fakeFetch, SAVE_VISIT)).toEqual([VISIT]);
});

test('a value changed in the form is shown on the card, and sent to the model', async () => {
  const { fakeFetch } = await askForCard(
    { payment: PAYMENT },
    { [SAVE_PAYMENT]: savedAnswer('payment', { ...PAYMENT, amount: '25.000' }) },
  );

  await pressReview();
  const amount = await screen.findByLabelText('المبلغ (د.أ)');
  await userEvent.clear(amount);
  await userEvent.type(amount, '25');
  await pressSave();
  await screen.findByText('25.000 د.أ');

  await userEvent.type(screen.getByRole('textbox'), 'Next{Enter}');
  await waitFor(() => expect(getSent(fakeFetch, ASK)).toHaveLength(2));
  const toolMessage = getSent(fakeFetch, ASK)[1].messages.find((message) => message.role === 'tool');
  // Without the other fields of the API, such as created_by.
  expect(toolMessage.result).toEqual({
    saved: true,
    patient: PATIENT,
    payment: { ...PAYMENT, amount: '25.000' },
  });
});

test('closing the form saves nothing, and the button stays', async () => {
  const { fakeFetch } = await askForCard({ payment: PAYMENT });

  await pressReview();
  await screen.findByRole('dialog');
  await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));

  expect(screen.queryByRole('dialog')).toBeNull();
  screen.getByRole('button', { name: 'مراجعة وحفظ' });
  expect(getSent(fakeFetch, SAVE_PAYMENT)).toHaveLength(0);
});

test('a payment saved while another question waits cannot be saved again', async () => {
  const { answers } = await askForCard(
    { payment: PAYMENT },
    { [SAVE_PAYMENT]: savedAnswer('payment', PAYMENT) },
  );
  let sendAnswer;
  answers[ASK] = new Promise((resolve) => (sendAnswer = resolve));
  await userEvent.type(screen.getByRole('textbox'), 'Next{Enter}');

  await pressReview();
  await screen.findByRole('dialog');
  await pressSave();
  await screen.findByText('تم الحفظ');
  sendAnswer({ status: 200, body: { messages: [{ ...FINAL_ANSWER, text: 'Second answer' }] } });

  await screen.findByText('Second answer');
  screen.getByText('تم الحفظ');
  expect(screen.queryByRole('button', { name: 'مراجعة وحفظ' })).toBeNull();
});

test('a refund larger than what the patient paid shows the warning', async () => {
  await askForCard({ payment: { ...PAYMENT, type: 'refund', amount: '500.000' } });

  await pressReview();

  await screen.findByText('المرجع أكبر مما دفعه المريض. تأكد من المبلغ قبل الحفظ.');
  expect(screen.getByRole('radio', { name: 'مرجع' }).checked).toBe(true);
});

test.each([
  [404, 'المريض غير موجود، أو تم حذفه.'],
  [500, 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.'],
])('a balance request that fails with %i shows a message, without the form', async (status, text) => {
  await askForCard({ payment: PAYMENT }, { [GET_BALANCE]: { status } });

  await pressReview();

  expect((await screen.findByRole('alert')).textContent).toBe(text);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('an expired login opens the login page', async () => {
  await askForCard({ payment: PAYMENT }, { [GET_BALANCE]: { status: 401 } });

  await pressReview();

  await screen.findByRole('button', { name: 'تسجيل الدخول' });
});

// --- A newer card replaces the older one ---

const REPLACED = 'استُبدلت ببطاقة أحدث.';

// Asks a second question, for which the agent prepared this too.
async function askAgain(answers, values, patient = PATIENT) {
  const answer = preparedAnswer(values);
  answer.body.messages[1].callId = 'c2';
  answer.body.messages[1].result.patient = patient;
  answer.body.messages[2] = { ...FINAL_ANSWER, text: 'Second answer' };
  answers[ASK] = answer;
  await userEvent.type(screen.getByRole('textbox'), 'Next{Enter}');
  await screen.findByText('Second answer');
}

function getReviewButtons() {
  return screen.queryAllByRole('button', { name: 'مراجعة وحفظ' });
}

test.each([
  ['another amount', { ...PAYMENT, amount: '25.000' }],
  ['a refund', { ...PAYMENT, type: 'refund' }],
])('correcting a payment to %s leaves only the button of the new card', async (_, corrected) => {
  const { answers, fakeFetch } = await askForCard(
    { payment: PAYMENT },
    { [SAVE_PAYMENT]: savedAnswer('payment', corrected) },
  );

  await askAgain(answers, { payment: corrected });

  screen.getByText(REPLACED);
  expect(getReviewButtons()).toHaveLength(1);
  await pressReview();
  await screen.findByRole('dialog');
  await pressSave();
  await screen.findByText('تم الحفظ');
  expect(getSent(fakeFetch, SAVE_PAYMENT)).toEqual([{ ...corrected, note: '' }]);
  expect(getReviewButtons()).toHaveLength(0); // the old button does not come back
});

test.each([
  ['a visit of the same patient', { visit: VISIT }, PATIENT],
  ['a payment of another patient', { payment: PAYMENT }, { ...PATIENT, id: '10' }],
])('%s does not replace a payment', async (_, values, patient) => {
  const { answers } = await askForCard({ payment: PAYMENT });

  await askAgain(answers, values, patient);

  expect(screen.queryByText(REPLACED)).toBeNull();
  expect(getReviewButtons()).toHaveLength(2);
});

test('two payments from the same question can both be saved', async () => {
  const answer = preparedAnswer({ payment: PAYMENT });
  const [, first] = answer.body.messages;
  answer.body.messages.splice(2, 0, { ...first, callId: 'c2' });
  await askForCard({ payment: PAYMENT }, { [ASK]: answer });

  expect(screen.queryByText(REPLACED)).toBeNull();
  expect(getReviewButtons()).toHaveLength(2);
});

test('a saved card stays saved after a newer one', async () => {
  const { answers } = await askForCard(
    { payment: PAYMENT },
    { [SAVE_PAYMENT]: savedAnswer('payment', PAYMENT) },
  );
  await pressReview();
  await screen.findByRole('dialog');
  await pressSave();
  await screen.findByText('تم الحفظ');

  await askAgain(answers, { payment: { ...PAYMENT, amount: '25.000' } });

  screen.getByText('تم الحفظ');
  expect(screen.queryByText(REPLACED)).toBeNull();
  expect(getReviewButtons()).toHaveLength(1);
});

test('a tool that failed shows no card', async () => {
  const answer = preparedAnswer({ payment: PAYMENT });
  answer.body.messages[1].result = { error: 'Patient not found' };
  await askForCard({ payment: PAYMENT }, { [ASK]: answer });

  expect(screen.queryByRole('button', { name: 'مراجعة وحفظ' })).toBeNull();
});
