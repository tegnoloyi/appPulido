const fechaFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
const fechaHoraFmt = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
const dineroFmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

/** Las fechas tipo "2026-11-30" (sin hora) se interpretan como fecha local, no UTC. */
function parse(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00`) : new Date(v);
}

export const fecha = (v: string | null | undefined) => (v ? fechaFmt.format(parse(v)) : '—');
export const fechaHora = (v: string | null | undefined) => (v ? fechaHoraFmt.format(parse(v)) : '—');
export const dinero = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : dineroFmt.format(Number(v));

export function diasDesde(v: string) {
  return Math.floor((Date.now() - new Date(v).getTime()) / 86_400_000);
}

/** Fecha en que vence la garantía, o null si aún no se entrega. */
export function venceGarantia(entregadoAt: string | null, dias: number) {
  if (!entregadoAt) return null;
  const d = new Date(entregadoAt);
  d.setDate(d.getDate() + dias);
  return d;
}

export const soloDigitos = (v: string) => v.replace(/\D/g, '');

/** "TF-2026-0001" a partir de lo que escriba el usuario ("tf20260001", "tf-2026-1"...). */
export function normalizarFolio(v: string) {
  const limpio = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = limpio.match(/^TF(\d{4})(\d{1,6})$/);
  if (!m) return v.trim().toUpperCase();
  return `TF-${m[1]}-${m[2].padStart(4, '0')}`;
}
