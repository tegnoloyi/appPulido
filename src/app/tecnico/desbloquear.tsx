import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LARGO_PIN, PinPad } from '@/components/PinPad';
import { Button } from '@/components/ui';
import { MAX_INTENTOS } from '@/lib/pin';
import { columna } from '@/lib/responsive';
import { colors, space } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

export default function Desbloquear() {
  const { desbloquearConPin, desbloquearConBiometria, biometriaDisponible, cerrarSesion, tecnicoNombre } =
    useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const intentoBiometria = useRef(false);

  // Ofrecer la huella automáticamente una vez al entrar
  useEffect(() => {
    if (biometriaDisponible && !intentoBiometria.current) {
      intentoBiometria.current = true;
      desbloquearConBiometria();
    }
  }, [biometriaDisponible, desbloquearConBiometria]);

  useEffect(() => {
    if (pin.length !== LARGO_PIN) return;
    (async () => {
      const r = await desbloquearConPin(pin);
      if (!r.ok) {
        setPin('');
        setError(
          r.restantes > 0
            ? `PIN incorrecto. Te quedan ${r.restantes} de ${MAX_INTENTOS} intentos.`
            : 'Demasiados intentos. Inicia sesión con tu contraseña.',
        );
      }
    })();
  }, [pin, desbloquearConPin]);

  return (
    <View style={styles.screen}>
      <View style={{ gap: space.sm, alignItems: 'center' }}>
        <Text style={styles.titulo}>
          {tecnicoNombre ? `Hola, ${tecnicoNombre.split(' ')[0]}` : 'Panel técnico'}
        </Text>
        <Text style={styles.sub}>Escribe tu PIN para continuar</Text>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
      <PinPad
        valor={pin}
        onChange={(v) => {
          setPin(v);
          if (v.length) setError(null);
        }}
        error={!!error}
        extra={biometriaDisponible ? { icon: 'finger-print', onPress: desbloquearConBiometria } : undefined}
      />
      <Button title="Olvidé mi PIN (entrar con contraseña)" variant="ghost" onPress={cerrarSesion} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', padding: space.xl, backgroundColor: colors.bg, ...columna(480) },
  titulo: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { fontSize: 15, color: colors.textMuted },
  error: { color: colors.danger, fontWeight: '600', textAlign: 'center' },
});
