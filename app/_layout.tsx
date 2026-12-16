import {
  Stack,
  ThemeProvider,
  DarkTheme,
  DefaultTheme,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import 'react-native-reanimated';
import { SettingsProvider } from '@/contexts/SettingsContext';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SettingsProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen
            name="settings"
            options={{
              headerShown: true,
              title: 'Settings',
              headerBackTitle: 'Back',
            }}
          />
        </Stack>
        {/* Full-screen hidden status bar for immersive landscape AR combat. */}
        <StatusBar hidden style="light" />
      </ThemeProvider>
    </SettingsProvider>
  );
}
