import type { SQLiteDatabase } from 'expo-sqlite';

import {
  filingIndexUrl,
  isElectronicPtr,
  parseFilingIndex,
  parsePtrTrades,
  parseStateDistrict,
  ptrPdfUrl,
  type ClerkFiling,
} from '@/api/house-clerk';
import { ApiError, getBytes } from '@/api/http';
import { syncBinarySource } from '@/ingest/conditional';
import { EXPIRY } from '@/ingest/freshness';
import { extractPdfLines } from '@/lib/pdf-text';

const SOURCE = 'House Clerk';

const normalize = (name: string) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

type HouseMember = { bioguideId: string; fullName: string; state: string; district: number | null };

// (claude) The index has no bioguide IDs; match on seat plus last name so a seat that changed
// hands mid-year (special election) isn't misattributed.
function matchFiler(filing: ClerkFiling, members: HouseMember[]) {
  const seat = parseStateDistrict(filing.stateDst);
  if (!seat) return null;
  const last = normalize(filing.last);
  const sameName = members.filter((m) => m.state === seat.state && last && normalize(m.fullName).includes(last));
  const match = sameName.find((m) => (m.district ?? 0) === seat.district);
  // (claude) Some index rows carry a stale district; accept a unique same-state name match.
  return match?.bioguideId ?? (sameName.length === 1 ? sameName[0].bioguideId : null);
}

export async function syncFilingIndex(db: SQLiteDatabase, year: number) {
  const current = year >= new Date().getFullYear();
  await syncBinarySource({
    db,
    key: `clerk:index:${year}`,
    source: SOURCE,
    url: filingIndexUrl(year),
    ttlMs: current ? EXPIRY.clerkIndexCurrentYear : EXPIRY.clerkIndexPastYear,
    apply: async (zip) => {
      const filings = parseFilingIndex(zip).filter((f) => f.filingType === 'P' && f.docId);
      const members = await db.getAllAsync<HouseMember>(
        `SELECT bioguide_id AS bioguideId, full_name AS fullName, state, district
         FROM politician WHERE chamber = 'House'`
      );
      await db.withTransactionAsync(async () => {
        for (const f of filings) {
          await db.runAsync(
            `INSERT INTO disclosure_filing (doc_id, politician_id, filer_name, state_dst, filing_year, filing_date, is_electronic)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(doc_id) DO UPDATE SET
               politician_id = COALESCE(disclosure_filing.politician_id, excluded.politician_id),
               filing_date = excluded.filing_date`,
            f.docId,
            matchFiler(f, members),
            `${f.first} ${f.last}`.trim(),
            f.stateDst,
            year,
            f.filingDate || null,
            isElectronicPtr(f.docId) ? 1 : 0
          );
        }
      });
    },
  });
}

type PendingFiling = { docId: string; filingYear: number; filingDate: string | null };

async function parseFiling(db: SQLiteDatabase, bioguideId: string, filing: PendingFiling) {
  const bytes = await getBytes(SOURCE, ptrPdfUrl(filing.filingYear, filing.docId));
  let trades: ReturnType<typeof parsePtrTrades> = [];
  let parseError: string | null = null;
  try {
    trades = parsePtrTrades(extractPdfLines(bytes));
  } catch (error) {
    parseError = error instanceof Error ? error.message : String(error);
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM stock_trade WHERE filing_doc_id = ?', filing.docId);
    for (const t of trades) {
      await db.runAsync(
        `INSERT INTO stock_trade (politician_id, ticker, asset_name, asset_type, transaction_type, amount_range,
                                  transaction_date, disclosure_date, owner, filing_doc_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        bioguideId,
        t.ticker,
        t.assetName,
        t.assetType,
        t.transactionType,
        t.amountRange,
        t.transactionDate,
        filing.filingDate,
        t.owner,
        filing.docId
      );
    }
    // (claude) Parse failures are recorded too: the PDF won't change, so retrying can't help.
    await db.runAsync(
      'UPDATE disclosure_filing SET parsed_at = ?, trade_count = ?, parse_error = ? WHERE doc_id = ?',
      new Date().toISOString(),
      trades.length,
      parseError,
      filing.docId
    );
  });
}

/**
 * (claude) Trades for one calendar year. Filings for December trades often land in January,
 * so the following year's index is read too. Already-parsed filings are never re-downloaded.
 */
export async function ingestOfficialTrades(
  db: SQLiteDatabase,
  bioguideId: string,
  year: number,
  onProgress: (detail: string) => void = () => {}
) {
  const years = [year, year + 1].filter((y) => y <= new Date().getFullYear());
  onProgress('Checking the House Clerk filing index');
  for (const y of years) await syncFilingIndex(db, y);

  const pending = await db.getAllAsync<PendingFiling>(
    `SELECT doc_id AS docId, filing_year AS filingYear, filing_date AS filingDate FROM disclosure_filing
     WHERE politician_id = ? AND is_electronic = 1 AND parsed_at IS NULL
       AND filing_year IN (${years.map(() => '?').join(', ')})
     ORDER BY filing_date`,
    bioguideId,
    ...years
  );

  const failures: string[] = [];
  for (const [i, filing] of pending.entries()) {
    onProgress(`Reading filing ${i + 1} of ${pending.length}`);
    try {
      await parseFiling(db, bioguideId, filing);
    } catch (error) {
      // (claude) Network errors leave parsed_at NULL so the filing is retried next time.
      failures.push(error instanceof ApiError ? error.message : `Filing ${filing.docId} could not be downloaded`);
    }
  }
  if (failures.length) throw new Error(`${failures.length} of ${pending.length} filings failed: ${failures[0]}`);
}
