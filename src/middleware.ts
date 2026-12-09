import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

// Staff pages/APIs need the "staff" cookie set by /login. Anything else is sent to the login page.
export async function middleware(req: NextRequest) {
  const secret = process.env.JWT_SECRET;
  const token = req.cookies.get('staff')?.value;
  if (secret && token) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ['HS256'] });
      if (payload.role === 'staff') return NextResponse.next();
    } catch { /* expired or invalid: fall through */ }
  }
  if (req.nextUrl.pathname.startsWith('/api/')) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = '/login'; url.search = '';
  url.searchParams.set('next', req.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/hotel/:path*', '/erp/:path*', '/admin/:path*', '/api/admin/:path*', '/api/passes/create', '/api/passes/list', '/api/passes/adjust', '/api/passes/detail', '/api/reports', '/api/companies'] };
