import '@/global.css';

import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack screenOptions={{headerShown: false}}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="official/[id]" options={{presentation: "modal"}} />
    </Stack>
  );
}
