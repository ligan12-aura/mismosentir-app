-- Letra para los vocalistas. Usa los mismos permisos de la tabla: equipo lee, admin edita.
alter table public.canciones add column if not exists letra text not null default '';
