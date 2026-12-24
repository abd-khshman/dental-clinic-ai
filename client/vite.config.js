import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()], // lets Vite understand JSX
  server: {
    // Development only: requests that start with /api are passed to Express. The browser talks to
    // one address, so the login cookie works without CORS.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  // Read only by Vitest (npm test).
  test: {
    environment: 'jsdom', // a fake browser, because Node has no document
    setupFiles: './tests/setup.js', // runs before each test file
    testTimeout: 15000, // 15 seconds. The default 5 is too short when the computer is busy
  },
});
