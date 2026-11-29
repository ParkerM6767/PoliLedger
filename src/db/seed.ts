import type { SQLiteDatabase } from 'expo-sqlite';

import { amountRanges, donorNames, officials, policyAreas, tickers } from '@/data/mock';
import { termYears } from '@/lib/official';

// Seeded PRNG so every install gets identical mock data.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const pick = <T,>(rand: () => number, items: readonly T[]) => items[Math.floor(rand() * items.length)];
const dateIn = (rand: () => number, year: number) => {
  const month = 1 + Math.floor(rand() * 12);
  const day = 1 + Math.floor(rand() * 28);
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const today = new Date().toISOString().slice(0, 10);
  return iso > today ? today : iso;
};

export async function seedMockData(db: SQLiteDatabase) {
  const rand = rng(42);

  await db.withTransactionAsync(async () => {
    for (const [i, d] of donorNames.entries()) {
      await db.runAsync(
        'INSERT INTO donor (donor_id, donor_name, donor_type, state) VALUES (?, ?, ?, ?)',
        i + 1,
        d,
        'Individual',
        pick(rand, ['NY', 'FL', 'CA', 'TX', 'VT'])
      );
    }

    let billSeq = 0;
    let voteSeq = 0;
    let tradeSeq = 0;
    let contributionSeq = 0;
    let reportSeq = 0;

    for (const o of officials) {
      await db.runAsync(
        `INSERT INTO politician (bioguide_id, fec_candidate_id, full_name, state, party, chamber, district, ideology_score, term_start, term_end)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        o.bioguideId,
        `FEC${o.bioguideId}`,
        o.fullName,
        o.state,
        o.party,
        o.chamber,
        o.district,
        o.ideologyScore,
        o.termStart,
        o.termEnd
      );
      const committeeId = `C${o.bioguideId}`;
      await db.runAsync(
        'INSERT INTO candidate_committee (fec_committee_id, politician_id) VALUES (?, ?)',
        committeeId,
        o.bioguideId
      );

      let assets = 800_000 + rand() * 1_200_000;
      for (const year of termYears(o).slice().reverse()) {
        const congress = Math.floor((year - 1789) / 2) + 1;

        for (let b = 0; b < 2; b++) {
          billSeq++;
          const billId = `${o.chamber === 'Senate' ? 's' : 'hr'}${billSeq}-${congress}`;
          const area = pick(rand, policyAreas);
          await db.runAsync(
            `INSERT INTO bill (bill_id, congress_number, act_name, short_title, sponsor_id, introduced_date, status, policy_area)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            billId,
            congress,
            `${area} Act of ${year}`,
            `${o.chamber === 'Senate' ? 'S.' : 'H.R.'} ${billSeq} - ${area} Act`,
            o.bioguideId,
            dateIn(rand, year),
            pick(rand, ['Introduced', 'Passed House', 'Passed Senate', 'Became Law']),
            area
          );

          voteSeq++;
          await db.runAsync(
            'INSERT INTO vote (vote_id, bill_id, chamber, vote_date, question, result) VALUES (?, ?, ?, ?, ?, ?)',
            voteSeq,
            billId,
            o.chamber,
            dateIn(rand, year),
            'On Passage',
            pick(rand, ['Passed', 'Failed'])
          );
          await db.runAsync(
            'INSERT INTO vote_record (vote_id, politician_id, position) VALUES (?, ?, ?)',
            voteSeq,
            o.bioguideId,
            pick(rand, ['Yea', 'Yea', 'Nay', 'Not Voting'])
          );
        }

        for (let t = 0; t < 4; t++) {
          tradeSeq++;
          const stock = pick(rand, tickers);
          const txDate = dateIn(rand, year);
          await db.runAsync(
            `INSERT INTO stock_trade (trade_id, politician_id, ticker, asset_name, transaction_type, amount_range, transaction_date, disclosure_date, owner)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            tradeSeq,
            o.bioguideId,
            stock.ticker,
            stock.name,
            pick(rand, ['Purchase', 'Sale']),
            pick(rand, amountRanges),
            txDate,
            txDate,
            pick(rand, ['Self', 'Spouse'])
          );
        }

        let yearTotal = 0;
        for (let c = 0; c < 5; c++) {
          contributionSeq++;
          const amount = Math.round(20_000 + rand() * 180_000);
          yearTotal += amount;
          await db.runAsync(
            `INSERT INTO contribution (contribution_id, fec_committee_id, donor_id, amount, contribution_date, election_cycle)
             VALUES (?, ?, ?, ?, ?, ?)`,
            `SA${contributionSeq}`,
            committeeId,
            1 + Math.floor(rand() * donorNames.length),
            amount,
            dateIn(rand, year),
            year + (year % 2)
          );
        }
        reportSeq++;
        await db.runAsync(
          `INSERT INTO committee_report (file_number, fec_committee_id, report_type, coverage_start_date, coverage_end_date, total_receipts, total_contributions, individual_contributions)
           VALUES (?, ?, 'YE', ?, ?, ?, ?, ?)`,
          reportSeq,
          committeeId,
          `${year}-01-01`,
          `${year}-12-31`,
          yearTotal,
          yearTotal,
          yearTotal
        );

        assets *= 0.8 + rand() * 0.5;
        await db.runAsync(
          'INSERT INTO asset_snapshot (politician_id, year, min_value, max_value) VALUES (?, ?, ?, ?)',
          o.bioguideId,
          year,
          Math.round(assets * 0.85),
          Math.round(assets * 1.15)
        );
      }
    }
  });
}
