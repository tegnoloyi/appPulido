import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
// Publishable key (sb_publishable_...). Se acepta también la "anon" legacy.
// NUNCA pongas aquí la secret key: todo lo EXPO_PUBLIC_ queda dentro de la app.
const anonKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigurado = Boolean(url && anonKey);

export const supabase = createClient(
  url || 'https://sin-configurar.supabase.co',
  anonKey || 'sin-configurar',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// En móvil, refrescar el token solo mientras la app está en primer plano
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (estado) => {
    if (estado === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Convierte errores de Supabase/Postgres en un mensaje legible. */
export function mensajeError(error: unknown): string {
  if (!error) return 'Ocurrió un error desconocido.';
  const e = error as { message?: string; code?: string };
  const msg = e.message ?? String(error);
  if (msg.includes('Invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (msg.includes('Network request failed') || msg.includes('Failed to fetch'))
    return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  if (msg.includes('clientes_telefono_check')) return 'El teléfono debe tener 10 dígitos.';
  if (msg.includes('No autorizado'))
    return 'Tu usuario no está dado de alta como técnico.';
  return msg;
}
