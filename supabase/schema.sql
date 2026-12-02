-- =====================================================================
--  TecniFix — Esquema de base de datos para Supabase
--  Pegar completo en: Supabase Dashboard → SQL Editor → New query → Run
--  Es idempotente en lo posible; para reinstalar desde cero usa reset.sql
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tipos fijos (la base garantiza que solo existan estos valores)
-- ---------------------------------------------------------------------
do $$ begin
  create type estado_servicio as enum
    ('recibido', 'en_diagnostico', 'en_mantenimiento', 'listo_entrega', 'entregado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type categoria_cliente as enum ('estudiante', 'profesor', 'familia', 'negocio');
exception when duplicate_object then null; end $$;

do $$ begin
  create type tipo_equipo as enum ('laptop', 'pc', 'celular', 'tablet', 'consola', 'otro');
exception when duplicate_object then null; end $$;

-- Orden numérico de cada estado (para validar avances)
create or replace function public.estado_orden(e estado_servicio)
returns int language sql immutable as $$
  select array_position(enum_range(null::estado_servicio), e)
$$;

-- ---------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------

-- Técnicos: solo los usuarios de Auth que estén aquí pueden operar el panel
create table if not exists public.tecnicos (
  id         uuid primary key references auth.users (id) on delete cascade,
  nombre     text not null,
  activo     boolean not null default true,
  created_at timestamptz not null default now()
);
-- Rol: 'admin' puede dar de alta/baja técnicos desde la app (vía Edge Function)
alter table public.tecnicos
  add column if not exists rol text not null default 'tecnico'
  check (rol in ('admin', 'tecnico'));

create table if not exists public.clientes (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null check (length(trim(nombre)) >= 2),
  telefono   text not null unique check (telefono ~ '^[0-9]{10}$'),
  categoria  categoria_cliente not null,
  created_at timestamptz not null default now()
);

-- Contador de folios por año (TF-2026-0001, TF-2026-0002, ...)
create table if not exists public.folio_contadores (
  anio   int primary key,
  ultimo int not null default 0
);

create table if not exists public.equipos (
  id                   uuid primary key default gen_random_uuid(),
  folio                text not null unique,
  -- Token aleatorio que va dentro del QR (el folio se puede adivinar, el token no)
  token                text not null unique
                         default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  cliente_id           uuid not null references public.clientes (id),
  tecnico_id           uuid references public.tecnicos (id),

  -- Recepción
  tipo                 tipo_equipo not null,
  marca                text not null,
  modelo               text not null,
  serie                text,              -- número de serie o IMEI
  falla_reportada      text not null,
  accesorios           text,              -- "cargador, funda"
  condicion_fisica     text,              -- "pantalla rayada esquina sup. derecha"
  fecha_estimada       date,
  anticipo             numeric(10,2) not null default 0 check (anticipo >= 0),

  -- Diagnóstico y presupuesto
  diagnostico          text,
  presupuesto          numeric(10,2) check (presupuesto >= 0),
  presupuesto_aprobado boolean,           -- null = pendiente de respuesta del cliente
  presupuesto_respondido_at timestamptz,
  presupuesto_at       timestamptz,       -- cuándo se fijó el presupuesto (alerta si no responden)

  -- Cierre
  servicio_realizado   text,
  recomendaciones      text,
  costo_final          numeric(10,2) check (costo_final >= 0),
  garantia_dias        int not null default 30 check (garantia_dias between 0 and 365),

  estado               estado_servicio not null default 'recibido',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  entregado_at         timestamptz
);

create index if not exists equipos_estado_idx   on public.equipos (estado);
create index if not exists equipos_cliente_idx  on public.equipos (cliente_id);
create index if not exists equipos_updated_idx  on public.equipos (updated_at desc);

-- Bitácora: solo se inserta (por trigger), nunca se edita ni se borra
create table if not exists public.historial (
  id         bigint generated always as identity primary key,
  equipo_id  uuid not null references public.equipos (id) on delete cascade,
  estado     estado_servicio not null,
  nota       text,
  tecnico_id uuid references public.tecnicos (id),
  created_at timestamptz not null default now()
);
create index if not exists historial_equipo_idx on public.historial (equipo_id, created_at);

-- Fotos de recepción (archivos en Storage, bucket privado "fotos-equipos")
create table if not exists public.fotos (
  id         bigint generated always as identity primary key,
  equipo_id  uuid not null references public.equipos (id) on delete cascade,
  path       text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. Funciones auxiliares
-- ---------------------------------------------------------------------

-- ¿El usuario actual es un técnico activo?
create or replace function public.es_tecnico()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tecnicos where id = auth.uid() and activo)
$$;

-- ¿El usuario actual es administrador activo?
create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tecnicos where id = auth.uid() and activo and rol = 'admin')
$$;

