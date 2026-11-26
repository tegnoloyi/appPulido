import { Linking } from 'react-native';
import { ESTADO_INFO, TIPO_INFO } from './estados';
import { urlConsulta } from './qr';
import type { EquipoConCliente } from './types';
import { avisar } from './confirm';

const PAIS = process.env.EXPO_PUBLIC_CODIGO_PAIS || '52';

export async function abrirWhatsApp(telefono: string, mensaje: string) {
  const url = `https://wa.me/${PAIS}${telefono}?text=${encodeURIComponent(mensaje)}`;
  try {
    await Linking.openURL(url);
  } catch {
    avisar('No se pudo abrir WhatsApp', 'Verifica que esté instalado en este teléfono.');
  }
}

/** Mensaje al recibir el equipo: folio + link de seguimiento. */
export function mensajeRecepcion(e: EquipoConCliente) {
  const nombre = e.clientes.nombre.split(' ')[0];
  return [
    `Hola ${nombre}, recibimos tu ${TIPO_INFO[e.tipo].label.toLowerCase()} ${e.marca} ${e.modelo} en *TecniFix*.`,
    ``,
    `Folio: *${e.folio}*`,
    `Consulta el avance aquí: ${urlConsulta(e.token)}`,
    ``,
    `También puedes escribir tu folio en la app junto con los últimos 4 dígitos de tu teléfono.`,
  ].join('\n');
}

/** Mensaje de cambio de estado (útil sobre todo para "Listo para entrega"). */
export function mensajeEstado(e: EquipoConCliente) {
  const nombre = e.clientes.nombre.split(' ')[0];
  const info = ESTADO_INFO[e.estado];
  return [
    `Hola ${nombre}, tu equipo con folio *${e.folio}* ahora está: *${info.label}*.`,
    info.descripcion,
    ``,
    `Detalles: ${urlConsulta(e.token)}`,
  ].join('\n');
}
