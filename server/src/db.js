import pg from 'pg';

// One shared pool of reusable database connections for the whole app.
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

// Without this handler, losing an idle connection (e.g. the DB restarts) would crash Node.
pool.on('error', (error) => {
  console.error('Unexpected database connection error:', error);
});
