-- 003: corrige "malformed array literal" al guardar diagnóstico, presupuesto, etc.
-- (text[] || 'texto' se interpretaba como arreglo; ahora se usa array_append)
-- Ejecútalo una vez en Supabase → SQL Editor → New query → Run.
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
    insert into historial (equipo_id, estado, nota, tecnico_id)
    values (new.id, new.estado,
            case when new.presupuesto_aprobado
                 then 'El cliente aprobó el presupuesto'
                 else 'El cliente rechazó el presupuesto' end,
            null);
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
