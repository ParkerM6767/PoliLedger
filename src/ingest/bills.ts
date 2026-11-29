import type { SQLiteDatabase } from 'expo-sqlite';

import { billId, billLabel, listRecentBills, listSponsoredLegislation, type CongressBill } from '@/api/congress';
import { EXPIRY, markAppSync, markFetched } from '@/ingest/freshness';

async function upsertBills(db: SQLiteDatabase, bills: CongressBill[], sponsorId: string | null) {
  for (const bill of bills) {
    // The /bill list omits sponsors, so never overwrite a known sponsor with NULL.
    await db.runAsync(
      `INSERT INTO bill (bill_id, congress_number, act_name, short_title, sponsor_id, introduced_date, status, policy_area)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(bill_id) DO UPDATE SET
         act_name = excluded.act_name, short_title = excluded.short_title,
         sponsor_id = COALESCE(excluded.sponsor_id, bill.sponsor_id),
         introduced_date = COALESCE(excluded.introduced_date, bill.introduced_date),
         status = COALESCE(excluded.status, bill.status),
         policy_area = COALESCE(excluded.policy_area, bill.policy_area)`,
      billId(bill),
      bill.congress,
      bill.title,
      billLabel(bill),
      sponsorId,
      bill.introducedDate ?? bill.latestAction?.actionDate ?? null,
      bill.latestAction?.text ?? null,
      bill.policyArea?.name ?? null
    );
  }
}

export async function ingestRecentBills(db: SQLiteDatabase) {
  const { bills } = await listRecentBills(25);
  await db.withTransactionAsync(async () => {
    await upsertBills(db, bills, null);
    await markAppSync(db, 'recent_bills', 'congress.gov', EXPIRY.recentBills);
  });
  return bills.length;
}

export async function ingestSponsoredBills(db: SQLiteDatabase, bioguideId: string) {
  const { sponsoredLegislation } = await listSponsoredLegislation(bioguideId, 100);
  // Amendments come back in this list without a bill type/number.
  const bills = sponsoredLegislation.filter((b) => b.type && b.number);
  await db.withTransactionAsync(async () => {
    await upsertBills(db, bills, bioguideId);
    await markFetched(db, bioguideId, 'sponsored_bills', 'congress.gov', EXPIRY.sponsoredBills);
  });
  return bills.length;
}
