import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FichaCliente } from '@/components/FichaCliente';
import { Empty } from '@/components/ui';

/** /ficha?folio=TF-2026-0001&tel4=1234 — consulta manual del cliente. */
export default function FichaPorFolio() {
  const { folio, tel4 } = useLocalSearchParams<{ folio?: string; tel4?: string }>();
  const id = useMemo(() => (folio && tel4 ? { folio, tel4 } : null), [folio, tel4]);
  if (!id) return <Empty titulo="Faltan datos" texto="Escribe tu folio y teléfono para consultar." />;
  return <FichaCliente id={id} />;
}
