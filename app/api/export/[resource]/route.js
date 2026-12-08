import { handler } from '@/lib/api';
import { exportCsv, getResource } from '@/lib/crud';

export const dynamic = 'force-dynamic';

export const GET = handler(async (req, { params }, user) => {
  const key = params.resource;
  getResource(key);
  const query = Object.fromEntries(new URL(req.url).searchParams);
  const csv = await exportCsv(key, user, query);
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${key}-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
});
