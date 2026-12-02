import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ComponentProps } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { registrarHostDialogos, type Dialogo, type Tono } from '@/lib/confirm';
import { colors, radius, space } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TONOS: Record<Tono, { color: string; suave: string; icono: IconName }> = {
  info: { color: colors.primary, suave: colors.primarySoft, icono: 'information-circle' },
  exito: { color: colors.success, suave: colors.successSoft, icono: 'checkmark-circle' },
  peligro: { color: colors.danger, suave: colors.dangerSoft, icono: 'alert-circle' },
  advertencia: { color: colors.warning, suave: colors.warningSoft, icono: 'warning' },
};

/** Dibuja los diálogos de confirmar() / avisar(). Montar una sola vez en el layout raíz. */
export function DialogoHost() {
  const [cola, setCola] = useState<Dialogo[]>([]);
  const actual = cola[0];

  useEffect(() => registrarHostDialogos((d) => setCola((c) => [...c, d])), []);

  const cerrar = (ok: boolean) => {
    actual?.resolver(ok);
    setCola((c) => c.slice(1));
  };

  // En computadora: Enter = aceptar, Esc = cancelar
  useEffect(() => {
    if (Platform.OS !== 'web' || !actual) return;
    const alTeclear = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        actual.resolver(false);
        setCola((c) => c.slice(1));
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        actual.resolver(true);
        setCola((c) => c.slice(1));
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [actual]);

  if (!actual) return null;
  const t = TONOS[actual.tono];
  const esConfirmacion = actual.textoCancelar !== null;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => cerrar(false)} statusBarTranslucent>
      <View style={styles.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => cerrar(false)} accessibilityLabel="Cerrar" />
        <View style={styles.tarjeta} accessibilityRole="alert">
          <View style={[styles.icono, { backgroundColor: t.suave }]}>
            <Ionicons name={t.icono} size={34} color={t.color} />
          </View>
          <Text style={styles.titulo}>{actual.titulo}</Text>
          {!!actual.mensaje && <Text style={styles.mensaje}>{actual.mensaje}</Text>}

          <View style={styles.botones}>
            {esConfirmacion && (
              <Pressable
                onPress={() => cerrar(false)}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.boton,
                  styles.botonCancelar,
                  (pressed || hovered) && { backgroundColor: colors.bg },
                ]}
                accessibilityRole="button"
              >
                <Text style={[styles.botonTexto, { color: colors.text }]}>{actual.textoCancelar}</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => cerrar(true)}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.boton,
                { backgroundColor: t.color, borderColor: t.color },
                (pressed || hovered) && { opacity: 0.88 },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.botonTexto, { color: colors.white }]}>{actual.textoOk}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: space.xl,
    alignItems: 'center',
    gap: space.md,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  icono: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 19, fontWeight: '800', color: colors.text, textAlign: 'center' },
  mensaje: { fontSize: 15, color: colors.textMuted, textAlign: 'center', lineHeight: 22 },
  botones: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', marginTop: space.sm },
  boton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  botonCancelar: { backgroundColor: colors.white, borderColor: colors.border },
  botonTexto: { fontSize: 16, fontWeight: '700' },
});
