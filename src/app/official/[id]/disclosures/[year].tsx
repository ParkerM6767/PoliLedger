import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { Card } from "@/components/card";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { getOfficial, stockTrades } from "@/data/mock";

export default function StockTrades() {
  const { id, year } = useLocalSearchParams<{ id: string; year: string }>();
  const official = getOfficial(id);

  return (
    <Screen
      header={
        <OfficialHeader
          name={official.fullName}
          section="Stock Disclosures"
          subtitle={`${official.fullName} - Year ${year}`}
        />
      }>
      <Card className="gap-3">
        <View className="flex-row">
          <Text className="flex-1 font-semibold text-black dark:text-white">Company</Text>
          <Text className="flex-1 text-center font-semibold text-black dark:text-white">Date</Text>
          <Text className="flex-1 text-right font-semibold text-black dark:text-white">Amount</Text>
        </View>
        {stockTrades.map((trade) => (
          <View key={trade.tradeId} className="flex-row">
            <Text className="flex-1 font-semibold text-black dark:text-white">{trade.ticker}</Text>
            <Text className="flex-1 text-center text-neutral-600 dark:text-neutral-300">
              {trade.transactionDate}
            </Text>
            <Text className="flex-1 text-right text-neutral-600 dark:text-neutral-300">
              {trade.amountRange}
            </Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
