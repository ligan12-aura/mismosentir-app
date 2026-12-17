// Datos en memoria para probar sin cuenta: npm run demo. No se incluye en la app publicada.
// @ts-expect-error script sin tipos
import { leerTexto } from '../../scripts/leer.mjs'
import type { Backend, Miembro, Todo } from './tipos'

const textos = import.meta.glob('../../charts/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
// ?rol=equipo, lider (dirige un equipo y es integrante de otro), charts o solo (sin equipo). ?toca=bateria
const como = new URLSearchParams(location.search).get('rol') ?? 'admin'
const mios: Record<string, string[]> = { equipo: ['e1'], lider: ['e1', 'e2'], charts: ['e1'], solo: [] }
const set = (id: string, nombre: string, fecha: string, equipo_id: string) => ({ id, nombre, fecha, equipo_id })
const item = (id: string, setlist_id: string, cancion_id: string, tono: string) =>
  ({ id, setlist_id, cancion_id, posicion: 0, tono, estructura: [], nota: '', pegada: false })
const bd = {
  canciones: Object.values(textos).flatMap(t => leerTexto(t)).map((c: object, i: number) => ({ id: `c${i}`, letra: '', ...c })),
  equipos: [{ id: 'e1', nombre: 'mismosentir' }, { id: 'e2', nombre: 'Jóvenes' }],
  setlists: [set('s1', 'Domingo', '2099-01-04', 'e1'), set('s0', 'Vigilia', '2020-01-04', 'e1'), set('s2', 'Campamento', '2099-02-04', 'e2')],
  setlist_canciones: [{ ...item('i1', 's1', 'c3', 'D'), pegada: true, estructura: [{ seccion: 'Estrofa', veces: 2, nota: 'solo hi-hat', cancion_id: null }, { seccion: 'Coro', veces: 1, nota: 'entra todo', cancion_id: null }] },
    { ...item('i3', 's1', 'c5', 'G'), posicion: 1 }, item('i2', 's2', 'c4', 'A')],
  miembros: [
    { correo: 'admin@example.com', nombre: 'Demo', rol: 'admin', charts: false, instrumentos: [], equipos: [] },
    { correo: 'una.persona@example.com', nombre: 'Una Persona', rol: 'equipo', charts: true, instrumentos: ['guitarra'], equipos: [{ equipo_id: 'e1', lider: true }, { equipo_id: 'e2', lider: false }] },
  ] as Miembro[],
} as Record<string, Record<string, unknown>[] | Miembro[]>

export const backend: Backend = {
  sesion: async () => ({
    correo: 'admin@example.com', rol: como === 'admin' ? 'admin' : 'equipo', charts: como === 'admin' || como === 'charts',
    instrumentos: new URLSearchParams(location.search).get('toca')?.split(',') ?? [],
    lidera: como === 'admin' ? (bd.equipos as unknown as { id: string }[]).map(e => e.id) : como === 'lider' ? ['e1'] : [],
  }),
  entrar: async () => {}, salir: async () => {},
  cargar: async () => {
    const t = structuredClone({ canciones: bd.canciones, setlists: bd.setlists, items: bd.setlist_canciones, equipos: bd.equipos }) as unknown as Todo
    const veo = mios[como]
    if (!veo) return t
    const setlists = t.setlists.filter(s => veo.includes(s.equipo_id))
    return { ...t, setlists, equipos: t.equipos.filter(e => veo.includes(e.id)), items: t.items.filter(i => setlists.some(s => s.id === i.setlist_id)) }
  },
  miembros: async () => structuredClone(bd.miembros) as Miembro[],
  async ponerEnEquipo(equipo_id, correo, c) {
    const m = (bd.miembros as Miembro[]).find(x => x.correo === correo)!
    m.equipos = m.equipos.filter(x => x.equipo_id !== equipo_id)
    if (c) m.equipos.push({ equipo_id, lider: c === 'lider' })
  },
  async crear(tabla, fila) {
    const base = tabla === 'setlist_canciones' ? { estructura: [] } : tabla === 'miembros' ? { rol: 'equipo', charts: false, instrumentos: [], equipos: [] } : {}
    ;(bd[tabla] as object[]).push({ ...base, ...structuredClone(fila) })
  },
  async cambiar(tabla, id, campos) {
    const f = (bd[tabla] as Record<string, unknown>[]).find(x => x[tabla === 'miembros' ? 'correo' : 'id'] === id)
    if (!f) throw new Error('No se pudo guardar: ya no existe o no tienes permiso.')
    Object.assign(f, structuredClone(campos))
  },
  async actual(tabla, id) {
    return structuredClone((bd[tabla] as Record<string, unknown>[]).find(x => x[tabla === 'miembros' ? 'correo' : 'id'] === id) ?? null)
  },
  async guardarLetra(id, letra) {
    Object.assign((bd.canciones as Record<string, unknown>[]).find(x => x.id === id)!, { letra })
  },
  async guardarLetraSet(item, letra) {
    Object.assign((bd.setlist_canciones as Record<string, unknown>[]).find(x => x.id === item)!, { letra })
  },
  async guardarEstructura(item, estructura) {
    Object.assign((bd.setlist_canciones as Record<string, unknown>[]).find(x => x.id === item)!, { estructura })
  },
  async borrar(tabla, id) {
    bd[tabla] = (bd[tabla] as Record<string, unknown>[]).filter(x => x[tabla === 'miembros' ? 'correo' : 'id'] !== id)
    if (tabla === 'setlists') bd.setlist_canciones = (bd.setlist_canciones as Record<string, unknown>[]).filter(x => x.setlist_id !== id)
  },
}
