import * as ImagePicker from 'expo-image-picker';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFotos, useSubirFoto } from '@/lib/api';
import { avisar } from '@/lib/confirm';
import { mensajeError } from '@/lib/supabase';
import { colors, radius, space } from '@/lib/theme';
import { Button, Card, SectionTitle } from './ui';

const MAX_FOTOS = 6;

/** Fotos del estado físico al recibir el equipo (protege al taller ante reclamos). */
export function FotosEquipo({ equipoId }: { equipoId: string }) {
  const { data: fotos = [], isLoading } = useFotos(equipoId);
  const subir = useSubirFoto(equipoId);

  async function agregar(origen: 'camara' | 'galeria') {
    try {
      const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
      if (origen === 'camara') {
        const permiso = await ImagePicker.requestCameraPermissionsAsync();
        if (!permiso.granted) return avisar('Sin permiso', 'Permite el uso de la cámara para tomar fotos.');
      }
      const r =
        origen === 'camara'
          ? await ImagePicker.launchCameraAsync(opciones)
          : await ImagePicker.launchImageLibraryAsync(opciones);
      if (r.canceled) return;
      await subir.mutateAsync({ uri: r.assets[0].uri, mimeType: r.assets[0].mimeType });
    } catch (e) {
      avisar('No se pudo subir la foto', mensajeError(e));
    }
  }

  return (
    <Card>
      <SectionTitle icon="images-outline">Fotos de recepción ({fotos.length}/{MAX_FOTOS})</SectionTitle>
      {fotos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {fotos.map((f) => (
            <Pressable key={f.id}>
              <Image source={{ uri: f.url }} style={styles.foto} />
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        !isLoading && (
          <View style={styles.vacio}>
            <Ionicons name="camera-outline" size={22} color={colors.textMuted} />
            <Text style={styles.vacioTexto}>Toma fotos de golpes, rayones o piezas faltantes.</Text>
          </View>
        )
      )}
      {fotos.length < MAX_FOTOS && (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button
            title="Cámara"
            icon="camera"
            variant="secondary"
            style={{ flex: 1 }}
            loading={subir.isPending}
            onPress={() => agregar('camara')}
          />
          <Button
            title="Galería"
            icon="image"
            variant="secondary"
            style={{ flex: 1 }}
            disabled={subir.isPending}
            onPress={() => agregar('galeria')}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  foto: { width: 110, height: 110, borderRadius: radius.md, backgroundColor: colors.border },
  vacio: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  vacioTexto: { flex: 1, color: colors.textMuted, fontSize: 13 },
});
