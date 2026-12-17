-- Charts y setlists de mismosentir.
-- Se entra con Google. Solo ven algo los correos anotados en "miembros":
--   equipo: ve charts y setlists · admin: además los edita y maneja miembros.

create table public.canciones (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(trim(titulo)) > 0),
  artista text not null default '',
  tono text not null default 'C',
  compas text not null default '',
  bpm int check (bpm between 20 and 300),
  etiqueta text not null default '',
  nota text not null default '',
  chart text not null default '',
  actualizado timestamptz not null default now()
);

create table public.setlists (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  fecha date,
  creado timestamptz not null default now()
);

create table public.setlist_canciones (
  id uuid primary key default gen_random_uuid(),
  setlist_id uuid not null references public.setlists on delete cascade,
  cancion_id uuid not null references public.canciones on delete restrict,
  posicion int not null default 0,
  tono text not null,
  -- [{ "seccion": "Coro", "veces": 2, "nota": "suave", "cancion_id": null }]
  estructura jsonb not null default '[]'::jsonb check (jsonb_typeof(estructura) = 'array'),
  nota text not null default '',
  pegada boolean not null default false -- se une sin pausa con la siguiente
);
create index on public.setlist_canciones (setlist_id, posicion);
create index on public.setlist_canciones (cancion_id);

create table public.miembros (
  correo text primary key check (correo = lower(trim(correo)) and correo like '%_@_%'),
  nombre text not null default '',
  rol text not null default 'equipo' check (rol in ('admin', 'equipo')),
  creado timestamptz not null default now()
);

-- Rol de quien hace la consulta; null si no es miembro o no confirmó su correo.
create function public.mi_rol() returns text
language sql stable security definer set search_path = '' as $$
  select m.rol
  from auth.users u
  join public.miembros m on m.correo = lower(u.email)
  where u.id = auth.uid() and u.email_confirmed_at is not null;
$$;
revoke execute on function public.mi_rol() from public, anon;
grant execute on function public.mi_rol() to authenticated;

-- Siempre debe quedar al menos un admin.
create function public.cuidar_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.miembros where rol = 'admin') then
    raise exception 'Debe quedar al menos un admin';
  end if;
  return null;
end $$;
revoke execute on function public.cuidar_admin() from public, anon, authenticated;
create trigger cuidar_admin after update or delete on public.miembros
  for each statement execute function public.cuidar_admin();

do $$
declare t text;
begin
  foreach t in array array['canciones', 'setlists', 'setlist_canciones', 'miembros'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy leer on public.%I for select to authenticated using ((select public.mi_rol()) %s)',
      t, case when t = 'miembros' then '= ''admin''' else 'is not null' end);
    execute format('create policy crear on public.%I for insert to authenticated with check ((select public.mi_rol()) = ''admin'')', t);
    execute format('create policy editar on public.%I for update to authenticated using ((select public.mi_rol()) = ''admin'') with check ((select public.mi_rol()) = ''admin'')', t);
    execute format('create policy borrar on public.%I for delete to authenticated using ((select public.mi_rol()) = ''admin'')', t);
  end loop;
end $$;
