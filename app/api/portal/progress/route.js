import { handler, readJson } from '@/lib/api';
import { HttpError, toInt } from '@/lib/errors';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Marks a lesson done / not done. Only lessons in programs the student is enrolled in are accepted.
export const POST = handler(
  async (req, ctx, user) => {
    if (!user.student_id) throw new HttpError(400, 'Account is not linked to a student');
    const body = await readJson(req);
    const lessonId = toInt(body.lesson_id, 'lesson');

    if (body.done === false) {
      await sql.query('delete from progress where student_id = $1 and lesson_id = $2', [user.student_id, lessonId]);
      return { ok: true, done: false };
    }

    const rows = await sql.query(
      `insert into progress (student_id, lesson_id)
       select $1, l.id
       from lessons l
       join courses c on c.id = l.course_id and c.status = 'published'
       join enrollments e on e.program_id = c.program_id and e.student_id = $1 and e.status in ('enrolled', 'completed')
       where l.id = $2
       on conflict do nothing
       returning lesson_id`,
      [user.student_id, lessonId]
    );
    if (!rows.length) {
      const already = await sql.query('select 1 from progress where student_id = $1 and lesson_id = $2', [
        user.student_id,
        lessonId,
      ]);
      if (!already.length) throw new HttpError(403, 'This lesson is not part of your enrolled programs');
    }
    return { ok: true, done: true };
  },
  { roles: ['student'], mutating: true }
);
