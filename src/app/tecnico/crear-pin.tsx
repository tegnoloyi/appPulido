import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LARGO_PIN, PinPad } from '@/components/PinPad';
import { Button } from '@/components/ui';
import { columna } from '@/lib/responsive';
import { colors, space } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

const PINES_DEBILES = ['0000', '1111', '1234', '4321', '2222', '9999', '1212'];

export default function CrearPin() {
  const { configurarPin, cerrarSesion, tecnicoNombre } = useAuth();
  const [primero, setPrimero] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Se evalúa al teclear el último dígito (en el evento, no en un efecto)
  const alEscribir = (pin: string) => {
    setPin(pin);
    if (pin.length !== LARGO_PIN) return;
    if (!primero) {
      if (PINES_DEBILES.includes(pin)) {
        setError('Ese PIN es muy fácil de adivinar. Elige otro.');
        setPin('');
        return;
      }
      setPrimero(pin);
      setPin('');
      setError(null);
    } else if (pin === primero) {
      void configurarPin(pin);
    } else {
      setError('Los PIN no coinciden. Empecemos de nuevo.');
      setPrimero(null);
      setPin('');
    }
  };

  return (
    <View style={styles.screen}>
      <View style={{ gap: space.sm, alignItems: 'center' }}>
        <Text style={styles.titulo}>
          {tecnicoNombre ? `Hola, ${tecnicoNombre.split(' ')[0]}` : 'Bienvenido'}
        </Text>
        <Text style={styles.sub}>
          {primero ? 'Confirma tu PIN' : `Crea un PIN de ${LARGO_PIN} dígitos para entrar rápido al panel en este teléfono.`}
        </Text>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
      <PinPad valor={pin} onChange={alEscribir} error={!!error && pin.length === 0} />
      <Button title="Usar otra cuenta" variant="ghost" onPress={cerrarSesion} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', padding: space.xl, backgroundColor: colors.bg, ...columna(480) },
  titulo: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { fontSize: 15, color: colors.textMuted, textAlign: 'center' },
  error: { color: colors.danger, fontWeight: '600', textAlign: 'center' },
});
