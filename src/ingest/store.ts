export type SyncProgress = {
  status: 'idle' | 'running' | 'done' | 'error';
  label: string;
  completed: number;
  total: number;
  error?: string;
};

export type OfficialSyncState = { status: 'running' | 'done' | 'error'; error?: string; detail?: string };

let progress: SyncProgress = { status: 'idle', label: '', completed: 0, total: 0 };
let dataVersion = 0;
const officialStates = new Map<string, OfficialSyncState>();
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export const syncStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getProgress: () => progress,
  getDataVersion: () => dataVersion,
  getOfficialState: (id: string) => officialStates.get(id),
};

export function setProgress(next: Partial<SyncProgress>) {
  progress = { ...progress, ...next };
  emit();
}

/** Screens re-run their queries when this changes. */
export function bumpDataVersion() {
  dataVersion++;
  emit();
}

export function setOfficialState(id: string, state: OfficialSyncState) {
  officialStates.set(id, state);
  emit();
}

let tail: Promise<unknown> = Promise.resolve();

// expo-sqlite's withTransactionAsync isn't exclusive, so ingest jobs run one at a time.
export function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = tail.then(task, task);
  tail = run.catch(() => undefined);
  return run;
}
