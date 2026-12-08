import { handler, readJson } from '@/lib/api';
import { toInt } from '@/lib/errors';
import { getRow, updateRow, deleteRow } from '@/lib/crud';

export const dynamic = 'force-dynamic';

export const GET = handler(async (req, { params }, user) => getRow(params.resource, user, toInt(params.id)));

export const PUT = handler(
  async (req, { params }, user) => updateRow(params.resource, user, toInt(params.id), await readJson(req)),
  { mutating: true }
);

export const DELETE = handler(async (req, { params }, user) => deleteRow(params.resource, user, toInt(params.id)), {
  mutating: true,
});
