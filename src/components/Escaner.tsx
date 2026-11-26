import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useRef } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/lib/theme';
import { Button, Empty, Loading } from './ui';

/**
 * Cámara que lee códigos QR. Llama a onLeido una sola vez por lectura;
 * el padre decide qué hacer (y puede volver a habilitar con `activo`).
 */
export function Escaner({
  onLeido,
  activo = true,
  instruccion = 'Apunta la cámara al código QR',
}: {
  onLeido: (data: string) => void;
  activo?: boolean;
  instruccion?: string;
}) {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const enfocada = useIsFocused();
  const ultimo = useRef<{ data: string; t: number } | null>(null);

  if (!permiso) return <Loading texto="Preparando cámara…" />;

  if (!permiso.granted) {
    return (
      <Empty
        icon="camera-outline"
        titulo="Necesitamos tu cámara"
        texto="Para escanear el código QR del comprobante, permite el acceso a la cámara."
      >
        {permiso.canAskAgain ? (
          <Button title="Permitir cámara" icon="camera" onPress={pedirPermiso} />
        ) : (
          <Button title="Abrir ajustes" icon="settings" onPress={() => Linking.openSettings()} />
        )}
      </Empty>
    );
  }

  return (
    <View style={styles.wrap}>
      {/* Solo una cámara puede estar activa: se desmonta al salir de la pantalla */}
      {enfocada && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            activo
              ? ({ data }) => {
                  // Evita disparar varias veces por el mismo código
                  const ahora = Date.now();
                  if (ultimo.current?.data === data && ahora - ultimo.current.t < 2500) return;
                  ultimo.current = { data, t: ahora };
                  onLeido(data);
                }
              : undefined
          }
        />
      )}
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.marco} />
        <Text style={styles.texto}>{instruccion}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#000' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  marco: {
    width: 240,
    height: 240,
    borderWidth: 4,
    borderColor: colors.white,
    borderRadius: radius.xl,
  },
  texto: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
  },
});
