// Tipos que reflejan supabase/schema.sql.
// Tip: cuando el esquema crezca, genera estos tipos automáticamente con
//   npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts

export const ESTADOS = [
  'recibido',
  'en_diagnostico',
  'en_mantenimiento',
  'listo_entrega',
  'entregado',
] as const;
export type Estado = (typeof ESTADOS)[number];

export const CATEGORIAS = ['estudiante', 'profesor', 'familia', 'negocio'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const TIPOS_EQUIPO = ['laptop', 'pc', 'celular', 'tablet', 'consola', 'otro'] as const;
export type TipoEquipo = (typeof TIPOS_EQUIPO)[number];

export interface Cliente {
  id: string;
  nombre: string;
  telefono: string;
  categoria: Categoria;
  created_at: string;
}

export interface Equipo {
  id: string;
  folio: string;
  token: string;
  cliente_id: string;
  tecnico_id: string | null;
  tipo: TipoEquipo;
  marca: string;
  modelo: string;
  serie: string | null;
  falla_reportada: string;
  accesorios: string | null;
  condicion_fisica: string | null;
  fecha_estimada: string | null;
  anticipo: number;
  diagnostico: string | null;
  presupuesto: number | null;
  presupuesto_aprobado: boolean | null;
  presupuesto_respondido_at: string | null;
  /** Cuándo se fijó el presupuesto (columna de 004_aprobacion.sql; puede faltar si no se ha corrido). */
  presupuesto_at?: string | null;
  servicio_realizado: string | null;
  recomendaciones: string | null;
  costo_final: number | null;
  garantia_dias: number;
  estado: Estado;
  created_at: string;
  updated_at: string;
  entregado_at: string | null;
}

export type EquipoConCliente = Equipo & { clientes: Cliente };

export interface Historial {
  id: number;
  equipo_id: string;
  estado: Estado;
  nota: string | null;
  tecnico_id: string | null;
  created_at: string;
  tecnicos?: { nombre: string } | null;
}

export interface Foto {
  id: number;
  equipo_id: string;
  path: string;
  created_at: string;
}

/** Lo que devuelve la función pública consultar_equipo() (vista del cliente). */
export interface FichaPublica {
  folio: string;
  token: string;
  estado: Estado;
  tipo: TipoEquipo;
  marca: string;
  modelo: string;
  falla_reportada: string;
  accesorios: string | null;
  fecha_estimada: string | null;
  diagnostico: string | null;
  presupuesto: number | null;
  presupuesto_aprobado: boolean | null;
  anticipo: number;
  servicio_realizado: string | null;
  recomendaciones: string | null;
  costo_final: number | null;
  garantia_dias: number;
  created_at: string;
  entregado_at: string | null;
  cliente_nombre: string;
  historial: { estado: Estado; nota: string | null; created_at: string }[];
}

export type Rol = 'admin' | 'tecnico';

/** Técnico tal como lo devuelve la Edge Function "tecnicos" (solo admins). */
export interface TecnicoAdmin {
  id: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  created_at: string;
  email: string | null;
  ultimo_acceso: string | null;
  soy_yo: boolean;
}

/** Cómo identifica el cliente su equipo: token del QR, o folio + últimos 4 del teléfono. */
export type Identificador = { token: string } | { folio: string; tel4: string };
