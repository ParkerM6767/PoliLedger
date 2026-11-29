import type { SQLiteDatabase } from 'expo-sqlite';

import { ingestRecentBills, ingestSponsoredBills } from '@/ingest/bills';
import { ingestFinance } from '@/ingest/finance';
import { DAY, isAppSyncFresh, isFetchFresh, MINUTE } from '@/ingest/freshness';
import { ingestMembers } from '@/ingest/members';
import { bumpDataVersion, serial, setOfficialState, setProgress, syncStore } from '@/ingest/store';

const MEMBERS_MAX_AGE = 7 * DAY;
const FEED_MAX_AGE = 15 * MINUTE;
const OFFICIAL_MAX_AGE = DAY;

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function hasMembers(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM politician');
  return (row?.n ?? 0) > 0;
}

export function runInitialSync(db: SQLiteDatabase) {
  return serial(async () => {
    setProgress({ status: 'running', label: 'Connecting to Congress.gov', completed: 0, total: 1, error: undefined });
    try {
      // One extra step at the end for the legislation feed.
      await ingestMembers(db, (completed, total, label) =>
        setProgress({ completed, total: total + 1, label })
      );
      const { total } = syncStore.getProgress();
      setProgress({ label: 'Fetching recent legislation', completed: total - 1 });
      await ingestRecentBills(db);
      setProgress({ status: 'done', label: 'Ready', completed: total });
      bumpDataVersion();
    } catch (error) {
      setProgress({ status: 'error', error: message(error) });
      throw error;
    }
  });
}

/** Background refresh on later launches; failures are silent because cached data is still shown. */
export function refreshStale(db: SQLiteDatabase) {
  return serial(async () => {
    try {
      if (!(await isAppSyncFresh(db, 'members', MEMBERS_MAX_AGE))) await ingestMembers(db);
      if (!(await isAppSyncFresh(db, 'recent_bills', FEED_MAX_AGE))) await ingestRecentBills(db);
      bumpDataVersion();
    } catch {
      // Offline or rate limited: keep showing what's cached.
    }
  });
}

export function refreshFeed(db: SQLiteDatabase) {
  return serial(async () => {
    await ingestRecentBills(db);
    bumpDataVersion();
  });
}

const inFlight = new Map<string, Promise<void>>();

export function ensureOfficialData(db: SQLiteDatabase, bioguideId: string, force = false) {
  const existing = inFlight.get(bioguideId);
  if (existing) return existing;

  const job = serial(async () => {
    const needsBills = force || !(await isFetchFresh(db, bioguideId, 'sponsored_bills', OFFICIAL_MAX_AGE));
    const needsFinance = force || !(await isFetchFresh(db, bioguideId, 'finance', OFFICIAL_MAX_AGE));
    if (!needsBills && !needsFinance) {
      setOfficialState(bioguideId, { status: 'done' });
      return;
    }

    setOfficialState(bioguideId, { status: 'running' });
    const errors: string[] = [];
    if (needsBills) {
      await ingestSponsoredBills(db, bioguideId).catch((e) => errors.push(message(e)));
      bumpDataVersion();
    }
    if (needsFinance) {
      await ingestFinance(db, bioguideId).catch((e) => errors.push(message(e)));
      bumpDataVersion();
    }
    setOfficialState(bioguideId, errors.length ? { status: 'error', error: errors.join('\n') } : { status: 'done' });
  }).finally(() => inFlight.delete(bioguideId));

  inFlight.set(bioguideId, job);
  return job;
}
