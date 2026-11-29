import type { SQLiteDatabase } from 'expo-sqlite';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const isFresh = (row: { lastFetchedAt: string } | null, maxAgeMs: number) =>
  !!row && Date.now() - Date.parse(row.lastFetchedAt) < maxAgeMs;

export async function isAppSyncFresh(db: SQLiteDatabase, key: string, maxAgeMs: number) {
  const row = await db.getFirstAsync<{ lastFetchedAt: string }>(
    'SELECT last_fetched_at AS lastFetchedAt FROM app_sync WHERE sync_key = ?',
    key
  );
  return isFresh(row, maxAgeMs);
}

export function markAppSync(db: SQLiteDatabase, key: string, source: string) {
  return db.runAsync(
    `INSERT INTO app_sync (sync_key, last_fetched_at, source_api) VALUES (?, ?, ?)
     ON CONFLICT(sync_key) DO UPDATE SET last_fetched_at = excluded.last_fetched_at, source_api = excluded.source_api`,
    key,
    new Date().toISOString(),
    source
  );
}

export async function isFetchFresh(db: SQLiteDatabase, politicianId: string, category: string, maxAgeMs: number) {
  const row = await db.getFirstAsync<{ lastFetchedAt: string }>(
    'SELECT last_fetched_at AS lastFetchedAt FROM fetch_status WHERE politician_id = ? AND data_category = ?',
    politicianId,
    category
  );
  return isFresh(row, maxAgeMs);
}

export function markFetched(db: SQLiteDatabase, politicianId: string, category: string, source: string) {
  return db.runAsync(
    `INSERT INTO fetch_status (politician_id, data_category, last_fetched_at, source_api) VALUES (?, ?, ?, ?)
     ON CONFLICT(politician_id, data_category) DO UPDATE SET
       last_fetched_at = excluded.last_fetched_at, source_api = excluded.source_api`,
    politicianId,
    category,
    new Date().toISOString(),
    source
  );
}
