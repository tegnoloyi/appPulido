import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/lib/theme';

/** Iniciales de "Juan Pérez" → "JP" */
export function iniciales(nombre?: string | null) {
  const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  return (partes[0][0] + (partes[1]?.[0] ?? '')).toUpperCase();
}

/** Foto del técnico, o sus iniciales en un círculo si no ha puesto foto. */
export function Avatar({
  nombre,
  url,
  size = 40,
  borde,
}: {
  nombre?: string | null;
  url?: string | null;
  size?: number;
  /** color del aro (útil sobre fondos de color) */
  borde?: string;
}) {
  const marco = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: borde ? Math.max(2, size / 24) : 0,
    borderColor: borde,
  };
  if (url) {
    return <Image source={{ uri: url }} style={[styles.base, marco]} accessibilityLabel={`Foto de ${nombre ?? 'técnico'}`} />;
  }
  return (
    <View style={[styles.base, styles.iniciales, marco]} accessibilityLabel={nombre ?? 'Técnico'}>
      <Text style={[styles.texto, { fontSize: size * 0.38 }]}>{iniciales(nombre)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden', backgroundColor: colors.primarySoft },
  iniciales: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  texto: { color: colors.white, fontWeight: '800' },
});
