import type { SQLiteDatabase } from 'expo-sqlite';

import { listCurrentMembers, MEMBER_PAGE_SIZE, type CongressMember } from '@/api/congress';
import { fetchCurrentLegislators, pickFecCandidateId, type Legislator } from '@/api/legislators';
import type { Chamber, Party } from '@/db/types';
import { EXPIRY, markAppSync } from '@/ingest/freshness';
import { stateCode } from '@/lib/states';

export type Report = (completed: number, total: number, label: string) => void;

function toParty(name: string | undefined): Party {
  const first = name?.trim()[0]?.toUpperCase();
  return first === 'D' || first === 'R' ? first : 'I';
}

function flipName(name: string) {
  const [last, first] = name.split(',').map((part) => part.trim());
  return first ? `${first} ${last}` : name;
}

function toPolitician(member: CongressMember, legislator: Legislator | undefined) {
  const term = legislator?.terms.at(-1);
  const congressTerm = member.terms.item.at(-1);
  const chamber: Chamber = term
    ? term.type === 'sen'
      ? 'Senate'
      : 'House'
    : congressTerm?.chamber === 'Senate'
      ? 'Senate'
      : 'House';
  const startYear = congressTerm?.startYear ?? new Date().getFullYear();

  return {
    bioguideId: member.bioguideId,
    fecCandidateId: pickFecCandidateId(legislator, chamber),
    fullName: legislator?.name.official_full ?? flipName(member.name),
    state: stateCode(member.state),
    party: toParty(term?.party ?? member.partyName),
    chamber,
    district: chamber === 'House' ? (member.district ?? term?.district ?? null) : null,
    termStart: term?.start ?? `${startYear}-01-03`,
    termEnd: term?.end ?? `${startYear + (chamber === 'Senate' ? 6 : 2)}-01-03`,
  };
}

export async function ingestMembers(db: SQLiteDatabase, report: Report = () => {}) {
  report(0, 1, 'Fetching members of Congress');
  const first = await listCurrentMembers(0);
  const count = first.pagination.count;
  const pages = Math.max(1, Math.ceil(count / MEMBER_PAGE_SIZE));
  const total = pages + 2;
  const members = [...first.members];
  report(1, total, `Fetched ${members.length} of ${count} members`);

  for (let page = 1; page < pages; page++) {
    const next = await listCurrentMembers(page * MEMBER_PAGE_SIZE);
    members.push(...next.members);
    report(page + 1, total, `Fetched ${members.length} of ${count} members`);
  }

  report(pages, total, 'Matching FEC candidate IDs');
  const legislators = await fetchCurrentLegislators();

  report(pages + 1, total, `Saving ${members.length} officials`);
  const usedFecIds = new Set<string>();
  await db.withTransactionAsync(async () => {
    for (const member of members) {
      const p = toPolitician(member, legislators.get(member.bioguideId));
      // fec_candidate_id is UNIQUE; never let a bad crosswalk row abort the batch.
      const fecId = p.fecCandidateId && !usedFecIds.has(p.fecCandidateId) ? p.fecCandidateId : null;
      if (fecId) usedFecIds.add(fecId);
      await db.runAsync(
        `INSERT INTO politician (bioguide_id, fec_candidate_id, full_name, state, party, chamber, district, term_start, term_end, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(bioguide_id) DO UPDATE SET
           fec_candidate_id = excluded.fec_candidate_id, full_name = excluded.full_name,
           state = excluded.state, party = excluded.party, chamber = excluded.chamber,
           district = excluded.district, term_start = excluded.term_start,
           term_end = excluded.term_end, updated_at = excluded.updated_at`,
        p.bioguideId,
        fecId,
        p.fullName,
        p.state,
        p.party,
        p.chamber,
        p.district,
        p.termStart,
        p.termEnd
      );
    }
    await markAppSync(db, 'members', 'congress.gov', EXPIRY.members);
  });
  report(total, total, `Saved ${members.length} officials`);
  return members.length;
}
