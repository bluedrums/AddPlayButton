import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { bearerToken } from '@/lib/bearer';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY);

// Define which routes are public (do not require authentication)
const publicRoutes = [
  { path: '/api/auth/farcaster', methods: ['POST'] },
  { path: '/api/auth/session', methods: ['GET', 'POST'] },
  { path: '/api/auth/status', methods: ['GET'] },
  { path: '/api/auth/csrf', methods: ['GET'] },
  { path: '/api/oembed', methods: ['GET'] },
  { path: '/api/user/casts', methods: ['GET'] },
  { path: '/api/playbutton', methods: ['GET'], exact: true }, // Public for share page SSR, but NOT /all
  { path: '/api/playlists/', methods: ['GET'] }, // Public for playlist playback from cast embeds (e.g., /api/playlists/123)
  { path: '/api/metadata', methods: ['GET'] }, // Public for fetching metadata
  { path: '/api/env-check', methods: ['GET'] }, // Public for environment variable checking
  { path: '/api/notifications/test', methods: ['GET'] }, // Public for testing notifications setup
];

// Define which routes are exempt from CSRF protection
const csrfExemptRoutes = [
  { path: '/api/auth/farcaster', methods: ['POST'] }, // Authentication endpoint
  { path: '/api/auth/session', methods: ['POST'] }, // Session creation
  { path: '/api/auth/signout', methods: ['POST'] }, // Signout doesn't need CSRF
];

export async function middleware(request: NextRequest) {
  const { method, nextUrl } = request;
  const { pathname } = nextUrl;

  console.log(`🔍 Middleware: ${method} ${pathname}`);

  // Check if the route is public
  const isPublicRoute = publicRoutes.some((route) => {
    const methodMatch = route.methods.includes(method);
    if (!methodMatch) return false;
    
    if ((route as any).exact) {
      return pathname === route.path;
    }
    return pathname.startsWith(route.path);
  });

  // Also allow share pages to be accessed without authentication
  if (pathname.startsWith('/share/')) {
    console.log('✅ Middleware: Share page, allowing access');
    return NextResponse.next();
  }

  if (isPublicRoute) {
    console.log('✅ Middleware: Public route, allowing access');
    return NextResponse.next();
  }

  console.log('🔒 Middleware: Protected route, checking authentication');
  const sessionCookie = request.cookies.get('session');
  const token = sessionCookie?.value ?? bearerToken(request.headers.get('authorization'));
  const usedBearer = !sessionCookie && token !== null;
  const farcasterFID = request.headers.get('X-Farcaster-FID');

  // In mini-app context, accept the host FID header as authentication if no session token is present.
  if (!token && farcasterFID) {
    console.log('🔐 Using Farcaster FID header for authentication:', farcasterFID);
    
    // Pass user fid in headers for use in API routes
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-fid', farcasterFID);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  if (!token) {
    console.log('🚫 Middleware: No session token found. Access denied.');
    console.log('📍 Request context:', {
      origin: request.headers.get('origin'),
      referer: request.headers.get('referer'),
      host: request.headers.get('host'),
      farcasterFID: farcasterFID
    });
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    console.log('🔐 Middleware: Verifying JWT token...');
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const fid = payload.fid as number;

    if (!fid) {
      throw new Error('Invalid token payload');
    }

    console.log(`✅ Middleware: Token valid for user ${fid}`);
    
    // A bearer token is not sent by the browser on its own, so it is not a CSRF vector.
    // Cookie sessions still need the CSRF check. Quilcast drops the session cookie, so those
    // requests authenticate with the bearer token returned at sign-in.
    const isCsrfExempt = usedBearer || csrfExemptRoutes.some(
      (route) => pathname.startsWith(route.path) && route.methods.includes(method)
    );

    if (['POST', 'PUT', 'DELETE'].includes(method) && !isCsrfExempt) {
      const csrfTokenFromHeader = request.headers.get('X-CSRF-Token');
      const csrfCookie = request.cookies.get('csrf-token');
      
      console.log('🔐 CSRF check:', {
        path: pathname,
        method,
        headerToken: csrfTokenFromHeader,
        cookieToken: csrfCookie?.value,
        isExempt: isCsrfExempt
      });

      if (!csrfTokenFromHeader || !csrfCookie || csrfTokenFromHeader !== csrfCookie.value) {
        console.error('🚫 Middleware: CSRF token validation failed.', {
          hasHeader: !!csrfTokenFromHeader,
          hasCookie: !!csrfCookie,
          match: csrfTokenFromHeader === csrfCookie?.value
        });
        return NextResponse.json({ error: 'Invalid CSRF token' }, { status: 403 });
      }
      
      console.log('✅ CSRF token validated');
    }
    
    // Pass user fid in headers for use in API routes
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-fid', fid.toString());

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });

  } catch (error) {
    console.error('🚫 Middleware: Invalid token. Access denied.', error);
    const response = NextResponse.json({ error: 'Authentication failed' }, { status: 401 });
    response.cookies.delete('session');
    response.cookies.delete('csrf-token');
    return response;
  }
}

export const config = {
  matcher: '/api/:path*',
};

