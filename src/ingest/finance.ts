import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getCandidateTotals,
  listCommitteeReports,
  listPrincipalCommittees,
  listTopContributions,
  toNumber,
  type FecReport,
} from '@/api/fec';
import { EXPIRY, markFetched } from '@/ingest/freshness';

const MAX_REPORT_PAGES = 3;
const dateOnly = (value: string | null) => value?.slice(0, 10) ?? null;

async function fetchReports(committeeId: string, sinceDate: string) {
  const reports: FecReport[] = [];
  for (let page = 1; page <= MAX_REPORT_PAGES; page++) {
    const res = await listCommitteeReports(committeeId, page, sinceDate);
    reports.push(...res.results);
    if (page >= res.pagination.pages) break;
  }
  // Amended filings are returned alongside the originals; keep only the latest version.
  return reports.filter((r) => r.most_recent);
}

export async function ingestFinance(db: SQLiteDatabase, bioguideId: string) {
  const official = await db.getFirstAsync<{ fecId: string | null; termStart: string }>(
    'SELECT fec_candidate_id AS fecId, term_start AS termStart FROM politician WHERE bioguide_id = ?',
    bioguideId
  );
  if (!official?.fecId) {
    await markFetched(db, bioguideId, 'finance', 'openfec', EXPIRY.finance);
    return;
  }

  const sinceDate = `${new Date(official.termStart).getFullYear() - 2}-01-01`;
  const { results: committees } = await listPrincipalCommittees(official.fecId);
  const reportsByCommittee = await Promise.all(
    committees.map(async (c) => ({ id: c.committee_id, reports: await fetchReports(c.committee_id, sinceDate) }))
  );

  const { results: totals } = await getCandidateTotals(official.fecId);
  const latest = totals[0];
  const period = latest?.cycle ?? latest?.candidate_election_year ?? null;
  const topContributions = period && committees[0] ? (await listTopContributions(committees[0].committee_id, period)).results : [];

  await db.withTransactionAsync(async () => {
    for (const { id, reports } of reportsByCommittee) {
      await db.runAsync(
        'INSERT OR IGNORE INTO candidate_committee (fec_committee_id, politician_id) VALUES (?, ?)',
        id,
        bioguideId
      );
      await db.runAsync(
        'DELETE FROM committee_report WHERE fec_committee_id = ? AND coverage_end_date >= ?',
        id,
        sinceDate
      );
      for (const r of reports) {
        await db.runAsync(
          `INSERT OR REPLACE INTO committee_report
             (file_number, fec_committee_id, report_type, coverage_start_date, coverage_end_date,
              total_receipts, total_contributions, individual_contributions)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          r.file_number,
          id,
          r.report_type,
          dateOnly(r.coverage_start_date),
          dateOnly(r.coverage_end_date),
          toNumber(r.total_receipts_period),
          toNumber(r.total_contributions_period ?? r.total_receipts_period),
          toNumber(r.total_individual_contributions_period)
        );
      }
    }

    for (const c of topContributions) {
      if (!c.contributor_name || !c.contribution_receipt_date) continue;
      await db.runAsync(
        `INSERT OR IGNORE INTO donor (donor_name, donor_type, employer, occupation, city, state)
         VALUES (?, ?, ?, ?, ?, ?)`,
        c.contributor_name,
        c.entity_type,
        c.contributor_employer,
        c.contributor_occupation,
        c.contributor_city,
        c.contributor_state
      );
      const donor = await db.getFirstAsync<{ id: number }>(
        `SELECT donor_id AS id FROM donor
         WHERE donor_name = ? AND IFNULL(city, '') = IFNULL(?, '') AND IFNULL(state, '') = IFNULL(?, '')`,
        c.contributor_name,
        c.contributor_city,
        c.contributor_state
      );
      await db.runAsync(
        `INSERT OR REPLACE INTO contribution (contribution_id, fec_committee_id, donor_id, amount, contribution_date, election_cycle)
         VALUES (?, ?, ?, ?, ?, ?)`,
        c.sub_id,
        c.committee_id,
        donor?.id ?? null,
        toNumber(c.contribution_receipt_amount),
        dateOnly(c.contribution_receipt_date),
        c.two_year_transaction_period
      );
    }

    await db.runAsync(
      `INSERT INTO contribution_summary (politician_id, total_raised, contribution_count, top_employer, last_computed_at)
       SELECT ?, ?, COUNT(*),
              (SELECT d.employer FROM contribution c2
                 JOIN donor d ON d.donor_id = c2.donor_id
                 JOIN candidate_committee cc2 ON cc2.fec_committee_id = c2.fec_committee_id
               WHERE cc2.politician_id = ? AND d.employer IS NOT NULL AND d.employer != ''
               GROUP BY d.employer ORDER BY SUM(c2.amount) DESC LIMIT 1),
              datetime('now')
       FROM contribution c JOIN candidate_committee cc ON cc.fec_committee_id = c.fec_committee_id
       WHERE cc.politician_id = ?
       ON CONFLICT(politician_id) DO UPDATE SET
         total_raised = excluded.total_raised, contribution_count = excluded.contribution_count,
         top_employer = excluded.top_employer, last_computed_at = excluded.last_computed_at`,
      bioguideId,
      toNumber(latest?.receipts),
      bioguideId,
      bioguideId
    );

    await markFetched(db, bioguideId, 'finance', 'openfec', EXPIRY.finance);
  });
}
