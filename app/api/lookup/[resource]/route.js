import { handler } from '@/lib/api';
import { HttpError } from '@/lib/errors';
import { sql } from '@/lib/db';
import { getResource } from '@/lib/crud';
import { can } from '@/lib/resources';

export const dynamic = 'force-dynamic';

// Type-ahead for reference fields: returns only { id, label }.
export const GET = handler(async (req, { params }, user) => {
  const r = getResource(params.resource);
  if (!r.labelCol) throw new HttpError(404, 'Not searchable');

  // Staff who assign work need to see staff names even without access to the users module.
  const staffLookup = params.resource === 'users' && ['admin', 'counselor'].includes(user.role);
  if (!can(r, 'read', user) && !staffLookup) throw new HttpError(403, 'Forbidden');

  const q = String(new URL(req.url).searchParams.get('q') || '').trim().slice(0, 100);
  const p = ['%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%'];
  let where = `${r.labelCol} ilike $1`;
  if (params.resource === 'users') where += " and active and role in ('admin','counselor')";

  const options = await sql.query(
    `select id, ${r.labelCol} as label from ${r.table} where ${where} order by ${r.labelCol} limit 20`,
    p
  );
  return { options };
});
