import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { fakeApi } from './helpers.js';
import { renderApp } from './renderApp.jsx';

const SECRETARY = {
  id: '2',
  name: 'Test Secretary',
  email: 'secretary@clinic.test',
  role: 'secretary',
};

// Opens the app for a logged-in user, and waits until the menu is shown.
async function openApp() {
  fakeApi({ 'GET /api/auth/me': { status: 200, body: { user: SECRETARY } } });
  renderApp('/patients');
  return screen.findByRole('navigation', { name: 'القائمة الرئيسية' });
}

test('shows who is logged in', async () => {
  await openApp();

  screen.getByText('Test Secretary');
  screen.getByText('سكرتيرة');
  screen.getByText('secretary@clinic.test');
});

test('the menu marks the current page', async () => {
  const menu = await openApp();

  const link = within(menu).getByRole('link', { name: 'المرضى' });
  expect(link.getAttribute('aria-current')).toBe('page');
});

test('the language button changes the texts and the direction', async () => {
  await openApp();

  await userEvent.click(screen.getByRole('button', { name: 'English' }));

  screen.getByRole('heading', { name: 'Patients' });
  screen.getByText('Secretary');
  expect(document.documentElement.dir).toBe('ltr');
});
