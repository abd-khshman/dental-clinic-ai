import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const DOCTOR = { id: '1', name: 'Test Doctor', email: 'doctor@clinic.test', role: 'doctor' };
const WRONG_LOGIN = 'البريد الإلكتروني أو كلمة السر غير صحيحة.';
const SERVER_ERROR = 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى بعد قليل.';

// Opens the app for someone who is not logged in. loginAnswer is what the login request gets.
async function openLoginPage(loginAnswer) {
  const fakeFetch = fakeApi({
    'GET /api/auth/me': { status: 401 },
    'POST /api/auth/login': loginAnswer,
  });
  renderApp();
  await screen.findByLabelText('البريد الإلكتروني'); // waits until /me has answered

  fakeFetch.mockClear(); // forget the /me request, so tests count only what comes after it
  return fakeFetch;
}

// Fills the form like a user. An empty text leaves the field empty.
async function submitLogin(email, password) {
  if (email) await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), email);
  if (password) await userEvent.type(screen.getByLabelText('كلمة السر'), password);
  await userEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));
}

describe('checks before sending', () => {
  test('empty fields show a message each, and nothing is sent', async () => {
    const fakeFetch = await openLoginPage();

    await submitLogin('', '');

    expect(screen.getAllByText('هذا الحقل مطلوب')).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getByLabelText('البريد الإلكتروني'));
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  test('a wrong email shows a message, and nothing is sent', async () => {
    const fakeFetch = await openLoginPage();

    await submitLogin('doctor', 'secret');

    screen.getByText('اكتب بريداً إلكترونياً صحيحاً'); // getBy fails the test if it is missing
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  test('the message changes with the language', async () => {
    await openLoginPage();
    await submitLogin('doctor', 'secret');

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    screen.getByText('Enter a valid email address');
    expect(document.documentElement.dir).toBe('ltr');
  });
});

describe('login', () => {
  test('a correct login sends the email and password, and opens the app', async () => {
    const fakeFetch = await openLoginPage({ status: 200, body: { user: DOCTOR } });

    await submitLogin('doctor@clinic.test', 'secret');

    await screen.findByText('Test Doctor');
    const [, options] = fakeFetch.mock.calls[0]; // the arguments of the first request
    expect(JSON.parse(options.body)).toEqual({ email: 'doctor@clinic.test', password: 'secret' });
  });

  test('a visitor enters with the demo account, without typing anything', async () => {
    const demoUser = { id: '3', name: 'Demo', email: 'demo@clinic.test', role: 'secretary' };
    const fakeFetch = await openLoginPage({ status: 200, body: { user: demoUser } });

    await userEvent.click(screen.getByRole('button', { name: 'جرّب الموقع كسكرتير' }));

    await screen.findByText('Demo');
    const [, options] = fakeFetch.mock.calls[0];
    expect(JSON.parse(options.body)).toEqual({
      email: 'demo@clinic.test',
      password: 'try-the-clinic',
    });
  });

  test('a wrong password shows a message, and the user can try again', async () => {
    await openLoginPage({ status: 401 });

    await submitLogin('doctor@clinic.test', 'wrong');

    await screen.findByText(WRONG_LOGIN);
    expect(screen.getByRole('button', { name: 'تسجيل الدخول' }).disabled).toBe(false);
  });

  test('too many wrong logins show a different message', async () => {
    await openLoginPage({ status: 429 });

    await submitLogin('doctor@clinic.test', 'wrong');

    await screen.findByText('محاولات كثيرة غير صحيحة. حاول مرة أخرى بعد 15 دقيقة.');
  });

  test('a server that is off shows a different message', async () => {
    await openLoginPage('offline');

    await submitLogin('doctor@clinic.test', 'secret');

    await screen.findByText(SERVER_ERROR);
  });
});

describe('after login', () => {
  test('a refresh keeps the user logged in', async () => {
    fakeApi({ 'GET /api/auth/me': { status: 200, body: { user: DOCTOR } } });
    renderApp();

    await screen.findByText('Test Doctor');
  });

  test('logout goes back to the login page', async () => {
    fakeApi({
      'GET /api/auth/me': { status: 200, body: { user: DOCTOR } },
      'POST /api/auth/logout': { status: 204 },
    });
    renderApp();

    await userEvent.click(await screen.findByRole('button', { name: 'تسجيل الخروج' }));

    await screen.findByLabelText('كلمة السر');
  });

  test('a failed logout keeps the user in the app, with a message', async () => {
    fakeApi({
      'GET /api/auth/me': { status: 200, body: { user: DOCTOR } },
      'POST /api/auth/logout': 'offline',
    });
    renderApp();

    await userEvent.click(await screen.findByRole('button', { name: 'تسجيل الخروج' }));

    await screen.findByText(SERVER_ERROR);
    screen.getByText('Test Doctor');
  });
});
