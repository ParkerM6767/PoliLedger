import { Link, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Card, PressableCard } from "@/components/card";
import { Icon } from "@/components/icon";
import { EmptyState, InlineLoading } from "@/components/loading-screen";
import { Screen } from "@/components/screen";
import { useOfficial } from "@/db/use-query";
import { initials, officialTitle } from "@/lib/official";

// The ERD stores one overall DW-NOMINATE score, so the scorecard can't yet
// report a lean per policy area as the mockup shows.
function describeLean(score: number | null) {
  if (score == null) return "No ideology score available yet";
  const lean = score <= -0.2 ? "liberal" : score >= 0.2 ? "conservative" : "moderate";
  return `This official leans ${lean} overall (DW-NOMINATE ${score.toFixed(2)})`;
}

export default function OfficialDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: official, loading } = useOfficial(id);
  const [scorecardOpen, setScorecardOpen] = useState(true);

  const close = (
    <Pressable onPress={() => router.back()} hitSlop={12} className="self-start">
      <Icon name={{ ios: "xmark", android: "close", web: "close" }} size={22} />
    </Pressable>
  );

  if (!official) {
    return (
      <Screen>
        {close}
        {loading ? <InlineLoading /> : <EmptyState message="Official not found" />}
      </Screen>
    );
  }

  const params = { id: official.bioguideId };
  const sections: { label: string; href: Href }[] = [
    { label: "View Legislative Record", href: { pathname: "/official/[id]/legislative-record", params } },
    { label: "View Campaign Contributions", href: { pathname: "/official/[id]/contributions", params } },
    { label: "View Financial Disclosures", href: { pathname: "/official/[id]/disclosures", params } },
  ];

  return (
    <Screen>
      {close}

      <View className="items-center gap-1 pb-3">
        <View className="mb-3 h-32 w-32 items-center justify-center rounded-full bg-neutral-800">
          <Text className="text-2xl text-white">{initials(official.fullName)}</Text>
        </View>
        <Text className="text-2xl font-bold text-black dark:text-white">{official.fullName}</Text>
        <Text className="text-lg italic text-neutral-700 dark:text-neutral-300">
          {officialTitle(official)}
        </Text>
      </View>

      <Card className="gap-2">
        <Pressable
          onPress={() => setScorecardOpen((open) => !open)}
          className="flex-row items-center justify-between">
          <Text className="text-base font-semibold text-black dark:text-white">Scorecard</Text>
          <Icon
            name={
              scorecardOpen
                ? { ios: "chevron.up", android: "expand_less", web: "expand_less" }
                : { ios: "chevron.down", android: "expand_more", web: "expand_more" }
            }
            size={16}
          />
        </Pressable>
        {scorecardOpen ? (
          <Text className="text-black dark:text-white">{describeLean(official.ideologyScore)}</Text>
        ) : null}
      </Card>

      {sections.map((section) => (
        <Link key={section.label} href={section.href} asChild>
          <PressableCard className="flex-row items-center justify-between">
            <Text className="text-base font-semibold text-black dark:text-white">{section.label}</Text>
            <Icon
              name={{ ios: "chevron.right", android: "chevron_right", web: "chevron_right" }}
              size={16}
            />
          </PressableCard>
        </Link>
      ))}
    </Screen>
  );
}
