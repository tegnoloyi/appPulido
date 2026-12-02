import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import { ESTADOS, type Categoria, type Estado, type TipoEquipo } from './types';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Única fuente de verdad de los 5 estados: nombre, color e ícono.
 * Técnico y cliente usan exactamente esta tabla, así que siempre coinciden.
 * Cada estado tiene ícono además de color, para quien no distingue colores.
 */
export const ESTADO_INFO: Record<
  Estado,
  { label: string; color: string; bg: string; icon: IconName; descripcion: string }
> = {
  recibido: {
    label: 'Recibido',
    color: '#475569',
    bg: '#F1F5F9',
    icon: 'archive-outline',
    descripcion: 'Tu equipo llegó al taller y está en espera de revisión.',
  },
  en_diagnostico: {
    label: 'En diagnóstico',
    color: '#2563EB',
    bg: '#DBEAFE',
    icon: 'search-outline',
    descripcion: 'Un técnico está revisando tu equipo para encontrar la falla.',
  },
  en_mantenimiento: {
    label: 'En mantenimiento',
    color: '#D97706',
    bg: '#FEF3C7',
    icon: 'construct-outline',
    descripcion: 'Estamos reparando tu equipo.',
  },
  listo_entrega: {
    label: 'Listo para entrega',
    color: '#16A34A',
    bg: '#DCFCE7',
    icon: 'checkmark-circle-outline',
    descripcion: '¡Tu equipo está listo! Puedes pasar a recogerlo.',
  },
  entregado: {
    label: 'Entregado',
    color: '#7C3AED',
    bg: '#EDE9FE',
    icon: 'hand-left-outline',
    descripcion: 'Equipo entregado. ¡Gracias por confiar en TecniFix!',
  },
};

export const indiceEstado = (e: Estado) => ESTADOS.indexOf(e);
export const siguienteEstado = (e: Estado): Estado | null => ESTADOS[indiceEstado(e) + 1] ?? null;
export const anteriorEstado = (e: Estado): Estado | null =>
  e === 'entregado' ? null : (ESTADOS[indiceEstado(e) - 1] ?? null);

export const CATEGORIA_LABEL: Record<Categoria, string> = {
  estudiante: 'Estudiante',
  profesor: 'Profesor',
  familia: 'Familia',
  negocio: 'Negocio',
};

export const TIPO_INFO: Record<TipoEquipo, { label: string; icon: IconName }> = {
  laptop: { label: 'Laptop', icon: 'laptop-outline' },
  pc: { label: 'PC escritorio', icon: 'desktop-outline' },
  celular: { label: 'Celular', icon: 'phone-portrait-outline' },
  tablet: { label: 'Tablet', icon: 'tablet-portrait-outline' },
  consola: { label: 'Consola', icon: 'game-controller-outline' },
  otro: { label: 'Otro', icon: 'hardware-chip-outline' },
};

/** Días sin movimiento a partir de los cuales se marca un equipo como "atorado". */
export const DIAS_ALERTA = 3;

/** Horas sin respuesta del cliente para marcar el presupuesto en rojo. */
export const HORAS_ALERTA_PRESUPUESTO = 24;

type ConPresupuesto = {
  estado: Estado;
  presupuesto: number | null;
  presupuesto_aprobado: boolean | null;
  presupuesto_at?: string | null;
  updated_at: string;
};

/** ¿Hay un presupuesto esperando respuesta del cliente? */
export const esperaAprobacion = (e: ConPresupuesto) =>
  e.presupuesto !== null && e.presupuesto_aprobado === null && e.estado !== 'entregado';

/** Horas que lleva el presupuesto sin respuesta (0 si no está pendiente). */
export function horasSinRespuesta(e: ConPresupuesto) {
  if (!esperaAprobacion(e)) return 0;
  const desde = new Date(e.presupuesto_at ?? e.updated_at).getTime();
  return Math.max(0, Math.floor((Date.now() - desde) / 3_600_000));
}

/** Presupuesto pendiente por más de HORAS_ALERTA_PRESUPUESTO. */
export const aprobacionVencida = (e: ConPresupuesto) => horasSinRespuesta(e) >= HORAS_ALERTA_PRESUPUESTO;

/** "hace 3 h", "hace 2 días" */
export function textoEspera(horas: number) {
  if (horas < 1) return 'hace menos de 1 h';
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `hace ${dias} día${dias === 1 ? '' : 's'}`;
}
