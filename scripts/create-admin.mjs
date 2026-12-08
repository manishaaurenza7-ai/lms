// Creates (or resets the password of) a staff user.
// Usage:
//   ADMIN_EMAIL=you@company.com ADMIN_PASSWORD='a-long-password' npm run create-admin
// Optional: ADMIN_NAME="Your Name"  ROLE=admin|counselor|faculty (default admin)
import bcrypt from 'bcryptjs';
import { neon } from '@neondatabase/serverless';

const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const name = process.env.ADMIN_NAME || 'Administrator';
const role = process.env.ROLE || 'admin';

if (!DATABASE_URL) {
  console.error('DATABASE_URL is missing (.env.local).');
  process.exit(1);
}
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD, e.g.\n  ADMIN_EMAIL=you@company.com ADMIN_PASSWORD="long-password" npm run create-admin');
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 10 || ADMIN_PASSWORD.length > 72) {
  console.error('Password must be between 10 and 72 characters.');
  process.exit(1);
}
if (!['admin', 'counselor', 'faculty'].includes(role)) {
  console.error('ROLE must be admin, counselor or faculty.');
  process.exit(1);
}

const sql = neon(DATABASE_URL);
const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
const email = ADMIN_EMAIL.trim().toLowerCase();

await sql.query(
  `insert into users (name, email, password_hash, role, active, must_change)
   values ($1, $2, $3, $4, true, false)
   on conflict (email) do update set password_hash = excluded.password_hash, role = excluded.role, active = true`,
  [name, email, hash, role]
);
console.log(`Done. ${role} account ready: ${email}`);
