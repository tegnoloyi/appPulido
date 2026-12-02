import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Escaner } from '@/components/Escaner';
import { Aviso, Button, Card, Chips, Field } from '@/components/ui';
import { PieTaller } from '@/components/Web';
import { normalizarFolio, soloDigitos } from '@/lib/format';
import { interpretarQR } from '@/lib/qr';
import { columna } from '@/lib/responsive';
import { colors, space } from '@/lib/theme';

type Modo = 'qr' | 'folio';

export default function Consultar() {
  const [modo, setModo] = useState<Modo>(Platform.OS === 'web' ? 'folio' : 'qr');
  const [folio, setFolio] = useState('');
  const [tel4, setTel4] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);

  function alLeer(data: string) {
    const r = interpretarQR(data);
    if (!r) {
      setAviso('Ese código no es de TecniFix. Escanea el QR de tu comprobante.');
      return;
    }
    if ('token' in r) {
      router.push({ pathname: '/c/[token]', params: { token: r.token } });
    } else {
      // QR viejo o folio impreso: falta confirmar con el teléfono
      setFolio(r.folio);
      setModo('folio');
      setAviso('Encontramos tu folio. Escribe los últimos 4 dígitos de tu teléfono.');
    }
  }

  const folioOk = /^TF-\d{4}-\d{4,6}$/.test(normalizarFolio(folio));
  const telOk = tel4.length === 4;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1, gap: space.lg }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Chips<Modo>
          options={[
            { value: 'qr', label: 'Escanear QR', icon: 'qr-code-outline' },
            { value: 'folio', label: 'Escribir folio', icon: 'keypad-outline' },
          ]}
          value={modo}
          onChange={(m) => {
            setModo(m);
            setAviso(null);
          }}
        />

        {aviso && <Aviso tipo="info">{aviso}</Aviso>}

        {modo === 'qr' ? (
          <View style={{ flex: 1 }}>
            <Escaner onLeido={alLeer} instruccion="Escanea el QR de tu comprobante" />
          </View>
        ) : (
          <Card>
            <Field
              label="Folio"
              placeholder="TF-2026-0001"
              autoCapitalize="characters"
              autoCorrect={false}
              value={folio}
              onChangeText={setFolio}
              onBlur={() => folio && setFolio(normalizarFolio(folio))}
              hint="Viene en tu comprobante o en el mensaje de WhatsApp."
            />
            <Field
              label="Últimos 4 dígitos de tu teléfono"
              placeholder="1234"
              keyboardType="number-pad"
              maxLength={4}
              value={tel4}
              onChangeText={(v) => setTel4(soloDigitos(v))}
              hint="Así nadie más puede ver la información de tu equipo."
            />
            <Button
              title="Consultar"
              icon="search"
              disabled={!folioOk || !telOk}
              onPress={() =>
                router.push({
                  pathname: '/ficha',
                  params: { folio: normalizarFolio(folio), tel4 },
                })
              }
            />
          </Card>
        )}
        {Platform.OS === 'web' && modo === 'folio' && <PieTaller />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: space.lg, ...columna(640) },
});
