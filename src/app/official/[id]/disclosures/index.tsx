import { Link, useLocalSearchParams } from "expo-router";
import { Text } from "react-native";

import { Card, PressableCard } from "@/components/card";
import { Icon } from "@/components/icon";
import { InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { getTradeCountsByYear } from "@/db/queries";
import { useOfficial, useQuery } from "@/db/use-query";
import { termYears } from "@/lib/official";

export default function Disclosures() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: official, loading } = useOfficial(id);
  const { data: counts } = useQuery((db) => getTradeCountsByYear(db, id), [id]);

  const countFor = new Map(counts?.map((c) => [c.year, c.count]));
  const years = official
    ? [...new Set([...termYears(official), ...countFor.keys()])].sort((a, b) => b - a)
    : [];

  return (
    <Screen header={<OfficialHeader name={official?.fullName ?? ""} section="Stock Disclosures" />}>
      <Link href={{ pathname: "/official/[id]/disclosures/finances", params: { id } }} asChild>
        <PressableCard className="flex-row items-center justify-between py-5">
          <Text className="text-lg font-semibold text-black dark:text-white">Finances Over Time</Text>
          <Icon name={{ ios: "chart.xyaxis.line", android: "show_chart", web: "show_chart" }} />
        </PressableCard>
      </Link>

      {loading && !official ? <InlineLoading /> : null}
      {official?.chamber === "Senate" && !counts?.length ? (
        <Card>
          <Text className="text-center text-neutral-600 dark:text-neutral-300">
            Senate trade disclosures are filed through a separate system and aren&apos;t imported yet.
          </Text>
        </Card>
      ) : (
        years.map((year) => (
          <Link
            key={year}
            href={{ pathname: "/official/[id]/disclosures/[year]", params: { id, year: String(year) } }}
            asChild>
            <PressableCard className="items-center gap-0.5 py-5">
              <Text className="text-xl font-semibold text-black dark:text-white">{year}</Text>
              {countFor.has(year) ? (
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                  {countFor.get(year)} {countFor.get(year) === 1 ? "trade" : "trades"}
                </Text>
              ) : null}
            </PressableCard>
          </Link>
        ))
      )}
    </Screen>
  );
}
