import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BarraEstado, EstadoBadge, LineaTiempo } from '@/components/Estado';
import { FotosEquipo } from '@/components/FotosEquipo';
import { Aviso, Button, Card, Chips, Empty, Field, InfoRow, Loading, Screen, SectionTitle } from '@/components/ui';
import {
  useActualizarEquipo,
  useCambiarEstado,
  useEquipo,
  useHistorial,
  useRegistrarRespuesta,
  type CamposEditables,
  type MedioRespuesta,
} from '@/lib/api';
import { avisar, confirmar } from '@/lib/confirm';
import {
  anteriorEstado,
  aprobacionVencida,
  CATEGORIA_LABEL,
  ESTADO_INFO,
  esperaAprobacion,
  horasSinRespuesta,
  siguienteEstado,
  textoEspera,
  TIPO_INFO,
} from '@/lib/estados';
import { dinero, fecha } from '@/lib/format';
import { mensajeError } from '@/lib/supabase';
import { colors, radius, space } from '@/lib/theme';
import type { EquipoConCliente, Estado } from '@/lib/types';
import { abrirWhatsApp, mensajeEstado, mensajePresupuesto } from '@/lib/whatsapp';

export default function GestionEquipo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: e, isLoading, error, refetch, isRefetching } = useEquipo(id);
  const historial = useHistorial(id);

  if (isLoading) return <Loading />;
  if (error || !e) return <Empty titulo="No se encontró el equipo" texto={mensajeError(error)} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        refreshing={isRefetching}
        onRefresh={() => {
          refetch();
          historial.refetch();
        }}
      >
        <Encabezado e={e} />
        <CambioEstado e={e} />
        <Diagnostico key={`d-${e.id}`} e={e} />
        <Servicio key={`s-${e.id}`} e={e} />
        <Recepcion e={e} />
        <FotosEquipo equipoId={e.id} />
        <Card>
          <SectionTitle icon="time-outline">Historial</SectionTitle>
          {historial.data ? (
            <LineaTiempo items={historial.data.map((h) => ({ ...h, autor: h.tecnicos?.nombre }))} />
          ) : (
            <Loading />
          )}
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Encabezado({ e }: { e: EquipoConCliente }) {
  return (
    <Card style={{ backgroundColor: ESTADO_INFO[e.estado].bg }}>
      <View style={styles.fila}>
        <Text style={styles.folio}>{e.folio}</Text>
        <EstadoBadge estado={e.estado} grande />
      </View>
      <BarraEstado estado={e.estado} />
      <Text style={styles.equipo}>
        {TIPO_INFO[e.tipo].label} {e.marca} {e.modelo}
      </Text>
      <Text style={styles.cliente}>
        {e.clientes.nombre} · {e.clientes.telefono} · {CATEGORIA_LABEL[e.clientes.categoria]}
      </Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button
          title="WhatsApp"
          icon="logo-whatsapp"
          variant="whatsapp"
          style={{ flex: 1 }}
          onPress={() => abrirWhatsApp(e.clientes.telefono, mensajeEstado(e))}
        />
        <Button
          title="QR"
          icon="qr-code-outline"
          variant="ghost"
          style={{ flex: 1, backgroundColor: colors.white }}
          onPress={() => router.push({ pathname: '/tecnico/comprobante/[id]', params: { id: e.id } })}
        />
      </View>
    </Card>
  );
}

