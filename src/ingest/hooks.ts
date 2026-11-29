import { useSyncExternalStore } from 'react';

import { syncStore } from '@/ingest/store';

export function useSyncProgress() {
  return useSyncExternalStore(syncStore.subscribe, syncStore.getProgress, syncStore.getProgress);
}

export function useDataVersion() {
  return useSyncExternalStore(syncStore.subscribe, syncStore.getDataVersion, syncStore.getDataVersion);
}

export function useOfficialSync(id: string | undefined) {
  const getState = () => (id ? syncStore.getOfficialState(id) : undefined);
  return useSyncExternalStore(syncStore.subscribe, getState, getState);
}
