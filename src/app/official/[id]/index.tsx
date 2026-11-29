import { Link, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Card, PressableCard } from "@/components/card";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { getOfficial, initials, officialTitle } from "@/data/mock";

export default function OfficialDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const official = getOfficial(id);
  const [scorecardOpen, setScorecardOpen] = useState(true);
  const params = { id: official.bioguideId };

  const sections: { label: string; href: Href }[] = [
    { label: "View Legislative Record", href: { pathname: "/official/[id]/legislative-record", params } },
    { label: "View Campaign Contributions", href: { pathname: "/official/[id]/contributions", params } },
    { label: "View Financial Disclosures", href: { pathname: "/official/[id]/disclosures", params } },
  ];

  return (
    <Screen>
      <Pressable onPress={() => router.back()} hitSlop={12} className="self-start">
        <Icon name={{ ios: "xmark", android: "close", web: "close" }} size={22} />
      </Pressable>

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
          <Text className="text-black dark:text-white">
            This official leans {"${POSITION}"} on foreign policy
          </Text>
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
