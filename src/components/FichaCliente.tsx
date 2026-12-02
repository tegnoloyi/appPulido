import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useFichaPublica, useResponderPresupuesto } from '@/lib/api';
import { confirmar, avisar } from '@/lib/confirm';
import { ESTADO_INFO, TIPO_INFO } from '@/lib/estados';
import { dinero, fecha, venceGarantia } from '@/lib/format';
import { usePantallaAncha } from '@/lib/responsive';
import { mensajeError } from '@/lib/supabase';
import { colors, radius, space } from '@/lib/theme';
import type { FichaPublica, Identificador } from '@/lib/types';
import { BarraEstado, LineaTiempo } from './Estado';
import { PieTaller } from './Web';
import { Aviso, Button, Card, Empty, InfoRow, Loading, Screen, SectionTitle } from './ui';

/** Ficha visual que ve el cliente (por QR o por folio + teléfono). */
export function FichaCliente({ id }: { id: Identificador }) {
  const { data, isLoading, error, refetch, isRefetching } = useFichaPublica(id);
  const ancha = usePantallaAncha();

  if (isLoading) return <Loading texto="Buscando tu equipo…" />;

  if (error) {
    return (
      <Empty icon="cloud-offline-outline" titulo="No pudimos consultar" texto={mensajeError(error)}>
        <Button title="Reintentar" icon="refresh" onPress={() => refetch()} />
      </Empty>
    );
  }

  if (!data) {
    return (
      <Empty
        icon="search-outline"
        titulo="No encontramos ese equipo"
        texto="Revisa que el folio y los últimos 4 dígitos de tu teléfono sean correctos."
      >
        <Button title="Intentar de nuevo" icon="arrow-back" onPress={() => router.back()} />
      </Empty>
    );
  }

  const info = ESTADO_INFO[data.estado];

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch} maxWidth={ancha ? 1120 : 760}>
      {/* Encabezado de estado */}
      <View style={[styles.hero, ancha && styles.heroAncho, { backgroundColor: info.bg }]}>
        <View style={ancha ? styles.heroArribaAncho : { gap: space.lg }}>
          <View style={{ flex: 1, gap: space.md }}>
            <Text style={[styles.saludo, ancha && { fontSize: 17 }]}>Hola, {data.cliente_nombre} 👋</Text>
            <View style={styles.heroFila}>
              <Ionicons name={info.icon} size={ancha ? 56 : 40} color={info.color} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.estadoTitulo, ancha && { fontSize: 34 }, { color: info.color }]}>
                  {info.label}
                </Text>
                <Text style={[styles.estadoTexto, ancha && { fontSize: 16 }]}>{info.descripcion}</Text>
              </View>
            </View>
          </View>
          {/* En computadora: resumen del equipo a la derecha del estado */}
          {ancha && (
            <View style={styles.resumen}>
              <Text style={styles.resumenFolio}>{data.folio}</Text>
              <Text style={styles.resumenEquipo}>
                {TIPO_INFO[data.tipo].label} {data.marca} {data.modelo}
              </Text>
              {data.estado !== 'entregado' && data.fecha_estimada && (
                <Text style={styles.resumenDato}>Entrega estimada: {fecha(data.fecha_estimada)}</Text>
              )}
            </View>
          )}
        </View>
        <BarraEstado estado={data.estado} etiquetas grande={ancha} />
      </View>

      <Columnas ancha={ancha}>
        <View style={styles.columna}>
          <Presupuesto ficha={data} id={id} />

          <Card>
            <SectionTitle icon={TIPO_INFO[data.tipo].icon}>Tu equipo</SectionTitle>
            <InfoRow label="Folio" value={data.folio} />
            <InfoRow label="Equipo" value={`${TIPO_INFO[data.tipo].label} ${data.marca} ${data.modelo}`} />
            <InfoRow label="Falla reportada" value={data.falla_reportada} />
            {data.accesorios && <InfoRow label="Accesorios" value={data.accesorios} />}
            <InfoRow label="Recibido" value={fecha(data.created_at)} />
            {data.estado !== 'entregado' && data.fecha_estimada && (
              <InfoRow label="Entrega estimada" value={fecha(data.fecha_estimada)} />
            )}
          </Card>

          {data.diagnostico && (
            <Card>
              <SectionTitle icon="search-outline">Diagnóstico</SectionTitle>
              <Text style={styles.parrafo}>{data.diagnostico}</Text>
            </Card>
          )}

          {data.servicio_realizado && (
            <Card>
              <SectionTitle icon="construct-outline">Trabajo realizado</SectionTitle>
              <Text style={styles.parrafo}>{data.servicio_realizado}</Text>
              {(data.costo_final !== null || data.presupuesto !== null) && (
                <>
                  <InfoRow label="Total" value={dinero(data.costo_final ?? data.presupuesto)} />
                  {data.anticipo > 0 && <InfoRow label="Anticipo" value={dinero(data.anticipo)} />}
                  {data.anticipo > 0 && (
                    <InfoRow
                      label="Por pagar"
                      value={dinero(
                        Math.max(0, Number(data.costo_final ?? data.presupuesto ?? 0) - Number(data.anticipo)),
                      )}
                    />
                  )}
                </>
              )}
            </Card>
          )}
        </View>

        <View style={styles.columna}>
          {data.recomendaciones && (
            <Card style={{ backgroundColor: '#F0FDFA' }}>
              <SectionTitle icon="leaf-outline">Recomendaciones de cuidado</SectionTitle>
              <Text style={styles.parrafo}>{data.recomendaciones}</Text>
            </Card>
          )}

          <Garantia ficha={data} />

          <Card>
            <SectionTitle icon="time-outline">Historial</SectionTitle>
            <LineaTiempo items={data.historial} />
          </Card>
        </View>
      </Columnas>

      <Text style={styles.pie}>
        {Platform.OS === 'web'
          ? 'Esta página se actualiza sola cada 30 s'
          : 'Desliza hacia abajo para actualizar · Se actualiza solo cada 30 s'}
      </Text>
      <PieTaller />
    </Screen>
  );
}

