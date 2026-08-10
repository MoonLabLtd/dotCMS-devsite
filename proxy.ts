import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { applyVanityUrl } from './util/applyVanityUrl';
import { resolveVanityUrl } from './util/resolveVanityUrl';

/**
 * Next.js "proxy" entry (mirrors middleware). Keep behavior in sync with
 * middleware.ts via shared vanity helpers.
 */
export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  
  // Skip middleware for static files, API routes, and Next.js internals
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/static/') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/.well-known/') ||
    // Skip files with extensions (CSS, JS, images, maps, etc.)
    /\.[a-zA-Z0-9]+(\?|$)/.test(pathname) ||
    // Skip common static file patterns
    pathname.includes('.css') ||
    pathname.includes('.js') ||
    pathname.includes('.map') ||
    pathname.includes('.ico') ||
    pathname.includes('.png') ||
    pathname.includes('.jpg') ||
    pathname.includes('.svg')
  ) {
    return NextResponse.next();
  }

  const vanityUrl = await resolveVanityUrl(pathname);
  const vanityResponse = await applyVanityUrl(request, vanityUrl);
  if (vanityResponse) {
    return vanityResponse;
  }

  // Flat /docs/{slug} → nested canonical from build-nav slug index.
  // Use 302 while the nav redesign is in testing — 301s are sticky in browsers.
  // Switch DOCS_SLUG_REDIRECT_STATUS to 301 for production cutover.
  const DOCS_SLUG_REDIRECT_STATUS = 302;
  try {
    const {
      getDocsSlugIndex,
      lookupShallowDocsRedirect,
    } = await import('@/services/docs/getDocsSlugIndex');
    const index = await getDocsSlugIndex();
    const canonical = lookupShallowDocsRedirect(pathname, index);
    if (canonical) {
      const target = new URL(canonical, request.url);
      target.search = request.nextUrl.search;
      console.log(
        `Docs slug redirect: ${pathname} → ${canonical} (${DOCS_SLUG_REDIRECT_STATUS})`,
      );
      return NextResponse.redirect(target, DOCS_SLUG_REDIRECT_STATUS);
    }
  } catch (error) {
    console.error('Docs slug index redirect failed:', error);
  }

  let response = NextResponse.next();
  response.headers.set("Cache-Control", "public, s-maxage=600, stale-while-revalidate=120");
  response.headers.set("CDN-Cache-Control", "public, s-maxage=600, stale-while-revalidate=120");
  response.headers.set("Vercel-CDN-Cache-Control", "public, s-maxage=600, stale-while-revalidate=1200");  
  response.headers.set("X-dotcms", "oh yes!");
  response.headers.set("X-dotcms-vanity", "none");
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Files with extensions (.css, .js, .png, etc.)
     * - Well-known paths (.well-known/)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$|\\.well-known).*)',
  ],
}
