import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  ContributionSummary,
  FeedBill,
  Official,
  PaperFiling,
  SponsoredBill,
  StockTrade,
  VoteRow,
  YearTotal,
} from '@/db/types';

const OFFICIAL_COLUMNS = `
  bioguide_id AS bioguideId, full_name AS fullName, party, state, chamber, district,
  ideology_score AS ideologyScore, term_start AS termStart, term_end AS termEnd`;

export const PAGE_SIZE = 8;

export async function searchOfficials(db: SQLiteDatabase, query: string, page: number) {
  const pattern = `%${query.trim()}%`;
  const [rows, count] = await Promise.all([
    db.getAllAsync<Official>(
      `SELECT ${OFFICIAL_COLUMNS} FROM politician
       WHERE full_name LIKE $q OR state LIKE $q
       ORDER BY full_name LIMIT $limit OFFSET $offset`,
      { $q: pattern, $limit: PAGE_SIZE, $offset: (page - 1) * PAGE_SIZE }
    ),
    db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM politician WHERE full_name LIKE $q OR state LIKE $q',
      { $q: pattern }
    ),
  ]);
  return { rows, totalPages: Math.max(1, Math.ceil((count?.n ?? 0) / PAGE_SIZE)) };
}

export function getOfficial(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Official>(`SELECT ${OFFICIAL_COLUMNS} FROM politician WHERE bioguide_id = ?`, id);
}

export function getRecentBills(db: SQLiteDatabase, limit = 20) {
  return db.getAllAsync<FeedBill>(
    `SELECT b.bill_id AS billId, b.short_title AS shortTitle, b.act_name AS actName,
            b.introduced_date AS introducedDate, b.status, p.full_name AS sponsorName
     FROM bill b LEFT JOIN politician p ON p.bioguide_id = b.sponsor_id
     WHERE b.introduced_date IS NOT NULL
     ORDER BY b.introduced_date DESC LIMIT ?`,
    limit
  );
}

export function getSponsoredBillsForYear(db: SQLiteDatabase, id: string, year: number) {
  return db.getAllAsync<SponsoredBill>(
    `SELECT bill_id AS billId, short_title AS shortTitle, act_name AS actName,
            introduced_date AS introducedDate, status, policy_area AS policyArea
     FROM bill WHERE sponsor_id = ? AND strftime('%Y', introduced_date) = ?
     ORDER BY introduced_date DESC`,
    id,
    String(year)
  );
}

export function getVotesForYear(db: SQLiteDatabase, id: string, year: number) {
  return db.getAllAsync<VoteRow>(
    `SELECT v.vote_id AS voteId, v.vote_date AS voteDate, v.question, v.result, vr.position,
            v.bill_id AS billId, b.short_title AS billLabel, b.act_name AS billTitle
     FROM vote_record vr JOIN vote v ON v.vote_id = vr.vote_id
     LEFT JOIN bill b ON b.bill_id = v.bill_id
     WHERE vr.politician_id = ? AND strftime('%Y', v.vote_date) = ?
     ORDER BY v.vote_date DESC, v.vote_id DESC`,
    id,
    String(year)
  );
}

// Summed from FEC filings, bucketed by the year each filing's coverage period ends.
export function getContributionsByYear(db: SQLiteDatabase, id: string) {
  return db.getAllAsync<YearTotal>(
    `SELECT CAST(strftime('%Y', r.coverage_end_date) AS INTEGER) AS year, SUM(r.total_contributions) AS total
     FROM committee_report r JOIN candidate_committee cc ON cc.fec_committee_id = r.fec_committee_id
     WHERE cc.politician_id = ?
     GROUP BY year ORDER BY year`,
    id
  );
}

export function getContributionSummary(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<ContributionSummary>(
    `SELECT total_raised AS totalRaised, contribution_count AS contributionCount, top_employer AS topEmployer
     FROM contribution_summary WHERE politician_id = ?`,
    id
  );
}

/** Midpoint of each year's disclosed asset range. */
export function getAssetsByYear(db: SQLiteDatabase, id: string) {
  return db.getAllAsync<YearTotal>(
    `SELECT year, (min_value + max_value) / 2 AS total FROM asset_snapshot
     WHERE politician_id = ? ORDER BY year`,
    id
  );
}

export function getTradeCountsByYear(db: SQLiteDatabase, id: string) {
  return db.getAllAsync<{ year: number; count: number }>(
    `SELECT CAST(strftime('%Y', transaction_date) AS INTEGER) AS year, COUNT(*) AS count
     FROM stock_trade WHERE politician_id = ? GROUP BY year ORDER BY year DESC`,
    id
  );
}

export function getTradesForYear(db: SQLiteDatabase, id: string, year: number) {
  return db.getAllAsync<StockTrade>(
    `SELECT trade_id AS tradeId, ticker, asset_name AS assetName, asset_type AS assetType,
            transaction_type AS transactionType, amount_range AS amountRange,
            transaction_date AS transactionDate, disclosure_date AS disclosureDate, owner,
            filing_doc_id AS filingDocId
     FROM stock_trade WHERE politician_id = ? AND strftime('%Y', transaction_date) = ?
     ORDER BY transaction_date DESC, trade_id`,
    id,
    String(year)
  );
}

export function getPaperFilings(db: SQLiteDatabase, id: string, year: number) {
  return db.getAllAsync<PaperFiling>(
    `SELECT doc_id AS docId, filing_year AS filingYear, filing_date AS filingDate FROM disclosure_filing
     WHERE politician_id = ? AND filing_year = ? AND is_electronic = 0
     ORDER BY filing_date DESC`,
    id,
    year
  );
}