-- Siguiente folio, atómico aunque dos técnicos guarden al mismo tiempo
create or replace function public.siguiente_folio()
returns text language plpgsql security definer set search_path = public as $$
declare
  v_anio int := extract(year from now())::int;
  v_num  int;
begin
  insert into folio_contadores (anio, ultimo) values (v_anio, 1)
  on conflict (anio) do update set ultimo = folio_contadores.ultimo + 1
  returning ultimo into v_num;
  return format('TF-%s-%s', v_anio, lpad(v_num::text, 4, '0'));
end $$;
revoke execute on function public.siguiente_folio() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Triggers: reglas de negocio garantizadas por la base
-- ---------------------------------------------------------------------

-- Antes de actualizar: validar avance de estado y requisitos
create or replace function public.equipos_before_update()
returns trigger language plpgsql as $$
declare
  v_nota  text := nullif(current_setting('tecnifix.nota', true), '');
  v_salto int;
begin
  new.updated_at := now();

  -- Si cambia el presupuesto, la aprobación anterior ya no vale
  if new.presupuesto is distinct from old.presupuesto then
    new.presupuesto_aprobado := null;
    new.presupuesto_respondido_at := null;
    new.presupuesto_at := case when new.presupuesto is null then null else now() end;
  end if;

  if new.estado is distinct from old.estado then
    v_salto := estado_orden(new.estado) - estado_orden(old.estado);

    if old.estado = 'entregado' then
      raise exception 'El equipo ya fue entregado; no se puede cambiar su estado.';
    end if;
    if v_salto > 1 then
      raise exception 'Solo se puede avanzar un estado a la vez.';
    end if;
    if v_salto < -1 then
      raise exception 'Solo se puede regresar un estado a la vez.';
    end if;
    if v_salto = -1 and v_nota is null then
      raise exception 'Para regresar de estado debes escribir el motivo.';
    end if;

    if new.estado = 'en_mantenimiento' and coalesce(trim(new.diagnostico), '') = '' then
      raise exception 'Captura el diagnóstico antes de pasar a mantenimiento.';
    end if;
    if new.estado = 'listo_entrega' and coalesce(trim(new.servicio_realizado), '') = '' then
      raise exception 'Captura el servicio realizado antes de marcarlo listo para entrega.';
    end if;
    if new.estado = 'entregado' then
      new.entregado_at := now();
      if new.costo_final is null then
        new.costo_final := coalesce(new.presupuesto, 0);
      end if;
    end if;
  end if;

  return new;
end $$;

drop trigger if exists equipos_before_update on public.equipos;
create trigger equipos_before_update
  before update on public.equipos
  for each row execute function public.equipos_before_update();

-- Después de insertar: primera fila del historial
create or replace function public.equipos_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into historial (equipo_id, estado, nota, tecnico_id)
  values (new.id, new.estado, 'Equipo recibido en el taller', auth.uid());
  return new;
end $$;

drop trigger if exists equipos_after_insert on public.equipos;
create trigger equipos_after_insert
  after insert on public.equipos
  for each row execute function public.equipos_after_insert();

-- Después de actualizar: cada guardado deja rastro en el historial
create or replace function public.equipos_after_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_nota    text := nullif(current_setting('tecnifix.nota', true), '');
  v_cambios text[] := '{}';
  v_tecnico uuid := case when es_tecnico() then auth.uid() end;
