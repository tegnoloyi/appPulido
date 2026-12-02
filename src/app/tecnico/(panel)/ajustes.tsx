import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button, Card, InfoRow, Screen, SectionTitle } from '@/components/ui';
import { useCambiarFoto, useMiFoto } from '@/lib/api';
import { avisar, confirmar } from '@/lib/confirm';
import { mensajeError } from '@/lib/supabase';
import { colors, radius, space } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

export default function Ajustes() {
  const { session, tecnicoNombre, esAdmin, bloquear, cerrarSesion, biometriaDisponible } = useAuth();
  const userId = session?.user.id;
  const { data: fotoUrl } = useMiFoto(userId);
  const cambiarFoto = useCambiarFoto(userId);

  async function elegirFoto(origen: 'camara' | 'galeria') {
    try {
      // Recorte cuadrado y calidad media: la foto pesa poco y se ve bien en círculo
      const opciones: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      };
      if (origen === 'camara') {
        const permiso = await ImagePicker.requestCameraPermissionsAsync();
        if (!permiso.granted) return avisar('Sin permiso', 'Permite el uso de la cámara para tomarte la foto.');
      }
      const r =
        origen === 'camara'
          ? await ImagePicker.launchCameraAsync({ ...opciones, cameraType: ImagePicker.CameraType.front })
          : await ImagePicker.launchImageLibraryAsync(opciones);
      if (r.canceled) return;
      await cambiarFoto.mutateAsync({ uri: r.assets[0].uri, mimeType: r.assets[0].mimeType });
    } catch (e) {
      avisar('No se pudo cambiar la foto', mensajeError(e));
    }
  }

  async function quitarFoto() {
    const ok = await confirmar('Quitar foto', 'Se mostrarán tus iniciales en su lugar.', 'Quitar', { tono: 'peligro' });
    if (!ok) return;
    try {
      await cambiarFoto.mutateAsync(null);
    } catch (e) {
      avisar('No se pudo quitar la foto', mensajeError(e));
    }
  }

  return (
    <Screen>
      {/* Tarjeta de perfil */}
      <View style={styles.perfil}>
        <View>
          <Avatar nombre={tecnicoNombre} url={fotoUrl} size={104} borde={colors.white} />
          <Pressable
            style={styles.botonCamara}
            onPress={() => void elegirFoto(Platform.OS === 'web' ? 'galeria' : 'camara')}
            disabled={cambiarFoto.isPending}
            accessibilityRole="button"
            accessibilityLabel="Cambiar foto de perfil"
          >
            {cambiarFoto.isPending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="camera" size={18} color={colors.primary} />
            )}
          </Pressable>
        </View>
        <Text style={styles.nombre}>{tecnicoNombre ?? 'Técnico'}</Text>
        <View style={[styles.rol, esAdmin && styles.rolAdmin]}>
          <Ionicons name={esAdmin ? 'shield-checkmark' : 'construct'} size={14} color={esAdmin ? '#7C2D12' : colors.primaryDark} />
          <Text style={[styles.rolTexto, esAdmin && { color: '#7C2D12' }]}>{esAdmin ? 'Administrador' : 'Técnico'}</Text>
        </View>
        <Text style={styles.correo}>{session?.user.email}</Text>

        <View style={styles.accionesFoto}>
          {Platform.OS !== 'web' && (
            <Pressable style={styles.accionFoto} onPress={() => void elegirFoto('camara')} disabled={cambiarFoto.isPending}>
              <Ionicons name="camera-outline" size={16} color={colors.white} />
              <Text style={styles.accionFotoTexto}>Tomar foto</Text>
            </Pressable>
          )}
          <Pressable style={styles.accionFoto} onPress={() => void elegirFoto('galeria')} disabled={cambiarFoto.isPending}>
            <Ionicons name="images-outline" size={16} color={colors.white} />
            <Text style={styles.accionFotoTexto}>{fotoUrl ? 'Cambiar' : 'Elegir foto'}</Text>
          </Pressable>
          {!!fotoUrl && (
            <Pressable style={styles.accionFoto} onPress={() => void quitarFoto()} disabled={cambiarFoto.isPending}>
              <Ionicons name="trash-outline" size={16} color={colors.white} />
              <Text style={styles.accionFotoTexto}>Quitar</Text>
            </Pressable>
          )}
        </View>
      </View>

      <Card>
        <SectionTitle icon="shield-outline">Seguridad</SectionTitle>
        <InfoRow label="Desbloqueo" value={biometriaDisponible ? 'PIN o huella / Face ID' : 'PIN de 4 dígitos'} />
        <InfoRow label="Bloqueo automático" value="Tras 2 min fuera de la app" />
      </Card>

      {esAdmin && (
        <Pressable style={styles.opcion} onPress={() => router.push('/tecnico/tecnicos')} accessibilityRole="button">
          <View style={[styles.opcionIcono, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="people" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.opcionTitulo}>Administrar técnicos</Text>
            <Text style={styles.opcionTexto}>Dar de alta, desactivar y cambiar contraseñas</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>
      )}

      <Button
        title="Bloquear panel"
        icon="lock-closed-outline"
        variant="secondary"
        onPress={() => {
          bloquear();
          router.dismissTo('/');
        }}
      />
      <Button title="Ir a la pantalla de inicio" icon="home-outline" variant="ghost" onPress={() => router.dismissTo('/')} />
      <Button
        title="Cerrar sesión"
        icon="log-out-outline"
        variant="danger"
        onPress={async () => {
          const ok = await confirmar(
            'Cerrar sesión',
            'Se borrará tu PIN de este teléfono y tendrás que volver a escribir tu contraseña.',
            'Cerrar sesión',
            { tono: 'peligro' },
          );
          if (ok) {
            await cerrarSesion();
            router.dismissTo('/');
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  perfil: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: space.xl,
    alignItems: 'center',
    gap: space.sm,
  },
  botonCamara: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  nombre: { fontSize: 24, fontWeight: '800', color: colors.white, marginTop: space.sm, textAlign: 'center' },
  rol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  rolAdmin: { backgroundColor: '#FED7AA' },
  rolTexto: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  correo: { fontSize: 14, color: '#DCE6FA' },
  accionesFoto: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginTop: space.sm },
  accionFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  accionFotoTexto: { color: colors.white, fontWeight: '700', fontSize: 13 },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  opcionIcono: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  opcionTitulo: { fontSize: 16, fontWeight: '700', color: colors.text },
  opcionTexto: { fontSize: 13, color: colors.textMuted },
});
