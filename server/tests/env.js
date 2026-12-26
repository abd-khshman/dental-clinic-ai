// Points the app at the test database, and at a small copy of the React files.
// Must be imported before anything from src/.
import { fileURLToPath } from 'node:url';

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is missing. Add it to .env (see .env.example)');
}

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = 'test-secret';
process.env.TRUST_PROXY_HOPS = '1'; // as if one proxy is in front of the app
process.env.CLIENT_FOLDER = fileURLToPath(new URL('./fakeClient', import.meta.url));
