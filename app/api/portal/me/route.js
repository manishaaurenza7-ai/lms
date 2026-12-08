import { handler } from '@/lib/api';
import { HttpError } from '@/lib/errors';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Everything the student portal needs, scoped strictly to the signed-in student.
export const GET = handler(
  async (req, ctx, user) => {
    const sid = user.student_id;
    if (!sid) throw new HttpError(400, 'This account is not linked to a student record. Contact the administrator.');

    const [student, programs, lessonRows, internships, payments] = await Promise.all([
      sql.query('select id, full_name, email, enrollment_no, status from students where id = $1', [sid]),
      sql.query(
        `select e.id, e.status, e.batch, to_char(e.start_date, 'YYYY-MM-DD') as start_date,
                p.name as program, p.category, u.name as university
         from enrollments e
         join programs p on p.id = e.program_id
         left join universities u on u.id = p.university_id
         where e.student_id = $1 order by e.created_at desc`,
        [sid]
      ),
      sql.query(
        `select c.id as course_id, c.title as course_title, l.id as lesson_id, l.title, l.content_type,
                l.content_url, l.body, l.position, l.duration_min, (pr.lesson_id is not null) as done
         from enrollments e
         join courses c on c.program_id = e.program_id and c.status = 'published'
         join lessons l on l.course_id = c.id
         left join progress pr on pr.lesson_id = l.id and pr.student_id = e.student_id
         where e.student_id = $1 and e.status in ('enrolled', 'completed')
         order by c.id, l.position, l.id`,
        [sid]
      ),
      sql.query(
        `select i.id, i.title, i.company, i.location, i.mode, i.stipend::float8 as stipend, i.duration_weeks,
                to_char(i.deadline, 'YYYY-MM-DD') as deadline, i.skills, i.description, a.status as application_status
         from internships i
         left join internship_applications a on a.internship_id = i.id and a.student_id = $1
         where i.status = 'open' and (i.deadline is null or i.deadline >= current_date)
         order by i.deadline nulls last, i.id desc`,
        [sid]
      ),
      sql.query(
        `select id, amount::float8 as amount, method, status, reference, to_char(paid_on, 'YYYY-MM-DD') as paid_on
         from payments where student_id = $1 order by created_at desc limit 50`,
        [sid]
      ),
    ]);

    const courses = [];
    const byId = new Map();
    for (const row of lessonRows) {
      let course = byId.get(row.course_id);
      if (!course) {
        course = { id: row.course_id, title: row.course_title, lessons: [] };
        byId.set(row.course_id, course);
        courses.push(course);
      }
      course.lessons.push({
        id: row.lesson_id,
        title: row.title,
        content_type: row.content_type,
        content_url: row.content_url,
        body: row.body,
        duration_min: row.duration_min,
        done: row.done,
      });
    }

    return { student: student[0] || null, programs, courses, internships, payments };
  },
  { roles: ['student'] }
);
