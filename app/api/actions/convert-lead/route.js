import { handler, readJson } from '@/lib/api';
import { HttpError, toInt } from '@/lib/errors';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Turns a lead into a student (and optionally enrols them in a program).
// Re-running is safe: an existing student with the same email is re-used.
export const POST = handler(
  async (req, ctx, user) => {
    const body = await readJson(req);
    const leadId = toInt(body.lead_id, 'lead');
    const programId = body.program_id ? toInt(body.program_id, 'program') : null;
    const batch = body.batch ? String(body.batch).trim().slice(0, 100) : null;

    const params = [leadId];
    let scope = '';
    if (user.role === 'counselor') {
      params.push(user.id);
      scope = ' and (assigned_to = $2 or assigned_to is null)';
    }
    const lead = await sql.query(`select id, full_name from leads where id = $1${scope}`, params);
    if (!lead.length) throw new HttpError(404, 'Lead not found');

    const s = await sql.query(
      `with s as (
         insert into students (full_name, email, phone, city, lead_id)
         select full_name, email, phone, city, id from leads where id = $1
         on conflict (email) do update set lead_id = excluded.lead_id
         returning id
       )
       select id from s`,
      [leadId]
    );
    const studentId = s[0].id;

    await sql.query(
      "update students set enrollment_no = 'STU' || lpad(id::text, 6, '0') where id = $1 and enrollment_no is null",
      [studentId]
    );
    await sql.query("update leads set status = 'admitted', updated_at = now() where id = $1", [leadId]);

    if (programId) {
      await sql.query(
        `insert into enrollments (student_id, program_id, batch, fee_total)
         select $1, p.id, $3, p.fee from programs p where p.id = $2
         on conflict (student_id, program_id) do nothing`,
        [studentId, programId, batch]
      );
    }

    await sql.query(
      "insert into activities (entity, entity_id, user_id, kind, body) values ('lead', $1, $2, 'note', 'Converted to student')",
      [leadId, user.id]
    );
    await sql.query('insert into audit_log (user_id, action, resource, resource_id) values ($1, $2, $3, $4)', [
      user.id,
      'convert',
      'leads',
      leadId,
    ]);

    return { student_id: studentId };
  },
  { roles: ['admin', 'counselor'], mutating: true }
);
