import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { Card } from "@/components/card";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { getTradesForYear } from "@/db/queries";
import { useOfficial, useQuery } from "@/db/use-query";
import { formatDate } from "@/lib/official";

export default function StockTrades() {
  const { id, year } = useLocalSearchParams<{ id: string; year: string }>();
  const { data: official } = useOfficial(id);
  const { data: trades, loading } = useQuery((db) => getTradesForYear(db, id, Number(year)), [id, year]);
  const name = official?.fullName ?? "";

  return (
    <Screen
      header={<OfficialHeader name={name} section="Stock Disclosures" subtitle={`${name} - Year ${year}`} />}>
      <Card className="gap-3">
        <View className="flex-row">
          <Text className="flex-1 font-semibold text-black dark:text-white">Company</Text>
          <Text className="flex-1 text-center font-semibold text-black dark:text-white">Date</Text>
          <Text className="flex-1 text-right font-semibold text-black dark:text-white">Amount</Text>
        </View>
        {loading && !trades ? <InlineLoading /> : null}
        {trades?.length === 0 ? <EmptyState message="No trades this year" /> : null}
        {trades?.map((trade) => (
          <View key={trade.tradeId} className="flex-row items-center">
            <View className="flex-1">
              <Text className="font-semibold text-black dark:text-white">{trade.ticker ?? "—"}</Text>
              <Text className="text-xs text-neutral-500 dark:text-neutral-400">{trade.transactionType}</Text>
            </View>
            <Text className="flex-1 text-center text-neutral-600 dark:text-neutral-300">
              {formatDate(trade.transactionDate)}
            </Text>
            <Text className="flex-1 text-right text-xs text-neutral-600 dark:text-neutral-300">
              {trade.amountRange}
            </Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
