import express from 'express';
import cookieParser from 'cookie-parser';
import { pool } from './db.js';
import { authRouter } from './routes/auth.js';
import { patientsRouter } from './routes/patients.js';

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json()); // parses JSON request bodies into req.body
app.use(cookieParser()); // parses cookies into req.cookies
app.use('/api/auth', authRouter);
app.use('/api/patients', patientsRouter);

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

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
