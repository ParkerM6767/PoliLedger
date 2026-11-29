import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

type IconProps = {
  name: SymbolViewProps['name'];
  size?: number;
  color?: string;
};

export function Icon({ name, size = 20, color }: IconProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return <SymbolView name={name} size={size} tintColor={color ?? colors.textSecondary} />;
}
