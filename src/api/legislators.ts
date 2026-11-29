import { LEGISLATORS_URL } from '@/api/config';
import { getJson } from '@/api/http';

// Congress.gov has no FEC IDs or exact term dates; this public-domain dataset
// (unitedstates/congress-legislators) maps bioguide IDs to both.
export type Legislator = {
  id: { bioguide: string; fec?: string[] };
  name: { first: string; last: string; official_full?: string };
  terms: { type: 'sen' | 'rep'; start: string; end: string; state: string; district?: number; party: string }[];
};

export async function fetchCurrentLegislators() {
  const list = await getJson<Legislator[]>('congress-legislators', LEGISLATORS_URL, '');
  return new Map(list.map((l) => [l.id.bioguide, l]));
}

/** FEC candidate IDs start with H or S by office; prefer the newest one matching the current chamber. */
export function pickFecCandidateId(legislator: Legislator | undefined, chamber: 'Senate' | 'House') {
  const ids = legislator?.id.fec ?? [];
  const prefix = chamber === 'Senate' ? 'S' : 'H';
  return [...ids].reverse().find((id) => id.startsWith(prefix)) ?? ids.at(-1) ?? null;
}
