import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabInset } from '@/constants/theme';

type ScreenProps = ScrollViewProps & {
  withTabBar?: boolean;
  header?: React.ReactNode;
};

export function Screen({
  withTabBar,
  header,
  children,
  contentContainerClassName,
  ...props
}: ScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-neutral-200 dark:bg-neutral-900" style={{ paddingTop: insets.top }}>
      {header}
      <ScrollView
        contentContainerClassName={`gap-3 px-4 pt-2 ${contentContainerClassName ?? ''}`}
        contentContainerStyle={{ paddingBottom: insets.bottom + (withTabBar ? BottomTabInset : 0) + 16 }}
        {...props}>
        {children}
      </ScrollView>
    </View>
  );
}
