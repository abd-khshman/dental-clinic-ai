import { after, afterEach, before, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { startTestApp, stopTestApp } from './helpers.js';
import { pool } from '../src/db.js';
import { saveChunks, searchDocuments, splitIntoChunks } from '../src/documents.js';

// A real database, but a fake fetch: Gemini is never called.

before(startTestApp);
after(stopTestApp);

beforeEach(async () => {
  process.env.EMBEDDING_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'fake-key';
  process.env.GEMINI_EMBEDDING_MODEL = 'fake-model';
  await pool.query('DELETE FROM document_chunks');
});
afterEach(() => mock.restoreAll());

// Replaces fetch with one that gives each text a vector. The number at the end of the text is the
// angle of its vector, so "near 10" is closer to "question 0" than "far 80" is.
function fakeGemini() {
  return mock.method(globalThis, 'fetch', async (url, { body }) => {
    const embeddings = JSON.parse(body).requests.map(({ content }) => {
      const degrees = Number(content.parts[0].text.match(/\d+$/)[0]);
      const angle = (degrees * Math.PI) / 180;
      return { values: [Math.cos(angle), Math.sin(angle), ...Array(766).fill(0)] };
    });
    return Response.json({ embeddings });
  });
}

function chunk(content) {
  return { document: 'Prices', section: 'Cleaning', content };
}

async function getSavedContents() {
  const result = await pool.query('SELECT content FROM document_chunks ORDER BY id');
  return result.rows.map((row) => row.content);
}

// --- Splitting ---

const MARKDOWN = `# Prices

## Cleaning

Costs 25.

- For both jaws.

## Fillings

Cost 30.
`;

test('splits a document into its sections, each one with the title of the document', () => {
  const chunks = [
    { document: 'Prices', section: 'Cleaning', content: 'Costs 25.\n\n- For both jaws.' },
    { document: 'Prices', section: 'Fillings', content: 'Cost 30.' },
  ];

  assert.deepEqual(splitIntoChunks(MARKDOWN), chunks);
  assert.deepEqual(splitIntoChunks(MARKDOWN.replaceAll('\n', '\r\n')), chunks); // saved on Windows
});

test('a document that would lose text is refused', () => {
  const wrongDocuments = [
    ['', /must start with/],
    ['## Cleaning\n\nCosts 25.', /must start with/], // no title
    ['# Prices\n\nLost text\n\n## Cleaning\n\nCosts 25.', /must start with/],
    ['# Prices', /has no "##" sections/],
    ['# Prices\n\n## Cleaning\n\n## Fillings\n\nCost 30.', /"Cleaning" of "Prices" is empty/],
  ];

  for (const [markdown, message] of wrongDocuments) {
    assert.throws(() => splitIntoChunks(markdown), message);
  }
});

test('the real documents of the clinic can all be split', async () => {
  const folder = new URL('../documents/', import.meta.url);
  const files = await readdir(folder);

  assert.ok(files.length > 0);
  for (const file of files) {
    const markdown = await readFile(new URL(file, folder), 'utf8');
    assert.doesNotThrow(() => splitIntoChunks(markdown), file);
  }
});

// --- Saving ---

test('the embedding is made from the titles and the text together', async () => {
  const fetchMock = fakeGemini();

  await saveChunks([chunk('Costs 25')]);

  const { requests } = JSON.parse(fetchMock.mock.calls[0].arguments[1].body);
  assert.equal(requests[0].content.parts[0].text, 'title: Prices - Cleaning | text: Costs 25');
});

test('saving again replaces the old chunks', async () => {
  fakeGemini();

  await saveChunks([chunk('old 1'), chunk('old 2')]);
  await saveChunks([chunk('new 3')]);

  assert.deepEqual(await getSavedContents(), ['new 3']);
});

test('the old chunks stay if the embeddings fail', async () => {
  fakeGemini();
  await saveChunks([chunk('old 1')]);

  mock.method(globalThis, 'fetch', async () => new Response('Wrong key', { status: 400 }));
  await assert.rejects(saveChunks([chunk('new 2')]), /Wrong key/);

  assert.deepEqual(await getSavedContents(), ['old 1']);
});

test('the old chunks stay if one of the new ones cannot be saved', async () => {
  fakeGemini();
  await saveChunks([chunk('old 1')]);

  const wrongChunk = { ...chunk('new 3'), section: null }; // section is NOT NULL
  await assert.rejects(saveChunks([chunk('new 2'), wrongChunk]), /null value/);

  assert.deepEqual(await getSavedContents(), ['old 1']);
});

// --- Searching ---

test('returns the 4 nearest chunks, the nearest first', async () => {
  fakeGemini();
  await saveChunks(['e 80', 'b 20', 'd 60', 'a 10', 'c 40'].map(chunk));

  const results = await searchDocuments('question 0');

  assert.deepEqual(results, ['a 10', 'b 20', 'c 40', 'd 60'].map(chunk));
});

test('without saved documents the result is empty, not an error', async () => {
  fakeGemini();

  assert.deepEqual(await searchDocuments('question 0'), []);
});
