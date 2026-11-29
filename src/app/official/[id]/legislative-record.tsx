import { useLocalSearchParams } from "expo-router";
import { Text } from "react-native";

import { Card } from "@/components/card";
import { OfficialHeader } from "@/components/official-header";
import { Screen } from "@/components/screen";
import { getOfficial, termYears } from "@/data/mock";

export default function LegislativeRecord() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const official = getOfficial(id);

  return (
    <Screen header={<OfficialHeader name={official.fullName} section="Legislative Record" />}>
      {termYears(official).map((year) => (
        <Card key={year} className="items-center py-5">
          <Text className="text-xl font-semibold text-black dark:text-white">{year}</Text>
        </Card>
      ))}
    </Screen>
  );
}
