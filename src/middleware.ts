import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

const PUBLIC_PATHS = ['/login', '/setup', '/api/health'];
const AUTH_TIMEOUT_MS = 3500;

async function getUserWithTimeout(
  getUserFn: () => Promise<{ data: { user: unknown }; error: unknown }>
): Promise<{ status: 'ok'; user: unknown } | { status: 'unreachable'; error: string }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('SUPABASE_AUTH_TIMEOUT')), AUTH_TIMEOUT_MS);
    });
    const res = await Promise.race([getUserFn(), timeoutPromise]);
    return { status: 'ok', user: res?.data?.user ?? null };
  } catch (err) {
    return { status: 'unreachable', error: (err as Error).message || 'Supabase unreachable' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const { url, anonKey, isConfigured } = getSupabasePublicConfig();
  if (!isConfigured) {
    if (pathname !== '/setup' && !pathname.startsWith('/api/health')) {
      return NextResponse.redirect(new URL('/setup', request.url));
    }
    return NextResponse.next();
  }

  const isPublicPath = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));

  // Fast path: public routes with no auth cookie need no Supabase network round-trip
  if (isPublicPath && !hasAuthCookie) {
    return NextResponse.next();
  }

  // Fast path: protected page/API with no auth cookie can immediately redirect / return 401
  if (!hasAuthCookie && !isPublicPath) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const authCheck = await getUserWithTimeout(() => supabase.auth.getUser());

  if (authCheck.status === 'unreachable') {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Supabase service is unreachable or paused. Please restore your Supabase project.' },
        { status: 503 }
      );
    }
    if (pathname !== '/setup') {
      const setupUrl = new URL('/setup', request.url);
      setupUrl.searchParams.set('reason', 'supabase_unreachable');
      return NextResponse.redirect(setupUrl);
    }
    return response;
  }

  const user = authCheck.user;

  if (!user && !isPublicPath) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && pathname === '/login') {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
