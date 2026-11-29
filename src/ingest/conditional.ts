import type { SQLiteDatabase } from 'expo-sqlite';

import { getBytesIfChanged, getTextIfChanged, type ConditionalResult } from '@/api/http';
import { getAppSync, markAppSync, renewAppSync } from '@/ingest/freshness';

export type SyncOutcome = 'fresh' | 'not-modified' | 'updated';

type SyncSourceOptions<T> = {
  db: SQLiteDatabase;
  key: string;
  source: string;
  url: string;
  ttlMs: number;
  /** (claude) False when the local copy is gone (e.g. OS evicted the cache file), forcing a full download. */
  hasLocalCopy?: boolean;
  apply: (body: T) => Promise<void>;
};

/**
 * (claude) Ingest validation gate:
 * 1. Before expires_at: no network request at all.
 * 2. After expiry: conditional GET; on 304/same ETag only the expiry is extended.
 * 3. Only changed data is parsed and written, and changed_at is bumped.
 */
async function sync<T>(
  { db, key, source, url, ttlMs, hasLocalCopy = true, apply }: SyncSourceOptions<T>,
  download: (validators: Awaited<ReturnType<typeof getAppSync>>) => Promise<ConditionalResult<T>>
): Promise<SyncOutcome> {
  const row = await getAppSync(db, key);
  if (hasLocalCopy && row?.expiresAt && Date.parse(row.expiresAt) > Date.now()) return 'fresh';

  const result = await download(hasLocalCopy ? row : null);
  if (!result.changed && row) {
    await renewAppSync(db, key, ttlMs);
    return 'not-modified';
  }
  if (!result.changed) throw new Error(`${source} returned 304 with nothing cached`);

  await apply(result.body);
  await markAppSync(db, key, source, ttlMs, { etag: result.etag, lastModified: result.lastModified });
  return 'updated';
}

export const syncSource = (options: SyncSourceOptions<string>) =>
  sync(options, (validators) => getTextIfChanged(options.source, options.url, validators));

export const syncBinarySource = (options: SyncSourceOptions<Uint8Array>) =>
  sync(options, (validators) => getBytesIfChanged(options.source, options.url, validators));
