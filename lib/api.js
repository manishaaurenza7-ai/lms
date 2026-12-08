import { NextResponse } from 'next/server';
import { getUser } from './auth';
import { HttpError } from './errors';

// CSRF defence in depth (cookies are also SameSite=Lax): a state-changing
// request must come from our own origin.
export function checkOrigin(req) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (origin) {
    let originHost;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new HttpError(403, 'Bad origin');
    }
    if (originHost !== host) throw new HttpError(403, 'Cross-site request blocked');
  } else if (req.headers.get('sec-fetch-site') === 'cross-site') {
    throw new HttpError(403, 'Cross-site request blocked');
  }
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

export function errorResponse(e) {
  if (e instanceof HttpError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  const code = e && e.code;
  if (code === '23505') {
    return NextResponse.json({ error: 'A record with the same unique value already exists' }, { status: 409 });
  }
  if (code === '23503') {
    return NextResponse.json(
      { error: 'This record is linked to other records, or a referenced record does not exist' },
      { status: 409 }
    );
  }
  if (['23514', '22P02', '22007', '22003', '23502'].includes(code)) {
    return NextResponse.json({ error: 'One or more values are invalid' }, { status: 400 });
  }
  console.error(e);
  return NextResponse.json({ error: 'Something went wrong' }, { status: 500 });
}

// Wraps an API handler with: origin check (mutations), auth, optional role gate,
// uniform JSON + error handling, and no-store caching.
export function handler(fn, { roles, mutating = false } = {}) {
  return async (req, ctx) => {
    try {
      if (mutating) checkOrigin(req);
      const user = await getUser();
      if (!user) throw new HttpError(401, 'Not signed in');
      if (roles && !roles.includes(user.role)) throw new HttpError(403, 'Forbidden');
      const out = await fn(req, ctx, user);
      if (out instanceof Response) return out;
      return NextResponse.json(out, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      return errorResponse(e);
    }
  };
}
