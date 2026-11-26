-- =====================================================================
--  Dar de alta a un técnico
--  1) Supabase Dashboard → Authentication → Users → "Add user"
--     (correo + contraseña, marca "Auto Confirm User")
--  2) Cambia el correo y el nombre de abajo y ejecuta en el SQL Editor
-- =====================================================================
insert into public.tecnicos (id, nombre)
select id, 'Nombre del Técnico'
from auth.users
where email = 'tecnico@tecnifix.com'
on conflict (id) do update set nombre = excluded.nombre, activo = true;

-- Para quitarle el acceso sin borrar su historial:
-- update public.tecnicos set activo = false
--  where id = (select id from auth.users where email = 'tecnico@tecnifix.com');
