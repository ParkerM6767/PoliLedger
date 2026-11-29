import { Link, useLocalSearchParams } from "expo-router";
import { Text } from "react-native";

import { PressableCard } from "@/components/card";
import { Icon } from "@/components/icon";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { getTradeYears } from "@/db/queries";
import { useOfficial, useQuery } from "@/db/use-query";

export default function Disclosures() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: official } = useOfficial(id);
  const { data: years, loading } = useQuery((db) => getTradeYears(db, id), [id]);

  return (
    <Screen header={<OfficialHeader name={official?.fullName ?? ""} section="Stock Disclosures" />}>
      <Link href={{ pathname: "/official/[id]/disclosures/finances", params: { id } }} asChild>
        <PressableCard className="flex-row items-center justify-between py-5">
          <Text className="text-lg font-semibold text-black dark:text-white">Finances Over Time</Text>
          <Icon name={{ ios: "chart.xyaxis.line", android: "show_chart", web: "show_chart" }} />
        </PressableCard>
      </Link>

      {loading && !years ? <InlineLoading /> : null}
      {years?.length === 0 ? <EmptyState message="Stock disclosures aren't imported yet" /> : null}
      {years?.map((year) => (
        <Link
          key={year}
          href={{ pathname: "/official/[id]/disclosures/[year]", params: { id, year: String(year) } }}
          asChild>
          <PressableCard className="items-center py-5">
            <Text className="text-xl font-semibold text-black dark:text-white">{year}</Text>
          </PressableCard>
        </Link>
      ))}
    </Screen>
  );
}
