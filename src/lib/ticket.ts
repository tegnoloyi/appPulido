import { CATEGORIA_LABEL, ESTADO_INFO, TIPO_INFO } from './estados';
import { dinero, fecha } from './format';
import type { EquipoConCliente } from './types';

const esc = (v: string | null | undefined) =>
  (v ?? '—').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** HTML del comprobante de recepción (para imprimir o compartir como PDF). */
export function ticketHTML(e: EquipoConCliente, qrBase64: string) {
  const fila = (k: string, v: string) =>
    `<tr><td class="k">${k}</td><td>${v}</td></tr>`;

  return `<!doctype html>
<html><head><meta charset="utf-8"/>
<style>
  * { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; }
  body { margin: 24px; color: #0F172A; }
  .head { display: flex; justify-content: space-between; align-items: center;
          border-bottom: 3px solid #1747A6; padding-bottom: 12px; }
  .brand { font-size: 26px; font-weight: 800; color: #1747A6; }
  .slogan { color: #64748B; font-size: 12px; }
  .folio { font-size: 22px; font-weight: 800; text-align: right; }
  .qr { text-align: center; margin: 20px 0 8px; }
  .qr img { width: 130px; height: 130px; }
  .hint { text-align: center; color: #64748B; font-size: 11px; margin-bottom: 16px; }
  h3 { margin: 18px 0 6px; font-size: 14px; color: #1747A6; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  td { padding: 5px 4px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
  td.k { width: 38%; color: #64748B; }
  .legal { margin-top: 20px; font-size: 10px; color: #64748B; line-height: 1.4; }
  .firmas { display: flex; gap: 32px; margin-top: 48px; }
  .firma { flex: 1; border-top: 1px solid #0F172A; text-align: center; font-size: 11px; padding-top: 4px; }
</style></head>
<body>
  <div class="head">
    <div><div class="brand">TecniFix</div><div class="slogan">Tu tecnología funcionando de nuevo</div></div>
    <div><div class="folio">${esc(e.folio)}</div><div class="slogan">Recibido: ${fecha(e.created_at)}</div></div>
  </div>

  <div class="qr"><img src="data:image/png;base64,${qrBase64}"/></div>
  <div class="hint">Escanea este código para ver el avance de tu equipo</div>

  <h3>Cliente</h3>
  <table>
    ${fila('Nombre', esc(e.clientes.nombre))}
    ${fila('Teléfono', esc(e.clientes.telefono))}
    ${fila('Tipo de cliente', CATEGORIA_LABEL[e.clientes.categoria])}
  </table>

  <h3>Equipo</h3>
  <table>
    ${fila('Tipo', TIPO_INFO[e.tipo].label)}
    ${fila('Marca / modelo', `${esc(e.marca)} ${esc(e.modelo)}`)}
    ${fila('Serie / IMEI', esc(e.serie))}
    ${fila('Falla reportada', esc(e.falla_reportada))}
    ${fila('Accesorios recibidos', esc(e.accesorios ?? 'Ninguno'))}
    ${fila('Condición física', esc(e.condicion_fisica))}
    ${fila('Estado actual', ESTADO_INFO[e.estado].label)}
    ${fila('Entrega estimada', fecha(e.fecha_estimada))}
    ${fila('Anticipo', dinero(e.anticipo))}
  </table>

  <div class="legal">
    Conserve este comprobante; es necesario para recoger su equipo. El diagnóstico y el
    presupuesto se le notificarán antes de realizar cualquier reparación. Equipos no
    recogidos después de 30 días de notificado el estado "Listo para entrega" podrán
    generar cargos por almacenaje. TecniFix no se hace responsable por la información
    almacenada en el equipo; se recomienda respaldarla.
  </div>

  <div class="firmas">
    <div class="firma">Firma del cliente</div>
    <div class="firma">Recibió (TecniFix)</div>
  </div>
</body></html>`;
}
