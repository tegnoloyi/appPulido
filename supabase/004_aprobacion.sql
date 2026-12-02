-- 004: alertas de presupuesto sin respuesta + registrar aprobación por teléfono / en persona.
-- Incluye también el arreglo de 003 (puedes correr este aunque no hayas corrido 003).
-- Supabase → SQL Editor → New query → pega todo → Run. Se puede correr más de una vez.

-- 1. Cuándo se fijó el presupuesto (para marcar en rojo si pasan 24 h sin respuesta)
alter table public.equipos add column if not exists presupuesto_at timestamptz;
update public.equipos
   set presupuesto_at = updated_at
 where presupuesto is not null and presupuesto_at is null;

-- 2. Trigger "antes de actualizar": guarda presupuesto_at al cambiar el presupuesto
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

-- 3. Trigger "después de actualizar": la nota del técnico al registrar la respuesta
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

-- 4. Función para que el técnico registre la respuesta del cliente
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

grant execute on function public.registrar_respuesta_presupuesto(uuid, boolean, text) to authenticated;