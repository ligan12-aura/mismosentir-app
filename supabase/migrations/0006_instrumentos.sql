-- Qué toca cada persona. Solo decide con qué vista abre la app; no da permisos.
alter table public.miembros add column instrumentos text[] not null default '{}'
  check (instrumentos <@ array['voz', 'guitarra', 'bajo', 'teclado', 'bateria', 'otro']);

create or replace function public.mi_acceso() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('rol', public.mi_rol(), 'charts', public.puedo_charts(),
    'lidera', coalesce((select jsonb_agg(x) from public.mis_equipos(true) x), '[]'::jsonb),
    'instrumentos', (select to_jsonb(m.instrumentos) from public.miembros m where m.correo = public.mi_correo()))
  where public.mi_rol() is not null;
$$;
