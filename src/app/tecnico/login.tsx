import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Aviso, Button, Card, Field, Screen } from '@/components/ui';
import { mensajeError } from '@/lib/supabase';
import { colors, space } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

export default function Login() {
  const { iniciarSesion } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verPass, setVerPass] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar() {
    setError(null);
    setCargando(true);
    try {
      await iniciarSesion(email, password);
      // Stack.Protected lleva solo a "crear-pin" o al panel
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={styles.cabecera}>
          <View style={styles.icono}>
            <Ionicons name="shield-checkmark" size={36} color={colors.primary} />
          </View>
          <Text style={styles.titulo}>Panel técnico</Text>
          <Text style={styles.sub}>Solo personal de TecniFix. Inicia sesión una vez y después entra con tu PIN.</Text>
        </View>

        <Card>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Field
            label="Correo"
            placeholder="tecnico@tecnifix.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />
          <Field
            label="Contraseña"
            placeholder="••••••••"
            secureTextEntry={!verPass}
            autoCapitalize="none"
            autoComplete="password"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={entrar}
          />
          <Button
            title={verPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            variant="ghost"
            icon={verPass ? 'eye-off-outline' : 'eye-outline'}
            onPress={() => setVerPass((v) => !v)}
          />
          <Button
            title="Entrar"
            icon="log-in-outline"
            loading={cargando}
            disabled={!email || !password}
            onPress={entrar}
          />
        </Card>

        <Text style={styles.nota}>
          ¿No tienes cuenta? El administrador la crea en Supabase (las cuentas no se pueden registrar
          desde la app).
        </Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  cabecera: { alignItems: 'center', gap: space.sm, marginVertical: space.lg },
  icono: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { fontSize: 14, color: colors.textMuted, textAlign: 'center', paddingHorizontal: space.lg },
  nota: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
});
