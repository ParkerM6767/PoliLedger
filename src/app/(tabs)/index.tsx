import { Text, View } from "react-native";

import { Card } from "@/components/card";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { SearchBar } from "@/components/search-bar";
import { feed } from "@/data/mock";

export default function Home() {
  return (
    <Screen withTabBar>
      <View className="pb-5 pt-10 mt-5">
        <Text className="text-6xl font-bold text-black dark:text-white leading-normal">PoliLedger</Text>
        <Text className="text-2xl font-bold text-black dark:text-white leading-normal">Newest Activity</Text>
      </View>

      <SearchBar asLink />

      {feed.map((item) => (
        <Card key={item.id} className="flex-row items-center gap-4">
          <Icon name={{ ios: "info.circle", android: "info", web: "info" }} size={24} />
          <View>
            <Text className="text-xl font-semibold text-black dark:text-white">{item.title}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{item.subtitle}</Text>
          </View>
        </Card>
      ))}
    </Screen>
  );
}
