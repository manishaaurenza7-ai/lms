import { sql } from './db';

// Dashboard numbers. Counselors only see figures for their own + unassigned leads.
export async function getStats(user) {
  const scoped = user.role === 'counselor';
  const lp = scoped ? [user.id] : [];
  const lw = scoped ? 'where (assigned_to = $1 or assigned_to is null)' : '';
  const lwAnd = scoped ? 'where (assigned_to = $1 or assigned_to is null) and' : 'where';

  const [byStatus, totals, bySource, byCategory, appsByStatus, recent, revenue] = await Promise.all([
    sql.query(`select status, count(*)::int as n from leads ${lw} group by status`, lp),
    sql.query(
      `select
        (select count(*) from leads ${lw})::int as leads,
        (select count(*) from leads ${lwAnd} created_at > now() - interval '30 days')::int as leads_30,
        (select count(*) from students)::int as students,
        (select count(*) from enrollments where status = 'enrolled')::int as enrolled,
        (select count(*) from internships where status = 'open')::int as open_internships,
        (select coalesce(sum(amount), 0) from payments where status = 'paid')::float8 as revenue,
        (select coalesce(sum(amount), 0) from payments where status = 'pending')::float8 as pending`,
      lp
    ),
    sql.query(
      `select coalesce(source, 'Unknown') as label, count(*)::int as n from leads ${lw} group by 1 order by n desc limit 8`,
      lp
    ),
    sql.query(
      `select p.category as label, count(*)::int as n
       from enrollments e join programs p on p.id = e.program_id
       group by p.category order by n desc`
    ),
    sql.query(`select status as label, count(*)::int as n from internship_applications group by status order by n desc`),
    sql.query(
      `select id, full_name, status, interested_category, created_at from leads ${lw} order by created_at desc, id desc limit 8`,
      lp
    ),
    sql.query(
      `select to_char(date_trunc('month', paid_on), 'Mon YY') as label, sum(amount)::float8 as n
       from payments
       where status = 'paid' and paid_on > now() - interval '6 months'
       group by date_trunc('month', paid_on)
       order by date_trunc('month', paid_on)`
    ),
  ]);

  return {
    byStatus,
    totals: totals[0],
    bySource,
    byCategory,
    appsByStatus,
    recent,
    revenue,
  };
}
