import express from 'express';
import { pool } from './db.js';

const app = express();
const port = process.env.PORT || 3000;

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

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
