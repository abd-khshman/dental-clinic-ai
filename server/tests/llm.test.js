import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { generateReply } from '../src/llm/index.js';

// These tests use a fake fetch: no internet, no real key, and nothing is counted by Gemini.
// They do not need the database either, so helpers.js is not used.

const QUESTION = { role: 'user', text: 'Hello' };

beforeEach(() => {
  process.env.LLM_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'fake-key';
  process.env.GEMINI_MODEL = 'fake-model';
});

// Puts the real fetch and the real clock back.
afterEach(() => {
  mock.restoreAll();
  mock.timers.reset();
});

// Replaces fetch with one that always gives this answer. Returns the mock, to check what was sent.
function fakeGemini(body, status = 200) {
  return mock.method(globalThis, 'fetch', async () => Response.json(body, { status }));
}

// Makes fetch fail this many times, then answer. Returns the time of each attempt, in ms from the start.
function failThenAnswer(failures, fail) {
  const times = [];
  mock.method(globalThis, 'fetch', async () => {
    times.push(Date.now());
    if (times.length <= failures) return fail();
    return Response.json({ status: 'completed', steps: [modelOutput('Hi')] });
  });
  return times;
}

// Calls generateReply with a fake clock that moves by itself, so the tests never really wait.
async function askWithFakeClock() {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] }); // starts at 0
  mock.method(Math, 'random', () => 0); // no random part, so the waits are exact

  let isFinished = false;
  const promise = generateReply({ instructions: 'Be short', messages: [QUESTION] });
  promise.catch(() => {}).finally(() => (isFinished = true)); // the test itself checks the error

  while (!isFinished) {
    await new Promise(setImmediate); // lets the code run until it waits for the clock
    mock.timers.tick(100);
  }
  return promise;
}

function modelOutput(...texts) {
  return { type: 'model_output', content: texts.map((text) => ({ type: 'text', text })) };
}

test('sends the instructions and the messages to Gemini, and asks it not to store them', async () => {
  const fetchMock = fakeGemini({ status: 'completed', steps: [modelOutput('Hi')] });

  await generateReply({ instructions: 'Be short', messages: [QUESTION] });

  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers['x-goog-api-key'], 'fake-key');
  assert.deepEqual(JSON.parse(options.body), {
    model: 'fake-model',
    system_instruction: 'Be short',
    input: [{ type: 'user_input', content: [{ type: 'text', text: 'Hello' }] }],
    store: false,
  });
});

test('returns the text of the reply, without the thoughts', async () => {
  const thought = { type: 'thought', signature: 'abc' };
  fakeGemini({ status: 'completed', steps: [thought, modelOutput('Good ', 'morning')] });

  const reply = await generateReply({ instructions: 'Be short', messages: [QUESTION] });

  assert.equal(reply.role, 'assistant');
  assert.equal(reply.text, 'Good morning');
});

test('sends an earlier reply back exactly as Gemini wrote it', async () => {
  const steps = [{ type: 'thought', signature: 'abc' }, modelOutput('Hi')];
  const fetchMock = fakeGemini({ status: 'completed', steps });

  const reply = await generateReply({ instructions: 'Be short', messages: [QUESTION] });
  await generateReply({
    instructions: 'Be short',
    messages: [QUESTION, reply, { role: 'user', text: 'And you?' }],
  });

  const secondBody = JSON.parse(fetchMock.mock.calls[1].arguments[1].body);
  assert.deepEqual(secondBody.input, [
    { type: 'user_input', content: [{ type: 'text', text: 'Hello' }] },
    ...steps,
    { type: 'user_input', content: [{ type: 'text', text: 'And you?' }] },
  ]);
});

test('an error such as a wrong key is thrown with its status and message, without a retry', async () => {
  const fetchMock = fakeGemini({ error: { code: 400, message: 'API key not valid' } }, 400);

  await assert.rejects(askWithFakeClock(), (error) => {
    assert.match(error.message, /400/);
    assert.match(error.message, /API key not valid/);
    assert.equal(error.llmStatus, 400);
    // Our error handler would send error.status to the browser, as if the user made the mistake.
    assert.equal(error.status, undefined);
    return true;
  });
  assert.equal(fetchMock.mock.callCount(), 1);
});

for (const status of [408, 429, 500, 503]) {
  test(`tries again after a ${status}`, async () => {
    const times = failThenAnswer(1, () => new Response('Temporary problem', { status }));

    const reply = await askWithFakeClock();

    assert.equal(reply.text, 'Hi');
    assert.deepEqual(times, [0, 1000]);
  });
}

test('tries again when there is no connection', async () => {
  const times = failThenAnswer(1, () => {
    throw new TypeError('fetch failed'); // what the real fetch throws
  });

  const reply = await askWithFakeClock();

  assert.equal(reply.text, 'Hi');
  assert.equal(times.length, 2);
});

test('waits 1, 2, then 4 seconds, and stops after 3 retries', async () => {
  const times = failThenAnswer(Infinity, () => new Response('Too many requests', { status: 429 }));

  await assert.rejects(askWithFakeClock(), (error) => {
    assert.match(error.message, /Too many requests/);
    assert.equal(error.llmStatus, 429);
    return true;
  });
  assert.deepEqual(times, [0, 1000, 3000, 7000]);
});

test('does not try again when the 30 seconds have ended', async () => {
  const timeoutMock = mock.method(AbortSignal, 'timeout');
  const times = failThenAnswer(Infinity, () => {
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  });

  await assert.rejects(askWithFakeClock(), { name: 'TimeoutError' });
  assert.equal(times.length, 1);
  assert.deepEqual(timeoutMock.mock.calls[0].arguments, [30000]);
  // The signal must really reach fetch, or nothing would be cancelled.
  assert.equal(fetch.mock.calls[0].arguments[1].signal, timeoutMock.mock.calls[0].result);
});

