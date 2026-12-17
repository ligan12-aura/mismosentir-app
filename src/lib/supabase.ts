import { createClient } from '@supabase/supabase-js'
import type { Backend, Todo } from './tipos'

// La clave publicable es pública por diseño: los permisos los pone la base (RLS).
const sb = createClient(
  'https://qtmcgjmdmjmgnkgcjsyq.supabase.co',
  'sb_publishable_KJE0523iA5iXm1Vq4xnAZA_DQZp1lgX',
  { auth: { flowType: 'pkce' } },
)

const traducir = (m: string) =>
  /fetch|network/i.test(m) ? 'Sin conexión: no se pudo guardar.'
    : /setlist_canciones_cancion_id_fkey/.test(m) ? 'Esta canción está en un setlist. Quítala de ahí antes de borrarla.'
      : /row-level security/.test(m) ? 'Solo un admin puede cambiar esto.' : m

function revisar<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(traducir(r.error.message))
  return r.data
}

export const backend: Backend = {
  async sesion() {
    const { data } = await sb.auth.getSession()
    if (!data.session) return null
    return { correo: data.session.user.email ?? '', rol: revisar(await sb.rpc('mi_rol')) }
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
    const [c, s, i] = await Promise.all([
      sb.from('canciones').select('id,titulo,artista,tono,compas,bpm,etiqueta,nota,chart,letra'),
      sb.from('setlists').select('id,nombre,fecha'),
      sb.from('setlist_canciones').select('*').order('posicion'),
    ])
    return { canciones: revisar(c), setlists: revisar(s), items: revisar(i) } as Todo
  },
  async miembros() { return revisar(await sb.from('miembros').select('correo,nombre,rol').order('creado')) as never },
  async guardar(tabla, filas) {
    if (filas.length) revisar(await sb.from(tabla).upsert(filas as never[]))
  },
  async guardarLetra(id, letra) { revisar(await sb.rpc('guardar_letra', { cancion: id, texto: letra })) },
  async guardarLetraSet(item, letra) { revisar(await sb.rpc('guardar_letra_set', { item, texto: letra })) },
  async borrar(tabla, id) {
    const filas = revisar(await sb.from(tabla).delete().eq(tabla === 'miembros' ? 'correo' : 'id', id).select())
    if (!(filas as unknown[]).length) throw new Error('No se pudo borrar.')
  },
}
