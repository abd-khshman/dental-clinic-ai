import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const SESSION_SECONDS = 8 * 60 * 60; // 8 hours

// Used by both login and logout: the browser only clears a cookie if these match.
const cookieOptions = {
  httpOnly: true, // JavaScript in the browser cannot read it
  sameSite: 'strict', // not sent with requests coming from other websites
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production
};

const loginSchema = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(1),
});

// Stops password guessing: 10 failed logins from one address (IP), then 429 until the 15 minutes end.
// The count is kept in memory, so a server restart clears it.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes, in milliseconds
  limit: 10,
  skipSuccessfulRequests: true, // correct logins are not counted
  message: { error: 'Too many failed logins. Try again later' },
});

export const authRouter = Router();

authRouter.post('/login', loginLimiter, async (req, res) => {
  const input = loginSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({ error: 'A valid email and a password are required' });
  }

  const { email, password } = input.data;

  const result = await pool.query(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
    [email],
  );
  const user = result.rows[0];

  // Same message for both cases, so nobody can find out which emails exist.
  const passwordIsCorrect = user && (await bcrypt.compare(password, user.password_hash));
  if (!passwordIsCorrect) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: SESSION_SECONDS,
  });

  res.cookie('token', token, {
    ...cookieOptions,
    maxAge: SESSION_SECONDS * 1000, // in milliseconds
  });

  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

// Returns the logged-in user. The frontend calls this when the page loads.
authRouter.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [
    req.user.id,
  ]);
  const user = result.rows[0];

  // The token is valid, but the account was deleted after login.
  if (!user) {
    return res.status(401).json({ error: 'Please log in' });
  }

  res.json({ user });
});

authRouter.post('/logout', (req, res) => {
  res.clearCookie('token', cookieOptions);
  res.status(204).end(); // 204 = success, nothing to return
});
