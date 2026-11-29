// EXPO_PUBLIC_* values are inlined into the app bundle, so these keys are
// readable by anyone with the app. Move them behind a proxy before a public release.
export const CONGRESS_API_KEY = process.env.EXPO_PUBLIC_CONGRESS_API_KEY || 'DEMO_KEY';
export const FEC_API_KEY = process.env.EXPO_PUBLIC_FEC_API_KEY || 'DEMO_KEY';

export const USE_MOCK_DATA = process.env.EXPO_PUBLIC_USE_MOCK_DATA === 'true';

export const CONGRESS_BASE_URL = 'https://api.congress.gov/v3';
export const FEC_BASE_URL = 'https://api.open.fec.gov/v1';
export const LEGISLATORS_URL = 'https://unitedstates.github.io/congress-legislators/legislators-current.json';
