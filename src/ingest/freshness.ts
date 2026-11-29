import type { SQLiteDatabase } from 'expo-sqlite';

import type { Validators } from '@/api/http';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** (claude) How long each dataset is trusted before ingest may touch the network again. */
export const EXPIRY = {
  members: 7 * DAY,
  recentBills: 15 * MINUTE,
  sponsoredBills: DAY,
  finance: DAY,
  voteviewCurrentCongress: 12 * HOUR,
  voteviewPastCongress: 30 * DAY,
  clerkIndexCurrentYear: 12 * HOUR,
  clerkIndexPastYear: 30 * DAY,
} as const;

export type AppSyncRow = {
  lastFetchedAt: string;
  expiresAt: string | null;
  changedAt: string | null;
  etag: string | null;
  lastModified: string | null;
};

const now = () => new Date().toISOString();
const expiresAt = (ttlMs: number) => new Date(Date.now() + ttlMs).toISOString();
const unexpired = (expires: string | null | undefined) => !!expires && Date.parse(expires) > Date.now();

export function getAppSync(db: SQLiteDatabase, key: string) {
  return db.getFirstAsync<AppSyncRow>(
    `SELECT last_fetched_at AS lastFetchedAt, expires_at AS expiresAt, changed_at AS changedAt,
            etag, last_modified AS lastModified
     FROM app_sync WHERE sync_key = ?`,
    key
  );
}

export async function isAppSyncFresh(db: SQLiteDatabase, key: string) {
  return unexpired((await getAppSync(db, key))?.expiresAt);
}

export function markAppSync(db: SQLiteDatabase, key: string, source: string, ttlMs: number, validators?: Validators) {
  const at = now();
  return db.runAsync(
    `INSERT INTO app_sync (sync_key, last_fetched_at, source_api, expires_at, changed_at, etag, last_modified)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(sync_key) DO UPDATE SET
       last_fetched_at = excluded.last_fetched_at, source_api = excluded.source_api,
       expires_at = excluded.expires_at, changed_at = excluded.changed_at,
       etag = excluded.etag, last_modified = excluded.last_modified`,
    key,
    at,
    source,
    expiresAt(ttlMs),
    at,
    validators?.etag ?? null,
    validators?.lastModified ?? null
  );
}

/** (claude) Extends the expiry after the source confirmed nothing changed; `changed_at` is kept. */
export function renewAppSync(db: SQLiteDatabase, key: string, ttlMs: number) {
  return db.runAsync(
    'UPDATE app_sync SET last_fetched_at = ?, expires_at = ? WHERE sync_key = ?',
    now(),
    expiresAt(ttlMs),
    key
  );
}

export async function isFetchFresh(db: SQLiteDatabase, politicianId: string, category: string) {
  const row = await db.getFirstAsync<{ expiresAt: string | null }>(
    'SELECT expires_at AS expiresAt FROM fetch_status WHERE politician_id = ? AND data_category = ?',
    politicianId,
    category
  );
  return unexpired(row?.expiresAt);
}

export function getFetchedAt(db: SQLiteDatabase, politicianId: string, category: string) {
  return db
    .getFirstAsync<{ at: string }>(
      'SELECT last_fetched_at AS at FROM fetch_status WHERE politician_id = ? AND data_category = ?',
      politicianId,
      category
    )
    .then((row) => row?.at ?? null);
}

export function markFetched(db: SQLiteDatabase, politicianId: string, category: string, source: string, ttlMs: number) {
  return db.runAsync(
    `INSERT INTO fetch_status (politician_id, data_category, last_fetched_at, source_api, expires_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(politician_id, data_category) DO UPDATE SET
       last_fetched_at = excluded.last_fetched_at, source_api = excluded.source_api,
       expires_at = excluded.expires_at`,
    politicianId,
    category,
    now(),
    source,
    expiresAt(ttlMs)
  );
}
