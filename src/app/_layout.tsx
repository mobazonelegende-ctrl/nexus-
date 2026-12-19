import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NexusProvider } from "../context/NexusContext";
import { PersonalProfileProvider } from "../context/PersonalProfileContext";
import { theme } from "../constants/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <NexusProvider>
        <PersonalProfileProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.background },
            }}
          >
            <Stack.Screen name="(tabs)" />
          </Stack>
        </PersonalProfileProvider>
      </NexusProvider>
    </SafeAreaProvider>
  );
}
