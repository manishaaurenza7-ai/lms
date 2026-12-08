import bcrypt from 'bcryptjs';
import { handler, readJson } from '@/lib/api';
import { HttpError } from '@/lib/errors';
import { sql } from '@/lib/db';
import { startSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const POST = handler(
  async (req, ctx, user) => {
    const body = await readJson(req);
    const current = String(body.current || '');
    const next = String(body.next || '');
    if (next.length < 10 || next.length > 72) throw new HttpError(400, 'New password must be 10 to 72 characters');
    if (next === current) throw new HttpError(400, 'Choose a password different from the current one');

    const rows = await sql.query('select password_hash from users where id = $1', [user.id]);
    const ok = rows.length && (await bcrypt.compare(current, rows[0].password_hash));
    if (!ok) throw new HttpError(400, 'Current password is incorrect');

    const hash = await bcrypt.hash(next, 10);
    await sql.query('update users set password_hash = $1, must_change = false where id = $2', [hash, user.id]);
    await startSession(user); // fresh cookie
    return { ok: true, role: user.role };
  },
  { mutating: true }
);
