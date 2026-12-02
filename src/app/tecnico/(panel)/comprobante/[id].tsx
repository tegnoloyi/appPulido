import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { FotosEquipo } from '@/components/FotosEquipo';
import { Button, Card, Empty, InfoRow, Loading, Screen } from '@/components/ui';
import { useEquipo } from '@/lib/api';
import { compartirComprobantePDF, compartirImagenQR, imprimirComprobante, type QrRef } from '@/lib/compartir';
import { avisar, confirmar } from '@/lib/confirm';
import { TIPO_INFO } from '@/lib/estados';
import { urlConsulta } from '@/lib/qr';
import { mensajeError } from '@/lib/supabase';
import { colors, radius, space } from '@/lib/theme';
import { abrirWhatsApp, esperarRegreso, mensajeRecepcion } from '@/lib/whatsapp';

export default function Comprobante() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: e, isLoading, error } = useEquipo(id);
  const qrRef = useRef<QrRef>(null);
  // Si el panel se bloquea mientras el técnico está en WhatsApp, ya no se ofrece el QR
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  if (isLoading) return <Loading />;
  if (error || !e) return <Empty titulo="No se encontró el equipo" texto={mensajeError(error)} />;

  const intentar = async (fn: () => Promise<unknown>) => {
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
            size={160}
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
        onPress={() => void intentar(async () => {
          // 1) chat del cliente por número (no hace falta tenerlo en contactos) con folio y link
          const abierto = await abrirWhatsApp(e.clientes.telefono, mensajeRecepcion(e));
          if (!abierto || Platform.OS === 'web') return;
          // 2) al regresar, ofrecer la imagen del QR: su chat ya aparece en "recientes" de WhatsApp
          if (!(await esperarRegreso()) || !montado.current) return;
          const enviarQR = await confirmar(
            '¿Enviar también el QR?',
            `Elige WhatsApp y busca el chat de ${e.clientes.nombre.split(' ')[0]} en los recientes (aunque no lo tengas guardado).`,
            'Enviar QR',
          );
          if (enviarQR && montado.current) await compartirImagenQR(e.folio, qrRef.current);
        })}
      />
      {Platform.OS !== 'web' && (
        <Text style={styles.ayuda}>
          Se abre el chat del cliente aunque no lo tengas en tus contactos. Al regresar te ofrece mandarle también la
          imagen del QR.
        </Text>
      )}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button
          title="Imagen QR"
          icon="image-outline"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => void intentar(() => compartirImagenQR(e.folio, qrRef.current))}
        />
        <Button
          title="PDF"
          icon="document-outline"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => void intentar(() => compartirComprobantePDF(e, qrRef.current))}
        />
        <Button
          title="Imprimir"
          icon="print-outline"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => void intentar(() => imprimirComprobante(e, qrRef.current))}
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