begin
  if new.estado is distinct from old.estado then
    insert into historial (equipo_id, estado, nota, tecnico_id)
    values (new.id, new.estado, v_nota, v_tecnico);
    return new;
  end if;

  if new.presupuesto_aprobado is distinct from old.presupuesto_aprobado
     and new.presupuesto_aprobado is not null then
    -- v_nota viene de registrar_respuesta_presupuesto (técnico: por teléfono / en persona);
    -- si el cliente respondió desde su ficha no hay nota ni técnico.
    insert into historial (equipo_id, estado, nota, tecnico_id)
    values (new.id, new.estado,
            coalesce(v_nota,
                     case when new.presupuesto_aprobado
                          then 'El cliente aprobó el presupuesto'
                          else 'El cliente rechazó el presupuesto' end),
            case when v_nota is not null then v_tecnico end);
    return new;
  end if;

  if new.diagnostico        is distinct from old.diagnostico        then v_cambios := array_append(v_cambios, 'diagnóstico'); end if;
  if new.presupuesto        is distinct from old.presupuesto        then v_cambios := array_append(v_cambios, 'presupuesto'); end if;
  if new.servicio_realizado is distinct from old.servicio_realizado then v_cambios := array_append(v_cambios, 'servicio realizado'); end if;
  if new.recomendaciones    is distinct from old.recomendaciones    then v_cambios := array_append(v_cambios, 'recomendaciones'); end if;
  if new.costo_final        is distinct from old.costo_final        then v_cambios := array_append(v_cambios, 'costo final'); end if;
  if new.fecha_estimada     is distinct from old.fecha_estimada     then v_cambios := array_append(v_cambios, 'fecha estimada'); end if;

  if array_length(v_cambios, 1) > 0 then
    insert into historial (equipo_id, estado, nota, tecnico_id)
    values (new.id, new.estado, 'Se actualizó: ' || array_to_string(v_cambios, ', '), v_tecnico);
  end if;
  return new;
end $$;

drop trigger if exists equipos_after_update on public.equipos;
create trigger equipos_after_update
  after update on public.equipos
  for each row execute function public.equipos_after_update();

-- ---------------------------------------------------------------------
-- 5. Funciones que llama la app (RPC)
-- ---------------------------------------------------------------------

-- Técnico: alta completa en UNA transacción (cliente → equipo → historial)
create or replace function public.crear_orden(p_cliente jsonb, p_equipo jsonb)
returns table (id uuid, folio text, token text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_cliente_id uuid;
  v_id         uuid;
  v_folio      text;
  v_token      text;
begin
  if not es_tecnico() then
    raise exception 'No autorizado';
  end if;

  -- Si el teléfono ya existe se reutiliza el cliente (y se actualizan sus datos)
  insert into clientes (nombre, telefono, categoria)
  values (trim(p_cliente->>'nombre'), p_cliente->>'telefono',
          (p_cliente->>'categoria')::categoria_cliente)
  on conflict (telefono) do update
    set nombre = excluded.nombre, categoria = excluded.categoria
  returning clientes.id into v_cliente_id;

  insert into equipos (folio, cliente_id, tecnico_id, tipo, marca, modelo, serie,
                       falla_reportada, accesorios, condicion_fisica,
                       fecha_estimada, anticipo)
  values (siguiente_folio(), v_cliente_id, auth.uid(),
          (p_equipo->>'tipo')::tipo_equipo,
          trim(p_equipo->>'marca'),
          trim(p_equipo->>'modelo'),
          nullif(trim(p_equipo->>'serie'), ''),
          trim(p_equipo->>'falla_reportada'),
          nullif(trim(p_equipo->>'accesorios'), ''),
          nullif(trim(p_equipo->>'condicion_fisica'), ''),
          nullif(p_equipo->>'fecha_estimada', '')::date,
          coalesce(nullif(p_equipo->>'anticipo', '')::numeric, 0))
  returning equipos.id, equipos.folio, equipos.token into v_id, v_folio, v_token;

  return query select v_id, v_folio, v_token;
end $$;

-- Técnico: cambiar estado con nota opcional (obligatoria si se regresa)
create or replace function public.cambiar_estado(
  p_equipo_id uuid, p_estado estado_servicio, p_nota text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_tecnico() then
    raise exception 'No autorizado';
  end if;
  perform set_config('tecnifix.nota', coalesce(p_nota, ''), true);
  update equipos set estado = p_estado where id = p_equipo_id;
  if not found then
    raise exception 'Equipo no encontrado';
  end if;
end $$;

-- Interno: localizar un equipo por token, o por folio + últimos 4 del teléfono
create or replace function public.resolver_equipo(
  p_token text, p_folio text, p_tel4 text)
returns uuid language sql stable security definer set search_path = public as $$
  select e.id
  from equipos e join clientes c on c.id = e.cliente_id
  where (p_token is not null and e.token = p_token)
     or (p_token is null and p_folio is not null and p_tel4 is not null
         and e.folio = upper(trim(p_folio))
         and right(c.telefono, 4) = p_tel4)
  limit 1
$$;
revoke execute on function public.resolver_equipo(text, text, text) from public, anon, authenticated;

-- Cliente (sin sesión): ficha pública con SOLO los datos que puede ver
create or replace function public.consultar_equipo(
  p_token text default null, p_folio text default null, p_tel4 text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_id uuid := resolver_equipo(p_token, p_folio, p_tel4);
begin
  if v_id is null then
    return null;
  end if;

  return (
    select jsonb_build_object(
      'folio', e.folio,
      'token', e.token,
      'estado', e.estado,
      'tipo', e.tipo, 'marca', e.marca, 'modelo', e.modelo,
      'falla_reportada', e.falla_reportada,
      'accesorios', e.accesorios,
      'fecha_estimada', e.fecha_estimada,
      'diagnostico', e.diagnostico,
      'presupuesto', e.presupuesto,
      'presupuesto_aprobado', e.presupuesto_aprobado,
      'anticipo', e.anticipo,
      'servicio_realizado', e.servicio_realizado,
      'recomendaciones', e.recomendaciones,
      'costo_final', e.costo_final,
      'garantia_dias', e.garantia_dias,
      'created_at', e.created_at,
      'entregado_at', e.entregado_at,
      -- Solo el primer nombre; nunca el teléfono completo
      'cliente_nombre', split_part(c.nombre, ' ', 1),
      'historial', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'estado', h.estado, 'nota', h.nota, 'created_at', h.created_at)
               order by h.created_at)
        from historial h where h.equipo_id = e.id), '[]'::jsonb)
    )
    from equipos e join clientes c on c.id = e.cliente_id
    where e.id = v_id
  );