test('the signal of the caller cancels the request too', async () => {
  const fetchMock = fakeGemini({ status: 'completed', steps: [modelOutput('Hi')] });
  const controller = new AbortController();

  await generateReply({
    instructions: 'Be short',
    messages: [QUESTION],
    signal: controller.signal,
  });

  const sentSignal = fetchMock.mock.calls[0].arguments[1].signal;
  assert.equal(sentSignal.aborted, false);
  controller.abort();
  assert.equal(sentSignal.aborted, true);
});

test('an error that is not JSON still gives a clear message', async () => {
  mock.method(globalThis, 'fetch', async () => new Response('<h1>Bad gateway</h1>', { status: 502 }));

  await assert.rejects(askWithFakeClock(), /502/);
});

test('a reply that was cut is an error, not half an answer', async () => {
  fakeGemini({ status: 'incomplete', steps: [modelOutput('The balance is')] });

  await assert.rejects(
    generateReply({ instructions: 'Be short', messages: [QUESTION] }),
    /incomplete/,
  );
});

test('a reply without text is an error', async () => {
  fakeGemini({ status: 'completed', steps: [] });

  await assert.rejects(generateReply({ instructions: 'Be short', messages: [QUESTION] }), /no text/);
});

// --- Tools ---

const BALANCE_TOOL = {
  name: 'get_patient_balance',
  description: 'Returns the balance of one patient',
  parameters: {
    type: 'object',
    properties: { patient_id: { type: 'integer' } },
    required: ['patient_id'],
  },
};

// A step in which Gemini asks for the balance of a patient.
function balanceCall(id, patientId) {
  return {
    type: 'function_call',
    id,
    name: 'get_patient_balance',
    arguments: { patient_id: patientId },
  };
}

function askWithTools(messages = [QUESTION]) {
  return generateReply({ instructions: 'Be short', messages, tools: [BALANCE_TOOL] });
}

test('sends the tools in the format of Gemini', async () => {
  const fetchMock = fakeGemini({ status: 'completed', steps: [modelOutput('Hi')] });

  const reply = await askWithTools();

  const body = JSON.parse(fetchMock.mock.calls[0].arguments[1].body);
  assert.deepEqual(body.tools, [{ type: 'function', ...BALANCE_TOOL }]);
  assert.deepEqual(reply.toolCalls, []); // the model may answer without using them
});

test('a reply that asks for a tool has the call, and no text is not an error', async () => {
  fakeGemini({ status: 'requires_action', steps: [balanceCall('call-1', 5)] });

  const reply = await askWithTools();

  assert.equal(reply.text, '');
  assert.deepEqual(reply.toolCalls, [
    { id: 'call-1', name: 'get_patient_balance', arguments: { patient_id: 5 } },
  ]);
});

test('returns all the calls when one reply asks for several', async () => {
  fakeGemini({
    status: 'requires_action',
    steps: [balanceCall('call-1', 5), balanceCall('call-2', 6)],
  });

  const reply = await askWithTools();

  assert.deepEqual(
    reply.toolCalls.map((call) => [call.id, call.arguments.patient_id]),
    [
      ['call-1', 5],
      ['call-2', 6],
    ],
  );
});

test('finds the call even when the status is "completed"', async () => {
  fakeGemini({ status: 'completed', steps: [balanceCall('call-1', 5)] });

  const reply = await askWithTools();

  assert.equal(reply.toolCalls.length, 1);
});

test('sends the results of the tools after the unchanged reply that asked for them', async () => {
  const steps = [
    { type: 'thought', signature: 'abc' },
    balanceCall('call-1', 5),
    balanceCall('call-2', 6),
  ];
  const fetchMock = fakeGemini({ status: 'requires_action', steps });

  const reply = await askWithTools();
  await askWithTools([
    QUESTION,
    reply,
    { role: 'tool', callId: 'call-1', name: 'get_patient_balance', result: { balance: '25.500' } },
    { role: 'tool', callId: 'call-2', name: 'get_patient_balance', result: { error: 'Not found' } },
  ]);

  const secondBody = JSON.parse(fetchMock.mock.calls[1].arguments[1].body);
  assert.deepEqual(secondBody.input, [
    { type: 'user_input', content: [{ type: 'text', text: 'Hello' }] },
    ...steps,
    {
      type: 'function_result',
      call_id: 'call-1',
      name: 'get_patient_balance',
      result: [{ type: 'text', text: '{"balance":"25.500"}' }],
    },
    {
      type: 'function_result',
      call_id: 'call-2',
      name: 'get_patient_balance',
      result: [{ type: 'text', text: '{"error":"Not found"}' }],
    },
  ]);
});

test('"requires_action" without a call or text is an error', async () => {
  fakeGemini({ status: 'requires_action', steps: [] });

  await assert.rejects(askWithTools(), /no text and no tool calls/);
});

test('a call in a reply that was cut is an error, because its arguments may be missing', async () => {
  fakeGemini({ status: 'incomplete', steps: [balanceCall('call-1', 5)] });

  await assert.rejects(askWithTools(), /incomplete/);
});

// --- Settings ---

test('a missing key gives a clear error, and nothing is sent', async () => {
  delete process.env.GEMINI_API_KEY;
  const fetchMock = fakeGemini({});

  await assert.rejects(
    generateReply({ instructions: 'Be short', messages: [QUESTION] }),
    /GEMINI_API_KEY/,
  );
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('an unknown provider gives a clear error', async () => {
  process.env.LLM_PROVIDER = 'unknown';

  await assert.rejects(
    generateReply({ instructions: 'Be short', messages: [QUESTION] }),
    /Unknown LLM_PROVIDER "unknown"/,
  );
});
