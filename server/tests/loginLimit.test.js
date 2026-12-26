import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, request, startTestApp, stopTestApp } from './helpers.js';

// In its own file, because every test file starts counting from zero.
before(startTestApp);
after(stopTestApp);

function login(password, forwardedFor) {
  return request('POST', '/api/auth/login', {
    body: { email: 'doctor@clinic.test', password },
    forwardedFor,
  });
}

// The order matters: the second test uses all the allowed attempts of our own address.
test('correct logins are not counted', async () => {
  for (let i = 1; i <= 11; i++) {
    const response = await login(PASSWORD);
    assert.equal(response.status, 200, `login number ${i}`);
  }
});

test('after 10 failed logins, even the correct password returns 429', async () => {
  for (let i = 1; i <= 10; i++) {
    const response = await login('wrong');
    assert.equal(response.status, 401, `attempt number ${i}`);
  }

  const response = await login(PASSWORD);

  assert.equal(response.status, 429);
  assert.deepEqual(response.body, { error: 'Too many failed logins. Try again later' });
  assert.equal(response.setCookie, null);
});

test('behind a proxy, another visitor is not blocked', async () => {
  const response = await login(PASSWORD, '203.0.113.5');

  assert.equal(response.status, 200);
});

// The proxy adds the real address at the end. Anything before it was sent by the visitor.
test('a visitor cannot pass the limit with fake addresses', async () => {
  for (let i = 1; i <= 10; i++) {
    const response = await login('wrong', `10.0.0.${i}, 203.0.113.9`);
    assert.equal(response.status, 401, `attempt number ${i}`);
  }

  const response = await login(PASSWORD, '10.0.0.11, 203.0.113.9');

  assert.equal(response.status, 429);
});
