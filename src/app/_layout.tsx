import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DialogoHost } from '@/components/DialogoHost';
import { MarcaEncabezado } from '@/components/Web';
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
              // En la web: barra blanca con el logo de TecniFix a la izquierda (lleva al inicio)
              headerStyle: { backgroundColor: Platform.OS === 'web' ? colors.white : colors.bg },
              headerShadowVisible: Platform.OS === 'web',
              headerLeft: Platform.OS === 'web' ? () => <MarcaEncabezado /> : undefined,
              headerTintColor: colors.primary,
              headerTitleStyle: { color: colors.text, fontWeight: '700' },
              headerBackTitle: 'Atrás',
              // En computadora el contenido va centrado; el título también
              headerTitleAlign: Platform.OS === 'web' ? 'center' : undefined,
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
          {/* Diálogos propios de confirmar() / avisar() */}
          <DialogoHost />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
