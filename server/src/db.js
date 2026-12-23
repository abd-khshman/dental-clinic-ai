import pg from 'pg';

// Keep a DATE as the text PostgreSQL sends, e.g. "2026-01-15".
// By default pg turns it into a JavaScript Date with a time, which can show the day before.
pg.types.setTypeParser(pg.types.builtins.DATE, (text) => text);

// One shared pool of reusable database connections for the whole app.
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

// Without this handler, losing an idle connection (e.g. the DB restarts) would crash Node.
pool.on('error', (error) => {
  console.error('Unexpected database connection error:', error);
});

// Runs several queries as one unit: all of them are saved, or none of them.
// Inside `work`, use the given client (not pool), so every query shares one connection.
export async function withTransaction(work) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release(); // give the connection back to the pool
  }
}
