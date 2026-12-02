import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { avisar } from './confirm';
import { ticketHTML } from './ticket';
import type { EquipoConCliente } from './types';

/** Referencia del componente <QRCode getRef={...}/> (react-native-svg). */
export type QrRef = { toDataURL?: (cb: (base64: string) => void) => void } | null;

/** PNG del QR en base64. En web no está disponible y devuelve ''. */
export function qrABase64(ref: QrRef): Promise<string> {
  return new Promise((resolve) => {
    if (!ref?.toDataURL || Platform.OS === 'web') return resolve('');
    ref.toDataURL((b64) => resolve(b64.replace(/\s/g, '')));
  });
}

async function puedeCompartir() {
  if (await Sharing.isAvailableAsync()) return true;
  avisar('No disponible', 'Este dispositivo no permite compartir archivos.');
  return false;
}

/**
 * Comparte la imagen del QR (WhatsApp, correo, guardar en galería…).
 * Devuelve false si no se pudo (p. ej. en web). En Android la promesa se resuelve
 * cuando el técnico regresa a la app después de compartir.
 */
export async function compartirImagenQR(folio: string, ref: QrRef, { silencioso = false } = {}) {
  const b64 = await qrABase64(ref);
  if (!b64) {
    if (!silencioso) avisar('No disponible', 'En la versión web usa "Imprimir comprobante".');
    return false;
  }
  if (!(await Sharing.isAvailableAsync())) {
    if (!silencioso) avisar('No disponible', 'Este dispositivo no permite compartir archivos.');
    return false;
  }
  const archivo = new File(Paths.cache, `QR-${folio}.png`);
  if (archivo.exists) archivo.delete();
  archivo.write(b64, { encoding: 'base64' });
  await Sharing.shareAsync(archivo.uri, { mimeType: 'image/png', dialogTitle: `Envía el QR ${folio} al cliente` });
  return true;
}

/** Genera el comprobante en PDF y lo comparte. */
export async function compartirComprobantePDF(e: EquipoConCliente, ref: QrRef) {
  if (!(await puedeCompartir())) return;
  const html = ticketHTML(e, await qrABase64(ref));
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: `Comprobante ${e.folio}`,
  });
}

/** Manda el comprobante a una impresora (o "Guardar como PDF"). */
export async function imprimirComprobante(e: EquipoConCliente, ref: QrRef) {
  await Print.printAsync({ html: ticketHTML(e, await qrABase64(ref)) });
}
