import { handler, readJson } from '@/lib/api';
import { listRows, createRow } from '@/lib/crud';

export const dynamic = 'force-dynamic';

export const GET = handler(async (req, { params }, user) => {
  const query = Object.fromEntries(new URL(req.url).searchParams);
  return listRows(params.resource, user, query);
});

export const POST = handler(
  async (req, { params }, user) => createRow(params.resource, user, await readJson(req)),
  { mutating: true }
);
