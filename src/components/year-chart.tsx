import { useState } from 'react';
import { useColorScheme, View } from 'react-native';
import { BarChart, LineChart, type CartesianChartTheme } from 'react-native-chart-kit/v2';

import type { YearTotal } from '@/db/types';

type YearChartProps = {
  kind: 'bar' | 'line';
  data: YearTotal[];
  height?: number;
};

// Match the Card surface (bg-white / dark:bg-neutral-800) and the app's blue accent.
const themes: Record<'light' | 'dark', CartesianChartTheme> = {
  light: {
    background: '#ffffff',
    plotBackground: '#ffffff',
    grid: '#e5e5e5',
    axis: '#737373',
    text: '#000000',
    mutedText: '#737373',
    series: ['#2563eb'],
  },
  dark: {
    background: '#262626',
    plotBackground: '#262626',
    grid: '#404040',
    axis: '#a3a3a3',
    text: '#ffffff',
    mutedText: '#a3a3a3',
    series: ['#60a5fa'],
  },
};

export function formatDollars(value: number) {
  if (Math.abs(value) >= 1_000_000) return `$${+(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${value}`;
}

export function YearChart({ kind, data, height = 280 }: YearChartProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [width, setWidth] = useState(0);

  const common = {
    data,
    xKey: 'year' as const,
    yKey: 'total' as const,
    width,
    height,
    theme: themes[scheme],
    formatXLabel: (value: unknown) => String(value),
    formatYLabel: formatDollars,
  };

  return (
    <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      {width > 0 ? (
        kind === 'bar' ? (
          <BarChart {...common} yDomain={{ min: 0 }} barRadius={6} showValuesOnTopOfBars />
        ) : (
          <LineChart {...common} curve="monotone" showDots tooltip crosshair />
        )
      ) : (
        <View style={{ height }} />
      )}
    </View>
  );
}
