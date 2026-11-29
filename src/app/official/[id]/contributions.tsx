import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { Card } from "@/components/card";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { OfficialSyncNotice } from "@/components/official-sync-notice";
import { Screen } from "@/components/screen";
import { formatDollars, YearChart } from "@/components/year-chart";
import { getContributionsByYear, getContributionSummary } from "@/db/queries";
import { useOfficial, useQuery } from "@/db/use-query";
import { useOfficialSync } from "@/ingest/hooks";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text className="text-xs text-neutral-500 dark:text-neutral-400">{label}</Text>
      <Text numberOfLines={1} className="text-base font-semibold text-black dark:text-white">
        {value}
      </Text>
    </View>
  );
}

export default function Contributions() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: official } = useOfficial(id);
  const sync = useOfficialSync(id);
  const { data, loading } = useQuery(
    async (db) => ({
      totals: await getContributionsByYear(db, id),
      summary: await getContributionSummary(db, id),
    }),
    [id]
  );
  const waiting = (loading && !data) || (sync?.status === "running" && !data?.totals.length);

  return (
    <Screen header={<OfficialHeader name={official?.fullName ?? ""} section="Campaign Contributions" />}>
      <OfficialSyncNotice id={id} />
      {data?.summary?.totalRaised ? (
        <Card className="flex-row gap-3">
          <Stat label="Raised this cycle" value={formatDollars(data.summary.totalRaised)} />
          <Stat label="Top donor employer" value={data.summary.topEmployer ?? "—"} />
        </Card>
      ) : null}
      <Card>
        {waiting ? <InlineLoading /> : null}
        {!waiting && data?.totals.length === 0 ? <EmptyState message="No FEC filings on record" /> : null}
        {data?.totals.length ? <YearChart kind="bar" data={data.totals} height={300} /> : null}
      </Card>
    </Screen>
  );
}
