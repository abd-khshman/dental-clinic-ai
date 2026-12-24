import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { App } from '../src/App.jsx';

// Opens the app at a URL. MemoryRouter keeps the URL in memory instead of the address bar,
// so every test starts clean.
export function renderApp(url = '/') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <App />
    </MemoryRouter>,
  );
}
