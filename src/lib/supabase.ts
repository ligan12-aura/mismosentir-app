import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { Backend, Tabla, Todo } from './tipos'

// La clave publicable es pública por diseño: los permisos los pone la base (RLS).
const sb = createClient(
  'https://qtmcgjmdmjmgnkgcjsyq.supabase.co',
  'sb_publishable_KJE0523iA5iXm1Vq4xnAZA_DQZp1lgX',
  { auth: { flowType: 'pkce' } },
)

// P0001, 42501 y 22023 los usan nuestras funciones de la base, con mensajes ya en español.
const PROPIOS = ['P0001', '42501', '22023']
const traducir = (m: string, codigo = '') =>
  /fetch|network|load failed/i.test(m) ? 'Sin conexión: no se pudo guardar.'
    : /setlist_canciones_cancion_id_fkey/.test(m) ? 'Esta canción está en un setlist. Quítala de ahí antes de borrarla.'
      : /row-level security|permission denied/.test(m) ? 'No tienes permiso para cambiar esto.'
        : /setlists_equipo_id_fkey/.test(m) ? 'Este equipo todavía tiene setlists.'
          : codigo === '23505' ? 'Eso ya existe.'
            : PROPIOS.includes(codigo) ? m : 'No se pudo completar. Inténtalo de nuevo.'

function revisar<T>(r: { data: T; error: { message: string; code?: string } | null }): T {
  if (r.error) {
    console.error(r.error)
    throw new Error(traducir(r.error.message, r.error.code))
  }
  return r.data
}

const clave = (tabla: Tabla) => (tabla === 'miembros' ? 'correo' : 'id')

/** Supabase entrega hasta 1000 filas por consulta: pide las que falten. */
async function todas(tabla: Tabla, columnas: string, ...orden: string[]) {
  const filas: unknown[] = []
  for (;;) {
    let q = sb.from(tabla).select(columnas, { count: 'exact' })
    for (const o of orden) q = q.order(o)
    const r = await q.range(filas.length, filas.length + 999)
    const nuevas = revisar(r) as unknown[]
    filas.push(...nuevas)
    if (!nuevas.length || filas.length >= (r.count ?? 0)) return filas
  }
}

export const backend: Backend = {
  async sesion() {
    const { data, error } = await sb.auth.getSession()
    // La sesión sigue ahí, solo que no hubo red para renovarla: no es lo mismo que haber salido.
    if (error && isAuthRetryableFetchError(error)) throw error
    if (!data.session) return null
    const acceso = revisar(await sb.rpc('mi_acceso')) ?? { rol: null, charts: false, lidera: [] }
    return { correo: data.session.user.email ?? '', ...acceso }
  },
  async entrar() {
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
    })
    if (error) throw error
  },
  async salir() { await sb.auth.signOut({ scope: 'local' }) },
  async cargar() {
    const [canciones, setlists, items, equipos] = await Promise.all([
      todas('canciones', 'id,titulo,artista,tono,compas,bpm,etiqueta,nota,chart,letra', 'id'),
      todas('setlists', 'id,nombre,fecha,equipo_id', 'id'),
      todas('setlist_canciones', '*', 'posicion', 'id'),
      todas('equipos', 'id,nombre', 'creado', 'id'),
    ])
    return { canciones, setlists, items, equipos } as Todo
  },
  async miembros() { return revisar(await sb.from('miembros').select('correo,nombre,rol,charts,instrumentos,equipos:equipo_miembros(equipo_id,lider)').order('creado')) as never },
  async crear(tabla, fila) { revisar(await sb.from(tabla).insert(fila as never)) },
  async cambiar(tabla, id, campos) {
    const x = tabla === 'canciones' ? { ...campos, actualizado: new Date().toISOString() } : campos
    const filas = revisar(await sb.from(tabla).update(x as never).eq(clave(tabla), id).select(clave(tabla)))
    if (!(filas as unknown[]).length) throw new Error('No se pudo guardar: ya no existe o no tienes permiso.')
  },
  async actual(tabla, id) { return revisar(await sb.from(tabla).select('*').eq(clave(tabla), id).maybeSingle()) as never },
  async ponerEnEquipo(equipo_id, correo, como) {
    const t = sb.from('equipo_miembros')
    revisar(await (como ? t.upsert({ equipo_id, correo, lider: como === 'lider' }) : t.delete().match({ equipo_id, correo })))
  },
  async guardarLetra(id, letra) { revisar(await sb.rpc('guardar_letra', { cancion: id, texto: letra })) },
  async guardarLetraSet(item, letra) { revisar(await sb.rpc('guardar_letra_set', { item, texto: letra })) },
  async guardarEstructura(item, partes) { revisar(await sb.rpc('guardar_estructura', { item, partes })) },
  async borrar(tabla, id) {
    const filas = revisar(await sb.from(tabla).delete().eq(clave(tabla), id).select())
    if (!(filas as unknown[]).length) throw new Error('No se pudo borrar.')
  },
}
