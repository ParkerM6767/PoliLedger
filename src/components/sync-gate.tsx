import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';

import { USE_MOCK_DATA } from '@/api/config';
import { LoadingScreen } from '@/components/loading-screen';
import { hasMembers, refreshStale, runInitialSync } from '@/ingest';
import { useSyncProgress } from '@/ingest/hooks';

/** Blocks on the first-launch import with a progress page; later launches refresh in the background. */
export function SyncGate({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const progress = useSyncProgress();
  const [ready, setReady] = useState(USE_MOCK_DATA);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (USE_MOCK_DATA) return;
    let cancelled = false;
    hasMembers(db).then(async (cached) => {
      if (cached) {
        if (!cancelled) setReady(true);
        refreshStale(db);
        return;
      }
      await runInitialSync(db);
      if (!cancelled) setReady(true);
    }).catch(() => {
      // The error is surfaced through syncStore progress.
    });
    return () => {
      cancelled = true;
    };
  }, [db, attempt]);

  if (ready) return children;

  if (progress.status === 'error') {
    return (
      <LoadingScreen
        title="Couldn't load data"
        detail={progress.error}
        action={{ label: 'Retry', onPress: () => setAttempt((n) => n + 1) }}
      />
    );
  }

  return (
    <LoadingScreen
      title="Setting up PoliLedger"
      detail={progress.label || 'Preparing local database'}
      progress={progress.total ? progress.completed / progress.total : undefined}
    />
  );
}
