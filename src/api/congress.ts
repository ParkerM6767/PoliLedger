import { CONGRESS_API_KEY, CONGRESS_BASE_URL } from '@/api/config';
import { getJson } from '@/api/http';

type Pagination = { count: number; next?: string };

export type CongressMember = {
  bioguideId: string;
  name: string;
  partyName: string;
  state: string;
  district?: number | null;
  terms: { item: { chamber: string; startYear: number; endYear?: number }[] };
  depiction?: { imageUrl?: string };
  updateDate: string;
};

export type CongressBill = {
  congress: number;
  number: string;
  type: string;
  title: string;
  introducedDate?: string;
  latestAction?: { actionDate: string; text: string };
  policyArea?: { name: string } | null;
  updateDate?: string;
};

const get = <T>(path: string, params: Record<string, string | number | boolean | undefined> = {}) =>
  getJson<T>('Congress.gov', CONGRESS_BASE_URL, path, { format: 'json', api_key: CONGRESS_API_KEY, ...params });

export const MEMBER_PAGE_SIZE = 250;

export function listCurrentMembers(offset: number) {
  return get<{ members: CongressMember[]; pagination: Pagination }>('/member', {
    currentMember: true,
    limit: MEMBER_PAGE_SIZE,
    offset,
  });
}

export function listRecentBills(limit = 20) {
  return get<{ bills: CongressBill[]; pagination: Pagination }>('/bill', { sort: 'updateDate desc', limit });
}

export function listSponsoredLegislation(bioguideId: string, limit = 100) {
  return get<{ sponsoredLegislation: CongressBill[]; pagination: Pagination }>(
    `/member/${bioguideId}/sponsored-legislation`,
    { limit }
  );
}

const BILL_TYPE_LABELS: Record<string, string> = {
  HR: 'H.R.',
  S: 'S.',
  HJRES: 'H.J.Res.',
  SJRES: 'S.J.Res.',
  HCONRES: 'H.Con.Res.',
  SCONRES: 'S.Con.Res.',
  HRES: 'H.Res.',
  SRES: 'S.Res.',
};

/** e.g. { type: "HR", number: "1234", congress: 119 } -> "hr1234-119" */
export function billId(bill: Pick<CongressBill, 'type' | 'number' | 'congress'>) {
  return `${bill.type.toLowerCase()}${bill.number}-${bill.congress}`;
}

export function billLabel(bill: Pick<CongressBill, 'type' | 'number'>) {
  return `${BILL_TYPE_LABELS[bill.type.toUpperCase()] ?? bill.type} ${bill.number}`;
}
