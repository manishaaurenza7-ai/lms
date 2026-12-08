// Applies db/schema.sql to the database in DATABASE_URL. Safe to re-run.
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. Copy .env.example to .env.local and fill it in.');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const text = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');

const statements = text
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n')
  .split(/;[ \t]*(?:\r?\n|$)/)
  .map((s) => s.trim())
  .filter(Boolean);

let n = 0;
for (const stmt of statements) {
  try {
    await sql.query(stmt);
    n++;
  } catch (err) {
    console.error('\nFailed statement:\n' + stmt.slice(0, 300) + '\n');
    console.error(err.message);
    process.exit(1);
  }
}
console.log(`Schema applied: ${n} statements ran successfully.`);
