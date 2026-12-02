import { useEffect } from 'react';
import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import type {
  Categoria,
  Equipo,
  EquipoConCliente,
  Estado,
  FichaPublica,
  Foto,
  Historial,
  Identificador,
  Rol,
  TecnicoAdmin,
  TipoEquipo,
} from './types';

const BUCKET_FOTOS = 'fotos-equipos';

// ---------------------------------------------------------------------------
// Cliente (sin sesión): solo a través de funciones públicas de la base
// ---------------------------------------------------------------------------

function paramsIdentificador(id: Identificador) {
  return 'token' in id
    ? { p_token: id.token, p_folio: null, p_tel4: null }
    : { p_token: null, p_folio: id.folio, p_tel4: id.tel4 };
}

export async function consultarEquipo(id: Identificador) {
  const { data, error } = await supabase.rpc('consultar_equipo', paramsIdentificador(id));
  if (error) throw error;
  return data as FichaPublica | null;
}

export function useFichaPublica(id: Identificador | null) {
  return useQuery({
    queryKey: ['ficha', id],
    queryFn: () => consultarEquipo(id!),
    enabled: !!id,
    // El cliente no tiene acceso a Realtime (no puede leer tablas), así que se
    // actualiza cada 30 s mientras tenga la ficha abierta, y al deslizar hacia abajo.
    refetchInterval: 30_000,
  });
}

export function useResponderPresupuesto(id: Identificador) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (aprobado: boolean) => {
      const { error } = await supabase.rpc('responder_presupuesto', {
        p_aprobado: aprobado,
        ...paramsIdentificador(id),
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ficha'] }),
  });
}

// ---------------------------------------------------------------------------
// Técnico (con sesión)
// ---------------------------------------------------------------------------

export function useEquipos() {
  const qc = useQueryClient();

  // Realtime: si otro técnico cambia algo, la lista se refresca sola
  useEffect(() => {
    const canal = supabase
      .channel('equipos-lista')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipos' }, () => {
        qc.invalidateQueries({ queryKey: ['equipos'] });
        qc.invalidateQueries({ queryKey: ['equipo'] });
        qc.invalidateQueries({ queryKey: ['historial'] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [qc]);

  return useQuery({
    queryKey: ['equipos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('equipos')
        .select('*, clientes(*)')
        .order('updated_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as EquipoConCliente[];
    },
  });
}

export function useEquipo(id: string) {
  return useQuery({
    queryKey: ['equipo', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('equipos')
        .select('*, clientes(*)')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as EquipoConCliente;
    },
  });
}

export function useHistorial(equipoId: string) {
  return useQuery({
    queryKey: ['historial', equipoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('historial')
        .select('*, tecnicos(nombre)')
        .eq('equipo_id', equipoId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as Historial[];
    },
  });
}

/** Técnico escanea la etiqueta: token o folio → id interno del equipo. */
export async function buscarEquipoId(q: { token: string } | { folio: string }) {
  const query = supabase.from('equipos').select('id');
  const { data, error } = await ('token' in q
    ? query.eq('token', q.token)
    : query.eq('folio', q.folio)
  ).maybeSingle();
  if (error) throw error;
  return data?.id as string | undefined;
}

export interface NuevaOrden {
  cliente: { nombre: string; telefono: string; categoria: Categoria };
  equipo: {
    tipo: TipoEquipo;
    marca: string;
    modelo: string;
    serie?: string;
    falla_reportada: string;
    accesorios?: string;
    condicion_fisica?: string;
    fecha_estimada?: string;
    anticipo?: number;
  };
}

export function useCrearOrden() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (orden: NuevaOrden) => {
      const { data, error } = await supabase.rpc('crear_orden', {
        p_cliente: orden.cliente,
        p_equipo: orden.equipo,
      });
      if (error) throw error;
      return (data as { id: string; folio: string; token: string }[])[0];
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['equipos'] }),
  });
}

export type CamposEditables = Partial<
  Pick<
    Equipo,
    | 'diagnostico'
    | 'presupuesto'
    | 'servicio_realizado'
    | 'recomendaciones'
    | 'costo_final'
    | 'garantia_dias'
    | 'fecha_estimada'
  >
>;

export function useActualizarEquipo(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (cambios: CamposEditables) => {
      const { error } = await supabase.from('equipos').update(cambios).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['equipo', id] });
      qc.invalidateQueries({ queryKey: ['historial', id] });
      qc.invalidateQueries({ queryKey: ['equipos'] });
    },
  });
}

export function useCambiarEstado(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ estado, nota }: { estado: Estado; nota?: string }) => {
      const { error } = await supabase.rpc('cambiar_estado', {
        p_equipo_id: id,
        p_estado: estado,
        p_nota: nota?.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['equipo', id] });
      qc.invalidateQueries({ queryKey: ['historial', id] });
      qc.invalidateQueries({ queryKey: ['equipos'] });
    },
  });
}

export type MedioRespuesta = 'telefono' | 'en_persona';

/** El técnico registra que el cliente aprobó/rechazó por teléfono o en persona. */
export function useRegistrarRespuesta(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ aprobado, medio }: { aprobado: boolean; medio: MedioRespuesta }) => {
      const { error } = await supabase.rpc('registrar_respuesta_presupuesto', {
        p_equipo_id: id,
        p_aprobado: aprobado,
        p_medio: medio,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['equipo', id] });
      qc.invalidateQueries({ queryKey: ['historial', id] });
      qc.invalidateQueries({ queryKey: ['equipos'] });
    },
  });
}

