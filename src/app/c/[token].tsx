import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FichaCliente } from '@/components/FichaCliente';

/**
 * /c/<token> — lo que abre el QR.
 * Funciona en la app (tecnifix://c/<token>) y en la versión web
 * (https://tu-dominio/c/<token>) para clientes que no tienen la app.
 */
export default function FichaPorToken() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const id = useMemo(() => ({ token }), [token]);
  return <FichaCliente id={id} />;
}
