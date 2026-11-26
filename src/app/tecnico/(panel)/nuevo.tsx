import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { z } from 'zod';
import { Aviso, Button, Card, Chips, Field, Screen, SectionTitle } from '@/components/ui';
import { useCrearOrden } from '@/lib/api';
import { CATEGORIA_LABEL, TIPO_INFO } from '@/lib/estados';
import { fecha, soloDigitos } from '@/lib/format';
import { mensajeError } from '@/lib/supabase';
import { CATEGORIAS, TIPOS_EQUIPO } from '@/lib/types';

const esquema = z.object({
  nombre: z.string().trim().min(2, 'Escribe el nombre del cliente'),
  telefono: z.string().regex(/^\d{10}$/, 'El teléfono debe tener 10 dígitos'),
  categoria: z.enum(CATEGORIAS, { message: 'Elige una categoría' }),
  tipo: z.enum(TIPOS_EQUIPO, { message: 'Elige el tipo de equipo' }),
  marca: z.string().trim().min(1, 'Escribe la marca'),
  modelo: z.string().trim().min(1, 'Escribe el modelo'),
  serie: z.string().optional(),
  falla_reportada: z.string().trim().min(5, 'Describe la falla (mínimo 5 letras)'),
  accesorios: z.string().optional(),
  condicion_fisica: z.string().optional(),
  fecha_estimada: z.string().optional(),
  anticipo: z
    .string()
    .optional()
    .refine((v) => !v || /^\d+(\.\d{1,2})?$/.test(v), 'Cantidad no válida'),
});
type Form = z.infer<typeof esquema>;

/** Atajos de fecha estimada (evita instalar un selector de fecha). */
const ATAJOS_FECHA = [
  { label: 'Sin fecha', dias: null },
  { label: 'Mañana', dias: 1 },
  { label: '3 días', dias: 3 },
  { label: '1 semana', dias: 7 },
  { label: '2 semanas', dias: 14 },
] as const;

function enDias(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function NuevoRegistro() {
  const crear = useCrearOrden();
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Form>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: '',
      telefono: '',
      marca: '',
      modelo: '',
      serie: '',
      falla_reportada: '',
      accesorios: '',
      condicion_fisica: '',
      fecha_estimada: '',
      anticipo: '',
    },
  });

  const guardar = handleSubmit(async (f) => {
    setError(null);
    try {
      const r = await crear.mutateAsync({
        cliente: { nombre: f.nombre, telefono: f.telefono, categoria: f.categoria },
        equipo: {
          tipo: f.tipo,
          marca: f.marca,
          modelo: f.modelo,
          serie: f.serie,
          falla_reportada: f.falla_reportada,
          accesorios: f.accesorios,
          condicion_fisica: f.condicion_fisica,
          fecha_estimada: f.fecha_estimada || undefined,
          anticipo: f.anticipo ? Number(f.anticipo) : 0,
        },
      });
      router.replace({ pathname: '/tecnico/comprobante/[id]', params: { id: r.id } });
    } catch (e) {
      setError(mensajeError(e));
    }
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Card>
          <SectionTitle icon="person-outline">Cliente</SectionTitle>
          <Controller
            control={control}
            name="nombre"
            render={({ field }) => (
              <Field
                label="Nombre completo"
                placeholder="Ana López García"
                autoCapitalize="words"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.nombre?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="telefono"
            render={({ field }) => (
              <Field
                label="Teléfono (WhatsApp)"
                placeholder="5512345678"
                keyboardType="phone-pad"
                maxLength={10}
                value={field.value}
                onChangeText={(v) => field.onChange(soloDigitos(v))}
                onBlur={field.onBlur}
                error={errors.telefono?.message}
                hint="Si el cliente ya existe, se reutilizan sus datos."
              />
            )}
          />
          <Controller
            control={control}
            name="categoria"
            render={({ field }) => (
              <Chips
                label="Tipo de cliente"
                options={CATEGORIAS.map((c) => ({ value: c, label: CATEGORIA_LABEL[c] }))}
                value={field.value}
                onChange={field.onChange}
                error={errors.categoria?.message}
              />
            )}
          />
        </Card>

        <Card>
          <SectionTitle icon="hardware-chip-outline">Equipo</SectionTitle>
          <Controller
            control={control}
            name="tipo"
            render={({ field }) => (
              <Chips
                label="Tipo"
                options={TIPOS_EQUIPO.map((t) => ({ value: t, label: TIPO_INFO[t].label, icon: TIPO_INFO[t].icon }))}
                value={field.value}
                onChange={field.onChange}
                error={errors.tipo?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="marca"
            render={({ field }) => (
              <Field label="Marca" placeholder="HP, Lenovo, Samsung…" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.marca?.message} />
            )}
          />
          <Controller
            control={control}
            name="modelo"
            render={({ field }) => (
              <Field label="Modelo" placeholder="Pavilion 15, Galaxy A54…" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.modelo?.message} />
            )}
          />
          <Controller
            control={control}
            name="serie"
            render={({ field }) => (
              <Field label="Número de serie / IMEI (opcional)" autoCapitalize="characters" value={field.value} onChangeText={field.onChange} />
            )}
          />
          <Controller
            control={control}
            name="falla_reportada"
            render={({ field }) => (
              <Field
                label="Falla reportada por el cliente"
                placeholder="No enciende, se calienta, pantalla rota…"
                multiline
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.falla_reportada?.message}
              />
            )}
          />
        </Card>

        <Card>
          <SectionTitle icon="clipboard-outline">Recepción</SectionTitle>
          <Controller
            control={control}
            name="accesorios"
            render={({ field }) => (
              <Field label="Accesorios que deja" placeholder="Cargador, funda, mouse…" value={field.value} onChangeText={field.onChange} hint="Evita discusiones al momento de entregar." />
            )}
          />
          <Controller
            control={control}
            name="condicion_fisica"
            render={({ field }) => (
              <Field label="Condición física" placeholder="Rayón en tapa, falta tecla…" multiline value={field.value} onChangeText={field.onChange} hint="Después del registro podrás agregar fotos." />
            )}
          />
          <Controller
            control={control}
            name="fecha_estimada"
            render={({ field }) => (
              <Chips
                label={`Entrega estimada${field.value ? `: ${fecha(field.value)}` : ''}`}
                options={ATAJOS_FECHA.map((a) => ({ value: a.dias === null ? '' : enDias(a.dias), label: a.label }))}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            control={control}
            name="anticipo"
            render={({ field }) => (
              <Field label="Anticipo (opcional)" placeholder="0.00" keyboardType="decimal-pad" value={field.value} onChangeText={field.onChange} error={errors.anticipo?.message} />
            )}
          />
        </Card>

        {error && <Aviso tipo="error">{error}</Aviso>}
        <Button title="Guardar y generar QR" icon="qr-code" loading={crear.isPending} onPress={guardar} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
