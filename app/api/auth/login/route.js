import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { startSession } from '@/lib/auth';
import { checkOrigin, errorResponse, readJson } from '@/lib/api';
import { HttpError } from '@/lib/errors';

export const dynamic = 'force-dynamic';

const MAX_FAILS = 5;
const WINDOW_MIN = 15;
let dummyHash;

export async function POST(req) {
  try {
    checkOrigin(req);
    const body = await readJson(req);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
    const password = String(body.password || '').slice(0, 200);
    if (!email || !password) throw new HttpError(400, 'Enter your email and password');

    const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    const key = `${email}|${ip}`;

    // Throttle: 5 failures per email+IP per 15 minutes.
    const attempts = await sql.query('select count, window_start from login_attempts where key = $1', [key]);
    if (attempts.length) {
      const a = attempts[0];
      const fresh = Date.now() - new Date(a.window_start).getTime() < WINDOW_MIN * 60 * 1000;
      if (fresh && a.count >= MAX_FAILS) {
        throw new HttpError(429, 'Too many failed attempts. Try again in about 15 minutes.');
      }
    }

    const rows = await sql.query(
      'select id, name, email, role, password_hash, active, must_change from users where email = $1',
      [email]
    );
    const user = rows[0];

    // Always run bcrypt so response time does not reveal whether the email exists.
    if (!dummyHash) dummyHash = bcrypt.hashSync('not-a-real-password', 10);
    const ok = await bcrypt.compare(password, user ? user.password_hash : dummyHash);

    if (!user || !user.active || !ok) {
      await sql.query(
        `insert into login_attempts (key, count, window_start) values ($1, 1, now())
         on conflict (key) do update set
           count = case when login_attempts.window_start < now() - interval '${WINDOW_MIN} minutes' then 1 else login_attempts.count + 1 end,
           window_start = case when login_attempts.window_start < now() - interval '${WINDOW_MIN} minutes' then now() else login_attempts.window_start end`,
        [key]
      );
      throw new HttpError(401, 'Incorrect email or password');
    }

    await sql.query('delete from login_attempts where key = $1', [key]);
    await sql.query('update users set last_login = now() where id = $1', [user.id]);
    await startSession(user);
    return NextResponse.json({ ok: true, role: user.role, must_change: user.must_change });
  } catch (e) {
    return errorResponse(e);
  }
}