function CambioEstado({ e }: { e: EquipoConCliente }) {
  const cambiar = useCambiarEstado(e.id);
  const [nota, setNota] = useState('');
  const sig = siguienteEstado(e.estado);
  const ant = anteriorEstado(e.estado);

  // Requisitos (la base de datos también los valida)
  const faltante =
    sig === 'en_mantenimiento' && !e.diagnostico?.trim()
      ? 'Guarda el diagnóstico para pasar a mantenimiento.'
      : sig === 'listo_entrega' && !e.servicio_realizado?.trim()
        ? 'Guarda el servicio realizado para marcarlo listo.'
        : null;

  async function mover(estado: Estado, regreso: boolean) {
    if (regreso && !nota.trim()) {
      return avisar('Falta el motivo', 'Escribe en la nota por qué regresas el estado.');
    }
    if (estado === 'en_mantenimiento' && e.presupuesto !== null && e.presupuesto_aprobado !== true) {
      const seguir = await confirmar(
        'Presupuesto sin aprobar',
        e.presupuesto_aprobado === false
          ? 'El cliente RECHAZÓ el presupuesto. ¿Seguro que quieres continuar?'
          : 'El cliente aún no aprueba el presupuesto. ¿Continuar de todos modos?',
        'Continuar',
        { tono: e.presupuesto_aprobado === false ? 'peligro' : 'advertencia' },
      );
      if (!seguir) return;
    }
    if (estado === 'entregado') {
      const ok = await confirmar(
        'Confirmar entrega',
        `Se cerrará el folio ${e.folio}. Total: ${dinero(e.costo_final ?? e.presupuesto ?? 0)}. Ya no se podrá cambiar el estado.`,
        'Entregar',
        { tono: 'exito' },
      );
      if (!ok) return;
    }
    try {
      await cambiar.mutateAsync({ estado, nota });
      setNota('');
      if (estado === 'listo_entrega') {
        const avisarCliente = await confirmar(
          '¡Listo para entrega!',
          '¿Quieres avisarle al cliente por WhatsApp?',
          'Avisar',
          { tono: 'exito' },
        );
        if (avisarCliente) abrirWhatsApp(e.clientes.telefono, mensajeEstado({ ...e, estado }));
      }
    } catch (err) {
      avisar('No se pudo cambiar el estado', mensajeError(err));
    }
  }

  if (!sig) {
    return (
      <Aviso tipo="ok">
        Entregado el {fecha(e.entregado_at)}. Garantía de {e.garantia_dias} días.
      </Aviso>
    );
  }

  return (
    <Card>
      <SectionTitle icon="git-commit-outline">Estado del servicio</SectionTitle>
      {faltante && <Aviso tipo="warning">{faltante}</Aviso>}
      <Field
        label="Nota para el historial (opcional; obligatoria si regresas)"
        placeholder="Ej. Se pidió la pieza al proveedor"
        value={nota}
        onChangeText={setNota}
      />
      <Button
        title={`Avanzar a: ${ESTADO_INFO[sig].label}`}
        icon={ESTADO_INFO[sig].icon}
        disabled={!!faltante}
        loading={cambiar.isPending}
        onPress={() => mover(sig, false)}
        style={{ backgroundColor: ESTADO_INFO[sig].color, borderColor: ESTADO_INFO[sig].color }}
      />
      {ant && (
        <Button
          title={`Regresar a: ${ESTADO_INFO[ant].label}`}
          icon="arrow-undo-outline"
          variant="ghost"
          disabled={cambiar.isPending}
          onPress={() => mover(ant, true)}
        />
      )}
    </Card>
  );
}

const aNumero = (v: string) => (v.trim() === '' ? null : Number(v));
const aTexto = (v: number | null) => (v === null || v === undefined ? '' : String(v));
const montoValido = (v: string) => v.trim() === '' || /^\d+(\.\d{1,2})?$/.test(v.trim());

