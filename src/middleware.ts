import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const key = () => new TextEncoder().encode(process.env.JWT_SECRET!);

async function isAdmin(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get('admin_session')?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'] });
    return payload.role === 'admin';
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Allow admin login page and login API without session
  if (pathname === '/admin/login' || pathname === '/api/admin/login' || pathname === '/api/admin/logout' || pathname === '/api/admin/me') {
    return NextResponse.next();
  }

  const ok = await isAdmin(req);
  if (!ok) {
    // For API routes return 401 JSON
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // For pages redirect to admin login
    const url = req.nextUrl.clone();
    url.pathname = '/admin/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = { matcher: ['/hotel/:path*', '/erp/:path*', '/admin/:path*', '/api/admin/:path*', '/api/passes/create', '/api/passes/list', '/api/passes/adjust', '/api/passes/detail', '/api/reports', '/api/companies'] };
