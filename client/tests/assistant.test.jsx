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
const ASK = 'POST /api/assistant';

// What the API returns for a question that needed one tool.
const NEW_MESSAGES = [
  {
    role: 'assistant',
    text: 'Let me look',
    toolCalls: [{ id: 'c1', name: 'search_patients', arguments: { search: 'أحمد' } }],
    raw: [{ type: 'thought', signature: 'abc' }],
  },
  { role: 'tool', callId: 'c1', name: 'search_patients', result: { total: 1 } },
  { role: 'assistant', text: 'رصيد أحمد 25.500', toolCalls: [], raw: [{ type: 'model_output' }] },
];
const SUCCESS = { status: 200, body: { messages: NEW_MESSAGES } };

// Opens the assistant page. Returns the answers, so a test can change them later, and the fake fetch.
async function openAssistant(answer) {
  const answers = {
    'GET /api/auth/me': { status: 200, body: { user: SECRETARY } },
    'POST /api/auth/logout': { status: 204 },
    [ASK]: answer,
  };
  const fakeFetch = fakeApi(answers);
  renderApp('/assistant');
  await screen.findByRole('heading', { name: 'المساعد' });
  return { answers, fakeFetch };
}

function getQuestionBox() {
  return screen.getByRole('textbox', { name: 'اكتب سؤالك' });
}

function askQuestion(text) {
  return userEvent.type(getQuestionBox(), `${text}{Enter}`);
}

function getChat() {
  return within(screen.getByRole('log'));
}

// The conversations that were sent, one for each question.
function getSentConversations(fakeFetch) {
  return fakeFetch.mock.calls
    .filter(([url]) => url === '/api/assistant')
    .map(([, options]) => JSON.parse(options.body).messages);
}

function openFromMenu(name) {
  const menu = within(screen.getByRole('navigation', { name: 'القائمة الرئيسية' }));
  return userEvent.click(menu.getByRole('link', { name }));
}

test('shows the question and the answer, and hides the tools', async () => {
  const { fakeFetch } = await openAssistant(SUCCESS);

  await askQuestion('كم رصيد أحمد؟');

  await getChat().findByText('رصيد أحمد 25.500');
  getChat().getByText('كم رصيد أحمد؟');
  expect(getChat().queryByText('Let me look')).toBeNull();
  expect(getQuestionBox().value).toBe('');
  expect(getSentConversations(fakeFetch)).toEqual([[{ role: 'user', text: 'كم رصيد أحمد؟' }]]);
});

test('the second question sends the whole conversation, unchanged', async () => {
  const { fakeFetch } = await openAssistant(SUCCESS);
  await askQuestion('First');
  await getChat().findByText('رصيد أحمد 25.500');

  await askQuestion('Second');

  await waitFor(() => expect(getSentConversations(fakeFetch)).toHaveLength(2));
  expect(getSentConversations(fakeFetch)[1]).toEqual([
    { role: 'user', text: 'First' },
    ...NEW_MESSAGES,
    { role: 'user', text: 'Second' },
  ]);
});

test('the button sends too, and Shift+Enter only adds a line', async () => {
  const { fakeFetch } = await openAssistant(SUCCESS);

  await userEvent.type(getQuestionBox(), 'One{Shift>}{Enter}{/Shift}Two');
  expect(getSentConversations(fakeFetch)).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'إرسال' }));

  expect(getSentConversations(fakeFetch)[0]).toEqual([{ role: 'user', text: 'One\nTwo' }]);
});

test('an empty question is not sent', async () => {
  const { fakeFetch } = await openAssistant(SUCCESS);

  await askQuestion('   ');

  expect(getSentConversations(fakeFetch)).toHaveLength(0);
});

test('an example question is sent when it is pressed, and the examples disappear', async () => {
  const { fakeFetch } = await openAssistant(SUCCESS);
  screen.getByRole('heading', { name: 'كيف أساعدك اليوم؟' });

  await userEvent.click(screen.getByRole('button', { name: 'كم رصيد وائل جرار؟' }));

  await getChat().findByText('رصيد أحمد 25.500');
  expect(getSentConversations(fakeFetch)[0][0].text).toBe('كم رصيد وائل جرار؟');
  expect(screen.queryByRole('button', { name: 'ما هي دفعات كريم نصار؟' })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'كيف أساعدك اليوم؟' })).toBeNull();
});

