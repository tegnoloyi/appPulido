import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EstadoBadge } from '@/components/Estado';
import { Button, Empty, Loading } from '@/components/ui';
import { Avatar } from '@/components/Avatar';
import { useEquipos, useMiFoto } from '@/lib/api';
import {
  aprobacionVencida,
  DIAS_ALERTA,
  ESTADO_INFO,
  esperaAprobacion,
  horasSinRespuesta,
  textoEspera,
  TIPO_INFO,
} from '@/lib/estados';
import { diasDesde } from '@/lib/format';
import { mensajeError } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { columna, usePantallaAncha } from '@/lib/responsive';
import { colors, radius, shadow, space } from '@/lib/theme';
import { ESTADOS, type EquipoConCliente, type Estado } from '@/lib/types';
import { abrirWhatsApp, mensajePresupuesto } from '@/lib/whatsapp';

type Filtro = 'activos' | Estado | 'atorados' | 'aprobacion' | 'todos';

const esActivo = (e: EquipoConCliente) => e.estado !== 'entregado';
const estaAtorado = (e: EquipoConCliente) =>
  e.estado !== 'entregado' && e.estado !== 'listo_entrega' && diasDesde(e.updated_at) >= DIAS_ALERTA;

export default function ListaEquipos() {
  const { data, isLoading, error, refetch, isRefetching } = useEquipos();
  const { session, tecnicoNombre } = useAuth();
  const ancha = usePantallaAncha();
  const { data: fotoUrl } = useMiFoto(session?.user.id);
  const [filtro, setFiltro] = useState<Filtro>('activos');
  const [busqueda, setBusqueda] = useState('');

  const conteos = useMemo(() => {
    const lista = data ?? [];
    const c: Record<string, number> = {
      activos: lista.filter(esActivo).length,
      atorados: lista.filter(estaAtorado).length,
      aprobacion: lista.filter(esperaAprobacion).length,
      vencidas: lista.filter(aprobacionVencida).length,
      todos: lista.length,
    };
    ESTADOS.forEach((e) => (c[e] = lista.filter((x) => x.estado === e).length));
    return c;
  }, [data]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (data ?? [])
      .filter((e) =>
        filtro === 'todos'
          ? true
          : filtro === 'activos'
            ? esActivo(e)
            : filtro === 'atorados'
              ? estaAtorado(e)
              : filtro === 'aprobacion'
                ? esperaAprobacion(e)
                : e.estado === filtro,
      )
      .filter(
        (e) =>
          !q ||
          e.folio.toLowerCase().includes(q) ||
          e.clientes.nombre.toLowerCase().includes(q) ||
          e.clientes.telefono.includes(q) ||
          `${e.marca} ${e.modelo}`.toLowerCase().includes(q),
      );
  }, [data, filtro, busqueda]);

  const filtros: { value: Filtro; label: string; color?: string }[] = [
    { value: 'activos', label: 'Activos' },
    ...(conteos.aprobacion
      ? [
          {
            value: 'aprobacion' as const,
            label: conteos.vencidas ? '⏰ Esperando aprobación' : 'Esperando aprobación',
            color: conteos.vencidas ? colors.danger : colors.warning,
          },
        ]
      : []),
    ...(conteos.atorados ? [{ value: 'atorados' as const, label: '⚠ Sin movimiento', color: colors.danger }] : []),
    ...ESTADOS.map((e) => ({ value: e, label: ESTADO_INFO[e].label, color: ESTADO_INFO[e].color })),
    { value: 'todos', label: 'Todos' },
  ];

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: space.lg }}>
              <Pressable onPress={() => router.push('/tecnico/escanear')} hitSlop={10} accessibilityLabel="Escanear">
                <Ionicons name="scan" size={24} color={colors.primary} />
              </Pressable>
              <Pressable onPress={() => router.push('/tecnico/ajustes')} hitSlop={10} accessibilityLabel="Mi cuenta">
                <Avatar nombre={tecnicoNombre} url={fotoUrl} size={32} />
              </Pressable>
            </View>
          ),
        }}
      />

      <View style={styles.buscador}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.buscadorInput}
          placeholder="Folio, cliente, teléfono o modelo"
          placeholderTextColor={colors.textMuted}
          value={busqueda}
          onChangeText={setBusqueda}
          autoCorrect={false}
        />
        {!!busqueda && (
          <Pressable onPress={() => setBusqueda('')} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <FlatList
        horizontal
        data={filtros}
        keyExtractor={(f) => f.value}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtros}
        style={{ flexGrow: 0 }}
        renderItem={({ item }) => {
          const activo = filtro === item.value;
          return (
            <Pressable
              onPress={() => setFiltro(item.value)}
              style={[
                styles.filtro,
                activo && { backgroundColor: item.color ?? colors.primary, borderColor: item.color ?? colors.primary },
              ]}
            >
              <Text style={[styles.filtroTexto, activo && { color: colors.white }]}>
                {item.label} · {conteos[item.value] ?? 0}
              </Text>
            </Pressable>
          );
        }}
      />

      {isLoading ? (
        <Loading />
      ) : error ? (
        <Empty icon="cloud-offline-outline" titulo="No se pudo cargar" texto={mensajeError(error)}>
          <Button title="Reintentar" icon="refresh" onPress={() => refetch()} />
        </Empty>
      ) : (
        <FlatList
          // En computadora, tarjetas en dos columnas (key distinta: FlatList no permite cambiar numColumns en caliente)
          key={ancha ? 'dos' : 'una'}
          numColumns={ancha ? 2 : 1}
          columnWrapperStyle={ancha ? { gap: space.md } : undefined}
          data={visibles}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 120, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
          ListEmptyComponent={
            <Empty
              titulo={busqueda ? 'Sin resultados' : 'No hay equipos aquí'}
              texto={busqueda ? 'Prueba con otro folio o nombre.' : 'Registra un equipo con el botón +.'}
            />
          }
          renderItem={({ item }) => (
            <View style={ancha ? { flex: 1, maxWidth: '50%' } : undefined}>
              <TarjetaEquipo e={item} />
            </View>
          )}
        />
      )}

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        onPress={() => router.push('/tecnico/nuevo')}
        accessibilityRole="button"
        accessibilityLabel="Nuevo registro"
      >
        <Ionicons name="add" size={28} color={colors.white} />
        <Text style={styles.fabTexto}>Nuevo registro</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function TarjetaEquipo({ e }: { e: EquipoConCliente }) {
  const dias = diasDesde(e.updated_at);
  const atorado = estaAtorado(e);
  const pendiente = esperaAprobacion(e);
  const vencida = aprobacionVencida(e);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/tecnico/equipo/[id]', params: { id: e.id } })}
      style={({ pressed }) => [styles.tarjeta, pressed && { opacity: 0.85 }, { borderLeftColor: ESTADO_INFO[e.estado].color }]}
    >
      <View style={styles.tarjetaFila}>
        <Text style={styles.folio}>{e.folio}</Text>
        <EstadoBadge estado={e.estado} />
      </View>
      <View style={styles.tarjetaFila}>
        <Ionicons name={TIPO_INFO[e.tipo].icon} size={18} color={colors.textMuted} />
        <Text style={styles.equipo} numberOfLines={1}>
          {e.marca} {e.modelo}
        </Text>
      </View>
      <Text style={styles.cliente} numberOfLines={1}>
        {e.clientes.nombre} · {e.clientes.telefono}
      </Text>
      <View style={[styles.tarjetaFila, { justifyContent: 'flex-start', flexWrap: 'wrap' }]}>
        <Text style={[styles.meta, atorado && { color: colors.danger, fontWeight: '700' }]}>
          {atorado ? '⚠ ' : ''}
          {dias === 0 ? 'Actualizado hoy' : `Sin cambios hace ${dias} día${dias === 1 ? '' : 's'}`}
        </Text>
        {e.presupuesto_aprobado === false && <Text style={[styles.pendiente, { color: colors.danger }]}>· Presupuesto rechazado</Text>}
      </View>
      {pendiente && (
        <View style={[styles.aprobacion, vencida && styles.aprobacionVencida]}>
          <Ionicons name={vencida ? 'alarm-outline' : 'hourglass-outline'} size={16} color={vencida ? colors.danger : colors.warning} />
          <Text style={[styles.aprobacionTexto, { color: vencida ? colors.danger : colors.warning }]} numberOfLines={1}>
            {vencida ? 'Sin respuesta' : 'Esperando aprobación'} · {textoEspera(horasSinRespuesta(e))}
          </Text>
          <Pressable
            onPress={() => void abrirWhatsApp(e.clientes.telefono, mensajePresupuesto(e))}
            hitSlop={8}
            accessibilityLabel="Reenviar presupuesto por WhatsApp"
          >
            <Ionicons name="logo-whatsapp" size={22} color="#25D366" />
          </Pressable>
          <Pressable
            onPress={() => void Linking.openURL(`tel:${e.clientes.telefono}`)}
            hitSlop={8}
            accessibilityLabel="Llamar al cliente"
          >
            <Ionicons name="call-outline" size={21} color={colors.primary} />
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, ...columna(1100) },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    paddingHorizontal: space.md,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buscadorInput: { flex: 1, minHeight: 46, fontSize: 15, color: colors.text },
  filtros: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm },
  filtro: {
    paddingHorizontal: space.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  filtroTexto: { fontSize: 13, fontWeight: '600', color: colors.text },
  tarjeta: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: 6,
    borderLeftWidth: 5,
    ...shadow,
  },
  tarjetaFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  folio: { fontSize: 17, fontWeight: '800', color: colors.text },
  equipo: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  cliente: { fontSize: 14, color: colors.textMuted },
  meta: { fontSize: 12, color: colors.textMuted },
  pendiente: { fontSize: 12, color: colors.warning, fontWeight: '700' },
  aprobacion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: 4,
    paddingHorizontal: space.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
  },
  aprobacionVencida: { backgroundColor: colors.dangerSoft },
  aprobacionTexto: { flex: 1, fontSize: 13, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: space.lg,
    bottom: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    ...shadow,
    shadowOpacity: 0.2,
    elevation: 6,
  },
  fabTexto: { color: colors.white, fontSize: 16, fontWeight: '700' },
});
