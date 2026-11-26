-- =====================================================================
--  Actualización: rol de administrador
--  Ejecútalo UNA vez en el SQL Editor si ya habías corrido schema.sql
--  antes de esta versión. (Si instalas desde cero, schema.sql ya lo trae.)
-- =====================================================================

alter table public.tecnicos
  add column if not exists rol text not null default 'tecnico'
  check (rol in ('admin', 'tecnico'));

create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tecnicos where id = auth.uid() and activo and rol = 'admin')
$$;
grant execute on function public.es_admin() to authenticated;

-- Primer administrador (cambia el correo si es otro).
-- A partir de aquí, el admin da de alta a los demás desde la app.
update public.tecnicos
   set rol = 'admin', activo = true
 where id = (select id from auth.users where email = 'tecnico@tecnifix.com');

-- Verificación: debe salir tu usuario con rol = admin
select t.nombre, u.email, t.rol, t.activo
from public.tecnicos t join auth.users u on u.id = t.id;
