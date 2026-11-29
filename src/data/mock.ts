// mock data for initial UI project

export type Official = {
  bioguideId: string;
  fullName: string;
  party: 'D' | 'R' | 'I';
  state: string;
  chamber: 'Senate' | 'House';
  district?: number;
  termStart: string;
  termEnd: string;
};

export type FeedItem = {
  id: string;
  title: string;
  subtitle: string;
};

export type StockTrade = {
  tradeId: number;
  ticker: string;
  transactionDate: string;
  amountRange: string;
};

export const officials: Official[] = [
  { bioguideId: 'P000001', fullName: 'Jane Politics', party: 'D', state: 'NY', chamber: 'Senate', termStart: '2022-01-03', termEnd: '2026-01-03' },
  { bioguideId: 'P000002', fullName: 'John Politics', party: 'R', state: 'FL', chamber: 'House', district: 7, termStart: '2023-01-03', termEnd: '2025-01-03' },
  { bioguideId: 'P000003', fullName: 'Alexis Senate', party: 'D', state: 'CA', chamber: 'House', district: 12, termStart: '2021-01-03', termEnd: '2027-01-03' },
  { bioguideId: 'P000004', fullName: 'Sam Party', party: 'I', state: 'VT', chamber: 'Senate', termStart: '2019-01-03', termEnd: '2025-01-03' },
  { bioguideId: 'P000005', fullName: 'Arnold Schwarzenegger', party: 'R', state: 'CA', chamber: 'Senate', termStart: '2020-01-03', termEnd: '2026-01-03' },
];

export const feed: FeedItem[] = [
  { id: '1', title: 'New Legislation', subtitle: 'H.R. 1 - BILL Act' },
  { id: '2', title: 'New Legislation', subtitle: 'H.R. 2 - BILL2 Act' },
  { id: '3', title: 'New Legislation', subtitle: 'H.R. 3 - BILL3 Act' },
];

export const contributionsByYear = [
  { year: 2023, total: 420000 },
  { year: 2024, total: 300000 },
  { year: 2025, total: 210000 },
  { year: 2026, total: 780000 },
];

export const assetsOverTime = [
  { year: 2022, total: 1400000 },
  { year: 2023, total: 1000000 },
  { year: 2024, total: 1000000 },
  { year: 2025, total: 1900000 },
];

export const stockTrades: StockTrade[] = Array.from({ length: 9 }, (_, i) => ({
  tradeId: i + 1,
  ticker: 'AAPL',
  transactionDate: 'Jan 1st, 2000',
  amountRange: '$1,000',
}));

export const TOTAL_PAGES = 99;

export function getOfficial(id: string | undefined) {
  return officials.find((o) => o.bioguideId === id) ?? officials[0];
}

export function officialTitle(o: Official) {
  const role = o.chamber === 'Senate' ? 'U.S. Senator' : 'U.S. Representative';
  return `${role} (${o.party}-${o.state})`;
}

export function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

// handle term years
export function termYears(o: Official) {
  const start = new Date(o.termStart).getFullYear();
  const end = Math.min(new Date(o.termEnd).getFullYear(), new Date().getFullYear());
  return Array.from({ length: end - start + 1 }, (_, i) => end - i);
}
