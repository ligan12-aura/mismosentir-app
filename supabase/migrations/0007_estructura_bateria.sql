-- El orden de las partes de una canción en un set. Lo cambian quienes dirigen el equipo
-- y los bateristas que son de ese equipo. Nada más del setlist queda abierto para ellos.
create function public.guardar_estructura(item uuid, partes jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.mi_rol() is null then
    raise exception 'No tienes acceso' using errcode = '42501';
  end if;
  if partes is null or jsonb_typeof(partes) <> 'array' or exists (
    select 1 from jsonb_array_elements(partes) p
    where jsonb_typeof(p) <> 'object' or jsonb_typeof(p -> 'seccion') is distinct from 'string'
      or jsonb_typeof(p -> 'veces') is distinct from 'number' or jsonb_typeof(p -> 'nota') is distinct from 'string'
  ) then
    raise exception 'La estructura no es válida.' using errcode = '22023';
  end if;
  update public.setlist_canciones sc set estructura = partes
  from public.setlists s
  where sc.id = item and s.id = sc.setlist_id and (
    s.equipo_id in (select public.mis_equipos(true))
    or (s.equipo_id in (select public.mis_equipos(false))
      and exists (select 1 from public.miembros m where m.correo = public.mi_correo() and 'bateria' = any (m.instrumentos)))
  );
  if not found then raise exception 'No puedes cambiar la estructura de esta canción.' using errcode = '42501'; end if;
end $$;
revoke execute on function public.guardar_estructura(uuid, jsonb) from public, anon;
grant execute on function public.guardar_estructura(uuid, jsonb) to authenticated;