// ---------------------------------------------------------------------------
// Administración de técnicos (Edge Function "tecnicos"; solo admins)
// ---------------------------------------------------------------------------

/** Llama a la Edge Function y convierte sus errores en mensajes legibles. */
async function funcionTecnicos<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('tecnicos', { body });
  if (error) {
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      if (ctx.status === 404)
        throw new Error('La función "tecnicos" no está desplegada en Supabase (ver README).');
      const cuerpo = await ctx.json().catch(() => null);
      throw new Error(cuerpo?.error ?? error.message);
    }
    throw new Error('No se pudo contactar al servidor. Revisa tu conexión.');
  }
  return data as T;
}

export function useTecnicos() {
  return useQuery({
    queryKey: ['tecnicos'],
    queryFn: async () =>
      (await funcionTecnicos<{ tecnicos: TecnicoAdmin[] }>({ accion: 'listar' })).tecnicos,
  });
}

export type AccionTecnico =
  | { accion: 'crear'; nombre: string; email: string; password: string; rol: Rol }
  | { accion: 'activar'; id: string; activo: boolean }
  | { accion: 'cambiar_rol'; id: string; rol: Rol }
  | { accion: 'cambiar_password'; id: string; password: string }
  | { accion: 'cambiar_nombre'; id: string; nombre: string };

export function useAccionTecnico() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: AccionTecnico) => funcionTecnicos<{ ok: true }>(a),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tecnicos'] }),
  });
}

// ---------------------------------------------------------------------------
// Fotos de recepción (bucket privado; se ven con URLs firmadas temporales)
// ---------------------------------------------------------------------------

export function useFotos(equipoId: string) {
  return useQuery({
    queryKey: ['fotos', equipoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fotos')
        .select('*')
        .eq('equipo_id', equipoId)
        .order('created_at');
      if (error) throw error;
      const fotos = data as Foto[];
      if (fotos.length === 0) return [];
      const { data: firmadas, error: e2 } = await supabase.storage
        .from(BUCKET_FOTOS)
        .createSignedUrls(
          fotos.map((f) => f.path),
          60 * 60,
        );
      if (e2) throw e2;
      return fotos.map((f, i) => ({ ...f, url: firmadas?.[i]?.signedUrl ?? '' }));
    },
  });
}

export function useSubirFoto(equipoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ uri, mimeType }: { uri: string; mimeType?: string | null }) => {
      const tipo = mimeType ?? 'image/jpeg';
      const ext = tipo.split('/')[1] ?? 'jpg';
      const path = `${equipoId}/${Date.now()}.${ext}`;
      const bytes = await leerBytes(uri);

      const { error } = await supabase.storage
        .from(BUCKET_FOTOS)
        .upload(path, bytes, { contentType: tipo });
      if (error) throw error;
      const { error: e2 } = await supabase.from('fotos').insert({ equipo_id: equipoId, path });
      if (e2) throw e2;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fotos', equipoId] }),
  });
}

/** Bytes de una imagen elegida con ImagePicker (en web viene como blob:/data:). */
async function leerBytes(uri: string) {
  return Platform.OS === 'web' ? await (await fetch(uri)).arrayBuffer() : await new File(uri).arrayBuffer();
}

// ---------------------------------------------------------------------------
// Foto de perfil del técnico (bucket privado "avatares", carpeta <id del técnico>/)
// ---------------------------------------------------------------------------

const BUCKET_AVATARES = 'avatares';

async function rutaFotoActual(userId: string) {
  const { data, error } = await supabase.from('tecnicos').select('foto_path').eq('id', userId).maybeSingle();
  if (error) throw error;
  return (data?.foto_path as string | null | undefined) ?? null;
}

/** URL (firmada, 24 h) de la foto del técnico, o null si no tiene. */
export function useMiFoto(userId?: string) {
  return useQuery({
    queryKey: ['mi-foto', userId],
    enabled: !!userId,
    staleTime: 6 * 60 * 60 * 1000,
    retry: false, // si aún no se corre 005_foto_tecnico.sql, simplemente no hay foto
    queryFn: async () => {
      const path = await rutaFotoActual(userId!);
      if (!path) return null;
      const { data, error } = await supabase.storage.from(BUCKET_AVATARES).createSignedUrl(path, 60 * 60 * 24);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

/** Sube una foto nueva (o la quita con uri = null) y borra la anterior. */
export function useCambiarFoto(userId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (foto: { uri: string; mimeType?: string | null } | null) => {
      if (!userId) throw new Error('No autorizado');
      const anterior = await rutaFotoActual(userId);
      let nueva: string | null = null;
      if (foto) {
        const tipo = foto.mimeType ?? 'image/jpeg';
        const ext = tipo.split('/')[1] ?? 'jpg';
        nueva = `/${Date.now()}.${ext}`;
        const { error } = await supabase.storage
          .from(BUCKET_AVATARES)
          .upload(nueva, await leerBytes(foto.uri), { contentType: tipo });
        if (error) throw error;
      }
      const { error: e2 } = await supabase.rpc('actualizar_mi_foto', { p_path: nueva });
      if (e2) throw e2;
      if (anterior) await supabase.storage.from(BUCKET_AVATARES).remove([anterior]); // si falla, solo queda un archivo huérfano
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mi-foto', userId] }),
  });
}