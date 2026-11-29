import { useLocalSearchParams } from "expo-router";
import { Text } from "react-native";

import { Card } from "@/components/card";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { YearChart } from "@/components/year-chart";
import { getAssetsByYear } from "@/db/queries";
import { useOfficial, useQuery } from "@/db/use-query";

export default function Finances() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: official } = useOfficial(id);
  const { data: assets, loading } = useQuery((db) => getAssetsByYear(db, id), [id]);

  return (
    <Screen header={<OfficialHeader name={official?.fullName ?? ""} section="Finances" />}>
      <Card className="gap-2">
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          Estimated assets (midpoint of disclosed range)
        </Text>
        {loading && !assets ? <InlineLoading /> : null}
        {assets?.length === 0 ? <EmptyState message="Asset disclosures aren't imported yet" /> : null}
        {assets?.length ? <YearChart kind="line" data={assets} height={320} /> : null}
        <Text className="text-center font-semibold text-black dark:text-white">Timeline</Text>
      </Card>
    </Screen>
  );
}
