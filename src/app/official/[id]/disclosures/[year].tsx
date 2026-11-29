import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as WebBrowser from "expo-web-browser";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { USE_MOCK_DATA } from "@/api/config";
import { ptrPdfUrl } from "@/api/house-clerk";
import { Card } from "@/components/card";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { getPaperFilings, getTradesForYear } from "@/db/queries";
import type { StockTrade } from "@/db/types";
import { useOfficial, useQuery } from "@/db/use-query";
import { ensureOfficialTrades, tradesSyncKey } from "@/ingest";
import { useOfficialSync } from "@/ingest/hooks";
import { formatDate } from "@/lib/official";

// (claude) STOCK Act: transactions must be reported within 45 days.
const STOCK_ACT_DAYS = 45;
const DAY_MS = 86_400_000;

const daysToDisclose = (t: StockTrade) =>
  t.disclosureDate ? Math.round((Date.parse(t.disclosureDate) - Date.parse(t.transactionDate)) / DAY_MS) : null;

const openFiling = (docId: string, filingYear: number) => WebBrowser.openBrowserAsync(ptrPdfUrl(filingYear, docId));

function TradeRow({ trade }: { trade: StockTrade }) {
  const days = daysToDisclose(trade);
  const late = days !== null && days > STOCK_ACT_DAYS;
  const filingYear = trade.disclosureDate ? Number(trade.disclosureDate.slice(0, 4)) : null;

  return (
    <Pressable
      disabled={!trade.filingDocId || !filingYear}
      onPress={() => trade.filingDocId && filingYear && openFiling(trade.filingDocId, filingYear)}
      className="flex-row items-center rounded-md py-1 active:bg-neutral-100 dark:active:bg-neutral-700">
      <View className="flex-1 pr-2">
        <Text numberOfLines={1} className="font-semibold text-black dark:text-white">
          {trade.ticker ?? trade.assetName ?? "—"}
        </Text>
        <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
          {[trade.transactionType, trade.owner && trade.owner !== "Self" ? trade.owner : null]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      </View>
      <View className="flex-1 items-center">
        <Text className="text-neutral-600 dark:text-neutral-300">{formatDate(trade.transactionDate)}</Text>
        {late ? <Text className="text-xs text-red-700 dark:text-red-400">Filed {days} days later</Text> : null}
      </View>
      <Text className="flex-1 text-right text-xs text-neutral-600 dark:text-neutral-300">{trade.amountRange}</Text>
    </Pressable>
  );
}

export default function StockTrades() {
  const { id, year } = useLocalSearchParams<{ id: string; year: string }>();
  const db = useSQLiteContext();
  const { data: official } = useOfficial(id);
  const sync = useOfficialSync(tradesSyncKey(id, Number(year)));
  const isHouse = official?.chamber === "House";

  useEffect(() => {
    if (!USE_MOCK_DATA && isHouse) ensureOfficialTrades(db, id, Number(year));
  }, [db, id, year, isHouse]);

  const { data, loading } = useQuery(
    async (db) => ({
      trades: await getTradesForYear(db, id, Number(year)),
      paper: await getPaperFilings(db, id, Number(year)),
    }),
    [id, year]
  );
  const name = official?.fullName ?? "";
  const running = sync?.status === "running";
  const lateCount = data?.trades.filter((t) => (daysToDisclose(t) ?? 0) > STOCK_ACT_DAYS).length ?? 0;

  return (
    <Screen
      header={<OfficialHeader name={name} section="Stock Disclosures" subtitle={`${name} - Year ${year}`} />}>
      {running ? (
        <View className="flex-row items-center justify-center gap-2 py-1">
          <ActivityIndicator size="small" />
          <Text className="text-xs text-neutral-500 dark:text-neutral-400">
            {sync?.detail ?? "Loading House Clerk filings"}
          </Text>
        </View>
      ) : null}
      {sync?.status === "error" ? (
        <Pressable onPress={() => ensureOfficialTrades(db, id, Number(year))} className="items-center gap-1 py-1">
          <Text className="text-center text-xs text-red-700 dark:text-red-400">{sync.error}</Text>
          <Text className="text-xs font-semibold text-black underline dark:text-white">Retry</Text>
        </Pressable>
      ) : null}

      <Card className="gap-3">
        <View className="flex-row">
          <Text className="flex-1 font-semibold text-black dark:text-white">Company</Text>
          <Text className="flex-1 text-center font-semibold text-black dark:text-white">Date</Text>
          <Text className="flex-1 text-right font-semibold text-black dark:text-white">Amount</Text>
        </View>
        {(loading && !data) || (running && !data?.trades.length) ? <InlineLoading /> : null}
        {!running && data?.trades.length === 0 ? <EmptyState message={`No stock trades disclosed in ${year}`} /> : null}
        {data?.trades.map((trade) => <TradeRow key={trade.tradeId} trade={trade} />)}
      </Card>

      {data?.trades.length ? (
        <Text className="text-center text-xs text-neutral-500 dark:text-neutral-400">
          {data.trades.length} trades
          {lateCount ? ` · ${lateCount} reported after the ${STOCK_ACT_DAYS}-day STOCK Act deadline` : ""}
          {" · Tap a trade to view the filing"}
        </Text>
      ) : null}

      {data?.paper.length ? (
        <Card className="gap-2">
          <Text className="font-semibold text-black dark:text-white">Paper filings</Text>
          <Text className="text-xs text-neutral-500 dark:text-neutral-400">
            Scanned forms can&apos;t be read automatically. Open them to see their trades.
          </Text>
          {data.paper.map((f) => (
            <Pressable key={f.docId} onPress={() => openFiling(f.docId, f.filingYear)} className="py-1">
              <Text className="text-sm text-black underline dark:text-white">
                Filing #{f.docId}
                {f.filingDate ? ` · ${formatDate(f.filingDate)}` : ""}
              </Text>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
