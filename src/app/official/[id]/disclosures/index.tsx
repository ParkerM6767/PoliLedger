import { Link, useLocalSearchParams } from "expo-router";
import { Text } from "react-native";

import { PressableCard } from "@/components/card";
import { Icon } from "@/components/icon";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { getOfficial, termYears } from "@/data/mock";

export default function Disclosures() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const official = getOfficial(id);

  return (
    <Screen header={<OfficialHeader name={official.fullName} section="Stock Disclosures" />}>
      <Link
        href={{ pathname: "/official/[id]/disclosures/finances", params: { id: official.bioguideId } }}
        asChild>
        <PressableCard className="flex-row items-center justify-between py-5">
          <Text className="text-lg font-semibold text-black dark:text-white">Finances Over Time</Text>
          <Icon name={{ ios: "chart.xyaxis.line", android: "show_chart", web: "show_chart" }} />
        </PressableCard>
      </Link>

      {termYears(official).map((year) => (
        <Link
          key={year}
          href={{
            pathname: "/official/[id]/disclosures/[year]",
            params: { id: official.bioguideId, year: String(year) },
          }}
          asChild>
          <PressableCard className="items-center py-5">
            <Text className="text-xl font-semibold text-black dark:text-white">{year}</Text>
          </PressableCard>
        </Link>
      ))}
    </Screen>
  );
}
