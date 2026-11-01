import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';

const cardClass = 'rounded-xl bg-white px-4 py-4 dark:bg-neutral-800';

export function Card({ className, ...props }: ViewProps) {
  return <View className={`${cardClass} ${className ?? ''}`} {...props} />;
}

export function PressableCard({ className, ...props }: PressableProps & { className?: string }) {
  return (
    <Pressable
      className={`${cardClass} active:bg-neutral-100 dark:active:bg-neutral-700 ${className ?? ''}`}
      {...props}
    />
  );
}
