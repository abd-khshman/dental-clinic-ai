import './env.js'; // keep this first: it chooses the test database
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';

const MIGRATIONS_FOLDER = new URL('../db/migrations/', import.meta.url);

export const PASSWORD = 'Test#Password1'; // the same for both test users

let server;
let baseUrl;

// Deletes everything in the test database and builds it again from the migrations.
async function resetDatabase() {
  const result = await pool.query('SELECT current_database() AS name');
  const { name } = result.rows[0];
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to reset "${name}": the test database name must end with _test`);
  }

  await pool.query('DROP SCHEMA public CASCADE');
  await pool.query('CREATE SCHEMA public');

  const files = await readdir(MIGRATIONS_FOLDER);
  for (const file of files.sort()) {
    await pool.query(await readFile(new URL(file, MIGRATIONS_FOLDER), 'utf8'));
  }
}

async function createUsers() {
  const passwordHash = await bcrypt.hash(PASSWORD, 4); // low cost = faster tests

  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Test Doctor', 'doctor@clinic.test', $1, 'doctor'),
            ('Test Secretary', 'secretary@clinic.test', $1, 'secretary')`,
    [passwordHash],
  );
}

// Call in before(): clean database, two users, and the app running on a free port.
export async function startTestApp() {
  await resetDatabase();
  await createUsers();

  server = app.listen(0, '127.0.0.1'); // 0 = let the system pick a free port
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

// Call in after(): without this, the test process would never finish.
export async function stopTestApp() {
  server?.close();
  server?.closeAllConnections();
  await pool.end();
}

// Sends a request, like Postman. Returns the status, the JSON body and the Set-Cookie header.
// forwardedFor: optional, the X-Forwarded-For header that a proxy would send
export async function request(method, path, { cookie, body, forwardedFor } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body) headers['Content-Type'] = 'application/json';
  if (forwardedFor) headers['X-Forwarded-For'] = forwardedFor;

  const response = await fetch(baseUrl + path, { method, headers, body: JSON.stringify(body) });
  const text = await response.text();

  return {
    status: response.status,
    body: text ? JSON.parse(text) : null, // 204 has no body
    setCookie: response.headers.get('set-cookie'),
  };
}

// Logs in as 'doctor' or 'secretary' and returns the cookie for the next requests.
export async function loginAs(role) {
  const response = await request('POST', '/api/auth/login', {
    body: { email: `${role}@clinic.test`, password: PASSWORD },
  });

  return response.setCookie.split(';')[0]; // only the "token=..." part
}
