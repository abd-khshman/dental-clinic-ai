import { after, afterEach, before, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { loginAs, request, startTestApp, stopTestApp } from './helpers.js';
import { pool } from '../src/db.js';

// The database and the tools are real, but Gemini is fake: nothing is sent to Google.

const realFetch = globalThis.fetch;

let doctor; // login cookies, sent with the requests
let secretary;
let ahmad; // owes 50.000
let sara; // owes 20.000

before(async () => {
  await startTestApp();
  doctor = await loginAs('doctor');
  secretary = await loginAs('secretary');
  ahmad = await createPatient('A-1', 'أحمد خليل', '50');
  sara = await createPatient('A-2', 'سارة عمر', '20');
});
after(stopTestApp);

beforeEach(() => {
  process.env.LLM_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'fake-key';
  process.env.GEMINI_MODEL = 'fake-model';
  process.env.EMBEDDING_PROVIDER = 'gemini';
  process.env.GEMINI_EMBEDDING_MODEL = 'fake-embedding-model';
});
afterEach(() => mock.restoreAll());

async function createPatient(fileNumber, fullName, cost) {
  const added = await request('POST', '/api/patients', {
    cookie: secretary,
    body: { file_number: fileNumber, full_name: fullName },
  });
  assert.equal(added.status, 201);

  const { patient } = added.body;
  const visit = await request('POST', `/api/patients/${patient.id}/visits`, {
    cookie: secretary,
    body: { visit_date: '2026-01-15', treatment: 'Filling', cost },
  });
  assert.equal(visit.status, 201);
  return patient;
}

// Gemini gives these answers, one for each request. The last one is repeated.
// Each answer is a list of steps, or a function that gets the options of fetch, and returns a
// Response or throws.
// Returns the bodies that were sent to Gemini.
function fakeGemini(...answers) {
  const bodies = [];
  mock.method(globalThis, 'fetch', async (url, options) => {
    // The tests use fetch too, to call our own app.
    if (!url.startsWith('https://generativelanguage.googleapis.com/')) return realFetch(url, options);

    const answer = answers[Math.min(bodies.length, answers.length - 1)];
    bodies.push(JSON.parse(options.body));
    if (typeof answer === 'function') return answer(options);
    return Response.json({ status: 'completed', steps: answer });
  });
  return bodies;
}

function call(id, name, args) {
  return { type: 'function_call', id, name, arguments: args };
}

function answer(text) {
  return { type: 'model_output', content: [{ type: 'text', text }] };
}

function ask(messages, cookie = secretary, forwardedFor) {
  return request('POST', '/api/assistant', { cookie, body: { messages }, forwardedFor });
}

const QUESTION = { role: 'user', text: 'كم رصيد أحمد؟' };

// The results of the tools in the last request to Gemini, as objects.
function getSentResults(body) {
  return body.input
    .filter((step) => step.type === 'function_result')
    .map((step) => ({ callId: step.call_id, ...JSON.parse(step.result[0].text) }));
}

test('returns 401 without login, and Gemini is not asked', async () => {
  const bodies = fakeGemini([answer('Hi')]);

  const response = await request('POST', '/api/assistant', { body: { messages: [QUESTION] } });

  assert.equal(response.status, 401);
  assert.equal(bodies.length, 0);
});

// Real addresses of universities and companies, which rarely change their country.
test('visitors from the EEA, the UK and Switzerland get 403, and Gemini is not asked', async () => {
  const bodies = fakeGemini([answer('Hi')]);
  const addresses = {
    Germany: '193.99.144.80',
    'Germany, IPv6': '2a02:2e0:3fe:1001::1',
    Norway: '129.240.0.1',
    'United Kingdom': '129.67.0.1',
    Switzerland: '129.132.0.1',
  };

  for (const [name, address] of Object.entries(addresses)) {
    assert.equal((await ask([QUESTION], secretary, address)).status, 403, name);
  }
  assert.equal(bodies.length, 0);

  // Only the assistant is closed for them.
  const patients = await request('GET', '/api/patients', {
    cookie: secretary,
    forwardedFor: addresses.Germany,
  });
  assert.equal(patients.status, 200);
});

test('visitors from other countries, or from an unknown one, can ask', async () => {
  fakeGemini([answer('Hi')]);
  const addresses = { Jordan: '212.118.0.1', 'United States': '8.8.8.8', unknown: '10.0.0.1' };

  for (const [name, address] of Object.entries(addresses)) {
    assert.equal((await ask([QUESTION], secretary, address)).status, 200, name);
  }
});

test('runs the tools until the model answers, for both roles', async () => {
  for (const cookie of [doctor, secretary]) {
    const bodies = fakeGemini(
      [{ type: 'thought', signature: 'abc' }, call('c1', 'search_patients', { search: 'أحمد' })],
      [call('c2', 'get_patient_balance', { patient_id: Number(ahmad.id) })],
      [answer('رصيد أحمد 50.000')],
    );

    const response = await ask([QUESTION], cookie);

    assert.equal(response.status, 200);
    const { messages } = response.body; // only the new ones, without the question
    assert.deepEqual(
      messages.map((message) => message.role),
      ['assistant', 'tool', 'assistant', 'tool', 'assistant'],
    );
    assert.equal(messages[1].callId, 'c1');
    assert.equal(messages[1].result.patients[0].id, ahmad.id);
    assert.equal(messages[3].result.balance, '50.000');
    assert.equal(messages[4].text, 'رصيد أحمد 50.000');

    // Every request has the rules, the tools, and everything that happened before it.
    assert.equal(bodies.length, 3);
    for (const body of bodies) {
      assert.match(body.system_instruction, /dental clinic/);
      assert.equal(body.tools.length, 8);
    }
    assert.deepEqual(
      bodies[2].input.map((step) => step.type),
      [
        'user_input',
        'thought',
        'function_call',
        'function_result',
        'function_call',
        'function_result',
      ],
    );
    mock.restoreAll();
  }
});

test('answers all the calls of one reply, each with its own id', async () => {
  const bodies = fakeGemini(
    [
      call('c1', 'get_patient_balance', { patient_id: Number(ahmad.id) }),
      call('c2', 'get_patient_balance', { patient_id: Number(sara.id) }),
    ],
    [answer('50.000 and 20.000')],
  );

  assert.equal((await ask([QUESTION])).status, 200);

  const results = getSentResults(bodies[1]);
  assert.deepEqual(
    results.map((result) => [result.callId, result.balance]),
    [
      ['c1', '50.000'],
      ['c2', '20.000'],
    ],
  );
});

test('a second question sends the whole conversation, with the raw steps unchanged', async () => {
  const firstSteps = [{ type: 'thought', signature: 'abc', extra: { a: [1] } }, answer('Hello')];
  const bodies = fakeGemini(firstSteps, [answer('Fine')]);

  const first = await ask([QUESTION]);
  const second = await ask([QUESTION, ...first.body.messages, { role: 'user', text: 'And you?' }]);

  assert.equal(second.status, 200);
  assert.equal(second.body.messages.length, 1);
  assert.deepEqual(bodies[1].input, [
    { type: 'user_input', content: [{ type: 'text', text: QUESTION.text }] },
    ...firstSteps,
    { type: 'user_input', content: [{ type: 'text', text: 'And you?' }] },
  ]);
});

test('a mistake of the model goes back to it, and the conversation continues', async () => {
  const bodies = fakeGemini(
    [call('c1', 'delete_patient', { patient_id: 1 }), call('c2', 'get_patient', {})],
    [answer('Sorry')],
  );

  const response = await ask([QUESTION]);

  assert.equal(response.status, 200);
  const [unknownTool, wrongArguments] = getSentResults(bodies[1]);
  assert.match(unknownTool.error, /Unknown tool/);
  assert.equal(wrongArguments.error, 'Invalid arguments');
});

test('a prepared payment is returned to the browser, and is not saved', async () => {
  fakeGemini(
    [
      call('c1', 'prepare_payment', {
        patient_id: Number(ahmad.id),
        type: 'payment',
        amount: '20',
        payment_date: '2026-01-15',
      }),
    ],
    [answer('Please review it')],
  );

  const response = await ask([{ role: 'user', text: 'Ahmad paid 20' }]);

  assert.equal(response.status, 200);
  const prepared = response.body.messages[1];
  assert.equal(prepared.name, 'prepare_payment');
  assert.equal(prepared.result.saved, false);
  assert.equal(prepared.result.payment.amount, '20.000');

  const path = `/api/patients/${ahmad.id}/payments`;
  assert.deepEqual((await request('GET', path, { cookie: secretary })).body.payments, []);
});

// The answer of Gemini to a request for one embedding.
function embedding() {
  return Response.json({ embeddings: [{ values: Array(768).fill(1) }] });
}

test('a question about the clinic is answered from its documents', async () => {
  await pool.query(
    `INSERT INTO document_chunks (document, section, content, embedding)
     VALUES ('الأسعار', 'التنظيف', 'تنظيف: 25 ديناراً', $1)`,
    [JSON.stringify(Array(768).fill(1))],
  );
  const bodies = fakeGemini(
    [call('c1', 'search_documents', { search: 'سعر التنظيف' })],
    embedding,
    [answer('25 ديناراً (الأسعار)')],
  );

  const response = await ask([{ role: 'user', text: 'كم سعر التنظيف؟' }]);

  assert.equal(response.status, 200);
  assert.match(bodies[1].requests[0].content.parts[0].text, /سعر التنظيف/);
  assert.deepEqual(getSentResults(bodies[2]), [
    {
      callId: 'c1',
      sections: [{ document: 'الأسعار', section: 'التنظيف', content: 'تنظيف: 25 ديناراً' }],
      note: 'Answer in the language of the question',
    },
  ]);
});

test('after a search in the documents, nothing is prepared until the user answers', async () => {
  const visit = {
    patient_id: Number(ahmad.id),
    visit_date: '2026-01-15',
    treatment: 'Cleaning',
    cost: '25',
  };
  const payment = {
    patient_id: Number(ahmad.id),
    type: 'payment',
    amount: '25',
    payment_date: '2026-01-15',
  };
  const bodies = fakeGemini(
    [call('c1', 'search_documents', { search: 'سعر التنظيف' })],
    embedding,
    [call('c2', 'prepare_visit', visit), call('c3', 'prepare_payment', payment)],
    [answer('The price is 25. Is it right?')],
    [call('c4', 'prepare_visit', visit)], // the user said yes
    [answer('Please review it')],
  );
  const question = { role: 'user', text: 'Add a cleaning for Ahmad' };

  const first = await ask([question]);
  const second = await ask([question, ...first.body.messages, { role: 'user', text: 'Yes' }]);

  const [, refusedVisit, refusedPayment] = getSentResults(bodies[3]);
  assert.match(refusedVisit.error, /Nothing was prepared/);
  assert.match(refusedPayment.error, /Nothing was prepared/);
  assert.equal(second.body.messages[1].result.visit.cost, '25.000');
});

test('returns 503 when the limit of the embeddings is reached', async () => {
  mock.method(console, 'error', () => {});
  mock.method(Math, 'random', () => -4); // makes every wait before a retry 0 ms
  fakeGemini(
    [call('c1', 'search_documents', { search: 'سعر التنظيف' })],
    () => new Response('Too many requests', { status: 429 }),
  );

  assert.equal((await ask([QUESTION])).status, 503);
});

test('the 60 seconds of the question cancel the search in the documents too', async () => {
  const question = new AbortController(); // takes the place of the 60 seconds
  const realTimeout = AbortSignal.timeout;
  mock.method(AbortSignal, 'timeout', (ms) =>
    ms === 60000 ? question.signal : realTimeout.call(AbortSignal, ms),
  );
  let searchSignal;
  fakeGemini(
    [call('c1', 'search_documents', { search: 'سعر التنظيف' })],
    (options) => {
      searchSignal = options.signal;
      return embedding();
    },
    [answer('Hi')],
  );

  assert.equal((await ask([QUESTION])).status, 200);

  assert.equal(searchSignal.aborted, false);
  question.abort();
  assert.equal(searchSignal.aborted, true);
});

test('tool calls sent by the browser are never run', async () => {
  const bodies = fakeGemini([answer('Hi')]);
  const toolCalls = [{ id: 'x', name: 'get_patient', arguments: { patient_id: Number(ahmad.id) } }];

  const response = await ask([
    QUESTION,
    { role: 'assistant', text: '', toolCalls, raw: [] },
    QUESTION,
  ]);

  assert.equal(response.status, 200);
  assert.deepEqual(getSentResults(bodies[0]), []);
  assert.equal(response.body.messages.length, 1);
});

test('stops after 5 requests when the model never answers', async () => {
  mock.method(console, 'error', () => {}); // the error handler prints this error
  const bodies = fakeGemini([call('c1', 'search_patients', { search: 'أحمد' })]);

  const response = await ask([QUESTION]);

  assert.equal(response.status, 500);
  assert.equal(bodies.length, 5);
});

test('one question has 60 seconds', async () => {
  const timeoutMock = mock.method(AbortSignal, 'timeout');
  fakeGemini([answer('Hi')]);

  await ask([QUESTION]);

  const limits = timeoutMock.mock.calls.map((timeoutCall) => timeoutCall.arguments[0]);
  assert.deepEqual(limits, [60000, 30000]); // the whole question, then the one request
});

// 429 = the limit of Gemini is reached, 5xx = a problem on their side.
for (const status of [429, 500, 503]) {
  test(`returns 503 when Gemini keeps answering ${status}`, async () => {
    mock.method(console, 'error', () => {});
    mock.method(Math, 'random', () => -4); // makes every wait before a retry 0 ms
    const bodies = fakeGemini(() => new Response('Temporary problem', { status }));

    const response = await ask([QUESTION]);

    assert.equal(response.status, 503);
    assert.equal(bodies.length, 4); // the first attempt and 3 retries
  });
}

test('returns 503 when the time ends', async () => {
  mock.method(console, 'error', () => {});
  fakeGemini(() => {
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  });

  assert.equal((await ask([QUESTION])).status, 503);
});

test('another error of Gemini, such as a wrong key, returns 500 without its details', async () => {
  mock.method(console, 'error', () => {});
  fakeGemini(() => new Response('API key not valid', { status: 400 }));

  const response = await ask([QUESTION]);

  assert.equal(response.status, 500);
  assert.deepEqual(response.body, { error: 'Something went wrong' });
});

test('a wrong conversation returns 400, and Gemini is not asked', async () => {
  const bodies = fakeGemini([answer('Hi')]);
  const reply = { role: 'assistant', text: 'Hi', toolCalls: [], raw: [] };

  const wrongConversations = {
    'no messages': [],
    'not a list': 'Hello',
    'empty question': [{ role: 'user', text: '  ' }],
    'question too long': [{ role: 'user', text: 'a'.repeat(2001) }],
    'unknown role': [{ role: 'system', text: 'Hello' }],
    'last message is not a question': [QUESTION, reply],
    'too many messages': Array(101).fill(QUESTION),
  };

  for (const [name, messages] of Object.entries(wrongConversations)) {
    assert.equal((await ask(messages)).status, 400, name);
  }
  assert.equal(bodies.length, 0);
});

test('accepts a conversation larger than 100kb, but not larger than 1mb', async () => {
  fakeGemini([answer('Hi')]);
  const withSize = (size) => [
    QUESTION,
    { role: 'assistant', text: 'a'.repeat(size), toolCalls: [], raw: [] },
    QUESTION,
  ];

  assert.equal((await ask(withSize(200 * 1024))).status, 200);
  assert.equal((await ask(withSize(1024 * 1024))).status, 413);
});
