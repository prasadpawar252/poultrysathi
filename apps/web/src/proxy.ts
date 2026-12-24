import { NextResponse, type NextRequest } from 'next/server';

/** Sends /api to the API server (address read at run time) and sets a strict content policy on pages. */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith('/api/')) return NextResponse.rewrite(new URL(pathname + search, process.env.API_URL ?? 'http://localhost:4000'));
  const nonce = btoa(crypto.randomUUID()); const dev = process.env.NODE_ENV !== 'production';
  const csp = ["default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' blob: data:", "font-src 'self'", `connect-src 'self'${dev ? ' ws:' : ''}`, "worker-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
  const headers = new Headers(req.headers); headers.set('x-nonce', nonce); headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', csp);
  res.headers.set('x-content-type-options', 'nosniff'); res.headers.set('referrer-policy', 'same-origin');
  res.headers.set('permissions-policy', 'camera=(self), microphone=(self), geolocation=(self)');
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|icons/|sw.js|manifest.webmanifest|favicon.ico).*)'] };
