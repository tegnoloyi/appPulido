import { Alert, Platform } from 'react-native';

/**
 * Diálogos propios (mismo diseño en Android y en la web) en lugar de los del sistema.
 * Se dibujan con <DialogoHost/> (montado en src/app/_layout.tsx). Si por algo no está
 * montado, se usan los del sistema como respaldo.
 */
export type Tono = 'info' | 'exito' | 'peligro' | 'advertencia';

export interface Dialogo {
  titulo: string;
  mensaje?: string;
  tono: Tono;
  /** Solo para confirmaciones: texto del botón principal */
  textoOk: string;
  /** null = aviso con un solo botón */
  textoCancelar: string | null;
  resolver: (ok: boolean) => void;
}

let mostrarDialogo: ((d: Dialogo) => void) | null = null;

/** Lo usa <DialogoHost/> para recibir los diálogos. Devuelve la función para darse de baja. */
export function registrarHostDialogos(fn: (d: Dialogo) => void) {
  mostrarDialogo = fn;
  return () => {
    if (mostrarDialogo === fn) mostrarDialogo = null;
  };
}

/** Confirmación Sí/No. Resuelve true si el usuario acepta. */
export function confirmar(
  titulo: string,
  mensaje: string,
  textoOk = 'Aceptar',
  opciones: { tono?: Tono; textoCancelar?: string } = {},
): Promise<boolean> {
  const tono = opciones.tono ?? 'info';
  const textoCancelar = opciones.textoCancelar ?? 'Cancelar';
  return new Promise((resolve) => {
    if (mostrarDialogo) {
      mostrarDialogo({ titulo, mensaje, tono, textoOk, textoCancelar, resolver: resolve });
    } else if (Platform.OS === 'web') {
      resolve(window.confirm(`${titulo}\n\n${mensaje}`));
    } else {
      Alert.alert(titulo, mensaje, [
        { text: textoCancelar, style: 'cancel', onPress: () => resolve(false) },
        { text: textoOk, onPress: () => resolve(true) },
      ]);
    }
  });
}

const PARECE_ERROR = /^(no se pudo|algo salió mal|error|sin permiso|no disponible|no autorizado)/i;
const PARECE_FALTA = /^(falta|atención|revisa)/i;

/** Aviso con un solo botón. Si no se indica el tono, se deduce del título ("No se pudo…" = error). */
export function avisar(titulo: string, mensaje?: string, tono?: Tono): Promise<void> {
  const t: Tono = tono ?? (PARECE_ERROR.test(titulo) ? 'peligro' : PARECE_FALTA.test(titulo) ? 'advertencia' : 'info');
  return new Promise((resolve) => {
    if (mostrarDialogo) {
      mostrarDialogo({ titulo, mensaje, tono: t, textoOk: 'Entendido', textoCancelar: null, resolver: () => resolve() });
    } else if (Platform.OS === 'web') {
      window.alert(mensaje ? `${titulo}\n\n${mensaje}` : titulo);
      resolve();
    } else {
      Alert.alert(titulo, mensaje, [{ text: 'OK', onPress: () => resolve() }]);
    }
  });
}