function Diagnostico({ e }: { e: EquipoConCliente }) {
  const actualizar = useActualizarEquipo(e.id);
  const [diagnostico, setDiagnostico] = useState(e.diagnostico ?? '');
  const [presupuesto, setPresupuesto] = useState(aTexto(e.presupuesto));

  const cambios: CamposEditables = {};
  if (diagnostico.trim() !== (e.diagnostico ?? '')) cambios.diagnostico = diagnostico.trim() || null;
  if (montoValido(presupuesto) && aNumero(presupuesto) !== (e.presupuesto === null ? null : Number(e.presupuesto)))
    cambios.presupuesto = aNumero(presupuesto);
  const hayCambios = Object.keys(cambios).length > 0;

  const pedirAprobacion = (datos: EquipoConCliente) =>
    abrirWhatsApp(datos.clientes.telefono, mensajePresupuesto(datos));

  async function guardar() {
    try {
      await actualizar.mutateAsync(cambios);
    } catch (err) {
      return avisar('No se pudo guardar', mensajeError(err));
    }
    // Presupuesto nuevo o cambiado: ofrecer mandárselo al cliente para que lo apruebe
    if (cambios.presupuesto !== undefined && cambios.presupuesto !== null) {
      const enviar = await confirmar(
        'Presupuesto guardado',
        '¿Mandarle al cliente el diagnóstico y el presupuesto por WhatsApp para que lo apruebe?',
        'Enviar',
      );
      if (enviar) {
        await pedirAprobacion({
          ...e,
          diagnostico: cambios.diagnostico !== undefined ? cambios.diagnostico : e.diagnostico,
          presupuesto: cambios.presupuesto,
        });
      }
    }
  }

  return (
    <Card>
      <SectionTitle icon="search-outline">Diagnóstico y presupuesto</SectionTitle>
      <Field
        label="Diagnóstico técnico"
        placeholder="Ej. Ventilador obstruido y pasta térmica seca; temperatura 95 °C en reposo."
        multiline
        value={diagnostico}
        onChangeText={setDiagnostico}
      />
      <Field
        label="Presupuesto (MXN)"
        placeholder="0.00"
        keyboardType="decimal-pad"
        value={presupuesto}
        onChangeText={setPresupuesto}
        error={montoValido(presupuesto) ? undefined : 'Cantidad no válida'}
        hint="El cliente lo verá en su ficha y podrá aprobarlo. Si lo cambias, se le vuelve a pedir aprobación."
      />
      {e.presupuesto !== null && (
        <Aviso
          tipo={
            e.presupuesto_aprobado === true
              ? 'ok'
              : e.presupuesto_aprobado === false || aprobacionVencida(e)
                ? 'error'
                : 'warning'
          }
        >
          {e.presupuesto_aprobado === true
            ? `Aprobado por el cliente (${fecha(e.presupuesto_respondido_at)}).`
            : e.presupuesto_aprobado === false
              ? `Rechazado por el cliente (${fecha(e.presupuesto_respondido_at)}).`
              : aprobacionVencida(e)
                ? `Sin respuesta del cliente desde ${textoEspera(horasSinRespuesta(e))}. Reenvíale el mensaje o llámale.`
                : `Esperando aprobación del cliente (presupuesto ${textoEspera(horasSinRespuesta(e))}).`}
        </Aviso>
      )}
      {esperaAprobacion(e) && !hayCambios && <RespuestaCliente e={e} onWhatsApp={() => void pedirAprobacion(e)} />}
      <Button title="Guardar diagnóstico" icon="save-outline" disabled={!hayCambios} loading={actualizar.isPending} onPress={guardar} />
    </Card>
  );
}

