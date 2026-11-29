import { Link } from 'expo-router';
import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';

const searchIcon = { ios: 'magnifyingglass', android: 'search', web: 'search' } as const;

type SearchBarProps = {
  /** When true the bar is a shortcut to the search tab instead of an input. */
  asLink?: boolean;
  value?: string;
  onChangeText?: (text: string) => void;
};

export function SearchBar({ asLink, value, onChangeText }: SearchBarProps) {
  if (asLink) {
    return (
      <Link href="/explore" asChild>
        <Pressable className="flex-row items-center rounded-full bg-white px-4 py-3 dark:bg-neutral-800">
          <View className="flex-1">
            <TextInput
              editable={false}
              pointerEvents="none"
              placeholder="Search U.S. Congress"
              placeholderTextColor="#a3a3a3"
              className="text-base"
            />
          </View>
          <Icon name={searchIcon} size={18} />
        </Pressable>
      </Link>
    );
  }

  return (
    <View className="flex-row items-center rounded-full bg-white px-4 py-3 dark:bg-neutral-800">
      <TextInput
        placeholder="Search U.S. Congress"
        placeholderTextColor="#a3a3a3"
        returnKeyType="search"
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        className="flex-1 text-base text-black dark:text-white"
      />
      <Icon name={searchIcon} size={18} />
    </View>
  );
}
