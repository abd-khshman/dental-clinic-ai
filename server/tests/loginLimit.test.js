import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, request, startTestApp, stopTestApp } from './helpers.js';

// In its own file, because every test file starts counting from zero.
before(startTestApp);
after(stopTestApp);

function login(password) {
  return request('POST', '/api/auth/login', { body: { email: 'doctor@clinic.test', password } });
}

// The order matters: the second test uses all the allowed attempts.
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
