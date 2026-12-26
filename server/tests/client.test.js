import './env.js'; // keep this first: it chooses the folder of the React files
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { app } from '../src/app.js';

// These tests do not use the database, so they start the app without startTestApp.
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1'); // 0 = let the system pick a free port
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  server.closeAllConnections();
});

async function get(path) {
  const response = await fetch(baseUrl + path);
  return {
    status: response.status,
    type: response.headers.get('content-type'),
    text: await response.text(),
  };
}

test('/ returns the React page', async () => {
  const response = await get('/');

  assert.equal(response.status, 200);
  assert.match(response.type, /text\/html/);
  assert.match(response.text, /Fake React page/);
});

test('a page of React Router returns the React page too, as after a refresh', async () => {
  for (const path of ['/patients', '/patients/5', '/patients?search=omar&page=2']) {
    const response = await get(path);

    assert.equal(response.status, 200, path);
    assert.match(response.text, /Fake React page/, path);
  }
});

test('a file that exists is returned as it is', async () => {
  const response = await get('/assets/index.js');

  assert.equal(response.status, 200);
  assert.match(response.type, /javascript/);
  assert.match(response.text, /fake React code/);
});

test('an unknown /api path returns 404 as JSON, not the React page', async () => {
  const response = await get('/api/unknown');

  assert.equal(response.status, 404);
  assert.deepEqual(JSON.parse(response.text), { error: 'Not found' });
});
