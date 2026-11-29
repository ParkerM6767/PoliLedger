import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { RefreshControl, Text, View } from "react-native";

import { USE_MOCK_DATA } from "@/api/config";
import { Card } from "@/components/card";
import { Icon } from "@/components/icon";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { Screen } from "@/components/screen";
import { SearchBar } from "@/components/search-bar";
import { getRecentBills } from "@/db/queries";
import { useQuery } from "@/db/use-query";
import { refreshFeed } from "@/ingest";
import { formatDate } from "@/lib/official";

export default function Home() {
  const db = useSQLiteContext();
  const { data: bills, loading } = useQuery((db) => getRecentBills(db), []);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const onRefresh = async () => {
    if (USE_MOCK_DATA) return;
    setRefreshing(true);
    setRefreshError(null);
    try {
      await refreshFeed(db);
    } catch (error) {
      setRefreshError(error instanceof Error ? error.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Screen withTabBar refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <Text className="pt-6 text-xs uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
        Data is ingested locally from public sources
      </Text>
      <View className="pb-2">
        <Text className="text-5xl font-bold text-black dark:text-white">PoliLedger</Text>
      </View>

      <SearchBar asLink />

      {refreshError ? (
        <Text className="text-center text-xs text-red-700 dark:text-red-400">{refreshError}</Text>
      ) : null}
      {loading && !bills ? <InlineLoading /> : null}
      {bills?.length === 0 ? <EmptyState message="No legislation yet" /> : null}
      {bills?.map((bill) => (
        <Card key={bill.billId} className="flex-row items-center gap-4">
          <Icon name={{ ios: "info.circle", android: "info", web: "info" }} size={24} />
          <View className="flex-1">
            <Text className="text-xl font-semibold text-black dark:text-white">New Legislation</Text>
            <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{bill.shortTitle}</Text>
            {bill.actName ? (
              <Text numberOfLines={2} className="text-sm text-neutral-500 dark:text-neutral-400">
                {bill.actName}
              </Text>
            ) : null}
            <Text className="text-xs text-neutral-400 dark:text-neutral-500">
              {formatDate(bill.introducedDate)}
              {bill.sponsorName ? ` · ${bill.sponsorName}` : ""}
            </Text>
          </View>
        </Card>
      ))}
    </Screen>
  );
}
