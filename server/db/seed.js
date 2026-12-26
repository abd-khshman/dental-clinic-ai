// Creates the first staff accounts, and the demo account. Safe to run more than once.
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';

const BCRYPT_COST = 10;

const users = [
  {
    name: 'د. ليان العمري',
    email: 'doctor@clinic.test',
    role: 'doctor',
    password: process.env.SEED_DOCTOR_PASSWORD,
  },
  {
    name: 'رنا حداد',
    email: 'secretary@clinic.test',
    role: 'secretary',
    password: process.env.SEED_SECRETARY_PASSWORD,
  },
  {
    // For visitors. The password is public: the login page sends it (client/src/pages/LoginPage.jsx).
    name: 'حساب تجريبي',
    email: 'demo@clinic.test',
    role: 'secretary',
    password: 'try-the-clinic',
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
