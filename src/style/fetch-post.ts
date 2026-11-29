const ALLOWED_HOSTS = new Set(['linkedin.com', 'www.linkedin.com', 'lnkd.in']);
/** LinkedIn's site-wide description, served for pages it won't show logged out. */
const GENERIC_LINKEDIN = /million\+ members|Manage your professional identity/i;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;

export interface FetchedPost {
  text: string;
  author?: string;
}

export function isAllowedPostUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname.toLowerCase())) return null;
    if (url.port && url.port !== '443') return null;
    return url;
  } catch {
    return null;
  }
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function metaContent(html: string, prop: string): string | undefined {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`,
    'i',
  );
  const m = html.match(re);
  const v = m?.[1] ?? m?.[2];
  return v ? decodeEntities(v).trim() : undefined;
}

type JsonLd = Record<string, unknown>;

function* walkJsonLd(node: unknown): Generator<JsonLd> {
  if (Array.isArray(node)) for (const n of node) yield* walkJsonLd(n);
  else if (node && typeof node === 'object') {
    yield node as JsonLd;
    const graph = (node as JsonLd)['@graph'];
    if (graph) yield* walkJsonLd(graph);
  }
}

function authorName(a: unknown): string | undefined {
  if (typeof a === 'string') return a;
  if (Array.isArray(a)) return authorName(a[0]);
  if (a && typeof a === 'object' && typeof (a as JsonLd).name === 'string')
    return (a as JsonLd).name as string;
  return undefined;
}

/** Extract post text from a LinkedIn post page (JSON-LD articleBody, else og:description). */
export function extractPost(html: string): FetchedPost | null {
  const scripts = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const [, raw] of scripts) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw!);
    } catch {
      continue;
    }
    for (const node of walkJsonLd(parsed)) {
      const body = node.articleBody ?? node.text;
      if (typeof body === 'string' && body.trim().length > 20) {
        return { text: decodeEntities(body).trim(), author: authorName(node.author) };
      }
    }
  }
  const og = metaContent(html, 'og:description') ?? metaContent(html, 'description');
  if (og && og.length > 20 && !GENERIC_LINKEDIN.test(og)) {
    const title = metaContent(html, 'og:title');
    // LinkedIn titles look like "Post text… | Jane Doe | 12 comments"
    const author = title?.split(' | ')[1]?.trim();
    return { text: og, author: author || undefined };
  }
  return null;
}

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Best-effort fetch of a public LinkedIn post. Returns null when LinkedIn blocks
 * the request (999 / auth wall) or no post text can be found.
 */
export async function fetchLinkedInPost(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchedPost | null> {
  const first = isAllowedPostUrl(rawUrl);
  if (!first)
    throw new Error('Only https LinkedIn post links (linkedin.com, lnkd.in) are supported.');

  let url: URL = first;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res: Response = await fetchImpl(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; ContentBuddy/1.0)',
        accept: 'text/html',
        'accept-language': 'en',
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const next: string | null = res.headers.get('location');
      await res.body?.cancel();
      const resolved: URL | null = next ? isAllowedPostUrl(new URL(next, url).toString()) : null;
      if (!resolved || /\/(authwall|login|uas\/login)/.test(resolved.pathname)) return null;
      url = resolved;
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    return extractPost(await readCapped(res));
  }
  return null;
}
