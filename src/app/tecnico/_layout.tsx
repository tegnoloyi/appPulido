import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { Loading } from '@/components/ui';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

/**
 * Puerta de la zona técnica. Según el estado, SOLO existe una de estas pantallas:
 *   sin sesión                  → login         (correo + contraseña)
 *   con sesión, sin PIN         → crear-pin     (primera vez en este teléfono)
 *   con sesión y PIN, bloqueado → desbloquear   (PIN de 4 dígitos o huella)
 *   todo listo                  → (panel)       (lista, alta, gestión...)
 * Las rutas del panel no se pueden abrir "por URL" sin cumplir la condición.
 * Ojo: esto protege la interfaz; los datos los protege RLS en Supabase.
 */
export default function TecnicoLayout() {
  const { cargando, session, pinConfigurado, desbloqueado } = useAuth();

  if (cargando) return <Loading />;

  const conSesion = !!session;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerTitleAlign: Platform.OS === 'web' ? 'center' : undefined,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={!conSesion}>
        <Stack.Screen name="login" options={{ title: 'Acceso técnico' }} />
      </Stack.Protected>

      <Stack.Protected guard={conSesion && !pinConfigurado}>
        <Stack.Screen name="crear-pin" options={{ title: 'Crea tu PIN', headerBackVisible: false }} />
      </Stack.Protected>

      <Stack.Protected guard={conSesion && pinConfigurado && !desbloqueado}>
        <Stack.Screen name="desbloquear" options={{ title: 'Panel técnico' }} />
      </Stack.Protected>

      <Stack.Protected guard={conSesion && pinConfigurado && desbloqueado}>
        <Stack.Screen name="(panel)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
