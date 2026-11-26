// =====================================================================
//  Edge Function "tecnicos" — administración de técnicos (solo admins)
//  Despliegue: Dashboard → Edge Functions → Deploy a new function →
//  Via Editor → nombre: tecnicos → pega este archivo → Deploy function.
//  Deja "Verify JWT" ACTIVADO (es el valor por defecto).
//
//  La secret key vive solo aquí (en el servidor de Supabase), nunca en la app.
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

class ErrorUsuario extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

function secretKey(): string {
  const nuevas = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (nuevas) {
    try {
      const llaves = JSON.parse(nuevas) as Record<string, string>;
      const llave = llaves['default'] ?? Object.values(llaves)[0];
      if (llave) return llave;
    } catch {
      /* se intenta la legacy */
    }
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  throw new Error('La función no tiene acceso a la secret key del proyecto.');
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const BAN_PERMANENTE = '876000h'; // 100 años
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarPassword(p: unknown): string {
  if (typeof p !== 'string' || p.length < 8)
    throw new ErrorUsuario('La contraseña debe tener al menos 8 caracteres.');
  return p;
}

/** Evita quedarse sin ningún administrador activo. */
async function asegurarOtroAdmin(excluirId: string) {
  const { count, error } = await admin
    .from('tecnicos')
    .select('id', { count: 'exact', head: true })
    .eq('rol', 'admin')
    .eq('activo', true)
    .neq('id', excluirId);
  if (error) throw error;
  if (!count) throw new ErrorUsuario('Debe quedar al menos un administrador activo.');
}

async function obtenerTecnico(id: unknown) {
  if (typeof id !== 'string') throw new ErrorUsuario('Falta el técnico.');
  const { data, error } = await admin.from('tecnicos').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new ErrorUsuario('Técnico no encontrado.', 404);
  return data as { id: string; nombre: string; rol: string; activo: boolean };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  try {
    // 1) ¿Quién llama? (el token de sesión del usuario viene en Authorization)
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) throw new ErrorUsuario('Inicia sesión primero.', 401);
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) throw new ErrorUsuario('Tu sesión expiró. Vuelve a entrar.', 401);
    const yo = auth.user;

    // 2) ¿Es admin activo?
    const { data: perfil } = await admin
      .from('tecnicos')
      .select('rol, activo')
      .eq('id', yo.id)
      .maybeSingle();
    if (!perfil?.activo || perfil.rol !== 'admin')
      throw new ErrorUsuario('Solo un administrador puede hacer esto.', 403);

    const body = await req.json().catch(() => ({}));

    switch (body.accion) {
      case 'listar': {
        const { data: tecnicos, error } = await admin
          .from('tecnicos')
          .select('id, nombre, rol, activo, created_at')
          .order('created_at');
        if (error) throw error;
        const { data: usuarios, error: e2 } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        if (e2) throw e2;
        const porId = new Map(usuarios.users.map((u) => [u.id, u]));
        return json({
          tecnicos: tecnicos.map((t) => ({
            ...t,
            email: porId.get(t.id)?.email ?? null,
            ultimo_acceso: porId.get(t.id)?.last_sign_in_at ?? null,
            soy_yo: t.id === yo.id,
          })),
        });
      }

      case 'crear': {
        const nombre = String(body.nombre ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = validarPassword(body.password);
        const rol = body.rol === 'admin' ? 'admin' : 'tecnico';
        if (nombre.length < 2) throw new ErrorUsuario('Escribe el nombre del técnico.');
        if (!EMAIL_RE.test(email)) throw new ErrorUsuario('El correo no es válido.');

        const { data: creado, error } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { nombre },
        });
        if (error) {
          if (/already|registered|exists/i.test(error.message))
            throw new ErrorUsuario('Ya existe una cuenta con ese correo.');
          throw error;
        }
        const { error: e2 } = await admin
          .from('tecnicos')
          .insert({ id: creado.user.id, nombre, rol, activo: true });
        if (e2) {
          await admin.auth.admin.deleteUser(creado.user.id); // deshacer
          throw e2;
        }
        return json({ ok: true, id: creado.user.id });
      }

      case 'activar': {
        const t = await obtenerTecnico(body.id);
        const activo = Boolean(body.activo);
        if (!activo && t.id === yo.id) throw new ErrorUsuario('No puedes desactivarte a ti mismo.');
        if (!activo && t.rol === 'admin') await asegurarOtroAdmin(t.id);
        const { error } = await admin.from('tecnicos').update({ activo }).eq('id', t.id);
        if (error) throw error;
        // Bloquear también la cuenta de Auth para que su sesión no pueda renovarse
        const { error: e2 } = await admin.auth.admin.updateUserById(t.id, {
          ban_duration: activo ? 'none' : BAN_PERMANENTE,
        });
        if (e2) throw e2;
        return json({ ok: true });
      }

      case 'cambiar_rol': {
        const t = await obtenerTecnico(body.id);
        const rol = body.rol === 'admin' ? 'admin' : 'tecnico';
        if (rol === 'tecnico' && t.rol === 'admin') await asegurarOtroAdmin(t.id);
        const { error } = await admin.from('tecnicos').update({ rol }).eq('id', t.id);
        if (error) throw error;
        return json({ ok: true });
      }

      case 'cambiar_password': {
        const t = await obtenerTecnico(body.id);
        const password = validarPassword(body.password);
        const { error } = await admin.auth.admin.updateUserById(t.id, { password });
        if (error) throw error;
        return json({ ok: true });
      }

      case 'cambiar_nombre': {
        const t = await obtenerTecnico(body.id);
        const nombre = String(body.nombre ?? '').trim();
        if (nombre.length < 2) throw new ErrorUsuario('Escribe el nombre del técnico.');
        const { error } = await admin.from('tecnicos').update({ nombre }).eq('id', t.id);
        if (error) throw error;
        return json({ ok: true });
      }

      default:
        throw new ErrorUsuario('Acción no válida.');
    }
  } catch (e) {
    const status = e instanceof ErrorUsuario ? e.status : 500;
    const mensaje = e instanceof Error ? e.message : String(e);
    if (status === 500) console.error(e);
    return json({ error: mensaje }, status);
  }
});
