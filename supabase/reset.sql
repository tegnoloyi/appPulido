-- ⚠️ BORRA TODOS LOS DATOS de TecniFix. Solo para reinstalar en desarrollo.
-- Después de ejecutarlo vuelve a correr schema.sql y alta_tecnico.sql
drop table if exists public.fotos, public.historial, public.equipos,
  public.clientes, public.folio_contadores, public.tecnicos cascade;
drop function if exists public.consultar_equipo(text, text, text),
  public.responder_presupuesto(boolean, text, text, text),
  public.registrar_respuesta_presupuesto(uuid, boolean, text),
  public.actualizar_mi_foto(text),
  public.crear_orden(jsonb, jsonb),
  public.cambiar_estado(uuid, estado_servicio, text),
  public.resolver_equipo(text, text, text),
  public.siguiente_folio(), public.es_tecnico(), public.es_admin(),
  public.equipos_before_update(), public.equipos_after_insert(),
  public.equipos_after_update(), public.estado_orden(estado_servicio) cascade;
drop type if exists estado_servicio, categoria_cliente, tipo_equipo cascade;
drop policy if exists fotos_equipos_tecnico on storage.objects;
drop policy if exists avatares_ver on storage.objects;
drop policy if exists avatares_subir on storage.objects;
drop policy if exists avatares_cambiar on storage.objects;
drop policy if exists avatares_borrar on storage.objects;