function Presupuesto({ ficha, id }: { ficha: FichaPublica; id: Identificador }) {
  const responder = useResponderPresupuesto(id);
  if (ficha.presupuesto === null) return null;

  const puedeResponder =
    ficha.presupuesto_aprobado === null && (ficha.estado === 'recibido' || ficha.estado === 'en_diagnostico');

  async function enviar(aprobado: boolean) {
    const ok = await confirmar(
      aprobado ? 'Aprobar presupuesto' : 'Rechazar presupuesto',
      aprobado
        ? `Autorizas la reparación por ${dinero(ficha.presupuesto)}.`
        : 'No se hará la reparación. Podrás recoger tu equipo.',
      aprobado ? 'Sí, aprobar' : 'Sí, rechazar',
      { tono: aprobado ? 'exito' : 'peligro', textoCancelar: 'Volver' },
    );
    if (!ok) return;
    try {
      await responder.mutateAsync(aprobado);
      avisar('¡Listo!', 'Le avisamos al técnico de tu respuesta.', 'exito');
    } catch (e) {
      avisar('No se pudo enviar', mensajeError(e));
    }
  }

  return (
    <Card style={puedeResponder ? { borderWidth: 2, borderColor: colors.warning } : undefined}>
      <SectionTitle icon="cash-outline">Presupuesto</SectionTitle>
      <Text style={styles.monto}>{dinero(ficha.presupuesto)}</Text>
      {ficha.presupuesto_aprobado === true && <EstadoChip ok texto="Aprobado por ti" />}
      {ficha.presupuesto_aprobado === false && <EstadoChip texto="Rechazado por ti" />}
      {puedeResponder && (
        <>
          <Aviso tipo="warning">El técnico necesita tu autorización para continuar.</Aviso>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button
              title="Rechazar"
              variant="danger"
              style={{ flex: 1 }}
              disabled={responder.isPending}
              onPress={() => enviar(false)}
            />
            <Button
              title="Aprobar"
              variant="success"
              icon="checkmark"
              style={{ flex: 1.4 }}
              loading={responder.isPending}
              onPress={() => enviar(true)}
            />
          </View>
        </>
      )}
    </Card>
  );
}

/** En computadora: dos columnas lado a lado; en el celular, una debajo de otra. */
function Columnas({ ancha, children }: { ancha: boolean; children: ReactNode }) {
  return <View style={ancha ? styles.columnas : { gap: space.lg }}>{children}</View>;
}

function EstadoChip({ ok, texto }: { ok?: boolean; texto: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: ok ? colors.successSoft : colors.dangerSoft }]}>
      <Ionicons name={ok ? 'checkmark-circle' : 'close-circle'} size={16} color={ok ? colors.success : colors.danger} />
      <Text style={{ color: ok ? colors.success : colors.danger, fontWeight: '700' }}>{texto}</Text>
    </View>
  );
}

function Garantia({ ficha }: { ficha: FichaPublica }) {
  const [ahora] = useState(Date.now); // se toma una vez al montar (render puro)
  const vence = venceGarantia(ficha.entregado_at, ficha.garantia_dias);
  if (!vence || ficha.garantia_dias === 0) return null;
  const vigente = vence.getTime() > ahora;
  return (
    <Aviso tipo={vigente ? 'ok' : 'info'}>
      {vigente
        ? `Garantía vigente hasta el ${fecha(vence.toISOString())} (${ficha.garantia_dias} días).`
        : `La garantía venció el ${fecha(vence.toISOString())}.`}
    </Aviso>
  );
}

const styles = StyleSheet.create({
  columnas: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  columna: { flex: 1, gap: space.lg, minWidth: 0 },
  heroAncho: { padding: space.xxl, gap: space.xl },
  heroArribaAncho: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  resumen: {
    minWidth: 260,
    padding: space.lg,
    gap: 4,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  resumenFolio: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: 0.3 },
  resumenEquipo: { fontSize: 15, fontWeight: '600', color: colors.text },
  resumenDato: { fontSize: 13, color: colors.textMuted },
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.lg },
  saludo: { fontSize: 15, color: colors.text, fontWeight: '600' },
  heroFila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  estadoTitulo: { fontSize: 24, fontWeight: '800' },
  estadoTexto: { fontSize: 14, color: colors.text, marginTop: 2 },
  parrafo: { fontSize: 15, color: colors.text, lineHeight: 22 },
  monto: { fontSize: 28, fontWeight: '800', color: colors.text },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pie: { textAlign: 'center', color: colors.textMuted, fontSize: 12 },
});
