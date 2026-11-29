import { Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect } from "react";

import { USE_MOCK_DATA } from "@/api/config";
import { ensureOfficialData } from "@/ingest";

export default function OfficialLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();

  useEffect(() => {
    if (id && !USE_MOCK_DATA) ensureOfficialData(db, id);
  }, [db, id]);

  return <Stack screenOptions={{headerShown: false}} />;
}
