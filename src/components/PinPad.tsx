import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/lib/theme';

export const LARGO_PIN = 4;

/** Teclado numérico grande para el PIN. */
export function PinPad({
  valor,
  onChange,
  error,
  extra,
}: {
  valor: string;
  onChange: (v: string) => void;
  error?: boolean;
  extra?: { icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void };
}) {
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'extra', '0', 'borrar'];

  return (
    <View style={{ gap: space.xl, alignItems: 'center' }}>
      <View style={styles.puntos} accessibilityLabel={`${valor.length} de ${LARGO_PIN} dígitos`}>
        {Array.from({ length: LARGO_PIN }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.punto,
              i < valor.length && styles.puntoLleno,
              error && { borderColor: colors.danger, backgroundColor: i < valor.length ? colors.danger : 'transparent' },
            ]}
          />
        ))}
      </View>

      <View style={styles.teclado}>
        {teclas.map((t) => {
          if (t === 'extra') {
            return extra ? (
              <Pressable key={t} style={styles.tecla} onPress={extra.onPress} accessibilityLabel="Usar huella">
                <Ionicons name={extra.icon} size={30} color={colors.primary} />
              </Pressable>
            ) : (
              <View key={t} style={styles.tecla} />
            );
          }
          if (t === 'borrar') {
            return (
              <Pressable
                key={t}
                style={styles.tecla}
                onPress={() => onChange(valor.slice(0, -1))}
                accessibilityLabel="Borrar"
              >
                <Ionicons name="backspace-outline" size={28} color={colors.text} />
              </Pressable>
            );
          }
          return (
            <Pressable
              key={t}
              style={({ pressed }) => [styles.tecla, styles.teclaNum, pressed && { backgroundColor: colors.primarySoft }]}
              onPress={() => valor.length < LARGO_PIN && onChange(valor + t)}
            >
              <Text style={styles.numero}>{t}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  puntos: { flexDirection: 'row', gap: space.lg },
  punto: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.primary },
  puntoLleno: { backgroundColor: colors.primary },
  teclado: { width: 280, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  tecla: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  teclaNum: { backgroundColor: colors.white },
  numero: { fontSize: 30, fontWeight: '600', color: colors.text },
});
