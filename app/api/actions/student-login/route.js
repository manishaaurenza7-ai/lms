import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { handler, readJson } from '@/lib/api';
import { HttpError, toInt } from '@/lib/errors';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Admin-only: creates (or resets) the portal login for a student.
// A one-time temporary password is returned once and must be changed at first sign-in.
export const POST = handler(
  async (req, ctx, user) => {
    const body = await readJson(req);
    const studentId = toInt(body.student_id, 'student');
    const reset = body.reset === true;

    const students = await sql.query('select id, full_name, email from students where id = $1', [studentId]);
    if (!students.length) throw new HttpError(404, 'Student not found');
    const student = students[0];
    if (!student.email) throw new HttpError(400, 'Add an email address to this student first');

    const existing = await sql.query('select id from users where student_id = $1', [studentId]);
    if (existing.length && !reset) throw new HttpError(409, 'A login already exists for this student');

    const temp = randomBytes(10).toString('base64url');
    const hash = await bcrypt.hash(temp, 10);

    if (existing.length) {
      await sql.query('update users set password_hash = $1, must_change = true, active = true where id = $2', [
        hash,
        existing[0].id,
      ]);
    } else {
      await sql.query(
        `insert into users (name, email, password_hash, role, student_id, must_change)
         values ($1, $2, $3, 'student', $4, true)`,
        [student.full_name, student.email, hash, studentId]
      );
    }
    await sql.query('insert into audit_log (user_id, action, resource, resource_id) values ($1, $2, $3, $4)', [
      user.id,
      existing.length ? 'reset-login' : 'create-login',
      'students',
      studentId,
    ]);
    return { email: student.email, temp_password: temp };
  },
  { roles: ['admin'], mutating: true }
);
