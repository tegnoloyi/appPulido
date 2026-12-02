import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { colors } from '@/lib/theme';

export default function PanelLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerTitleAlign: Platform.OS === 'web' ? 'center' : undefined,
        headerBackTitle: 'Atrás',
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Equipos' }} />
      <Stack.Screen name="nuevo" options={{ title: 'Nuevo registro' }} />
      <Stack.Screen name="comprobante/[id]" options={{ title: 'Comprobante', headerBackVisible: false }} />
      <Stack.Screen name="equipo/[id]" options={{ title: 'Gestión de equipo' }} />
      <Stack.Screen name="escanear" options={{ title: 'Escanear etiqueta' }} />
      <Stack.Screen name="ajustes" options={{ title: 'Mi cuenta' }} />
      <Stack.Screen name="tecnicos" options={{ title: 'Técnicos' }} />
    </Stack>
  );
}
