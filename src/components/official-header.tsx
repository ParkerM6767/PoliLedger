import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icon';

type OfficialHeaderProps = {
  name: string;
  /** Section title shown in the card beneath the official's name. */
  section: string;
  subtitle?: string;
};

/** Header used by the official sub-screens (record, contributions, disclosures). */
export function OfficialHeader({ name, section, subtitle }: OfficialHeaderProps) {
  return (
    <View className="gap-3 px-4 pb-2">
      <View className="flex-row items-center">
        <Pressable onPress={() => router.back()} hitSlop={12} className="w-8">
          <Icon name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} />
        </Pressable>
        <Text className="flex-1 text-center text-lg font-semibold text-black dark:text-white">
          {name}
        </Text>
        <View className="w-8" />
      </View>
      <View className="items-center rounded-xl bg-white py-3 dark:bg-neutral-800">
        <Text className="text-xl font-bold text-black dark:text-white">{section}</Text>
        {subtitle ? (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{subtitle}</Text>
        ) : null}
      </View>
    </View>
  );
}
