import { strFromU8, unzipSync } from 'fflate';

const BASE_URL = 'https://disclosures-clerk.house.gov/public_disc';

export const filingIndexUrl = (year: number) => `${BASE_URL}/financial-pdfs/${year}FD.zip`;
export const ptrPdfUrl = (year: number, docId: string) => `${BASE_URL}/ptr-pdfs/${year}/${docId}.pdf`;

export type ClerkFiling = {
  docId: string;
  last: string;
  first: string;
  filingType: string;
  stateDst: string;
  year: number;
  filingDate: string;
};

const toIsoDate = (us: string) => {
  const m = us.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
};

export function parseFilingIndex(zip: Uint8Array): ClerkFiling[] {
  const files = unzipSync(zip);
  const name = Object.keys(files).find((f) => f.toLowerCase().endsWith('.txt'));
  if (!name) throw new Error('House Clerk index is missing its .txt file');
  const [header, ...rows] = strFromU8(files[name]).replace(/^﻿/, '').split(/\r?\n/);
  const cols = header.split('\t');
  const at = (key: string) => cols.indexOf(key);

  return rows
    .map((line) => line.split('\t'))
    .filter((r) => r.length >= cols.length)
    .map((r) => ({
      docId: r[at('DocID')].trim(),
      last: r[at('Last')].trim(),
      first: r[at('First')].trim(),
      filingType: r[at('FilingType')].trim(),
      stateDst: r[at('StateDst')].trim(),
      year: Number(r[at('Year')]),
      filingDate: toIsoDate(r[at('FilingDate')].trim()) ?? '',
    }));
}

// (claude) Electronically filed PTRs have 8-digit IDs starting with 2; 8/9-prefixed IDs are
// scanned paper forms with no extractable text.
export const isElectronicPtr = (docId: string) => /^2\d{7}$/.test(docId);

/** (claude) "MO04" -> { state: "MO", district: 4 }; at-large seats use 00 or AL. */
export function parseStateDistrict(stateDst: string) {
  const m = stateDst.match(/^([A-Z]{2})(\d{1,2}|AL)?$/);
  if (!m) return null;
  return { state: m[1], district: !m[2] || m[2] === 'AL' ? 0 : Number(m[2]) };
}

export type PtrTrade = {
  owner: string;
  assetName: string;
  ticker: string | null;
  assetType: string | null;
  transactionType: string;
  transactionDate: string;
  notificationDate: string | null;
  amountRange: string;
};

const OWNERS: Record<string, string> = { SP: 'Spouse', JT: 'Joint', DC: 'Dependent child' };
const TYPES: Record<string, string> = { P: 'Purchase', S: 'Sale', 'S (partial)': 'Partial sale', E: 'Exchange' };

const ROW = new RegExp(
  '^(?:(SP|JT|DC)\\s+)?(.*?)\\s*\\b(P|S \\(partial\\)|S|E)\\s+(\\d{2}/\\d{2}/\\d{4})\\s+(\\d{2}/\\d{2}/\\d{4})\\s*' +
    '(\\$[\\d,]+(?:\\s*-\\s*(?:\\$[\\d,]+)?)?|Over \\$[\\d,]+|Spouse/DC Over \\$[\\d,]+)?(.*)$'
);
const ASSET_TAG = /\(([A-Z0-9.\-/ ]{1,12})\)\s*\[([A-Z]{2})\]|\[([A-Z]{2})\]/;
const METADATA = /^[A-Z](?:\s+[A-Z])?\s*:/;
const HEADER = /^(I D O w|T y p e|\$ 2 0 0|ID Owner|Type Date|\$200\?|\* For the complete)/;

export function parsePtrTrades(pages: string[][]): PtrTrade[] {
  const trades: PtrTrade[] = [];
  let current: (PtrTrade & { assetDone: boolean }) | null = null;

  const finish = () => {
    if (!current) return;
    const tag = current.assetName.match(ASSET_TAG);
    const labeled = current.assetName.match(/\(Ticker:\s*([A-Z0-9.\-]{1,10})\)/);
    current.ticker = tag?.[1]?.replace(/\s/g, '') ?? labeled?.[1] ?? null;
    current.assetType = tag?.[2] ?? tag?.[3] ?? null;
    current.assetName = current.assetName.replace(ASSET_TAG, '').replace(/\s+/g, ' ').trim();
    current.amountRange = current.amountRange.replace(/\s+/g, ' ').trim();
    const { assetDone: _, ...trade } = current;
    trades.push(trade);
    current = null;
  };

  for (const raw of pages.flat()) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line || HEADER.test(line)) continue;

    const row = line.match(ROW);
    if (row && toIsoDate(row[4])) {
      finish();
      current = {
        owner: OWNERS[row[1] ?? ''] ?? 'Self',
        assetName: `${row[2]} ${row[7] ?? ''}`,
        ticker: null,
        assetType: null,
        transactionType: TYPES[row[3]] ?? row[3],
        transactionDate: toIsoDate(row[4])!,
        notificationDate: toIsoDate(row[5]),
        amountRange: row[6] ?? '',
        assetDone: false,
      };
      current.assetDone = ASSET_TAG.test(current.assetName);
      continue;
    }
    if (!current) continue;

    if (METADATA.test(line) || /^(Filing ID|Digitally Signed|I CERTIFY)/.test(line)) {
      current.assetDone = true;
      continue;
    }
    // (claude) A wrapped amount ("$50,001 -" / "$100,000") continues at the right edge of the
    // next line, after any wrapped asset-name text.
    let rest = line;
    const amountTail = rest.match(/(?:^|\s)(\$[\d,]+)\s*$/);
    if (amountTail && /-\s*$/.test(current.amountRange)) {
      current.amountRange += ` ${amountTail[1]}`;
      rest = rest.slice(0, amountTail.index).trim();
    }
    if (!current.assetDone && rest) {
      current.assetName += ` ${rest}`;
      current.assetDone = ASSET_TAG.test(current.assetName);
    }
  }
  finish();
  return trades;
}
