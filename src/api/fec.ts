import { FEC_API_KEY, FEC_BASE_URL } from '@/api/config';
import { getJson } from '@/api/http';

type FecPage<T> = {
  results: T[];
  pagination: { count: number; page: number; pages: number; per_page: number };
};

// FEC returns some money fields as strings ("0.00"); run every amount through toNumber.
type Money = number | string | null;

export type FecCommittee = { committee_id: string; name: string; designation: string; cycles: number[] };

export type FecReport = {
  file_number: number;
  report_type: string | null;
  coverage_start_date: string;
  coverage_end_date: string;
  most_recent: boolean;
  total_receipts_period: Money;
  total_contributions_period?: Money;
  total_individual_contributions_period?: Money;
};

export type FecCandidateTotals = {
  cycle: number | null;
  candidate_election_year: number | null;
  receipts: Money;
  last_cash_on_hand_end_period: Money;
  coverage_end_date: string | null;
};

export type FecContribution = {
  sub_id: string;
  committee_id: string;
  contributor_name: string | null;
  contributor_employer: string | null;
  contributor_occupation: string | null;
  contributor_city: string | null;
  contributor_state: string | null;
  entity_type: string | null;
  contribution_receipt_amount: Money;
  contribution_receipt_date: string | null;
  two_year_transaction_period: number | null;
};

const get = <T>(path: string, params: Record<string, string | number | boolean | undefined> = {}) =>
  getJson<T>('OpenFEC', FEC_BASE_URL, path, { api_key: FEC_API_KEY, ...params });

export const toNumber = (value: Money | undefined) => (value == null ? 0 : Number(value) || 0);

export function listPrincipalCommittees(candidateId: string) {
  return get<FecPage<FecCommittee>>(`/candidate/${candidateId}/committees/`, { designation: 'P', per_page: 20 });
}

export function listCommitteeReports(committeeId: string, page = 1, minCoverageDate?: string) {
  return get<FecPage<FecReport>>(`/committee/${committeeId}/reports/`, {
    sort: '-coverage_end_date',
    per_page: 100,
    page,
    min_coverage_end_date: minCoverageDate,
  });
}

export function getCandidateTotals(candidateId: string) {
  return get<FecPage<FecCandidateTotals>>(`/candidate/${candidateId}/totals/`, { sort: '-cycle', per_page: 1 });
}

export function listTopContributions(committeeId: string, period: number) {
  return get<FecPage<FecContribution>>('/schedules/schedule_a/', {
    committee_id: committeeId,
    two_year_transaction_period: period,
    sort: '-contribution_receipt_amount',
    per_page: 100,
  });
}
