import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Escaner } from '@/components/Escaner';
import { Aviso } from '@/components/ui';
import { buscarEquipoId } from '@/lib/api';
import { interpretarQR } from '@/lib/qr';
import { mensajeError } from '@/lib/supabase';
import { columna } from '@/lib/responsive';
import { colors, space } from '@/lib/theme';

/** El técnico escanea la etiqueta pegada al equipo y va directo a su gestión. */
export default function EscanearEtiqueta() {
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'info'; texto: string } | null>(null);

  async function alLeer(data: string) {
    const r = interpretarQR(data);
    if (!r) return setAviso({ tipo: 'error', texto: 'Ese código no es una etiqueta de TecniFix.' });
    setBuscando(true);
    setAviso({ tipo: 'info', texto: 'Buscando equipo…' });
    try {
      const id = await buscarEquipoId(r);
      if (!id) return setAviso({ tipo: 'error', texto: 'No existe un equipo con ese código.' });
      router.replace({ pathname: '/tecnico/equipo/[id]', params: { id } });
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e) });
    } finally {
      setBuscando(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      <View style={{ flex: 1 }}>
        <Escaner onLeido={alLeer} activo={!buscando} instruccion="Escanea la etiqueta del equipo" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: space.lg, gap: space.lg, ...columna(640) },
});
