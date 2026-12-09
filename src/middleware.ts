import { NextResponse, type NextRequest } from 'next/server';

// HTTP Basic auth (any username, password = HOTEL_ADMIN_PASSWORD) for hotel/ERP surfaces.
export function middleware(req: NextRequest) {
  const pass = process.env.HOTEL_ADMIN_PASSWORD;
  const header = req.headers.get('authorization') ?? '';
  if (pass && header.startsWith('Basic ')) {
    const decoded = atob(header.slice(6));
    if (decoded.slice(decoded.indexOf(':') + 1) === pass) return NextResponse.next();
  }
  return new NextResponse('Authentication required', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Hotel Meal Wallet"' } });
}
export const config = { matcher: ['/hotel/:path*', '/erp/:path*', '/admin/:path*', '/api/admin/:path*', '/api/passes/create', '/api/passes/list', '/api/passes/adjust', '/api/passes/detail', '/api/reports', '/api/companies'] };
