-- Varios equipos de alabanza. Las canciones son comunes; cada setlist es de un equipo.
--   integrante: ve los setlists de sus equipos · líder: además los crea y edita
--   miembros.charts: crea y edita canciones para todos, sea líder o no
--   admin: ve y edita todo, maneja personas y equipos
create table public.equipos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  creado timestamptz not null default now()
);

create table public.equipo_miembros (
  equipo_id uuid not null references public.equipos on delete cascade,
  correo text not null references public.miembros on delete cascade on update cascade,
  lider boolean not null default false,
  primary key (equipo_id, correo)
);
create index on public.equipo_miembros (correo);

alter table public.miembros add column charts boolean not null default false;

-- Lo que ya existe pasa al primer equipo.
alter table public.setlists add column equipo_id uuid references public.equipos on delete restrict;
with e as (insert into public.equipos (nombre) values ('mismosentir') returning id),
     m as (insert into public.equipo_miembros (equipo_id, correo, lider) select e.id, x.correo, x.rol = 'admin' from e, public.miembros x)
update public.setlists set equipo_id = e.id from e;
alter table public.setlists alter column equipo_id set not null;
create index on public.setlists (equipo_id);

-- Todo parte de mi_rol(): sin correo confirmado o fuera de "miembros" no hay acceso.
create function public.mi_correo() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
$$;

create function public.mis_equipos(solo_lider boolean) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select e.id from public.equipos e where public.mi_rol() = 'admin'
  union
  select em.equipo_id from public.equipo_miembros em
  where em.correo = public.mi_correo() and (em.lider or not solo_lider);
$$;

create function public.puedo_charts() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros m where m.correo = public.mi_correo() and (m.charts or m.rol = 'admin'));
$$;

-- Lo que la app necesita saber de quien entró. Null si no tiene acceso.
create function public.mi_acceso() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('rol', public.mi_rol(), 'charts', public.puedo_charts(),
    'lidera', coalesce((select jsonb_agg(x) from public.mis_equipos(true) x), '[]'::jsonb))
  where public.mi_rol() is not null;
$$;

-- La letra de un set la edita quien sea de ese equipo.
create or replace function public.guardar_letra_set(item uuid, texto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.mi_rol() is null then
    raise exception 'No tienes acceso' using errcode = '42501';
  end if;
  update public.setlist_canciones sc set letra = texto
  from public.setlists s
  where sc.id = item and s.id = sc.setlist_id and s.equipo_id in (select public.mis_equipos(false));
  if not found then raise exception 'Esta canción ya no está en el setlist.'; end if;
end $$;

revoke execute on function public.mi_correo(), public.mis_equipos(boolean), public.puedo_charts(), public.mi_acceso() from public, anon;
grant execute on function public.mi_correo(), public.mis_equipos(boolean), public.puedo_charts(), public.mi_acceso() to authenticated;

alter table public.equipos enable row level security;
alter table public.equipo_miembros enable row level security;
revoke all on public.equipos, public.equipo_miembros from anon, authenticated;
grant select, insert, update, delete on public.equipos, public.equipo_miembros to authenticated;

create policy leer on public.equipos for select to authenticated using (id in (select public.mis_equipos(false)));
create policy administrar on public.equipos for all to authenticated
  using ((select public.mi_rol()) = 'admin') with check ((select public.mi_rol()) = 'admin');
create policy leer on public.equipo_miembros for select to authenticated using (correo = (select public.mi_correo()));
create policy administrar on public.equipo_miembros for all to authenticated
  using ((select public.mi_rol()) = 'admin') with check ((select public.mi_rol()) = 'admin');

-- Canciones: borrar sigue siendo solo de admin.
alter policy crear on public.canciones with check ((select public.puedo_charts()));
alter policy editar on public.canciones using ((select public.puedo_charts())) with check ((select public.puedo_charts()));

alter policy leer on public.setlists using (equipo_id in (select public.mis_equipos(false)));
alter policy crear on public.setlists with check (equipo_id in (select public.mis_equipos(true)));
alter policy editar on public.setlists using (equipo_id in (select public.mis_equipos(true))) with check (equipo_id in (select public.mis_equipos(true)));
alter policy borrar on public.setlists using (equipo_id in (select public.mis_equipos(true)));

-- Las canciones de un setlist siguen los permisos de su equipo.
alter policy leer on public.setlist_canciones
  using (setlist_id in (select id from public.setlists where equipo_id in (select public.mis_equipos(false))));
alter policy crear on public.setlist_canciones
  with check (setlist_id in (select id from public.setlists where equipo_id in (select public.mis_equipos(true))));
alter policy editar on public.setlist_canciones
  using (setlist_id in (select id from public.setlists where equipo_id in (select public.mis_equipos(true))))
  with check (setlist_id in (select id from public.setlists where equipo_id in (select public.mis_equipos(true))));
alter policy borrar on public.setlist_canciones
  using (setlist_id in (select id from public.setlists where equipo_id in (select public.mis_equipos(true))));
