import type { Session } from '@supabase/supabase-js';
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { borrarPin, guardarPin, tienePin, verificarPin } from '@/lib/pin';
import { supabase } from '@/lib/supabase';

/**
 * Seguridad del técnico en dos capas:
 *  1. Login real con Supabase Auth (correo + contraseña), una sola vez por teléfono.
 *     Es lo que la base de datos reconoce (RLS); sin sesión no se puede escribir nada.
 *  2. PIN local de 4 dígitos (o huella) para reabrir el panel rápido.
 *     Se pide al abrir la app y tras BLOQUEO_MS en segundo plano.
 * El cliente nunca pasa por aquí: su consulta no requiere sesión.
 */
const BLOQUEO_MS = 2 * 60 * 1000;

interface AuthCtx {
  cargando: boolean;
  session: Session | null;
  tecnicoNombre: string | null;
  esAdmin: boolean;
  pinConfigurado: boolean;
  desbloqueado: boolean;
  biometriaDisponible: boolean;
  iniciarSesion: (email: string, password: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
  configurarPin: (pin: string) => Promise<void>;
  desbloquearConPin: (pin: string) => Promise<{ ok: boolean; restantes: number }>;
  desbloquearConBiometria: () => Promise<boolean>;
  bloquear: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

type Perfil = { userId: string; nombre: string | null; esAdmin: boolean; conPin: boolean };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  // Datos del técnico, ligados al usuario al que pertenecen
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [desbloqueoGuardado, setDesbloqueado] = useState(false);
  const [biometriaDisponible, setBiometriaDisponible] = useState(false);
  const enSegundoPlanoDesde = useRef<number | null>(null);

  const userId = session?.user.id;
  // Si no hay sesión (o el perfil es de otro usuario) todo vuelve a su valor inicial,
  // sin tener que "limpiar" estados dentro de un efecto.
  const actual = userId && perfil?.userId === userId ? perfil : null;
  const tecnicoNombre = actual?.nombre ?? null;
  const esAdmin = actual?.esAdmin ?? false;
  const pinConfigurado = actual?.conPin ?? false;
  const desbloqueado = !!userId && desbloqueoGuardado;

  // Sesión guardada + cambios de sesión
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setCargando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Al tener sesión: nombre del técnico y si ya configuró PIN en este teléfono
  useEffect(() => {
    if (!userId) return;
    let vigente = true;
    (async () => {
      const [{ data }, conPin] = await Promise.all([
        supabase.from('tecnicos').select('nombre, rol').eq('id', userId).maybeSingle(),
        tienePin(userId),
      ]);
      if (!vigente) return;
      setPerfil({
        userId,
        nombre: data?.nombre ?? null,
        // Solo decide qué botones se ven; la Edge Function vuelve a verificar el rol.
        esAdmin: data?.rol === 'admin',
        conPin,
      });
      setCargando(false);
    })();
    return () => {
      vigente = false;
    };
  }, [userId]);

  // ¿Hay huella/Face ID en este teléfono?
  useEffect(() => {
    if (Platform.OS === 'web') return;
    (async () => {
      const hw = await LocalAuthentication.hasHardwareAsync();
      const enrolado = hw && (await LocalAuthentication.isEnrolledAsync());
      setBiometriaDisponible(enrolado);
    })();
  }, []);

  // Bloqueo automático tras un rato en segundo plano
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'background' || estado === 'inactive') {
        enSegundoPlanoDesde.current ??= Date.now();
      } else if (estado === 'active') {
        const desde = enSegundoPlanoDesde.current;
        enSegundoPlanoDesde.current = null;
        if (desde && Date.now() - desde > BLOQUEO_MS) setDesbloqueado(false);
      }
    });
    return () => sub.remove();
  }, []);

  const iniciarSesion = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    // Una cuenta de Auth no basta: debe estar dada de alta en la tabla tecnicos
    const { data: esTecnico, error: e2 } = await supabase.rpc('es_tecnico');
    if (e2 || !esTecnico) {
      await supabase.auth.signOut();
      throw new Error('No autorizado');
    }
    setSession(data.session);
    setDesbloqueado(true); // acaba de escribir su contraseña
  }, []);

  const cerrarSesion = useCallback(async () => {
    if (userId) await borrarPin(userId);
    setDesbloqueado(false);
    await supabase.auth.signOut();
  }, [userId]);

  const configurarPin = useCallback(
    async (pin: string) => {
      if (!userId) return;
      await guardarPin(userId, pin);
      setPerfil((p) => (p?.userId === userId ? { ...p, conPin: true } : p));
      setDesbloqueado(true);
    },
    [userId],
  );

  const desbloquearConPin = useCallback(
    async (pin: string) => {
      if (!userId) return { ok: false, restantes: 0 };
      const r = await verificarPin(userId, pin);
      if (r.ok) setDesbloqueado(true);
      else if (r.restantes === 0) {
        // Demasiados intentos: se exige de nuevo la contraseña
        await borrarPin(userId);
        await supabase.auth.signOut();
      }
      return r;
    },
    [userId],
  );

  const desbloquearConBiometria = useCallback(async () => {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Desbloquear panel técnico',
      cancelLabel: 'Usar PIN',
    });
    if (r.success) setDesbloqueado(true);
    return r.success;
  }, []);

  const bloquear = useCallback(() => setDesbloqueado(false), []);

  return (
    <Ctx.Provider
      value={{
        cargando,
        session,
        tecnicoNombre,
        esAdmin,
        pinConfigurado,
        desbloqueado,
        biometriaDisponible,
        iniciarSesion,
        cerrarSesion,
        configurarPin,
        desbloquearConPin,
        desbloquearConBiometria,
        bloquear,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
