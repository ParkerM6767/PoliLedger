import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type LoadingScreenProps = {
  title?: string;
  /** e.g. the source or table currently being ingested. */
  detail?: string;
  /** 0–1. Omit for an indeterminate spinner. */
  progress?: number;
  action?: { label: string; onPress: () => void };
};

export function LoadingScreen({ title = 'Loading PoliLedger', detail, progress, action }: LoadingScreenProps) {
  const pct = progress === undefined ? undefined : Math.round(Math.min(1, Math.max(0, progress)) * 100);

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-neutral-200 px-10 dark:bg-neutral-900">
      <Text className="text-3xl font-bold text-black dark:text-white">{title}</Text>
      {action ? null : pct === undefined ? (
        <ActivityIndicator size="large" />
      ) : (
        <View className="w-full gap-2">
          <View
            className="h-2 w-full overflow-hidden rounded-full bg-neutral-300 dark:bg-neutral-700"
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: pct }}>
            <View className="h-full rounded-full bg-blue-600 dark:bg-blue-400" style={{ width: `${pct}%` }} />
          </View>
          <Text className="text-center text-sm text-neutral-500 dark:text-neutral-400">{pct}%</Text>
        </View>
      )}
      {detail ? (
        <Text className="text-center text-sm text-neutral-600 dark:text-neutral-300">{detail}</Text>
      ) : null}
      {action ? (
        <Pressable
          onPress={action.onPress}
          className="rounded-full bg-neutral-800 px-6 py-3 active:opacity-80 dark:bg-white">
          <Text className="font-semibold text-white dark:text-black">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function InlineLoading() {
  return (
    <View className="items-center py-8">
      <ActivityIndicator />
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View className="items-center py-8">
      <Text className="text-neutral-500 dark:text-neutral-400">{message}</Text>
    </View>
  );
}
