import { billLabel } from '@/api/congress';

const BASE_URL = 'https://voteview.com/static/data/out';

export type VoteviewFile = 'members' | 'rollcalls' | 'votes';

export const voteviewUrl = (file: VoteviewFile, congress: number) =>
  `${BASE_URL}/${file}/HS${congress}_${file}.csv`;

export const congressForYear = (year: number) => Math.floor((year - 1789) / 2) + 1;

export const currentCongress = () => congressForYear(new Date().getFullYear());

// (claude) Unique across chambers and congresses, e.g. 119th Senate roll call 42 -> 11950042.
export const voteviewVoteId = (congress: number, chamber: string, rollnumber: number) =>
  congress * 100_000 + (chamber === 'Senate' ? 50_000 : 0) + rollnumber;

export const voteIdRange = (congress: number): [number, number] => [congress * 100_000, (congress + 1) * 100_000 - 1];

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...body] = rows;
  if (!header) return [];
  return body
    .filter((r) => r.length === header.length)
    .map((r) => Object.fromEntries(header.map((name, i) => [name, r[i]])));
}

const BILL_TYPES = /^(HR|HRES|HJRES|HCONRES|S|SRES|SJRES|SCONRES)(\d+)$/;

/** (claude) "HRES5" -> { billId: "hres5-119", label: "H.Res. 5" }; nominations and blanks -> null */
export function parseBillNumber(raw: string | undefined, congress: number) {
  const match = raw?.replace(/[\s.]/g, '').toUpperCase().match(BILL_TYPES);
  if (!match) return null;
  const [, type, number] = match;
  return { billId: `${type.toLowerCase()}${number}-${congress}`, label: billLabel({ type, number }) };
}

/** (claude) Voteview cast codes: 1-3 yea, 4-6 nay, 7 present, 8-9 not voting, 0 not a member. */
export function castCodeToPosition(code: number) {
  if (code >= 1 && code <= 3) return 'Yea';
  if (code >= 4 && code <= 6) return 'Nay';
  if (code === 7) return 'Present';
  if (code === 8 || code === 9) return 'Not Voting';
  return null;
}

export type MemberVote = { chamber: string; rollnumber: number; castCode: number };

/**
 * (claude) Pulls one member's rows out of an HS{congress}_votes.csv body without splitting the whole file.
 * Rows look like `119,House,1,14854,1,99.6`.
 */
export function extractMemberVotes(text: string, icpsr: number, chamber: string): MemberVote[] {
  const needle = `,${icpsr},`;
  const votes: MemberVote[] = [];
  let from = 0;

  for (;;) {
    const at = text.indexOf(needle, from);
    if (at === -1) break;
    const start = text.lastIndexOf('\n', at) + 1;
    let end = text.indexOf('\n', at);
    if (end === -1) end = text.length;
    from = end;

    const [, rowChamber, rollnumber, rowIcpsr, castCode] = text.slice(start, end).trim().split(',');
    if (rowChamber === chamber && Number(rowIcpsr) === icpsr) {
      votes.push({ chamber, rollnumber: Number(rollnumber), castCode: Number(castCode) });
    }
  }
  return votes;
}
