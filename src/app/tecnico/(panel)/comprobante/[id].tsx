import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { FotosEquipo } from '@/components/FotosEquipo';
import { Button, Card, Empty, InfoRow, Loading, Screen } from '@/components/ui';
import { useEquipo } from '@/lib/api';
import { compartirComprobantePDF, compartirImagenQR, imprimirComprobante, type QrRef } from '@/lib/compartir';
import { avisar } from '@/lib/confirm';
import { TIPO_INFO } from '@/lib/estados';
import { urlConsulta } from '@/lib/qr';
import { mensajeError } from '@/lib/supabase';
import { colors, radius, space } from '@/lib/theme';
import { abrirWhatsApp, mensajeRecepcion } from '@/lib/whatsapp';

export default function Comprobante() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: e, isLoading, error } = useEquipo(id);
  const qrRef = useRef<QrRef>(null);

  if (isLoading) return <Loading />;
  if (error || !e) return <Empty titulo="No se encontró el equipo" texto={mensajeError(error)} />;

  const intentar = (fn: () => Promise<unknown>) => async () => {
    try {
      await fn();
    } catch (err) {
      avisar('Algo salió mal', mensajeError(err));
    }
  };

  return (
    <Screen>
      <View style={styles.exito}>
        <Ionicons name="checkmark-circle" size={28} color={colors.success} />
        <Text style={styles.exitoTexto}>Equipo registrado</Text>
      </View>

      <Card style={{ alignItems: 'center', gap: space.lg }}>
        <Text style={styles.folio}>{e.folio}</Text>
        <View style={styles.qrMarco}>
          <QRCode
            value={urlConsulta(e.token)}
            size={220}
            color={colors.primaryDark}
            backgroundColor={colors.white}
            ecl="M"
            getRef={(c) => (qrRef.current = c)}
          />
        </View>
        <Text style={styles.ayuda}>El cliente escanea este código para ver el avance</Text>
        <View style={{ alignSelf: 'stretch' }}>
          <InfoRow label="Cliente" value={e.clientes.nombre} />
          <InfoRow label="Equipo" value={`${TIPO_INFO[e.tipo].label} ${e.marca} ${e.modelo}`} />
          <InfoRow label="Últimos 4 del tel." value={e.clientes.telefono.slice(-4)} />
        </View>
      </Card>

      <Button
        title="Enviar por WhatsApp"
        icon="logo-whatsapp"
        variant="whatsapp"
        onPress={() => abrirWhatsApp(e.clientes.telefono, mensajeRecepcion(e))}
      />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button
          title="Imagen QR"
          icon="image-outline"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={intentar(() => compartirImagenQR(e.folio, qrRef.current))}
        />
        <Button
          title="PDF"
          icon="document-outline"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={intentar(() => compartirComprobantePDF(e, qrRef.current))}
        />
        <Button
          title="Imprimir"
          icon="print-outline"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={intentar(() => imprimirComprobante(e, qrRef.current))}
        />
      </View>

      <FotosEquipo equipoId={e.id} />

      <Button
        title="Ir a gestión del equipo"
        icon="construct-outline"
        onPress={() => router.replace({ pathname: '/tecnico/equipo/[id]', params: { id: e.id } })}
      />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Otro registro" icon="add" variant="ghost" style={{ flex: 1 }} onPress={() => router.replace('/tecnico/nuevo')} />
        <Button title="Lista" icon="list" variant="ghost" style={{ flex: 1 }} onPress={() => router.dismissTo('/tecnico')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  exito: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  exitoTexto: { fontSize: 18, fontWeight: '700', color: colors.success },
  folio: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: 0.5 },
  qrMarco: { padding: space.md, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  ayuda: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
