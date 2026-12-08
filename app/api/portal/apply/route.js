import { handler, readJson } from '@/lib/api';
import { HttpError, toInt } from '@/lib/errors';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const POST = handler(
  async (req, ctx, user) => {
    if (!user.student_id) throw new HttpError(400, 'Account is not linked to a student');
    const body = await readJson(req);
    const internshipId = toInt(body.internship_id, 'internship');
    const note = String(body.cover_note || '').trim().slice(0, 2000) || null;

    const rows = await sql.query(
      `insert into internship_applications (internship_id, student_id, cover_note)
       select i.id, $2, $3 from internships i
       where i.id = $1 and i.status = 'open' and (i.deadline is null or i.deadline >= current_date)
       on conflict (internship_id, student_id) do nothing
       returning id`,
      [internshipId, user.student_id, note]
    );
    if (!rows.length) throw new HttpError(409, 'You already applied, or this internship is closed');
    return { ok: true };
  },
  { roles: ['student'], mutating: true }
);
