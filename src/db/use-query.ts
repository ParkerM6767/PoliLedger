import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { getOfficial } from '@/db/queries';
import { useDataVersion } from '@/ingest/hooks';

type QueryState<T> = { data: T | undefined; loading: boolean; error: Error | undefined };

export function useQuery<T>(query: (db: SQLiteDatabase) => Promise<T>, deps: unknown[]) {
  const db = useSQLiteContext();
  const dataVersion = useDataVersion();
  const [state, setState] = useState<QueryState<T>>({ data: undefined, loading: true, error: undefined });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true }));
    query(db).then(
      (data) => !cancelled && setState({ data, loading: false, error: undefined }),
      (error: Error) => !cancelled && setState({ data: undefined, loading: false, error })
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, dataVersion, ...deps]);

  return state;
}

export function useOfficial(id: string | undefined) {
  return useQuery((db) => (id ? getOfficial(db, id) : Promise.resolve(null)), [id]);
}
