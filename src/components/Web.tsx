import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePantallaAncha } from '@/lib/responsive';
import { TALLER, telefonoBonito } from '@/lib/taller';
import { colors, radius, space } from '@/lib/theme';

const PAIS = process.env.EXPO_PUBLIC_CODIGO_PAIS || '52';

/** Logo + nombre en el encabezado de la web; lleva al inicio. */
export function MarcaEncabezado() {
  return (
    <Pressable
      onPress={() => router.dismissTo('/')}
      style={({ hovered }: { hovered?: boolean }) => [styles.marca, hovered && { opacity: 0.8 }]}
      accessibilityRole="link"
      accessibilityLabel="Ir al inicio de TecniFix"
    >
      <View style={styles.logo}>
        <Ionicons name="construct" size={16} color={colors.white} />
      </View>
      <Text style={styles.marcaTexto}>TecniFix</Text>
    </Pressable>
  );
}

/** Pie con los datos del taller (solo muestra los que estén configurados). */
export function PieTaller() {
  const ancha = usePantallaAncha();
  const { direccion, horario, telefono } = TALLER;

  const contactos = [
    direccion && { icon: 'location-outline' as const, texto: direccion },
    horario && { icon: 'time-outline' as const, texto: horario },
    telefono && {
      icon: 'call-outline' as const,
      texto: telefonoBonito(telefono),
      onPress: () => void Linking.openURL(`tel:${telefono}`),
    },
    telefono && {
      icon: 'logo-whatsapp' as const,
      texto: 'Escríbenos por WhatsApp',
      onPress: () => void Linking.openURL(`https://wa.me/${PAIS}${telefono}`),
    },
  ].filter(Boolean) as { icon: 'location-outline'; texto: string; onPress?: () => void }[];

  return (
    <View style={[styles.pie, ancha && styles.pieAncho]}>
      <View style={styles.pieMarca}>
        <View style={styles.logo}>
          <Ionicons name="construct" size={16} color={colors.white} />
        </View>
        <View>
          <Text style={styles.pieNombre}>{TALLER.nombre}</Text>
          <Text style={styles.pieSlogan}>{TALLER.slogan}</Text>
        </View>
      </View>
      {contactos.length > 0 && (
        <View style={[styles.contactos, ancha && styles.contactosAnchos]}>
          {contactos.map((c) => (
            <Pressable
              key={c.texto}
              onPress={c.onPress}
              disabled={!c.onPress}
              style={({ hovered }: { hovered?: boolean }) => [styles.contacto, hovered && !!c.onPress && { opacity: 0.75 }]}
              accessibilityRole={c.onPress ? 'link' : 'text'}
            >
              <Ionicons name={c.icon} size={16} color={colors.primary} />
              <Text style={[styles.contactoTexto, !!c.onPress && { color: colors.primary, fontWeight: '600' }]}>
                {c.texto}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  marca: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginLeft: space.lg },
  logo: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcaTexto: { fontSize: 18, fontWeight: '800', color: colors.primaryDark, letterSpacing: -0.3 },
  pie: {
    marginTop: space.lg,
    padding: space.lg,
    gap: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  pieAncho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.xl },
  pieMarca: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pieNombre: { fontSize: 16, fontWeight: '800', color: colors.text },
  pieSlogan: { fontSize: 13, color: colors.textMuted },
  contactos: { gap: space.sm },
  contactosAnchos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, justifyContent: 'flex-end', flexShrink: 1 },
  contacto: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  contactoTexto: { fontSize: 14, color: colors.text },
});
