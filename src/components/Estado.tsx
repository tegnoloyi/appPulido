import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { ESTADO_INFO, indiceEstado } from '@/lib/estados';
import { fechaHora } from '@/lib/format';
import { colors, space } from '@/lib/theme';
import { ESTADOS, type Estado } from '@/lib/types';

/** Etiqueta de estado con color + ícono. */
export function EstadoBadge({ estado, grande }: { estado: Estado; grande?: boolean }) {
  const info = ESTADO_INFO[estado];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: info.bg },
        grande && { paddingVertical: 8, paddingHorizontal: 14 },
      ]}
      accessibilityLabel={`Estado: ${info.label}`}
    >
      <Ionicons name={info.icon} size={grande ? 18 : 14} color={info.color} />
      <Text style={[styles.badgeText, { color: info.color }, grande && { fontSize: 15 }]}>
        {info.label}
      </Text>
    </View>
  );
}

/** Barra de progreso de los 5 pasos. */
export function BarraEstado({ estado }: { estado: Estado }) {
  const actual = indiceEstado(estado);
  const color = ESTADO_INFO[estado].color;
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.barra}>
        {ESTADOS.map((e, i) => (
          <View
            key={e}
            style={[styles.segmento, { backgroundColor: i <= actual ? color : colors.border }]}
          />
        ))}
      </View>
      <View style={styles.pasos}>
        {ESTADOS.map((e, i) => (
          <Ionicons
            key={e}
            name={ESTADO_INFO[e].icon}
            size={18}
            color={i <= actual ? color : colors.border}
          />
        ))}
      </View>
    </View>
  );
}

/** Línea de tiempo del historial (más reciente arriba). */
export function LineaTiempo({
  items,
}: {
  items: { estado: Estado; nota: string | null; created_at: string; autor?: string | null }[];
}) {
  const ordenados = [...items].reverse();
  return (
    <View>
      {ordenados.map((h, i) => {
        const info = ESTADO_INFO[h.estado];
        const ultimo = i === ordenados.length - 1;
        return (
          <View key={`${h.created_at}-${i}`} style={styles.tlFila}>
            <View style={styles.tlRiel}>
              <View style={[styles.tlPunto, { backgroundColor: info.color }]}>
                <Ionicons name={info.icon} size={13} color={colors.white} />
              </View>
              {!ultimo && <View style={styles.tlLinea} />}
            </View>
            <View style={styles.tlCuerpo}>
              <Text style={styles.tlTitulo}>{info.label}</Text>
              {h.nota && <Text style={styles.tlNota}>{h.nota}</Text>}
              <Text style={styles.tlFecha}>
                {fechaHora(h.created_at)}
                {h.autor ? ` · ${h.autor}` : ''}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  badgeText: { fontSize: 12, fontWeight: '700' },
  barra: { flexDirection: 'row', gap: 4 },
  segmento: { flex: 1, height: 8, borderRadius: 4 },
  pasos: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  tlFila: { flexDirection: 'row', gap: space.md },
  tlRiel: { alignItems: 'center', width: 24 },
  tlPunto: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlLinea: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 2 },
  tlCuerpo: { flex: 1, paddingBottom: space.lg, gap: 2 },
  tlTitulo: { fontSize: 15, fontWeight: '700', color: colors.text },
  tlNota: { fontSize: 14, color: colors.text },
  tlFecha: { fontSize: 12, color: colors.textMuted },
});
