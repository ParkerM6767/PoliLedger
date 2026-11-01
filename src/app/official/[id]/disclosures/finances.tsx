import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, useColorScheme, View } from "react-native";
import { LineChart } from "react-native-chart-kit/v2";

import { Card } from "@/components/card";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { assetsOverTime, getOfficial } from "@/data/mock";

const chartConfig = {
  light: { background: "transparent", plotBackground: "transparent", tooltip: { background: "#ffffff" } },
  dark: { background: "transparent", plotBackground: "transparent", tooltip: { background: "#262626" } },
};

function formatDollars(value: number) {
  if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `$${Math.round(value / 1000)}k`;
  return `$${value}`;
}

export default function Finances() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const official = getOfficial(id);
  const scheme = useColorScheme();
  const [width, setWidth] = useState(0);

  return (
    <Screen header={<OfficialHeader name={official.fullName} section="Finances" />}>
      <Card className="gap-2">
        <Text className="font-semibold text-black dark:text-white">Dollars</Text>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 && (
            <LineChart
              data={assetsOverTime}
              xKey="year"
              series={[
                {
                  yKey: "total",
                  label: "Assets",
                  color: scheme === "dark" ? "#3b82f6" : "#1d4ed8",
                },
              ]}
              width={width}
              height={320}
              theme="system"
              preset={chartConfig}
              showDots
              tooltip
              formatYLabel={formatDollars}
              accessibilityLabel={`${official.fullName} personal assets over time`}
            />
          )}
        </View>
        <Text className="text-center font-semibold text-black dark:text-white">Timeline</Text>
      </Card>
    </Screen>
  );
}
