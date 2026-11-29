import type { SQLiteDatabase } from 'expo-sqlite';

import { currentCongress } from '@/api/voteview';
import { ingestRecentBills, ingestSponsoredBills } from '@/ingest/bills';
import { ingestFinance } from '@/ingest/finance';
import { isAppSyncFresh, isFetchFresh } from '@/ingest/freshness';
import { ingestOfficialTrades } from '@/ingest/house-trades';
import { ingestMembers } from '@/ingest/members';
import { bumpDataVersion, serial, setOfficialState, setProgress, syncStore } from '@/ingest/store';
import { ingestMemberVotes, syncCongressIndex } from '@/ingest/voteview';

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function hasMembers(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM politician');
  return (row?.n ?? 0) > 0;
}

export function runInitialSync(db: SQLiteDatabase) {
  return serial(async () => {
    setProgress({ status: 'running', label: 'Connecting to Congress.gov', completed: 0, total: 1, error: undefined });
    try {
      // try cratch for congress.gov API fetchting 
      await ingestMembers(db, (completed, total, label) => setProgress({ completed, total: total + 2, label }));
      const { total } = syncStore.getProgress();
      setProgress({ label: 'Fetching recent legislation', completed: total - 2 });
      await ingestRecentBills(db);
      setProgress({ label: 'Fetching ideology scores and roll calls from Voteview', completed: total - 1 });
      await syncCongressIndex(db, currentCongress());
      setProgress({ status: 'done', label: 'Ready', completed: total });
      bumpDataVersion();
    } catch (error) {
      setProgress({ status: 'error', error: message(error) });
      throw error;
    }
  });
}

// Refreshes stale data after expiry
export function refreshStale(db: SQLiteDatabase) {
  return serial(async () => {
    try {
      if (!(await isAppSyncFresh(db, 'members'))) await ingestMembers(db);
      if (!(await isAppSyncFresh(db, 'recent_bills'))) await ingestRecentBills(db);
      await syncCongressIndex(db, currentCongress());
      bumpDataVersion();
    } catch {
      // do nothing (probably rate limit)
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

function track(key: string, job: () => Promise<void>) {
  const existing = inFlight.get(key);
  if (existing) return existing;
  const run = serial(job).finally(() => inFlight.delete(key));
  inFlight.set(key, run);
  return run;
}

export function ensureOfficialData(db: SQLiteDatabase, bioguideId: string, force = false) {
  return track(bioguideId, async () => {
    const needsBills = force || !(await isFetchFresh(db, bioguideId, 'sponsored_bills'));
    const needsFinance = force || !(await isFetchFresh(db, bioguideId, 'finance'));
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
  });
}

export const votesSyncKey = (bioguideId: string, congress: number) => `${bioguideId}:votes:${congress}`;

export function ensureOfficialVotes(db: SQLiteDatabase, bioguideId: string, congress: number) {
  const key = votesSyncKey(bioguideId, congress);
  return track(key, async () => {
    setOfficialState(key, { status: 'running' });
    try {
      await ingestMemberVotes(db, bioguideId, congress);
      setOfficialState(key, { status: 'done' });
    } catch (error) {
      setOfficialState(key, { status: 'error', error: message(error) });
    }
    bumpDataVersion();
  });
}

export const tradesSyncKey = (bioguideId: string, year: number) => `${bioguideId}:trades:${year}`;

export function ensureOfficialTrades(db: SQLiteDatabase, bioguideId: string, year: number) {
  const key = tradesSyncKey(bioguideId, year);
  return track(key, async () => {
    setOfficialState(key, { status: 'running' });
    try {
      await ingestOfficialTrades(db, bioguideId, year, (detail) => {
        setOfficialState(key, { status: 'running', detail });
        bumpDataVersion();
      });
      setOfficialState(key, { status: 'done' });
    } catch (error) {
      setOfficialState(key, { status: 'error', error: message(error) });
    }
    bumpDataVersion();
  });
}
