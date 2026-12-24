import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const DOCTOR = { id: '1', name: 'Test Doctor', email: 'doctor@clinic.test', role: 'doctor' };

test.each(['/patients', '/', '/wrong-address'])('%s opens the patients page', async (url) => {
  fakeApi({ 'GET /api/auth/me': { status: 200, body: { user: DOCTOR } } });

  renderApp(url);

  await screen.findByRole('heading', { name: 'المرضى' });
});

test('without login the login page is shown, and the patients page opens after it', async () => {
  fakeApi({
    'GET /api/auth/me': { status: 401 },
    'POST /api/auth/login': { status: 200, body: { user: DOCTOR } },
  });

  renderApp('/patients');

  const emailInput = await screen.findByLabelText('البريد الإلكتروني');
  expect(screen.queryByRole('heading', { name: 'المرضى' })).toBeNull(); // queryBy may find nothing

  await userEvent.type(emailInput, 'doctor@clinic.test');
  await userEvent.type(screen.getByLabelText('كلمة السر'), 'secret');
  await userEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));

  await screen.findByRole('heading', { name: 'المرضى' });
});
