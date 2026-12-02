-- 005: foto de perfil del técnico.
-- Supabase → SQL Editor → New query → pega todo → Run. Se puede correr más de una vez.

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
