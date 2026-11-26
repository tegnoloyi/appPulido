import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useFichaPublica, useResponderPresupuesto } from '@/lib/api';
import { confirmar, avisar } from '@/lib/confirm';
import { ESTADO_INFO, TIPO_INFO } from '@/lib/estados';
import { dinero, fecha, venceGarantia } from '@/lib/format';
import { mensajeError } from '@/lib/supabase';
import { colors, radius, space } from '@/lib/theme';
import type { FichaPublica, Identificador } from '@/lib/types';
import { BarraEstado, LineaTiempo } from './Estado';
import { Aviso, Button, Card, Empty, InfoRow, Loading, Screen, SectionTitle } from './ui';

/** Ficha visual que ve el cliente (por QR o por folio + teléfono). */
export function FichaCliente({ id }: { id: Identificador }) {
  const { data, isLoading, error, refetch, isRefetching } = useFichaPublica(id);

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
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      {/* Encabezado de estado */}
      <View style={[styles.hero, { backgroundColor: info.bg }]}>
        <Text style={styles.saludo}>Hola, {data.cliente_nombre} 👋</Text>
        <View style={styles.heroFila}>
          <Ionicons name={info.icon} size={40} color={info.color} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.estadoTitulo, { color: info.color }]}>{info.label}</Text>
            <Text style={styles.estadoTexto}>{info.descripcion}</Text>
          </View>
        </View>
        <BarraEstado estado={data.estado} />
      </View>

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

      <Text style={styles.pie}>Desliza hacia abajo para actualizar · Se actualiza solo cada 30 s</Text>
    </Screen>
  );
}

function Presupuesto({ ficha, id }: { ficha: FichaPublica; id: Identificador }) {
  const responder = useResponderPresupuesto(id);
  if (ficha.presupuesto === null) return null;

  const puedeResponder =
    ficha.presupuesto_aprobado === null &&
    (ficha.estado === 'recibido' || ficha.estado === 'en_diagnostico');

  async function enviar(aprobado: boolean) {
    const ok = await confirmar(
      aprobado ? 'Aprobar presupuesto' : 'Rechazar presupuesto',
      aprobado
        ? `Autorizas la reparación por ${dinero(ficha.presupuesto)}.`
        : 'No se hará la reparación. Podrás recoger tu equipo.',
      aprobado ? 'Aprobar' : 'Rechazar',
    );
    if (!ok) return;
    try {
      await responder.mutateAsync(aprobado);
      avisar('¡Listo!', 'Le avisamos al técnico de tu respuesta.');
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

function EstadoChip({ ok, texto }: { ok?: boolean; texto: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: ok ? colors.successSoft : colors.dangerSoft }]}>
      <Ionicons
        name={ok ? 'checkmark-circle' : 'close-circle'}
        size={16}
        color={ok ? colors.success : colors.danger}
      />
      <Text style={{ color: ok ? colors.success : colors.danger, fontWeight: '700' }}>{texto}</Text>
    </View>
  );
}

function Garantia({ ficha }: { ficha: FichaPublica }) {
  const vence = venceGarantia(ficha.entregado_at, ficha.garantia_dias);
  if (!vence || ficha.garantia_dias === 0) return null;
  const vigente = vence.getTime() > Date.now();
  return (
    <Aviso tipo={vigente ? 'ok' : 'info'}>
      {vigente
        ? `Garantía vigente hasta el ${fecha(vence.toISOString())} (${ficha.garantia_dias} días).`
        : `La garantía venció el ${fecha(vence.toISOString())}.`}
    </Aviso>
  );
}

const styles = StyleSheet.create({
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
