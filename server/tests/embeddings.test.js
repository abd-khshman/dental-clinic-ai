import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { embedDocuments, embedQuery } from '../src/embeddings/index.js';

// Like llm.test.js: a fake fetch, so there is no internet, no real key and no database.

const CHUNKS = [
  { title: 'Prices', text: 'Cleaning costs 25' },
  { title: 'Appointments', text: 'Closed on Friday' },
];

beforeEach(() => {
  process.env.EMBEDDING_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'fake-key';
  process.env.GEMINI_EMBEDDING_MODEL = 'fake-model';
});

afterEach(() => mock.restoreAll());

// A vector of the right size, filled with one number so that the tests can recognize it.
function vectorOf(number, size = 768) {
  return Array(size).fill(number);
}

// Replaces fetch with one that answers with these vectors. Returns the mock, to check what was sent.
function fakeGemini(...vectors) {
  const body = { embeddings: vectors.map((values) => ({ values })) };
  return mock.method(globalThis, 'fetch', async () => Response.json(body));
}

function getSentBody(fetchMock) {
  return JSON.parse(fetchMock.mock.calls[0].arguments[1].body);
}

test('sends all the chunks in one request, each one as a document with its title', async () => {
  const fetchMock = fakeGemini(vectorOf(1), vectorOf(2));

  await embedDocuments(CHUNKS);

  assert.equal(fetchMock.mock.callCount(), 1);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(
    url,
    'https://generativelanguage.googleapis.com/v1beta/models/fake-model:batchEmbedContents',
  );
  assert.equal(options.method, 'POST');
  assert.equal(options.headers['x-goog-api-key'], 'fake-key');
  assert.deepEqual(getSentBody(fetchMock), {
    requests: [
      {
        model: 'models/fake-model',
        content: { parts: [{ text: 'title: Prices | text: Cleaning costs 25' }] },
        embedContentConfig: { outputDimensionality: 768 },
      },
      {
        model: 'models/fake-model',
        content: { parts: [{ text: 'title: Appointments | text: Closed on Friday' }] },
        embedContentConfig: { outputDimensionality: 768 },
      },
    ],
  });
});

test('returns one vector for each chunk, in the same order', async () => {
  fakeGemini(vectorOf(1), vectorOf(2));

  assert.deepEqual(await embedDocuments(CHUNKS), [vectorOf(1), vectorOf(2)]);
});

test('sends a question as a search, not as a document, and returns one vector', async () => {
  const fetchMock = fakeGemini(vectorOf(3));

  const vector = await embedQuery('price of cleaning');

  const { requests } = getSentBody(fetchMock);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].content, {
    parts: [{ text: 'task: search result | query: price of cleaning' }],
  });
  assert.deepEqual(vector, vectorOf(3));
});

test('a vector of another size is an error', async () => {
  fakeGemini(vectorOf(1, 3072));

  await assert.rejects(embedQuery('price'), /Expected a vector of 768 numbers, but got 3072/);
});

test('a missing vector is an error, so no chunk gets the vector of another one', async () => {
  fakeGemini(vectorOf(1));

  await assert.rejects(embedDocuments(CHUNKS), /Expected 2 vectors, but got 1/);
});

test('an error is thrown with its status and message', async () => {
  mock.method(globalThis, 'fetch', async () => new Response('API key not valid', { status: 400 }));

  await assert.rejects(embedQuery('price'), (error) => {
    assert.match(error.message, /400: API key not valid/);
    assert.equal(error.llmStatus, 400);
    assert.equal(error.status, undefined); // the user did not make this mistake
    return true;
  });
});

// The waits and the number of retries are tested in llm.test.js.
test('tries again when the limit is reached', async () => {
  const fetchMock = fakeGemini(vectorOf(1));
  fetchMock.mock.mockImplementationOnce(async () => new Response('Too many', { status: 429 }));
  mock.method(globalThis, 'setTimeout', (callback) => setImmediate(callback)); // no real waiting

  assert.deepEqual(await embedQuery('price'), vectorOf(1));
  assert.equal(fetchMock.mock.callCount(), 2);
});

test('has a limit of 30 seconds, and the signal of the caller cancels it too', async () => {
  const timeoutMock = mock.method(AbortSignal, 'timeout');
  const fetchMock = fakeGemini(vectorOf(1));
  const controller = new AbortController();

  await embedQuery('price', { signal: controller.signal });

  assert.deepEqual(timeoutMock.mock.calls[0].arguments, [30000]);
  const sentSignal = fetchMock.mock.calls[0].arguments[1].signal;
  assert.equal(sentSignal.aborted, false);
  controller.abort();
  assert.equal(sentSignal.aborted, true);
});

test('a missing key or model gives a clear error, and nothing is sent', async () => {
  const fetchMock = fakeGemini(vectorOf(1));

  for (const name of ['GEMINI_API_KEY', 'GEMINI_EMBEDDING_MODEL']) {
    const value = process.env[name];
    delete process.env[name];
    await assert.rejects(embedQuery('price'), /must be set in \.env/, name);
    process.env[name] = value;
  }
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('an unknown provider gives a clear error', async () => {
  process.env.EMBEDDING_PROVIDER = 'unknown';

  await assert.rejects(embedQuery('price'), /Unknown EMBEDDING_PROVIDER "unknown"/);
});
