import '@/global.css';
import '@/lib/system-dark-class';

import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { Suspense } from "react";

import { LoadingScreen } from "@/components/loading-screen";
import { SyncGate } from "@/components/sync-gate";
import { DATABASE_NAME, migrateDbIfNeeded } from "@/db/schema";

export default function RootLayout() {
  return (
    <Suspense fallback={<LoadingScreen detail="Preparing local database" />}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded} useSuspense>
        <SyncGate>
          <Stack screenOptions={{headerShown: false}}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="official/[id]" options={{presentation: "modal"}} />
          </Stack>
        </SyncGate>
      </SQLiteProvider>
    </Suspense>
  );
}
