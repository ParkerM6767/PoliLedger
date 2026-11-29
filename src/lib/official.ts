import type { Official } from '@/db/types';

export function officialTitle(o: Pick<Official, 'chamber' | 'party' | 'state' | 'district'>) {
  const role = o.chamber === 'Senate' ? 'U.S. Senator' : 'U.S. Representative';
  const seat = o.chamber === 'House' && o.district != null ? `-${o.district}` : '';
  return `${role} (${o.party}-${o.state}${seat})`;
}

export function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/** Years covered by an official's term, newest first. */
export function termYears(o: Pick<Official, 'termStart' | 'termEnd'>) {
  const start = new Date(o.termStart).getFullYear();
  const end = Math.min(new Date(o.termEnd).getFullYear(), new Date().getFullYear());
  return Array.from({ length: end - start + 1 }, (_, i) => end - i);
}

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
