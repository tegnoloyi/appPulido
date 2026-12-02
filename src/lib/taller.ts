/**
 * Datos del taller que se muestran al cliente (pie de página de la web y de la ficha).
 * Se configuran en .env (y en EAS / antes de exportar la web); los que estén vacíos no se muestran.
 */
export const TALLER = {
  nombre: 'TecniFix',
  slogan: 'Tu tecnología funcionando de nuevo',
  direccion: process.env.EXPO_PUBLIC_TALLER_DIRECCION?.trim() ?? '',
  horario: process.env.EXPO_PUBLIC_TALLER_HORARIO?.trim() ?? '',
  /** 10 dígitos, sin lada de país */
  telefono: (process.env.EXPO_PUBLIC_TALLER_TELEFONO ?? '').replace(/\D/g, ''),
};

/** "5512345678" → "55 1234 5678" */
export function telefonoBonito(t: string) {
  return t.length === 10 ? `${t.slice(0, 2)} ${t.slice(2, 6)} ${t.slice(6)}` : t;
}
