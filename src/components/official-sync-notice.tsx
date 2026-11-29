import { useSQLiteContext } from 'expo-sqlite';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { ensureOfficialData } from '@/ingest';
import { useOfficialSync } from '@/ingest/hooks';

export function OfficialSyncNotice({ id }: { id: string }) {
  const db = useSQLiteContext();
  const state = useOfficialSync(id);

  if (state?.status === 'running') {
    return (
      <View className="flex-row items-center justify-center gap-2 py-1">
        <ActivityIndicator size="small" />
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          Updating legislation and campaign finance data
        </Text>
      </View>
    );
  }

  if (state?.status === 'error') {
    return (
      <Pressable onPress={() => ensureOfficialData(db, id, true)} className="items-center gap-1 py-1">
        <Text className="text-center text-xs text-red-700 dark:text-red-400">{state.error}</Text>
        <Text className="text-xs font-semibold text-black underline dark:text-white">Retry</Text>
      </Pressable>
    );
  }

  return null;
}
