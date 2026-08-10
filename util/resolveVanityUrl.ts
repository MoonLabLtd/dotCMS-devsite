import { graphqlResults } from '@/services/gql';
import { vanityCache } from '@/util/cacheService';

export interface VanityUrlEntry {
  forwardTo: string;
  action: number;
  identifier: string;
  uri?: string;
}

const VanityUrl404: VanityUrlEntry = {
  forwardTo: '404',
  action: 404,
  identifier: '404',
};

const cacheTTL = 600;
const vanityUrlPrefix = 'dotVanity:';
const SITE_ID = '173aff42881a55a562cec436180999cf';

function escapeGraphQLString(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function isAbsoluteHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/**
 * When GraphQL `page()` resolves a 200 vanity to an external URL, DotCMS tries
 * to load that URL as a CMS page and returns NOT_FOUND with the forward target
 * in `extensions.resourceId`. Recover that as an action-200 vanity without a
 * second CMS round-trip and without loading unrelated SYSTEM_HOST vanity rules.
 */
function vanityFromGraphqlPageErrors(errors: unknown[]): VanityUrlEntry | null {
  for (const err of errors) {
    if (!err || typeof err !== 'object') continue;
    const resourceId = (err as { extensions?: { resourceId?: unknown } }).extensions
      ?.resourceId;
    if (typeof resourceId === 'string' && isAbsoluteHttpUrl(resourceId)) {
      return {
        forwardTo: resourceId,
        action: 200,
        identifier: 'vanityFound',
      };
    }
  }
  return null;
}

/**
 * Resolve vanity URLs the same way this app always did: a lightweight GraphQL
 * `page { vanityUrl }` probe for the developer site. Does not alter the full
 * page GraphQL query used by rendering.
 *
 * Important: do not replace this with a bulk Content API dump of SYSTEM_HOST
 * vanities — that activates hundreds of corporate marketing redirects that
 * GraphQL site-scoped lookup never applied here.
 */
export async function resolveVanityUrl(pathname: string): Promise<VanityUrlEntry> {
  const pathKey = vanityUrlPrefix + pathname;

  const cachedVanity = vanityCache.get(pathKey) as VanityUrlEntry | undefined;
  if (cachedVanity != null) {
    return cachedVanity;
  }

  const escapedPathname = escapeGraphQLString(pathname);
  const query = `
      {
        page(url: "${escapedPathname}", site:"${SITE_ID}") {
          vanityUrl {
            action
            forwardTo
            uri
          }
        }
      }
    `;

  const json = await graphqlResults(query);
  const errors = (json?.errors || []) as unknown[];
  const vanity = json?.data?.page?.vanityUrl;

  if (vanity?.forwardTo) {
    const action = Number(vanity.action);
    const foundVanityUrl: VanityUrlEntry = {
      forwardTo: vanity.forwardTo,
      // DotCMS uses 200 (forward), 301, 302, etc. Fall back to 302 if malformed.
      action: Number.isFinite(action) ? action : 302,
      identifier: 'vanityFound',
      uri: vanity.uri,
    };
    vanityCache.set(pathKey, foundVanityUrl, cacheTTL);
    return foundVanityUrl;
  }

  const recovered = vanityFromGraphqlPageErrors(errors);
  if (recovered) {
    vanityCache.set(pathKey, recovered, cacheTTL);
    return recovered;
  }

  vanityCache.set(pathKey, VanityUrl404, cacheTTL);
  return VanityUrl404;
}

export { VanityUrl404 };
