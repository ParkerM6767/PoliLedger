import type { SQLiteDatabase } from 'expo-sqlite';

import { USE_MOCK_DATA } from '@/api/config';
import { seedMockData } from '@/db/seed';

export const DATABASE_NAME = 'poliledger.db';
const DATABASE_VERSION = 4;

// Mirrors the design-doc ERD, with these deviations: vote.bill_id is nullable
// (procedural/nomination votes), congress_number is a plain integer, and two tables the
// ERD lacks were added: candidate_committee (links FEC contributions to a politician)
// and asset_snapshot (backs the Finances line chart).
const SCHEMA_V1 = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE politician (
  bioguide_id     TEXT PRIMARY KEY NOT NULL,
  fec_candidate_id TEXT UNIQUE,
  full_name       TEXT NOT NULL,
  state           TEXT NOT NULL,
  party           TEXT NOT NULL,
  chamber         TEXT NOT NULL,
  district        INTEGER,
  ideology_score  REAL,
  term_start      TEXT NOT NULL,
  term_end        TEXT NOT NULL,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_politician_name ON politician(full_name);

CREATE TABLE fetch_status (
  politician_id   TEXT NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  data_category   TEXT NOT NULL,
  last_fetched_at TEXT NOT NULL,
  source_api      TEXT NOT NULL,
  PRIMARY KEY (politician_id, data_category)
);

CREATE TABLE bill (
  bill_id         TEXT PRIMARY KEY NOT NULL,
  congress_number INTEGER NOT NULL,
  act_name        TEXT,
  short_title     TEXT,
  sponsor_id      TEXT REFERENCES politician(bioguide_id),
  introduced_date TEXT,
  status          TEXT,
  policy_area     TEXT
);
CREATE INDEX idx_bill_sponsor ON bill(sponsor_id);
CREATE INDEX idx_bill_introduced ON bill(introduced_date);

CREATE TABLE bill_cosponsor (
  bill_id           TEXT NOT NULL REFERENCES bill(bill_id) ON DELETE CASCADE,
  politician_id     TEXT NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  date_cosponsored  TEXT,
  PRIMARY KEY (bill_id, politician_id)
);

CREATE TABLE vote (
  vote_id   INTEGER PRIMARY KEY NOT NULL,
  bill_id   TEXT REFERENCES bill(bill_id),
  chamber   TEXT NOT NULL,
  vote_date TEXT NOT NULL,
  question  TEXT,
  result    TEXT
);
CREATE INDEX idx_vote_date ON vote(vote_date);

CREATE TABLE vote_record (
  vote_id       INTEGER NOT NULL REFERENCES vote(vote_id) ON DELETE CASCADE,
  politician_id TEXT NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  position      TEXT NOT NULL,
  PRIMARY KEY (vote_id, politician_id)
);
CREATE INDEX idx_vote_record_politician ON vote_record(politician_id);

CREATE TABLE stock_trade (
  trade_id         INTEGER PRIMARY KEY NOT NULL,
  politician_id    TEXT NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  ticker           TEXT,
  asset_name       TEXT,
  transaction_type TEXT,
  amount_range     TEXT,
  transaction_date TEXT NOT NULL,
  disclosure_date  TEXT,
  owner            TEXT
);
CREATE INDEX idx_trade_politician_date ON stock_trade(politician_id, transaction_date);

CREATE TABLE donor (
  donor_id   INTEGER PRIMARY KEY NOT NULL,
  donor_name TEXT NOT NULL,
  donor_type TEXT,
  employer   TEXT,
  occupation TEXT,
  city       TEXT,
  state      TEXT
);

CREATE TABLE candidate_committee (
  fec_committee_id TEXT PRIMARY KEY NOT NULL,
  politician_id    TEXT NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE
);

CREATE TABLE contribution (
  contribution_id   TEXT PRIMARY KEY NOT NULL,
  fec_committee_id  TEXT NOT NULL REFERENCES candidate_committee(fec_committee_id),
  donor_id          INTEGER REFERENCES donor(donor_id),
  amount            REAL NOT NULL,
  contribution_date TEXT NOT NULL,
  election_cycle    INTEGER
);
CREATE INDEX idx_contribution_committee ON contribution(fec_committee_id, contribution_date);

CREATE TABLE contribution_summary (
  politician_id      TEXT PRIMARY KEY NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  total_raised       REAL,
  contribution_count INTEGER,
  top_employer       TEXT,
  top_industry       TEXT,
  last_computed_at   TEXT
);

CREATE TABLE cross_reference_flag (
  flag_id       INTEGER PRIMARY KEY NOT NULL,
  politician_id TEXT NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  vote_id       INTEGER NOT NULL REFERENCES vote(vote_id) ON DELETE CASCADE,
  trade_id      INTEGER NOT NULL REFERENCES stock_trade(trade_id) ON DELETE CASCADE,
  days_between  INTEGER NOT NULL
);

CREATE TABLE asset_snapshot (
  politician_id TEXT NOT NULL REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  year          INTEGER NOT NULL,
  min_value     REAL NOT NULL,
  max_value     REAL NOT NULL,
  PRIMARY KEY (politician_id, year)
);
`;

// v2: tables for live ingestion. committee_report holds per-filing FEC totals
// (itemized receipts are too large to pull per official); app_sync tracks syncs that
// aren't tied to one politician, which fetch_status can't hold because of its FK.
const SCHEMA_V2 = `
CREATE TABLE app_sync (
  sync_key        TEXT PRIMARY KEY NOT NULL,
  last_fetched_at TEXT NOT NULL,
  source_api      TEXT NOT NULL
);

CREATE TABLE committee_report (
  file_number              INTEGER PRIMARY KEY NOT NULL,
  fec_committee_id         TEXT NOT NULL REFERENCES candidate_committee(fec_committee_id) ON DELETE CASCADE,
  report_type              TEXT,
  coverage_start_date      TEXT NOT NULL,
  coverage_end_date        TEXT NOT NULL,
  total_receipts           REAL NOT NULL,
  total_contributions      REAL NOT NULL,
  individual_contributions REAL NOT NULL
);
CREATE INDEX idx_committee_report_committee ON committee_report(fec_committee_id, coverage_end_date);

CREATE UNIQUE INDEX idx_donor_identity ON donor(donor_name, IFNULL(city, ''), IFNULL(state, ''));
`;

// (claude) v3: explicit expiry timestamps and HTTP validators so ingest skips unexpired
// data and revalidates expired data with conditional requests. member_congress maps
// bioguide IDs to Voteview ICPSR IDs, which can change between congresses.
const SCHEMA_V3 = `
ALTER TABLE app_sync ADD COLUMN expires_at TEXT;
ALTER TABLE app_sync ADD COLUMN changed_at TEXT;
ALTER TABLE app_sync ADD COLUMN etag TEXT;
ALTER TABLE app_sync ADD COLUMN last_modified TEXT;
ALTER TABLE fetch_status ADD COLUMN expires_at TEXT;

CREATE TABLE member_congress (
  bioguide_id    TEXT NOT NULL,
  congress       INTEGER NOT NULL,
  chamber        TEXT NOT NULL,
  icpsr          INTEGER NOT NULL,
  nominate_dim1  REAL,
  PRIMARY KEY (bioguide_id, congress, chamber)
);
`;

// (claude) v4: House Clerk periodic transaction reports. Filings are immutable (amendments
// get new DocIDs), so parsed_at marks a filing as done for good.
const SCHEMA_V4 = `
CREATE TABLE disclosure_filing (
  doc_id        TEXT PRIMARY KEY NOT NULL,
  politician_id TEXT REFERENCES politician(bioguide_id) ON DELETE CASCADE,
  filer_name    TEXT NOT NULL,
  state_dst     TEXT NOT NULL,
  filing_year   INTEGER NOT NULL,
  filing_date   TEXT,
  is_electronic INTEGER NOT NULL,
  parsed_at     TEXT,
  trade_count   INTEGER,
  parse_error   TEXT
);
CREATE INDEX idx_filing_politician_year ON disclosure_filing(politician_id, filing_year);

ALTER TABLE stock_trade ADD COLUMN filing_doc_id TEXT REFERENCES disclosure_filing(doc_id) ON DELETE CASCADE;
ALTER TABLE stock_trade ADD COLUMN asset_type TEXT;
CREATE INDEX idx_trade_filing ON stock_trade(filing_doc_id);
`;

// (claude) Every v1 database holds only seeded mock rows, so clearing them is lossless.
const CLEAR_MOCK_DATA = `
DELETE FROM cross_reference_flag; DELETE FROM vote_record; DELETE FROM vote;
DELETE FROM bill_cosponsor; DELETE FROM bill; DELETE FROM stock_trade;
DELETE FROM contribution; DELETE FROM donor; DELETE FROM contribution_summary;
DELETE FROM asset_snapshot; DELETE FROM candidate_committee; DELETE FROM fetch_status;
DELETE FROM politician;
`;

export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let currentVersion = row?.user_version ?? 0;
  if (currentVersion >= DATABASE_VERSION) return;

  const freshInstall = currentVersion === 0;

  if (currentVersion === 0) {
    await db.execAsync(SCHEMA_V1);
    currentVersion = 1;
  } else if (currentVersion === 1 && !USE_MOCK_DATA) {
    await db.execAsync(CLEAR_MOCK_DATA);
  }

  if (currentVersion === 1) {
    await db.execAsync(SCHEMA_V2);
    currentVersion = 2;
  }

  if (currentVersion === 2) {
    await db.execAsync(SCHEMA_V3);
    currentVersion = 3;
  }

  if (currentVersion === 3) {
    await db.execAsync(SCHEMA_V4);
    currentVersion = 4;
  }

  if (freshInstall && USE_MOCK_DATA) await seedMockData(db);

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
