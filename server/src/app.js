import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { pool } from './db.js';
import { assistantRouter } from './routes/assistant.js';
import { auditLogRouter } from './routes/auditLog.js';
import { authRouter } from './routes/auth.js';
import { patientsRouter } from './routes/patients.js';
import { paymentsRouter } from './routes/payments.js';
import { visitsRouter } from './routes/visits.js';

// The React files, made by `npm run build` in client/. In development this folder is not needed,
// because Vite serves React. The tests use their own folder.
const CLIENT_FOLDER =
  process.env.CLIENT_FOLDER || fileURLToPath(new URL('../../client/dist', import.meta.url));

// The app without a port: index.js starts it for real, and the tests start their own copy.
export const app = express();

// How many proxies of the hosting service each request passes through. Express then takes the
// visitor's address (req.ip) from the X-Forwarded-For header, and the login limit counts by it.
// 0 = no proxy, so the header is ignored. If the number is too high, visitors can fake their address.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));

// The assistant gets a whole conversation, which can be larger than the normal limit of 100kb.
// This line must come first, because the next one would refuse the large body.
app.use('/api/assistant', express.json({ limit: '1mb' }));
app.use(express.json()); // parses JSON request bodies into req.body
app.use(cookieParser()); // parses cookies into req.cookies
app.use('/api/auth', authRouter);
// These two have /patients/:id/... paths, so they come before patientsRouter, which would check
// the login first and hide a missing requireAuth in their files from the tests.
app.use('/api', visitsRouter);
app.use('/api', paymentsRouter);
app.use('/api/patients', patientsRouter);
app.use('/api/audit-log', auditLogRouter);
app.use('/api/assistant', assistantRouter);

// Checks that the server is running and can reach the database.
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

// An unknown /api path must not reach the React page below.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// The React files that really exist, such as / and /assets/index.js.
app.use(express.static(CLIENT_FOLDER));

// Any other path, such as /patients/5, is a page of React Router and not a file. The browser gets
// index.html, and React chooses the page from the URL. The braces make it match / too.
app.get('/{*path}', (req, res) => {
  res.sendFile('index.html', { root: CLIENT_FOLDER });
});

// Error handler: must come after all routes and must have 4 parameters.
// The client gets a short message; the details stay in our terminal.
app.use((error, req, res, next) => {
  const isClientError = error.status >= 400 && error.status < 500;
  if (isClientError) {
    return res.status(error.status).json({ error: 'Invalid request' });
  }

  console.error('Unexpected error:', error);
  res.status(500).json({ error: 'Something went wrong' });
});
