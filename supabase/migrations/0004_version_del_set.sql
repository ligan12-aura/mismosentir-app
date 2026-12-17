-- Versión propia de una canción dentro de un setlist. Null: se usa la de la canción.
alter table public.setlist_canciones
  add column chart text,
  add column chart_tono text, -- tono en que está escrito ese chart
  add column letra text,
  add constraint chart_con_tono check ((chart is null) = (chart_tono is null));

-- Como guardar_letra, pero solo para un setlist. Con texto null vuelve a usar la letra de la canción.
create function public.guardar_letra_set(item uuid, texto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.mi_rol() is null then
    raise exception 'No tienes acceso' using errcode = '42501';
  end if;
  update public.setlist_canciones set letra = texto where id = item;
  if not found then raise exception 'Esta canción ya no está en el setlist.'; end if;
end $$;
revoke execute on function public.guardar_letra_set(uuid, text) from public, anon;
grant execute on function public.guardar_letra_set(uuid, text) to authenticated;
