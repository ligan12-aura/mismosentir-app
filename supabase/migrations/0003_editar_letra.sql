-- Todo el equipo puede editar la letra, y solo la letra: la tabla sigue siendo editable solo por admin.
create function public.guardar_letra(cancion uuid, texto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.mi_rol() is null then
    raise exception 'No tienes acceso' using errcode = '42501';
  end if;
  update public.canciones set letra = coalesce(texto, ''), actualizado = now() where id = cancion;
  if not found then raise exception 'Esta canción ya no existe.'; end if;
end $$;
revoke execute on function public.guardar_letra(uuid, text) from public, anon;
grant execute on function public.guardar_letra(uuid, text) to authenticated;
