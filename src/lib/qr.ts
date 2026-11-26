const APP_URL = (process.env.EXPO_PUBLIC_APP_URL ?? '').replace(/\/+$/, '');

/**
 * Lo que va dentro del QR.
 * - Con EXPO_PUBLIC_APP_URL: un link https que abre la ficha web sin instalar nada.
 * - Sin él: el esquema de la app (tecnifix://c/<token>).
 * Nunca lleva el folio solo: el token aleatorio evita que alguien adivine fichas ajenas.
 */
export function urlConsulta(token: string) {
  return APP_URL ? `${APP_URL}/c/${token}` : `tecnifix://c/${token}`;
}

export type ResultadoQR = { token: string } | { folio: string } | null;

/** Interpreta el texto escaneado: link con /c/<token>, token suelto o folio impreso. */
export function interpretarQR(data: string): ResultadoQR {
  const texto = data.trim();
  const porLink = texto.match(/\/c\/([a-zA-Z0-9]{6,40})/);
  if (porLink) return { token: porLink[1] };
  const folio = texto.toUpperCase().match(/TF-\d{4}-\d{1,6}/);
  if (folio) return { folio: folio[0] };
  if (/^[a-f0-9]{12}$/i.test(texto)) return { token: texto.toLowerCase() };
  return null;
}
