import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TEMAS, type Tema } from '@/lib/faq';
import { columna } from '@/lib/responsive';
import { colors, radius, space } from '@/lib/theme';

type Mensaje = { de: 'bot' | 'yo'; texto: string };

const BIENVENIDA: Mensaje = {
  de: 'bot',
  texto: '¡Hola! Soy el asistente de TecniFix 🤖\n¿Sobre qué tema tienes dudas?',
};

/** Chatbot sencillo por opciones: sin escribir, sin servidor, sin costo. */
export default function Faq() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([BIENVENIDA]);
  const [tema, setTema] = useState<Tema | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const agregar = (...m: Mensaje[]) => setMensajes((prev) => [...prev, ...m]);

  const elegirTema = (t: Tema) => {
    setTema(t);
    agregar({ de: 'yo', texto: `${t.emoji} ${t.titulo}` }, { de: 'bot', texto: 'Elige tu pregunta:' });
  };

  const opciones: { label: string; onPress: () => void }[] = tema
    ? [
        ...tema.preguntas.map((p) => ({
          label: p.pregunta,
          onPress: () => agregar({ de: 'yo', texto: p.pregunta }, { de: 'bot', texto: p.respuesta }),
        })),
        {
          label: '↩ Otros temas',
          onPress: () => {
            setTema(null);
            agregar({ de: 'bot', texto: '¿Sobre qué otro tema tienes dudas?' });
          },
        },
      ]
    : [
        ...TEMAS.map((t) => ({ label: `${t.emoji} ${t.titulo}`, onPress: () => elegirTema(t) })),
        { label: '🔎 Consultar mi equipo', onPress: () => router.replace('/consultar') },
      ];

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.chat}
        // Baja al último mensaje cada vez que crece la conversación
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {mensajes.map((m, i) => (
          <View key={i} style={[styles.burbuja, m.de === 'yo' ? styles.yo : styles.bot]}>
            <Text style={[styles.texto, m.de === 'yo' && { color: colors.white }]}>{m.texto}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.opciones}>
        {opciones.map((o) => (
          <Pressable
            key={o.label}
            onPress={o.onPress}
            style={({ pressed }) => [styles.opcion, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Text style={styles.opcionTexto}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, ...columna(760) },
  chat: { padding: space.lg, gap: space.sm },
  burbuja: { maxWidth: '85%', padding: space.md, borderRadius: radius.lg },
  bot: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  yo: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  texto: { fontSize: 15, color: colors.text, lineHeight: 21 },
  opciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    padding: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.white,
  },
  opcion: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 8,
  },
  opcionTexto: { color: colors.primary, fontWeight: '600', fontSize: 14 },
});
