import * as Crypto from 'expo-crypto';
import { secureStorage } from './secureStorage';

// El PIN NO es la seguridad real (esa es la sesión de Supabase + RLS).
// Es un candado rápido para que, con el teléfono del taller desbloqueado,
// nadie entre al panel. Se guarda solo como hash con sal, por usuario.

export const MAX_INTENTOS = 5;

const keyPin = (userId: string) => `tecnifix_pin_${userId}`;
const keyIntentos = (userId: string) => `tecnifix_pin_intentos_${userId}`;

async function hash(sal: string, pin: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${sal}:${pin}`);
}

export async function tienePin(userId: string) {
  return Boolean(await secureStorage.get(keyPin(userId)));
}

export async function guardarPin(userId: string, pin: string) {
  const sal = Crypto.randomUUID();
  await secureStorage.set(keyPin(userId), `${sal}:${await hash(sal, pin)}`);
  await secureStorage.remove(keyIntentos(userId));
}

export async function borrarPin(userId: string) {
  await secureStorage.remove(keyPin(userId));
  await secureStorage.remove(keyIntentos(userId));
}

/** Devuelve si el PIN es correcto y cuántos intentos quedan. */
export async function verificarPin(userId: string, pin: string) {
  const guardado = await secureStorage.get(keyPin(userId));
  if (!guardado) return { ok: false, restantes: 0 };
  const [sal, esperado] = guardado.split(':');
  if ((await hash(sal, pin)) === esperado) {
    await secureStorage.remove(keyIntentos(userId));
    return { ok: true, restantes: MAX_INTENTOS };
  }
  const intentos = Number((await secureStorage.get(keyIntentos(userId))) ?? '0') + 1;
  await secureStorage.set(keyIntentos(userId), String(intentos));
  return { ok: false, restantes: Math.max(0, MAX_INTENTOS - intentos) };
}
