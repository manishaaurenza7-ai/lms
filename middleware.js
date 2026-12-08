import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

// First gate: anything except /login and the auth endpoints needs a valid
// signed session cookie. Role checks and the live "is this user still active"
// check happen in the handlers/layouts (lib/auth.js getUser).
export async function middleware(req) {
  const token = req.cookies.get('crm_session')?.value;
  let valid = false;
  if (token && process.env.AUTH_SECRET) {
    try {
      await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET), { algorithms: ['HS256'] });
      valid = true;
    } catch {
      valid = false;
    }
  }
  if (valid) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|login|api/auth/login|api/auth/logout).*)'],
};
