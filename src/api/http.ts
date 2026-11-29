export class ApiError extends Error {
  readonly status: number;
  readonly source: string;

  constructor(message: string, status: number, source: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.source = source;
  }
}

type Params = Record<string, string | number | boolean | undefined>;

export type Validators = { etag?: string | null; lastModified?: string | null };

export type ConditionalResult<T> =
  | { changed: false }
  | { changed: true; body: T; etag: string | null; lastModified: string | null };

const MAX_ATTEMPTS = 4;
const TIMEOUT_MS = 60_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function buildUrl(base: string, path: string, params: Params = {}) {
  const url = new URL(base + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

// Main request method to handle FEC.gov public API rate limits since they're very aggressive
// Does exp backoff cuz why not
async function request(source: string, url: string, headers: Record<string, string>) {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal, headers });
      if (res.ok || res.status === 304) return res;

      const retryable = res.status === 429 || res.status >= 500;
      lastError = new ApiError(`${source} responded ${res.status}`, res.status, source);
      if (!retryable) throw lastError;

      const retryAfter = Number(res.headers.get('retry-after'));
      await sleep(retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 1000 * 2 ** attempt);
    } catch (error) {
      if (error instanceof ApiError && error.status < 500 && error.status !== 429) throw error;
      lastError = error;
      if (attempt < MAX_ATTEMPTS - 1) await sleep(1000 * 2 ** attempt);
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastError instanceof ApiError && lastError.status === 429) {
    throw new ApiError(`${source} rate limit reached. Add an API key in .env.local.`, 429, source);
  }
  throw lastError instanceof Error ? lastError : new Error(`${source} request failed`);
}

export async function getJson<T>(source: string, base: string, path: string, params: Params = {}): Promise<T> {
  const res = await request(source, buildUrl(base, path, params), { Accept: 'application/json' });
  return (await res.json()) as T;
}

/** (claude) Conditional GET: sends the stored ETag/Last-Modified and reports unchanged on 304. */
async function getIfChanged<T>(
  source: string,
  url: string,
  validators: Validators | null | undefined,
  read: (res: Response) => Promise<T>
): Promise<ConditionalResult<T>> {
  const headers: Record<string, string> = {};
  if (validators?.etag) headers['If-None-Match'] = validators.etag;
  if (validators?.lastModified) headers['If-Modified-Since'] = validators.lastModified;

  const res = await request(source, url, headers);
  const etag = res.headers.get('etag');
  // (claude) Native HTTP caches may turn a 304 into a cached 200, so compare ETags too.
  if (res.status === 304 || (etag && validators?.etag && etag === validators.etag)) return { changed: false };
  return { changed: true, body: await read(res), etag, lastModified: res.headers.get('last-modified') };
}

export const getTextIfChanged = (source: string, url: string, validators?: Validators | null) =>
  getIfChanged(source, url, validators, (res) => res.text());

export const getBytesIfChanged = (source: string, url: string, validators?: Validators | null) =>
  getIfChanged(source, url, validators, async (res) => new Uint8Array(await res.arrayBuffer()));

export async function getBytes(source: string, url: string) {
  const res = await request(source, url, {});
  return new Uint8Array(await res.arrayBuffer());
}
