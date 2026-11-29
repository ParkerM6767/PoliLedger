import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { USE_MOCK_DATA } from "@/api/config";
import { congressForYear } from "@/api/voteview";
import { Card } from "@/components/card";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { OfficialSyncNotice } from "@/components/official-sync-notice";
import { Screen } from "@/components/screen";
import { getSponsoredBillsForYear, getVotesForYear } from "@/db/queries";
import { useOfficial, useQuery } from "@/db/use-query";
import { ensureOfficialVotes, votesSyncKey } from "@/ingest";
import { useOfficialSync } from "@/ingest/hooks";
import { formatDate, termYears } from "@/lib/official";

const VOTES_PREVIEW = 20;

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
  const db = useSQLiteContext();
  const congress = congressForYear(year);
  const votesSync = useOfficialSync(votesSyncKey(id, congress));
  const [showAllVotes, setShowAllVotes] = useState(false);

  useEffect(() => {
    if (!USE_MOCK_DATA) ensureOfficialVotes(db, id, congress);
  }, [db, id, congress]);

  const { data, loading } = useQuery(
    async (db) => ({
      bills: await getSponsoredBillsForYear(db, id, year),
      votes: await getVotesForYear(db, id, year),
    }),
    [id, year]
  );

  if (loading && !data) return <InlineLoading />;
  const votesLoading = votesSync?.status === "running" && !data?.votes.length;
  if (!data?.bills.length && !data?.votes.length && !votesLoading && votesSync?.status !== "error") {
    return <EmptyState message="Nothing on record for this year" />;
  }

  const votes = data?.votes ?? [];
  const tally = (p: string) => votes.filter((v) => v.position === p).length;
  const missed = tally("Not Voting");

  return (
    <View className="gap-3">
      {data?.bills.length ? <SectionLabel>{`Sponsored legislation (${data.bills.length})`}</SectionLabel> : null}
      {data?.bills.map((b) => (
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

      {votesLoading ? (
        <View className="flex-row items-center justify-center gap-2 pt-3">
          <ActivityIndicator size="small" />
          <Text className="text-xs text-neutral-500 dark:text-neutral-400">Loading votes from Voteview</Text>
        </View>
      ) : null}
      {votesSync?.status === "error" ? (
        <Pressable onPress={() => ensureOfficialVotes(db, id, congress)} className="items-center gap-1 pt-3">
          <Text className="text-center text-xs text-red-700 dark:text-red-400">{votesSync.error}</Text>
          <Text className="text-xs font-semibold text-black underline dark:text-white">Retry votes</Text>
        </Pressable>
      ) : null}

      {votes.length ? (
        <>
          <SectionLabel>{`Votes (${votes.length})`}</SectionLabel>
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">
            {tally("Yea")} Yea · {tally("Nay")} Nay · {missed} not voting (
            {Math.round((missed / votes.length) * 100)}% missed)
          </Text>
        </>
      ) : null}
      {(showAllVotes ? votes : votes.slice(0, VOTES_PREVIEW)).map((v) => (
        <View key={v.voteId} className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <Text numberOfLines={1} className="font-semibold text-black dark:text-white">
              {v.billLabel ?? v.question ?? "Procedural vote"}
            </Text>
            {v.billTitle ? (
              <Text numberOfLines={1} className="text-xs text-neutral-600 dark:text-neutral-300">
                {v.billTitle}
              </Text>
            ) : null}
            <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
              {[v.billLabel ? v.question : null, formatDate(v.voteDate), v.result].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <Text className={`font-semibold ${positionColor[v.position] ?? "text-neutral-500"}`}>
            {v.position}
          </Text>
        </View>
      ))}
      {votes.length > VOTES_PREVIEW ? (
        <Pressable onPress={() => setShowAllVotes((s) => !s)} className="items-center pt-1">
          <Text className="text-sm font-semibold text-black underline dark:text-white">
            {showAllVotes ? "Show fewer" : `Show all ${votes.length} votes`}
          </Text>
        </Pressable>
      ) : null}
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
