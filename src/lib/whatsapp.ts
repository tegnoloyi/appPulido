import { AppState, Linking } from 'react-native';
import { avisar } from './confirm';
import { ESTADO_INFO, TIPO_INFO } from './estados';
import { dinero } from './format';
import { urlConsulta } from './qr';
import type { EquipoConCliente } from './types';

const PAIS = process.env.EXPO_PUBLIC_CODIGO_PAIS || '52';

/**
 * Abre el chat del cliente con el mensaje ya escrito.
 * Usa wa.me con el número, así que funciona aunque el cliente NO esté en tus contactos.
 * Devuelve true si se pudo abrir WhatsApp.
 */
export async function abrirWhatsApp(telefono: string, mensaje: string) {
  const url = `https://wa.me/${PAIS}${telefono}?text=${encodeURIComponent(mensaje)}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    avisar('No se pudo abrir WhatsApp', 'Verifica que esté instalado en este teléfono.');
    return false;
  }
}

/**
 * Espera a que el técnico salga de la app (a WhatsApp) y vuelva.
 * Resuelve true al regresar, o false si pasan `maxMs` sin regresar.
 */
export function esperarRegreso(maxMs = 10 * 60 * 1000): Promise<boolean> {
  return new Promise((resolve) => {
    let salio = false;
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') salio = true;
      else if (salio) fin(true);
    });
    const timer = setTimeout(() => fin(false), maxMs);
    function fin(valor: boolean) {
      sub.remove();
      clearTimeout(timer);
      resolve(valor);
    }
  });
}

const primerNombre = (e: EquipoConCliente) => e.clientes.nombre.split(' ')[0];

/** Mensaje al recibir el equipo: folio + link de seguimiento. */
export function mensajeRecepcion(e: EquipoConCliente) {
  return [
    `Hola ${primerNombre(e)}, recibimos tu ${TIPO_INFO[e.tipo].label.toLowerCase()} ${e.marca} ${e.modelo} en *TecniFix*.`,
    ``,
    `Folio: *${e.folio}*`,
    `Consulta el avance aquí: ${urlConsulta(e.token)}`,
    ``,
    `Guarda este mensaje para consultar cuando quieras. También puedes usar tu folio y los últimos 4 dígitos de tu teléfono.`,
  ].join('\n');
}

/** Mensaje para que el cliente apruebe o rechace el presupuesto desde su ficha. */
export function mensajePresupuesto(e: EquipoConCliente) {
  return [
    `Hola ${primerNombre(e)}, ya revisamos tu equipo con folio *${e.folio}*.`,
    ``,
    e.diagnostico ? `*Diagnóstico:* ${e.diagnostico}` : null,
    `*Presupuesto:* ${dinero(e.presupuesto ?? 0)}`,
    ``,
    `Apruébalo o recházalo aquí: ${urlConsulta(e.token)}`,
    `No hacemos ningún trabajo sin tu aprobación.`,
  ]
    .filter((l) => l !== null)
    .join('\n');
}

/** Mensaje de cambio de estado (útil sobre todo para "Listo para entrega"). */
export function mensajeEstado(e: EquipoConCliente) {
  const info = ESTADO_INFO[e.estado];
  return [
    `Hola ${primerNombre(e)}, tu equipo con folio *${e.folio}* ahora está: *${info.label}*.`,
    info.descripcion,
    ``,
    `Detalles: ${urlConsulta(e.token)}`,
  ].join('\n');
}
