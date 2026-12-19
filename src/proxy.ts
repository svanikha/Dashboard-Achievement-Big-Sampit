import { NextResponse, type NextRequest } from 'next/server';

// Pemeriksaan cepat: /admin butuh cookie sesi. Pemeriksaan lengkap (sesi valid, admin aktif) ada di requireAdmin.
export function proxy(request: NextRequest) {
  if (!request.cookies.get('bs_session')) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
