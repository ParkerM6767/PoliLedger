import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { Card } from "@/components/card";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { contributionsByYear, getOfficial } from "@/data/mock";

const CHART_HEIGHT = 280;

export default function Contributions() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const official = getOfficial(id);
  const max = Math.max(...contributionsByYear.map((c) => c.total));

  return (
    <Screen header={<OfficialHeader name={official.fullName} section="Campaign Contributions" />}>
      <Card>
        <View className="flex-row items-end justify-around gap-3" style={{ height: CHART_HEIGHT }}>
          {contributionsByYear.map((c) => (
            <View key={c.year} className="flex-1 items-center gap-2">
              <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                ${Math.round(c.total / 1000)}k
              </Text>
              <View
                className="w-full rounded-t-md bg-blue-600 dark:bg-blue-400"
                style={{ height: (c.total / max) * (CHART_HEIGHT - 48) }}
              />
            </View>
          ))}
        </View>
        <View className="flex-row justify-around gap-3 pt-2">
          {contributionsByYear.map((c) => (
            <Text key={c.year} className="flex-1 text-center font-semibold text-black dark:text-white">
              {c.year}
            </Text>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
