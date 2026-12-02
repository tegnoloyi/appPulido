import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Aviso, Button, Card, Chips, Empty, Field, Loading, Screen, SectionTitle } from '@/components/ui';
import { useAccionTecnico, useTecnicos, type AccionTecnico } from '@/lib/api';
import { avisar, confirmar } from '@/lib/confirm';
import { fechaHora } from '@/lib/format';
import { colors, radius, space } from '@/lib/theme';
import type { Rol, TecnicoAdmin } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';

/** Contraseña temporal fácil de dictar (sin 0/O, 1/l/I). */
function generarPassword(largo = 10) {
  const alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(Crypto.getRandomBytes(largo), (b) => alfabeto[b % alfabeto.length]).join('');
}

const ROLES: { value: Rol; label: string; icon: 'construct-outline' | 'shield-checkmark-outline' }[] = [
  { value: 'tecnico', label: 'Técnico', icon: 'construct-outline' },
  { value: 'admin', label: 'Administrador', icon: 'shield-checkmark-outline' },
];

export default function AdministrarTecnicos() {
  const { esAdmin } = useAuth();
  const { data, isLoading, error, refetch, isRefetching } = useTecnicos();
  const [mostrarAlta, setMostrarAlta] = useState(false);

  if (!esAdmin) {
    return <Empty icon="lock-closed-outline" titulo="Solo administradores" texto="Pide a un administrador que te dé acceso." />;
  }
  if (isLoading) return <Loading texto="Cargando técnicos…" />;
  if (error) {
    return (
      <Empty icon="cloud-offline-outline" titulo="No se pudo cargar" texto={(error as Error).message}>
        <Button title="Reintentar" icon="refresh" onPress={() => refetch()} />
      </Empty>
    );
  }

  const activos = data?.filter((t) => t.activo) ?? [];
  const inactivos = data?.filter((t) => !t.activo) ?? [];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen refreshing={isRefetching} onRefresh={refetch}>
        {mostrarAlta ? (
          <AltaTecnico onListo={() => setMostrarAlta(false)} />
        ) : (
          <Button title="Agregar técnico" icon="person-add-outline" onPress={() => setMostrarAlta(true)} />
        )}

        <SectionTitle icon="people-outline">Activos ({activos.length})</SectionTitle>
        {activos.map((t) => (
          <TarjetaTecnico key={t.id} t={t} />
        ))}

        {inactivos.length > 0 && (
          <>
            <SectionTitle icon="person-remove-outline">Desactivados ({inactivos.length})</SectionTitle>
            {inactivos.map((t) => (
              <TarjetaTecnico key={t.id} t={t} />
            ))}
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function AltaTecnico({ onListo }: { onListo: () => void }) {
  const accion = useAccionTecnico();
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(generarPassword);
  const [rol, setRol] = useState<Rol>('tecnico');
  const [error, setError] = useState<string | null>(null);
  const [creado, setCreado] = useState<{ email: string; password: string } | null>(null);

  const valido = nombre.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length >= 8;

  async function crear() {
    setError(null);
    try {
      await accion.mutateAsync({ accion: 'crear', nombre: nombre.trim(), email: email.trim(), password, rol });
      setCreado({ email: email.trim().toLowerCase(), password });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (creado) {
    return (
      <Card>
        <Aviso tipo="ok">Cuenta creada. Comparte estos datos con el técnico en persona.</Aviso>
        <View style={styles.credenciales}>
          <Text style={styles.credLabel}>Correo</Text>
          <Text style={styles.credValor} selectable>{creado.email}</Text>
          <Text style={styles.credLabel}>Contraseña temporal</Text>
          <Text style={[styles.credValor, styles.mono]} selectable>{creado.password}</Text>
        </View>
        <Text style={styles.nota}>
          Al entrar por primera vez creará su PIN. Si olvida la contraseña, puedes ponerle una nueva desde aquí.
        </Text>
        <Button title="Listo" icon="checkmark" onPress={onListo} />
      </Card>
    );
  }

  return (
    <Card>
      <SectionTitle icon="person-add-outline">Nuevo técnico</SectionTitle>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Field label="Nombre" placeholder="Juan Pérez" autoCapitalize="words" value={nombre} onChangeText={setNombre} />
      <Field
        label="Correo"
        placeholder="juan@tecnifix.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        value={email}
        onChangeText={setEmail}
      />
      <Field
        label="Contraseña temporal"
        autoCapitalize="none"
        autoCorrect={false}
        value={password}
        onChangeText={setPassword}
        style={styles.mono}
        error={password.length > 0 && password.length < 8 ? 'Mínimo 8 caracteres' : undefined}
      />
      <Button title="Generar otra" icon="refresh" variant="ghost" onPress={() => setPassword(generarPassword())} />
      <Chips label="Rol" options={ROLES} value={rol} onChange={setRol} />
      {rol === 'admin' && <Aviso tipo="warning">Un administrador puede crear y desactivar técnicos.</Aviso>}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Cancelar" variant="ghost" style={{ flex: 1 }} onPress={onListo} />
        <Button title="Crear cuenta" icon="checkmark" style={{ flex: 1.5 }} disabled={!valido} loading={accion.isPending} onPress={crear} />
      </View>
    </Card>
  );
}

function TarjetaTecnico({ t }: { t: TecnicoAdmin }) {
  const accion = useAccionTecnico();
  const [abierta, setAbierta] = useState(false);
  const [nuevaPass, setNuevaPass] = useState<string | null>(null);

  async function ejecutar(a: AccionTecnico, exito?: string) {
    try {
      await accion.mutateAsync(a);
      if (exito) avisar('Listo', exito, 'exito');
    } catch (e) {
      avisar('No se pudo completar', (e as Error).message);
    }
  }

  async function alternarActivo() {
    const ok = await confirmar(
      t.activo ? 'Desactivar técnico' : 'Reactivar técnico',
      t.activo
        ? `${t.nombre} ya no podrá entrar al panel. Su historial de trabajos se conserva.`
        : `${t.nombre} podrá volver a entrar con su contraseña.`,
      t.activo ? 'Desactivar' : 'Reactivar',
      { tono: t.activo ? 'peligro' : 'exito' },
    );
    if (ok) ejecutar({ accion: 'activar', id: t.id, activo: !t.activo });
  }

  async function alternarRol() {
    const nuevo: Rol = t.rol === 'admin' ? 'tecnico' : 'admin';
    const ok = await confirmar(
      nuevo === 'admin' ? 'Hacer administrador' : 'Quitar administrador',
      nuevo === 'admin'
        ? `${t.nombre} podrá crear y desactivar técnicos.`
        : `${t.nombre} quedará como técnico normal.`,
      'Confirmar',
    );
    if (ok) ejecutar({ accion: 'cambiar_rol', id: t.id, rol: nuevo });
  }

  return (
    <Card style={!t.activo ? { opacity: 0.7 } : undefined}>
      <Pressable onPress={() => setAbierta((v) => !v)} style={styles.cabecera}>
        <View style={[styles.avatar, { backgroundColor: t.rol === 'admin' ? colors.primary : colors.primarySoft }]}>
          <Ionicons
            name={t.rol === 'admin' ? 'shield-checkmark' : 'construct'}
            size={20}
            color={t.rol === 'admin' ? colors.white : colors.primary}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.nombre}>
            {t.nombre}
            {t.soy_yo ? ' (tú)' : ''}
          </Text>
          <Text style={styles.email}>{t.email ?? '—'}</Text>
          <Text style={styles.meta}>
            {t.rol === 'admin' ? 'Administrador' : 'Técnico'} · {t.activo ? 'Activo' : 'Desactivado'} · Último acceso:{' '}
            {t.ultimo_acceso ? fechaHora(t.ultimo_acceso) : 'nunca'}
          </Text>
        </View>
        <Ionicons name={abierta ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
      </Pressable>

      {abierta && (
        <View style={{ gap: space.sm }}>
          {nuevaPass === null ? (
            <Button title="Poner nueva contraseña" icon="key-outline" variant="secondary" onPress={() => setNuevaPass(generarPassword())} />
          ) : (
            <View style={styles.resetBox}>
              <Field label="Nueva contraseña" autoCapitalize="none" autoCorrect={false} value={nuevaPass} onChangeText={setNuevaPass} style={styles.mono} />
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button title="Cancelar" variant="ghost" style={{ flex: 1 }} onPress={() => setNuevaPass(null)} />
                <Button
                  title="Guardar"
                  icon="checkmark"
                  style={{ flex: 1 }}
                  disabled={nuevaPass.length < 8}
                  loading={accion.isPending}
                  onPress={async () => {
                    await ejecutar(
                      { accion: 'cambiar_password', id: t.id, password: nuevaPass },
                      `Nueva contraseña de ${t.nombre}: ${nuevaPass}`,
                    );
                    setNuevaPass(null);
                  }}
                />
              </View>
            </View>
          )}
          {!t.soy_yo && (
            <>
              <Button
                title={t.rol === 'admin' ? 'Quitar administrador' : 'Hacer administrador'}
                icon="shield-outline"
                variant="ghost"
                disabled={accion.isPending}
                onPress={alternarRol}
              />
              <Button
                title={t.activo ? 'Desactivar acceso' : 'Reactivar acceso'}
                icon={t.activo ? 'person-remove-outline' : 'person-add-outline'}
                variant={t.activo ? 'danger' : 'success'}
                disabled={accion.isPending}
                onPress={alternarActivo}
              />
            </>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  nombre: { fontSize: 16, fontWeight: '700', color: colors.text },
  email: { fontSize: 14, color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  credenciales: { backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md, gap: 4 },
  credLabel: { fontSize: 12, color: colors.textMuted },
  credValor: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: space.sm },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), letterSpacing: 1 },
  nota: { fontSize: 13, color: colors.textMuted },
  resetBox: { gap: space.sm, backgroundColor: colors.bg, padding: space.md, borderRadius: radius.md },
});
