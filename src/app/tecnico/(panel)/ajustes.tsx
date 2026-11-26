import { router } from 'expo-router';
import { Button, Card, InfoRow, Screen, SectionTitle } from '@/components/ui';
import { confirmar } from '@/lib/confirm';
import { useAuth } from '@/providers/AuthProvider';

export default function Ajustes() {
  const { session, tecnicoNombre, esAdmin, bloquear, cerrarSesion, biometriaDisponible } = useAuth();

  return (
    <Screen>
      <Card>
        <SectionTitle icon="person-circle-outline">Mi cuenta</SectionTitle>
        <InfoRow label="Nombre" value={tecnicoNombre ?? '—'} />
        <InfoRow label="Correo" value={session?.user.email} />
        <InfoRow label="Rol" value={esAdmin ? 'Administrador' : 'Técnico'} />
        <InfoRow label="Huella / Face ID" value={biometriaDisponible ? 'Disponible' : 'No disponible'} />
      </Card>

      {esAdmin && (
        <Button title="Administrar técnicos" icon="people-outline" onPress={() => router.push('/tecnico/tecnicos')} />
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
