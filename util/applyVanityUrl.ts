import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { VanityUrlEntry } from '@/util/resolveVanityUrl';

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);
const PROXY_MAX_BYTES = 5 * 1024 * 1024;
const PROXY_TIMEOUT_MS = 10_000;

function normalizeTarget(forwardTo: string): string {
  if (forwardTo.startsWith('http://') || forwardTo.startsWith('https://') || forwardTo.startsWith('/')) {
    return forwardTo;
  }
  return `/${forwardTo}`;
}

function isAbsoluteHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function cacheHeaders(): Record<string, string> {
  return {
    'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=120',
    'CDN-Cache-Control': 'public, s-maxage=600, stale-while-revalidate=120',
    'Vercel-CDN-Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200',
  };
}

/**
 * Proxy an external vanity 200-forward target. Only called with CMS-provided
 * forwardTo values (not request input) to avoid open-proxy abuse.
 */
async function proxyExternalForward(
  request: NextRequest,
  forwardTo: string,
): Promise<NextResponse> {
  let target: URL;
  try {
    target = new URL(forwardTo);
  } catch {
    return NextResponse.json({ error: 'Invalid vanity forwardTo URL' }, { status: 502 });
  }

  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return NextResponse.json({ error: 'Unsupported vanity forward protocol' }, { status: 502 });
  }

  // Avoid accidental loops back into this vanity path on the same host.
  const requestHost = request.nextUrl.hostname;
  if (
    target.hostname === requestHost &&
    target.pathname === request.nextUrl.pathname
  ) {
    return NextResponse.json({ error: 'Vanity forward loop detected' }, { status: 508 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROXY_TIMEOUT_MS);

  try {
    const upstream = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: request.headers.get('accept') || '*/*',
        'User-Agent': 'dotcms-devsite-vanity-proxy/1.0',
      },
      cache: 'no-store',
    });

    const buffered = await upstream.arrayBuffer();
    if (buffered.byteLength > PROXY_MAX_BYTES) {
      return NextResponse.json({ error: 'Vanity forward target too large' }, { status: 502 });
    }

    const headers = new Headers(cacheHeaders());
    headers.set('X-dotcms-vanity', 'forward');
    headers.set('X-dotcms-vanity-target', target.origin);

    const contentType = upstream.headers.get('content-type');
    // GitHub raw often serves YAML as text/plain; prefer a YAML type for .yml/.yaml.
    if (/\.ya?ml$/i.test(target.pathname)) {
      headers.set('Content-Type', 'text/yaml; charset=utf-8');
    } else if (contentType) {
      headers.set('Content-Type', contentType);
    } else {
      headers.set('Content-Type', 'application/octet-stream');
    }

    const cacheControl = upstream.headers.get('cache-control');
    if (cacheControl) {
      // Prefer our CDN-oriented caching, but keep upstream hint as a secondary signal.
      headers.set('X-Upstream-Cache-Control', cacheControl);
    }

    return new NextResponse(buffered, {
      status: upstream.status,
      headers,
    });
  } catch (error) {
    console.error(`Vanity proxy failed for ${forwardTo}:`, error);
    return NextResponse.json({ error: 'Vanity forward proxy failed' }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Apply a resolved vanity entry: 3xx redirect, 200 rewrite (internal), or
 * 200 proxy (external).
 */
export async function applyVanityUrl(
  request: NextRequest,
  vanity: VanityUrlEntry,
): Promise<NextResponse | null> {
  if (!vanity || vanity.action === 404 || !vanity.forwardTo) {
    return null;
  }

  const target = normalizeTarget(vanity.forwardTo);

  if (vanity.action === 200) {
    if (isAbsoluteHttpUrl(target)) {
      console.log(`Vanity URL forward: ${request.nextUrl.pathname} → ${target} (200 proxy)`);
      return proxyExternalForward(request, target);
    }

    const rewriteUrl = new URL(target, request.url);
    rewriteUrl.search = request.nextUrl.search;
    console.log(`Vanity URL forward: ${request.nextUrl.pathname} → ${rewriteUrl.pathname} (200 rewrite)`);
    const response = NextResponse.rewrite(rewriteUrl);
    response.headers.set('X-dotcms-vanity', 'rewrite');
    return response;
  }

  if (REDIRECT_STATUS_CODES.has(vanity.action)) {
    const statusCode = vanity.action;
    const redirectUrl = isAbsoluteHttpUrl(target)
      ? new URL(target)
      : new URL(target, request.url);
    if (!isAbsoluteHttpUrl(target)) {
      redirectUrl.search = request.nextUrl.search;
    }
    console.log(`Vanity URL redirect: ${request.nextUrl.pathname} → ${redirectUrl.toString()} (${statusCode})`);
    const response = NextResponse.redirect(redirectUrl, statusCode);
    response.headers.set('X-dotcms-vanity', 'redirect');
    return response;
  }

  // Unknown action: preserve prior middleware behavior (treat as temporary redirect).
  const fallbackUrl = isAbsoluteHttpUrl(target)
    ? new URL(target)
    : new URL(target, request.url);
  console.log(
    `Vanity URL fallback redirect: ${request.nextUrl.pathname} → ${fallbackUrl.toString()} (302; action=${vanity.action})`,
  );
  const response = NextResponse.redirect(fallbackUrl, 302);
  response.headers.set('X-dotcms-vanity', 'redirect');
  return response;
}
