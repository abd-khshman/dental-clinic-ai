import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { PASSWORD, loginAs, request, startTestApp, stopTestApp } from './helpers.js';

before(startTestApp);
after(stopTestApp);

function login(body) {
  return request('POST', '/api/auth/login', { body });
}

function getMe(cookie) {
  return request('GET', '/api/auth/me', { cookie });
}

describe('POST /api/auth/login', () => {
  test('correct login returns the user and sets a safe cookie', async () => {
    const response = await login({ email: 'doctor@clinic.test', password: PASSWORD });

    assert.equal(response.status, 200);
    // deepEqual also proves that password_hash is not in the response
    assert.deepEqual(response.body.user, {
      id: '1',
      name: 'Test Doctor',
      email: 'doctor@clinic.test',
      role: 'doctor',
    });
    assert.match(response.setCookie, /^token=.+HttpOnly.+SameSite=Strict/);
  });

  test('email works in capital letters', async () => {
    const response = await login({ email: 'DOCTOR@clinic.test', password: PASSWORD });

    assert.equal(response.status, 200);
  });

  test('wrong password and unknown email get the same answer', async () => {
    const wrongPassword = await login({ email: 'doctor@clinic.test', password: 'wrong' });
    const unknownEmail = await login({ email: 'nobody@clinic.test', password: PASSWORD });

    assert.equal(wrongPassword.status, 401);
    assert.equal(wrongPassword.setCookie, null);
    assert.deepEqual(unknownEmail, wrongPassword);
  });

  test('missing or invalid input returns 400', async () => {
    const invalidBodies = [
      undefined,
      { email: 'doctor@clinic.test' },
      { password: PASSWORD },
      { email: 'not-an-email', password: PASSWORD },
    ];

    for (const body of invalidBodies) {
      const response = await login(body);
      assert.equal(response.status, 400, `body: ${JSON.stringify(body)}`);
    }
  });
});

describe('GET /api/auth/me', () => {
  test('returns the logged-in user', async () => {
    const response = await getMe(await loginAs('secretary'));

    assert.equal(response.status, 200);
    assert.equal(response.body.user.email, 'secretary@clinic.test');
  });

  test('without a cookie returns 401', async () => {
    const response = await getMe();

    assert.equal(response.status, 401);
  });

  test('a token with a changed role returns 401', async () => {
    const cookie = await loginAs('secretary');
    const [header, payload, signature] = cookie.replace('token=', '').split('.');

    // Change the role inside the token, but keep the old signature.
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    data.role = 'doctor';
    const changedPayload = Buffer.from(JSON.stringify(data)).toString('base64url');

    const response = await getMe(`token=${header}.${changedPayload}.${signature}`);

    assert.equal(response.status, 401);
  });

  test('an expired token returns 401', async () => {
    const expiredToken = jwt.sign({ userId: '1', role: 'doctor' }, process.env.JWT_SECRET, {
      expiresIn: -1, // ended one second ago
    });

    const response = await getMe(`token=${expiredToken}`);

    assert.equal(response.status, 401);
  });
});

describe('POST /api/auth/logout', () => {
  test('clears the cookie', async () => {
    const response = await request('POST', '/api/auth/logout', {
      cookie: await loginAs('doctor'),
    });

    assert.equal(response.status, 204);
    assert.match(response.setCookie, /^token=;.+Expires=Thu, 01 Jan 1970/);
  });
});
