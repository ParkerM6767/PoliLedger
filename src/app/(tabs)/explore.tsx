import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { PressableCard } from "@/components/card";
import { Screen } from "@/components/screen";
import { SearchBar } from "@/components/search-bar";
import { initials, officials, officialTitle, TOTAL_PAGES } from "@/data/mock";

const PAGES: (number | "...")[] = [1, 2, 3, "...", TOTAL_PAGES - 1, TOTAL_PAGES];

export default function Explore() {
  const [page, setPage] = useState(1);

  return (
    <Screen
      withTabBar
      header={
        <View className="px-4 pb-2 pt-2">
          <SearchBar />
        </View>
      }>
      {officials.map((official) => (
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

      <View className="flex-row items-center justify-center gap-2 pt-2">
        {PAGES.map((p, i) =>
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
    </Screen>
  );
}
