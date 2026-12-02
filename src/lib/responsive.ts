import { useWindowDimensions, type ViewStyle } from 'react-native';

/** Ancho a partir del cual se usa el diseño de computadora (dos columnas). */
export const ANCHO_COMPUTADORA = 900;

/** true en pantallas anchas (computadora o tablet horizontal). */
export function usePantallaAncha() {
  const { width } = useWindowDimensions();
  return width >= ANCHO_COMPUTADORA;
}

/** Estilo para centrar una pantalla con un ancho máximo (en el celular no cambia nada). */
export const columna = (maxWidth: number): ViewStyle => ({ width: '100%', maxWidth, alignSelf: 'center' });
