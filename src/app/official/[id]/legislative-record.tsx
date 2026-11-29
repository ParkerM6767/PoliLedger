import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Card } from "@/components/card";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { OfficialSyncNotice } from "@/components/official-sync-notice";
import { Screen } from "@/components/screen";
import { getSponsoredBillsForYear, getVotesForYear } from "@/db/queries";
import { useOfficial, useQuery } from "@/db/use-query";
import { formatDate, termYears } from "@/lib/official";

const positionColor: Record<string, string> = {
  Yea: "text-green-700 dark:text-green-400",
  Nay: "text-red-700 dark:text-red-400",
};

function SectionLabel({ children }: { children: string }) {
  return (
    <Text className="pt-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
      {children}
    </Text>
  );
}

function YearRecord({ id, year }: { id: string; year: number }) {
  const { data, loading } = useQuery(
    async (db) => ({
      bills: await getSponsoredBillsForYear(db, id, year),
      votes: await getVotesForYear(db, id, year),
    }),
    [id, year]
  );

  if (loading && !data) return <InlineLoading />;
  if (!data?.bills.length && !data?.votes.length) return <EmptyState message="Nothing on record for this year" />;

  return (
    <View className="gap-3">
      {data.bills.length ? <SectionLabel>{`Sponsored legislation (${data.bills.length})`}</SectionLabel> : null}
      {data.bills.map((b) => (
        <View key={b.billId} className="gap-0.5">
          <Text className="font-semibold text-black dark:text-white">{b.shortTitle}</Text>
          {b.actName ? (
            <Text numberOfLines={2} className="text-sm text-neutral-700 dark:text-neutral-300">
              {b.actName}
            </Text>
          ) : null}
          <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
            {formatDate(b.introducedDate)}
            {b.policyArea ? ` · ${b.policyArea}` : ""}
            {b.status ? ` · ${b.status}` : ""}
          </Text>
        </View>
      ))}

      {data.votes.length ? <SectionLabel>{`Votes (${data.votes.length})`}</SectionLabel> : null}
      {data.votes.map((v) => (
        <View key={v.voteId} className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <Text className="font-semibold text-black dark:text-white">
              {v.billId?.toUpperCase() ?? "Procedural vote"}
            </Text>
            <Text className="text-xs text-neutral-500 dark:text-neutral-400">
              {v.question} · {formatDate(v.voteDate)} · {v.result}
            </Text>
          </View>
          <Text className={`font-semibold ${positionColor[v.position] ?? "text-neutral-500"}`}>
            {v.position}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function LegislativeRecord() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: official, loading } = useOfficial(id);
  const [openYear, setOpenYear] = useState<number | null>(null);

  return (
    <Screen header={<OfficialHeader name={official?.fullName ?? ""} section="Legislative Record" />}>
      <OfficialSyncNotice id={id} />
      {loading && !official ? <InlineLoading /> : null}
      {official &&
        termYears(official).map((year) => (
          <Card key={year} className="py-5">
            <Pressable onPress={() => setOpenYear((y) => (y === year ? null : year))} className="items-center">
              <Text className="text-xl font-semibold text-black dark:text-white">{year}</Text>
            </Pressable>
            {openYear === year ? <YearRecord id={official.bioguideId} year={year} /> : null}
          </Card>
        ))}
    </Screen>
  );
}
