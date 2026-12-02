import { Ionicons } from '@expo/vector-icons';
import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso } from '@/components/ui';
import { PieTaller } from '@/components/Web';
import { columna, usePantallaAncha } from '@/lib/responsive';
import { supabaseConfigurado } from '@/lib/supabase';
import { colors, radius, shadow, space } from '@/lib/theme';

const PUNTOS = [
  { icon: 'qr-code-outline', texto: 'Consulta con tu QR o tu folio, sin instalar nada' },
  { icon: 'time-outline', texto: 'Ve el avance y el historial de tu reparación' },
  { icon: 'checkmark-done-outline', texto: 'Aprueba el presupuesto desde aquí' },
] as const;

export default function Inicio() {
  const ancha = usePantallaAncha();

  const acciones = (
    <View style={styles.acciones}>
      {!supabaseConfigurado && (
        <Aviso tipo="warning">Falta configurar Supabase: copia .env.example como .env y llena tus llaves.</Aviso>
      )}

      {ancha && <Text style={styles.pregunta}>¿Qué quieres hacer?</Text>}

      <Pressable
        style={({ pressed }) => [styles.principal, pressed && { opacity: 0.9 }]}
        onPress={() => router.push('/consultar')}
        accessibilityRole="button"
      >
        <View style={styles.principalIcono}>
          <Ionicons name="qr-code" size={34} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.principalTitulo}>Consultar mi equipo</Text>
          <Text style={styles.principalTexto}>Escanea tu código QR o escribe tu folio</Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color={colors.white} />
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.secundario, pressed && { opacity: 0.85 }]}
        onPress={() => router.push('/faq')}
        accessibilityRole="button"
      >
        <Ionicons name="chatbubbles-outline" size={26} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.secundarioTitulo}>Ayuda y consejos</Text>
          <Text style={styles.secundarioTexto}>Preguntas frecuentes y mantenimiento</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );

  // Acceso discreto: el cliente casi no lo nota; el técnico sabe dónde está
  const accesoTecnico = (
    <Link href="/tecnico" asChild>
      <Pressable style={styles.tecnico} accessibilityRole="link" hitSlop={12}>
        <Ionicons name="lock-closed-outline" size={14} color={colors.textMuted} />
        <Text style={styles.tecnicoTexto}>Soy técnico</Text>
      </Pressable>
    </Link>
  );

  if (ancha) {
    // Computadora: marca a la izquierda, acciones a la derecha, todo centrado
    return (
      <SafeAreaView style={styles.pantallaAncha}>
        <View style={styles.tarjetaAncha}>
          <View style={styles.panelMarca}>
            <View style={styles.logoAncho}>
              <Ionicons name="construct" size={40} color={colors.primary} />
            </View>
            <Text style={styles.marcaAncha}>TecniFix</Text>
            <Text style={styles.sloganAncho}>Tu tecnología funcionando de nuevo</Text>
            <View style={styles.puntos}>
              {PUNTOS.map((p) => (
                <View key={p.texto} style={styles.punto}>
                  <Ionicons name={p.icon} size={20} color="#BFD3FB" />
                  <Text style={styles.puntoTexto}>{p.texto}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.panelAcciones}>
            {acciones}
            {accesoTecnico}
          </View>
        </View>
        <View style={{ width: '100%', maxWidth: 1040 }}>
          <PieTaller />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Ionicons name="construct" size={44} color={colors.white} />
        </View>
        <Text style={styles.marca}>TecniFix</Text>
        <Text style={styles.slogan}>Tu tecnología funcionando de nuevo</Text>
      </View>
      {acciones}
      {accesoTecnico}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // ---- Celular ----
  screen: { flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'space-between', ...columna(560) },
  hero: { alignItems: 'center', marginTop: space.xxl * 1.5, gap: space.sm },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
    ...shadow,
  },
  marca: { fontSize: 36, fontWeight: '800', color: colors.primaryDark, letterSpacing: -0.5 },
  slogan: { fontSize: 16, color: colors.textMuted },
  acciones: { gap: space.md },
  principal: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    ...shadow,
  },
  principalIcono: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  principalTitulo: { color: colors.white, fontSize: 20, fontWeight: '800' },
  principalTexto: { color: '#DCE6FA', fontSize: 14, marginTop: 2 },
  secundario: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secundarioTitulo: { fontSize: 16, fontWeight: '700', color: colors.text },
  secundarioTexto: { fontSize: 13, color: colors.textMuted },
  tecnico: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, padding: space.sm },
  tecnicoTexto: { color: colors.textMuted, fontSize: 13 },

  // ---- Computadora ----
  pantallaAncha: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
  },
  tarjetaAncha: {
    width: '100%',
    maxWidth: 1040,
    minHeight: 480,
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 28,
    overflow: 'hidden',
    boxShadow: '0 20px 50px rgba(15, 47, 110, 0.15)',
  },
  panelMarca: {
    flex: 1,
    backgroundColor: colors.primary,
    backgroundImage: `linear-gradient(145deg, #2563EB 0%, ${colors.primary} 55%, ${colors.primaryDark} 100%)`,
    padding: space.xxl,
    justifyContent: 'center',
    gap: space.md,
  } as object,
  logoAncho: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  marcaAncha: { fontSize: 44, fontWeight: '800', color: colors.white, letterSpacing: -1 },
  sloganAncho: { fontSize: 18, color: '#DCE6FA' },
  puntos: { gap: space.md, marginTop: space.xl },
  punto: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  puntoTexto: { color: colors.white, fontSize: 15, flex: 1 },
  panelAcciones: { flex: 1, padding: space.xxl, justifyContent: 'center', gap: space.xl },
  pregunta: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: space.sm },
});
