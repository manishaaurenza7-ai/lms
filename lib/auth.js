import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { sql } from './db';

export const COOKIE = 'crm_session';
const MAX_AGE = 60 * 60 * 8; // 8 hours

function secretKey() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    throw new Error('AUTH_SECRET must be set to a random string of at least 32 characters');
  }
  return new TextEncoder().encode(s);
}

const cookieBase = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
});

export async function startSession(user) {
  const token = await new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secretKey());
  cookies().set(COOKIE, token, { ...cookieBase(), maxAge: MAX_AGE });
}

export function endSession() {
  cookies().set(COOKIE, '', { ...cookieBase(), maxAge: 0 });
}

// Verifies the cookie AND re-reads the user, so deactivated users or role
// changes take effect immediately instead of when the token expires.
export const getUser = cache(async () => {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] });
    const id = Number(payload.sub);
    if (!Number.isInteger(id)) return null;
    const rows = await sql.query(
      'select id, name, email, role, student_id, active, must_change from users where id = $1',
      [id]
    );
    const user = rows[0];
    if (!user || !user.active) return null;
    return user;
  } catch {
    return null;
  }
});
