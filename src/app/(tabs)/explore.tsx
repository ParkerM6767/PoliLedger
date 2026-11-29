import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { PressableCard } from "@/components/card";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { Screen } from "@/components/screen";
import { SearchBar } from "@/components/search-bar";
import { searchOfficials } from "@/db/queries";
import { useQuery } from "@/db/use-query";
import { initials, officialTitle } from "@/lib/official";

function pageList(current: number, total: number): (number | "...")[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? (["...", p] as const) : [p]));
}

export default function Explore() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading } = useQuery((db) => searchOfficials(db, query, page), [query, page]);

  return (
    <Screen
      withTabBar
      keyboardShouldPersistTaps="handled"
      header={
        <View className="px-4 pb-2 pt-2">
          <SearchBar
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setPage(1);
            }}
          />
        </View>
      }>
      {loading && !data ? <InlineLoading /> : null}
      {data?.rows.length === 0 ? <EmptyState message="No officials match your search" /> : null}
      {data?.rows.map((official) => (
        <Link
          key={official.bioguideId}
          href={{ pathname: "/official/[id]", params: { id: official.bioguideId } }}
          asChild>
          <PressableCard className="flex-row items-center gap-4">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-neutral-700">
              <Text className="font-semibold text-white">{initials(official.fullName)}</Text>
            </View>
            <View>
              <Text className="text-lg font-semibold text-black dark:text-white">
                {official.fullName}
              </Text>
              <Text className="text-neutral-400">{officialTitle(official)}</Text>
            </View>
          </PressableCard>
        </Link>
      ))}

      {data && data.totalPages > 1 ? (
        <View className="flex-row items-center justify-center gap-2 pt-2">
          {pageList(page, data.totalPages).map((p, i) =>
            p === "..." ? (
              <Text key={`gap-${i}`} className="px-2 text-neutral-500">
                …
              </Text>
            ) : (
              <Pressable
                key={p}
                onPress={() => setPage(p)}
                className={`min-w-9 items-center rounded-md px-2 py-1.5 ${p === page ? "bg-neutral-800 dark:bg-white" : ""}`}>
                <Text
                  className={
                    p === page ? "text-white dark:text-black" : "text-neutral-600 dark:text-neutral-300"
                  }>
                  {p}
                </Text>
              </Pressable>
            )
          )}
        </View>
      ) : null}
    </Screen>
  );
}
