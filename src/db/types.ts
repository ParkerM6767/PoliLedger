export type Party = 'D' | 'R' | 'I';
export type Chamber = 'Senate' | 'House';

export type Official = {
  bioguideId: string;
  fullName: string;
  party: Party;
  state: string;
  chamber: Chamber;
  district: number | null;
  ideologyScore: number | null;
  termStart: string;
  termEnd: string;
};

export type FeedBill = {
  billId: string;
  shortTitle: string;
  actName: string | null;
  introducedDate: string;
  status: string | null;
  sponsorName: string | null;
};

export type SponsoredBill = {
  billId: string;
  shortTitle: string;
  actName: string | null;
  introducedDate: string;
  status: string | null;
  policyArea: string | null;
};

export type ContributionSummary = {
  totalRaised: number | null;
  contributionCount: number | null;
  topEmployer: string | null;
};

export type VoteRow = {
  voteId: number;
  voteDate: string;
  question: string | null;
  result: string | null;
  position: string;
  billId: string | null;
  billLabel: string | null;
  billTitle: string | null;
};

export type StockTrade = {
  tradeId: number;
  ticker: string | null;
  assetName: string | null;
  assetType: string | null;
  transactionType: string | null;
  amountRange: string | null;
  transactionDate: string;
  disclosureDate: string | null;
  owner: string | null;
  filingDocId: string | null;
};

export type PaperFiling = { docId: string; filingYear: number; filingDate: string | null };

export type YearTotal = { year: number; total: number };