end $$;

-- Cliente (sin sesión): aprobar o rechazar el presupuesto
create or replace function public.responder_presupuesto(
  p_aprobado boolean,
  p_token text default null, p_folio text default null, p_tel4 text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := resolver_equipo(p_token, p_folio, p_tel4);
begin
  if v_id is null then
    raise exception 'Equipo no encontrado';
  end if;

  update equipos
     set presupuesto_aprobado = p_aprobado,
         presupuesto_respondido_at = now()
   where id = v_id
     and presupuesto is not null
     and presupuesto_aprobado is null
     and estado in ('recibido', 'en_diagnostico');

  if not found then
    raise exception 'Este presupuesto ya no se puede responder.';
  end if;
end $$;

-- Técnico: registrar la respuesta que el cliente dio por teléfono o en persona
create or replace function public.registrar_respuesta_presupuesto(
  p_equipo_id uuid, p_aprobado boolean, p_medio text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_tecnico text;
begin
  if not es_tecnico() then
    raise exception 'No autorizado';
  end if;
  if p_medio not in ('telefono', 'en_persona') then
    raise exception 'Medio no válido';
  end if;
  select nombre into v_tecnico from tecnicos where id = auth.uid();

  perform set_config('tecnifix.nota', format('El cliente %s el presupuesto %s (registrado por %s)',
    case when p_aprobado then 'aprobó' else 'rechazó' end,
    case when p_medio = 'telefono' then 'por teléfono' else 'en persona' end,
    v_tecnico), true);

  update equipos
     set presupuesto_aprobado = p_aprobado,
         presupuesto_respondido_at = now()
   where id = p_equipo_id
     and presupuesto is not null
     and presupuesto_aprobado is null
     and estado <> 'entregado';

  if not found then
    raise exception 'Este presupuesto ya fue respondido o el equipo ya se entregó.';
  end if;
end $$;

grant execute on function public.consultar_equipo(text, text, text) to anon, authenticated;
grant execute on function public.registrar_respuesta_presupuesto(uuid, boolean, text) to authenticated;
grant execute on function public.responder_presupuesto(boolean, text, text, text) to anon, authenticated;
grant execute on function public.crear_orden(jsonb, jsonb) to authenticated;
grant execute on function public.cambiar_estado(uuid, estado_servicio, text) to authenticated;
grant execute on function public.es_tecnico() to authenticated;
grant execute on function public.es_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 6. Row Level Security: sin esto la base queda abierta a cualquiera
-- ---------------------------------------------------------------------
alter table public.tecnicos         enable row level security;
alter table public.clientes         enable row level security;
alter table public.equipos          enable row level security;
alter table public.historial        enable row level security;
alter table public.fotos            enable row level security;
alter table public.folio_contadores enable row level security;  -- sin políticas = nadie

drop policy if exists tecnicos_select on public.tecnicos;
create policy tecnicos_select on public.tecnicos
  for select to authenticated using (es_tecnico());

drop policy if exists clientes_tecnico on public.clientes;
create policy clientes_tecnico on public.clientes
  for all to authenticated using (es_tecnico()) with check (es_tecnico());

-- Equipos: el técnico lee, crea y edita; NADIE borra (no hay política DELETE)
drop policy if exists equipos_select on public.equipos;
create policy equipos_select on public.equipos
  for select to authenticated using (es_tecnico());
drop policy if exists equipos_insert on public.equipos;
create policy equipos_insert on public.equipos
  for insert to authenticated with check (es_tecnico());
drop policy if exists equipos_update on public.equipos;
create policy equipos_update on public.equipos
  for update to authenticated using (es_tecnico()) with check (es_tecnico());

-- Historial: solo lectura para técnicos; lo escriben únicamente los triggers
drop policy if exists historial_select on public.historial;
create policy historial_select on public.historial
  for select to authenticated using (es_tecnico());

drop policy if exists fotos_tecnico on public.fotos;
create policy fotos_tecnico on public.fotos
  for all to authenticated using (es_tecnico()) with check (es_tecnico());

-- ---------------------------------------------------------------------
-- 7. Storage: bucket privado para fotos de recepción
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('fotos-equipos', 'fotos-equipos', false)
on conflict (id) do nothing;

drop policy if exists fotos_equipos_tecnico on storage.objects;
create policy fotos_equipos_tecnico on storage.objects
  for all to authenticated
  using (bucket_id = 'fotos-equipos' and public.es_tecnico())
  with check (bucket_id = 'fotos-equipos' and public.es_tecnico());

-- ---------------------------------------------------------------------
-- 7b. Foto de perfil del técnico (bucket privado "avatares")
-- ---------------------------------------------------------------------
-- 1. Dónde está guardada la foto (ruta dentro del bucket "avatares")
alter table public.tecnicos add column if not exists foto_path text;

-- 2. Bucket privado para las fotos (se ven con URLs firmadas, como las de los equipos)
insert into storage.buckets (id, name, public)
values ('avatares', 'avatares', false)
on conflict (id) do nothing;

-- Cualquier técnico activo puede VER las fotos de sus compañeros
drop policy if exists avatares_ver on storage.objects;
create policy avatares_ver on storage.objects
  for select to authenticated
  using (bucket_id = 'avatares' and public.es_tecnico());

-- Cada técnico solo puede subir / cambiar / borrar archivos de SU carpeta (<su id>/...)
drop policy if exists avatares_subir on storage.objects;
create policy avatares_subir on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatares' and public.es_tecnico()
              and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatares_cambiar on storage.objects;
create policy avatares_cambiar on storage.objects
  for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatares_borrar on storage.objects;
create policy avatares_borrar on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. El técnico actualiza SOLO su propia foto (no puede tocar nombre, rol ni activo)
create or replace function public.actualizar_mi_foto(p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_tecnico() then
    raise exception 'No autorizado';
  end if;
  if p_path is not null and p_path not like auth.uid()::text || '/%' then
    raise exception 'Ruta de foto no válida';
  end if;
  update tecnicos set foto_path = p_path where id = auth.uid();
end $$;

grant execute on function public.actualizar_mi_foto(text) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Realtime: la lista del técnico se actualiza sola
-- ---------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.equipos;
exception when duplicate_object then null; end $$;