test('the example about the clinic shows the answer, and hides the sections that were found', async () => {
  const sections = [{ document: 'قائمة الأسعار', section: 'التنظيف', content: 'النص الأصلي' }];
  await openAssistant({
    status: 200,
    body: {
      messages: [
        {
          role: 'assistant',
          text: '',
          toolCalls: [{ id: 'c1', name: 'search_documents', arguments: { search: 'التنظيف' } }],
          raw: [],
        },
        { role: 'tool', callId: 'c1', name: 'search_documents', result: { sections } },
        { role: 'assistant', text: '25 ديناراً. قائمة الأسعار', toolCalls: [], raw: [] },
      ],
    },
  });

  await userEvent.click(screen.getByRole('button', { name: 'كم سعر تنظيف الأسنان؟' }));

  await getChat().findByText('25 ديناراً. قائمة الأسعار');
  expect(getChat().queryByText(/النص الأصلي/)).toBeNull();
});

test('while waiting, the question is shown and another one cannot be sent', async () => {
  const { fakeFetch } = await openAssistant('waiting');

  await askQuestion('First');

  getChat().getByText('First');
  getChat().getByText('جارٍ البحث...');
  expect(screen.getByRole('button', { name: 'إرسال' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'محادثة جديدة' }).disabled).toBe(true);

  await askQuestion('Second');
  expect(getSentConversations(fakeFetch)).toHaveLength(1);
});

test.each([
  [{ status: 503 }, 'المساعد مشغول الآن. حاول مرة أخرى بعد قليل.'],
  [
    { status: 403 },
    'المساعد غير متاح في بلدك، بسبب شروط خدمة الذكاء الاصطناعي المجانية. باقي الموقع متاح لك.',
  ],
  [{ status: 400 }, 'المحادثة طويلة جداً. ابدأ محادثة جديدة.'],
  [{ status: 413 }, 'المحادثة طويلة جداً. ابدأ محادثة جديدة.'],
  [{ status: 500 }, 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.'],
  ['offline', 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.'],
])('a failed question (%o) shows a message and stays on the page', async (answer, message) => {
  await openAssistant(answer);

  await askQuestion('كم رصيد أحمد؟');

  expect((await screen.findByRole('alert')).textContent).toBe(message);
  getChat().getByText('كم رصيد أحمد؟');
});

test('trying again sends the same question once, without the failed one', async () => {
  const { answers, fakeFetch } = await openAssistant({ status: 503 });
  await askQuestion('First');
  await screen.findByRole('alert');

  answers[ASK] = SUCCESS;
  await userEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));

  await getChat().findByText('رصيد أحمد 25.500');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(getChat().getAllByText('First')).toHaveLength(1);
  expect(getSentConversations(fakeFetch)[1]).toEqual([{ role: 'user', text: 'First' }]);
});

test('an expired login opens the login page', async () => {
  await openAssistant({ status: 401 });

  await askQuestion('First');

  await screen.findByRole('button', { name: 'تسجيل الدخول' });
});

test('"new conversation" clears everything', async () => {
  const { fakeFetch } = await openAssistant(SUCCESS);
  await askQuestion('First');
  await getChat().findByText('رصيد أحمد 25.500');

  await userEvent.click(screen.getByRole('button', { name: 'محادثة جديدة' }));

  expect(getChat().queryByText('First')).toBeNull();
  await askQuestion('Second');
  expect(getSentConversations(fakeFetch)[1]).toEqual([{ role: 'user', text: 'Second' }]);
});

test('an answer that arrives while another page is open is there when the user comes back', async () => {
  let sendAnswer;
  await openAssistant(new Promise((resolve) => (sendAnswer = resolve)));
  await askQuestion('First');

  await openFromMenu('المرضى');
  await screen.findByRole('heading', { name: 'المرضى' });
  sendAnswer(SUCCESS);
  await openFromMenu('المساعد');

  await getChat().findByText('رصيد أحمد 25.500');
  getChat().getByText('First');
});

test('the next user does not see the conversation of the one before', async () => {
  const { answers } = await openAssistant(SUCCESS);
  answers['POST /api/auth/login'] = { status: 200, body: { user: SECRETARY } };
  await askQuestion('First');
  await getChat().findByText('رصيد أحمد 25.500');

  await userEvent.click(screen.getByRole('button', { name: 'تسجيل الخروج' }));
  await userEvent.type(await screen.findByLabelText('البريد الإلكتروني'), 'secretary@clinic.test');
  await userEvent.type(screen.getByLabelText('كلمة السر'), 'password');
  await userEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));

  await screen.findByRole('heading', { name: 'المساعد' }); // the URL is still /assistant
  expect(getChat().queryByText('First')).toBeNull();
  screen.getByRole('button', { name: 'كم رصيد وائل جرار؟' });
});
