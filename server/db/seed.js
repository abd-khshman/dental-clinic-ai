// Creates the first two staff accounts. Safe to run more than once.
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';

const BCRYPT_COST = 10;

const users = [
  {
    name: 'Test Doctor',
    email: 'doctor@clinic.test',
    role: 'doctor',
    password: process.env.SEED_DOCTOR_PASSWORD,
  },
  {
    name: 'Test Secretary',
    email: 'secretary@clinic.test',
    role: 'secretary',
    password: process.env.SEED_SECRETARY_PASSWORD,
  },
];

async function createUser(user) {
  if (!user.password) {
    throw new Error(`No password set for ${user.email}. Check the SEED_ variables in .env`);
  }

  const passwordHash = await bcrypt.hash(user.password, BCRYPT_COST);

  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING`,
    [user.name, user.email, passwordHash, user.role],
  );

  if (result.rowCount === 1) {
    console.log(`Created ${user.role}: ${user.email}`);
  } else {
    console.log(`Skipped ${user.email}: already exists`);
  }
}

try {
  for (const user of users) {
    await createUser(user);
  }
} catch (error) {
  console.error('Seed failed:', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