/** Presupuesto pendiente: reenviar, llamar, o registrar lo que el cliente respondió fuera de la app. */
function RespuestaCliente({ e, onWhatsApp }: { e: EquipoConCliente; onWhatsApp: () => void }) {
  const registrar = useRegistrarRespuesta(e.id);
  const [medio, setMedio] = useState<MedioRespuesta>('telefono');
  // Plegado: no está a la vista todo el tiempo, pero se abre en cuanto el cliente responda
  const [abierto, setAbierto] = useState(false);
  const textoMedio = medio === 'telefono' ? 'por teléfono' : 'en persona';

  async function responder(aprobado: boolean) {
    const ok = await confirmar(
      aprobado ? 'Registrar aprobación' : 'Registrar rechazo',
      `¿El cliente ${aprobado ? 'APROBÓ' : 'RECHAZÓ'} el presupuesto de ${dinero(e.presupuesto ?? 0)} ${textoMedio}? Quedará en el historial con tu nombre.`,
      aprobado ? 'Sí, aprobó' : 'Sí, rechazó',
      { tono: aprobado ? 'exito' : 'peligro' },
    );
    if (!ok) return;
    try {
      await registrar.mutateAsync({ aprobado, medio });
    } catch (err) {
      avisar('No se pudo registrar', mensajeError(err));
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Reenviar" icon="logo-whatsapp" variant="whatsapp" style={{ flex: 1 }} onPress={onWhatsApp} />
        <Button
          title="Llamar"
          icon="call-outline"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => void Linking.openURL(`tel:${e.clientes.telefono}`)}
        />
      </View>
      <Pressable
        onPress={() => setAbierto((v) => !v)}
        style={styles.desplegable}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
      >
        <Ionicons name="create-outline" size={18} color={colors.primary} />
        <Text style={styles.desplegableTexto}>¿Te respondió por teléfono o en persona?</Text>
        <Ionicons name={abierto ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
      </Pressable>
      {abierto && (
        <View style={styles.registro}>
          <Chips
            label="¿Cómo te respondió?"
            options={[
              { value: 'telefono', label: 'Por teléfono', icon: 'call-outline' },
              { value: 'en_persona', label: 'En persona', icon: 'storefront-outline' },
            ]}
            value={medio}
            onChange={(v) => setMedio(v as MedioRespuesta)}
          />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button
              title="Aprobó"
              icon="checkmark-circle-outline"
              variant="success"
              style={{ flex: 1 }}
              disabled={registrar.isPending}
              onPress={() => void responder(true)}
            />
            <Button
              title="Rechazó"
              icon="close-circle-outline"
              variant="danger"
              style={{ flex: 1 }}
              disabled={registrar.isPending}
              onPress={() => void responder(false)}
            />
          </View>
        </View>
      )}
    </View>
  );
}

function Servicio({ e }: { e: EquipoConCliente }) {
  const actualizar = useActualizarEquipo(e.id);
  const [servicio, setServicio] = useState(e.servicio_realizado ?? '');
  const [recomendaciones, setRecomendaciones] = useState(e.recomendaciones ?? '');
  const [costo, setCosto] = useState(aTexto(e.costo_final));
  const [garantia, setGarantia] = useState(String(e.garantia_dias));

  const cambios: CamposEditables = {};
  if (servicio.trim() !== (e.servicio_realizado ?? '')) cambios.servicio_realizado = servicio.trim() || null;
  if (recomendaciones.trim() !== (e.recomendaciones ?? '')) cambios.recomendaciones = recomendaciones.trim() || null;
  if (montoValido(costo) && aNumero(costo) !== (e.costo_final === null ? null : Number(e.costo_final)))
    cambios.costo_final = aNumero(costo);
  if (Number(garantia) !== e.garantia_dias) cambios.garantia_dias = Number(garantia);
  const hayCambios = Object.keys(cambios).length > 0;

  async function guardar() {
    try {
      await actualizar.mutateAsync(cambios);
    } catch (err) {
      avisar('No se pudo guardar', mensajeError(err));
    }
  }

  return (
    <Card>
      <SectionTitle icon="construct-outline">Servicio realizado</SectionTitle>
      <Field
        label="Trabajo realizado"
        placeholder="Ej. Limpieza interna y cambio de pasta térmica."
        multiline
        value={servicio}
        onChangeText={setServicio}
      />
      <Field
        label="Recomendaciones para el cliente"
        placeholder="Ej. Realizar mantenimiento cada 6 meses; usar sobre superficie dura."
        multiline
        value={recomendaciones}
        onChangeText={setRecomendaciones}
      />
      <Field
        label="Costo final (MXN)"
        placeholder={e.presupuesto !== null ? `Presupuesto: ${e.presupuesto}` : '0.00'}
        keyboardType="decimal-pad"
        value={costo}
        onChangeText={setCosto}
        error={montoValido(costo) ? undefined : 'Cantidad no válida'}
        hint="Si lo dejas vacío, al entregar se usa el presupuesto."
      />
      <Chips
        label="Garantía"
        options={['0', '15', '30', '60', '90'].map((d) => ({ value: d, label: d === '0' ? 'Sin garantía' : `${d} días` }))}
        value={garantia}
        onChange={setGarantia}
      />
      <Button title="Guardar servicio" icon="save-outline" disabled={!hayCambios} loading={actualizar.isPending} onPress={guardar} />
    </Card>
  );
}

function Recepcion({ e }: { e: EquipoConCliente }) {
  return (
    <Card>
      <SectionTitle icon="clipboard-outline">Datos de recepción</SectionTitle>
      <InfoRow label="Falla reportada" value={e.falla_reportada} />
      <InfoRow label="Serie / IMEI" value={e.serie} />
      <InfoRow label="Accesorios" value={e.accesorios ?? 'Ninguno'} />
      <InfoRow label="Condición física" value={e.condicion_fisica} />
      <InfoRow label="Recibido" value={fecha(e.created_at)} />
      <InfoRow label="Entrega estimada" value={fecha(e.fecha_estimada)} />
      <InfoRow label="Anticipo" value={dinero(e.anticipo)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  folio: { fontSize: 22, fontWeight: '800', color: colors.text },
  equipo: { fontSize: 16, fontWeight: '700', color: colors.text },
  cliente: { fontSize: 14, color: colors.textMuted },
  desplegable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
  },
  desplegableTexto: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.primary },
  registro: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
});
