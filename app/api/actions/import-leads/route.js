import { handler, readJson } from '@/lib/api';
import { HttpError } from '@/lib/errors';
import { sql } from '@/lib/db';
import { LEAD_INTERESTS, LEAD_SOURCES } from '@/lib/resources';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s\-()]{5,19}$/;
const MAX_ROWS = 1000;

// Bulk lead import. Client sends chunks of up to 1000 rows; duplicates (same email) are skipped.
export const POST = handler(
  async (req, ctx, user) => {
    const body = await readJson(req);
    if (!Array.isArray(body.rows) || body.rows.length === 0) throw new HttpError(400, 'No rows supplied');
    if (body.rows.length > MAX_ROWS) throw new HttpError(400, `Send at most ${MAX_ROWS} rows per request`);

    const names = [];
    const emails = [];
    const phones = [];
    const cities = [];
    const sources = [];
    const interests = [];
    const assigned = [];
    let invalid = 0;

    for (const raw of body.rows) {
      const name = String((raw && raw.full_name) || '').trim().slice(0, 300);
      if (!name) {
        invalid++;
        continue;
      }
      let email = String((raw && raw.email) || '').trim().toLowerCase();
      if (!EMAIL_RE.test(email) || email.length > 254) email = '';
      let phone = String((raw && raw.phone) || '').trim();
      if (!PHONE_RE.test(phone)) phone = '';
      const source = LEAD_SOURCES.find((s) => s.toLowerCase() === String((raw && raw.source) || '').trim().toLowerCase());
      const interest = LEAD_INTERESTS.find(
        (s) => s.toLowerCase() === String((raw && raw.interested_category) || '').trim().toLowerCase()
      );

      names.push(name);
      emails.push(email || null);
      phones.push(phone || null);
      cities.push(String((raw && raw.city) || '').trim().slice(0, 300) || null);
      sources.push(source || 'Other');
      interests.push(interest || null);
      assigned.push(user.role === 'counselor' ? user.id : null);
    }

    if (!names.length) return { inserted: 0, skipped: 0, invalid };

    const rows = await sql.query(
      `insert into leads (full_name, email, phone, city, source, interested_category, assigned_to)
       select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::int[])
       on conflict (email) do nothing
       returning id`,
      [names, emails, phones, cities, sources, interests, assigned]
    );
    return { inserted: rows.length, skipped: names.length - rows.length, invalid };
  },
  { roles: ['admin', 'counselor'], mutating: true }
);
