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

const MAX_ATTEMPTS = 4;
const TIMEOUT_MS = 20_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildUrl(base: string, path: string, params: Params) {
  const url = new URL(base + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/** GET JSON, retrying 429/5xx and network failures with exponential backoff. */
export async function getJson<T>(source: string, base: string, path: string, params: Params = {}): Promise<T> {
  const url = buildUrl(base, path, params);
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (res.ok) return (await res.json()) as T;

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
