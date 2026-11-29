import type { SQLiteDatabase } from 'expo-sqlite';

import {
  castCodeToPosition,
  currentCongress,
  extractMemberVotes,
  parseBillNumber,
  parseCsv,
  voteIdRange,
  voteviewUrl,
  voteviewVoteId,
} from '@/api/voteview';
import { syncSource } from '@/ingest/conditional';
import { EXPIRY, getAppSync, getFetchedAt, markFetched } from '@/ingest/freshness';
import { textCache } from '@/lib/text-cache';

const SOURCE = 'Voteview';
const ttlFor = (congress: number) =>
  congress >= currentCongress() ? EXPIRY.voteviewCurrentCongress : EXPIRY.voteviewPastCongress;

async function applyMembers(db: SQLiteDatabase, congress: number, text: string) {
  const isCurrent = congress >= currentCongress();
  const rows = parseCsv(text).filter((r) => r.bioguide_id && r.icpsr && r.chamber !== 'President');

  await db.withTransactionAsync(async () => {
    for (const r of rows) {
      const score = r.nominate_dim1 === '' ? null : Number(r.nominate_dim1);
      await db.runAsync(
        `INSERT OR REPLACE INTO member_congress (bioguide_id, congress, chamber, icpsr, nominate_dim1)
         VALUES (?, ?, ?, ?, ?)`,
        r.bioguide_id,
        congress,
        r.chamber,
        Number(r.icpsr),
        score
      );
      if (score !== null) {
        // (claude) The current congress's score wins; older files only fill gaps.
        await db.runAsync(
          `UPDATE politician SET ideology_score = ? WHERE bioguide_id = ?${isCurrent ? '' : ' AND ideology_score IS NULL'}`,
          score,
          r.bioguide_id
        );
      }
    }
  });
}

async function applyRollcalls(db: SQLiteDatabase, congress: number, text: string) {
  const rows = parseCsv(text).filter((r) => r.rollnumber && r.date);

  await db.withTransactionAsync(async () => {
    for (const r of rows) {
      const bill = parseBillNumber(r.bill_number, congress);
      if (bill) {
        // (claude) Placeholder so vote.bill_id satisfies its FK; Congress.gov fills in details later.
        await db.runAsync(
          'INSERT OR IGNORE INTO bill (bill_id, congress_number, act_name, short_title) VALUES (?, ?, ?, ?)',
          bill.billId,
          congress,
          r.vote_desc || null,
          bill.label
        );
      }
      await db.runAsync(
        `INSERT INTO vote (vote_id, bill_id, chamber, vote_date, question, result) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(vote_id) DO UPDATE SET bill_id = excluded.bill_id, vote_date = excluded.vote_date,
           question = excluded.question, result = excluded.result`,
        voteviewVoteId(congress, r.chamber, Number(r.rollnumber)),
        bill?.billId ?? null,
        r.chamber,
        r.date,
        r.vote_question || r.vote_desc || null,
        r.vote_result || null
      );
    }
  });
}

export async function syncCongressIndex(db: SQLiteDatabase, congress: number) {
  const ttlMs = ttlFor(congress);
  await syncSource({
    db,
    key: `voteview:members:${congress}`,
    source: SOURCE,
    url: voteviewUrl('members', congress),
    ttlMs,
    apply: (text) => applyMembers(db, congress, text),
  });
  await syncSource({
    db,
    key: `voteview:rollcalls:${congress}`,
    source: SOURCE,
    url: voteviewUrl('rollcalls', congress),
    ttlMs,
    apply: (text) => applyRollcalls(db, congress, text),
  });
}

/** (claude) One member's positions for one congress, extracted from the cached ~10 MB votes file. */
export async function ingestMemberVotes(db: SQLiteDatabase, bioguideId: string, congress: number) {
  await syncCongressIndex(db, congress);

  const fileKey = `voteview:votes:${congress}`;
  await syncSource({
    db,
    key: fileKey,
    source: SOURCE,
    url: voteviewUrl('votes', congress),
    ttlMs: ttlFor(congress),
    hasLocalCopy: textCache.has(fileKey),
    apply: (text) => textCache.write(fileKey, text),
  });

  // (claude) Skip re-extraction unless the votes file changed since this member was last extracted.
  const category = `votes_${congress}`;
  const [file, extractedAt] = await Promise.all([getAppSync(db, fileKey), getFetchedAt(db, bioguideId, category)]);
  if (extractedAt && file?.changedAt && extractedAt >= file.changedAt) return;

  const seats = await db.getAllAsync<{ icpsr: number; chamber: string }>(
    'SELECT icpsr, chamber FROM member_congress WHERE bioguide_id = ? AND congress = ?',
    bioguideId,
    congress
  );
  const text = seats.length ? await textCache.read(fileKey) : '';
  const votes = seats.flatMap((s) => extractMemberVotes(text, s.icpsr, s.chamber));
  const [minId, maxId] = voteIdRange(congress);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM vote_record WHERE politician_id = ? AND vote_id BETWEEN ? AND ?',
      bioguideId,
      minId,
      maxId
    );
    for (const v of votes) {
      const position = castCodeToPosition(v.castCode);
      if (!position) continue;
      const voteId = voteviewVoteId(congress, v.chamber, v.rollnumber);
      // (claude) The votes file can be newer than the roll-call file; skip rows without a vote yet.
      await db.runAsync(
        `INSERT INTO vote_record (vote_id, politician_id, position)
         SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM vote WHERE vote_id = ?)`,
        voteId,
        bioguideId,
        position,
        voteId
      );
    }
    await markFetched(db, bioguideId, category, 'voteview', ttlFor(congress));
  });
}
