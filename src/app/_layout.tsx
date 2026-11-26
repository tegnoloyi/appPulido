import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@/lib/theme';
import { AuthProvider } from '@/providers/AuthProvider';

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 10_000 } } }),
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerShadowVisible: false,
              headerTintColor: colors.primary,
              headerTitleStyle: { color: colors.text, fontWeight: '700' },
              headerBackTitle: 'Atrás',
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            {/* ---- Zona pública (cliente) ---- */}
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="consultar" options={{ title: 'Consultar mi equipo' }} />
            <Stack.Screen name="ficha" options={{ title: 'Mi equipo' }} />
            <Stack.Screen name="c/[token]" options={{ title: 'Mi equipo' }} />
            <Stack.Screen name="faq" options={{ title: 'Ayuda y consejos' }} />
            {/* ---- Zona técnica (protegida dentro de su propio layout) ---- */}
            <Stack.Screen name="tecnico" options={{ headerShown: false }} />
          </Stack>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
