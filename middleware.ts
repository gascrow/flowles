import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get('flowles_token')?.value;
  const role = req.cookies.get('flowles_role')?.value;

  // 1. Root path: redirect based on auth status
  if (pathname === '/') {
    if (token) {
      if (role === 'admin') {
        return NextResponse.redirect(new URL('/admin', req.url));
      }
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
    return NextResponse.redirect(new URL('/login', req.url));
  }

  // 2. Admin routes: require admin role
  if (pathname.startsWith('/admin')) {
    if (!token) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (role !== 'admin') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }

    return NextResponse.next();
  }

  // 3. User Dashboard routes: require authenticated user or admin
  if (pathname.startsWith('/dashboard')) {
    if (!token) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (role === 'pending') {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('error', 'pending');
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // 4. User Tools routes: require authenticated user or admin
  if (pathname.startsWith('/tools')) {
    if (!token) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (role === 'pending') {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('error', 'pending');
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // 5. Auth pages (login, register, forgot-password): redirect if already authenticated
  if (
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password'
  ) {
    if (token) {
      if (role === 'admin') {
        return NextResponse.redirect(new URL('/admin', req.url));
      }
      if (role === 'user') {
        return NextResponse.redirect(new URL('/dashboard', req.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/admin/:path*',
    '/dashboard/:path*',
    '/tools/:path*',
    '/login',
    '/register',
    '/forgot-password',
  ],
};
