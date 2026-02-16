import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#F2F2F7' },
      }}
    >
      <Stack.Screen name="health-sync-screen" />
      <Stack.Screen
        name="logs-screen"
        options={{ animation: 'slide_from_right' }}
      />
    </Stack>
  );
}
