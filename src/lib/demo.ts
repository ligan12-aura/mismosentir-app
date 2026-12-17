// Datos en memoria para probar sin cuenta: npm run demo. No se incluye en la app publicada.
// @ts-expect-error script sin tipos
import { leerTexto } from '../../scripts/leer.mjs'
import type { Backend, Miembro, Todo } from './tipos'

const textos = import.meta.glob('../../charts/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rol = new URLSearchParams(location.search).get('rol') === 'equipo' ? 'equipo' : 'admin'
const bd = {
  canciones: Object.values(textos).flatMap(t => leerTexto(t)).map((c: object, i: number) => ({ id: `c${i}`, letra: '', ...c })),
  setlists: [], setlist_canciones: [],
  miembros: [{ correo: 'admin@example.com', nombre: 'Demo', rol: 'admin' }] as Miembro[],
} as Record<string, Record<string, unknown>[] | Miembro[]>

export const backend: Backend = {
  sesion: async () => ({ correo: 'admin@example.com', rol }),
  entrar: async () => {}, salir: async () => {},
  cargar: async () => structuredClone({ canciones: bd.canciones, setlists: bd.setlists, items: bd.setlist_canciones }) as unknown as Todo,
  miembros: async () => structuredClone(bd.miembros) as Miembro[],
  async guardar(tabla, filas) {
    const k = tabla === 'miembros' ? 'correo' : 'id'
    const t = bd[tabla] as Record<string, unknown>[]
    for (const f of structuredClone(filas) as Record<string, unknown>[]) {
      const i = t.findIndex(x => x[k] === f[k])
      if (i < 0) t.push(f); else t[i] = { ...t[i], ...f }
    }
  },
  async guardarLetra(id, letra) {
    Object.assign((bd.canciones as Record<string, unknown>[]).find(x => x.id === id)!, { letra })
  },
  async guardarLetraSet(item, letra) {
    Object.assign((bd.setlist_canciones as Record<string, unknown>[]).find(x => x.id === item)!, { letra })
  },
  async borrar(tabla, id) {
    bd[tabla] = (bd[tabla] as Record<string, unknown>[]).filter(x => x[tabla === 'miembros' ? 'correo' : 'id'] !== id)
    if (tabla === 'setlists') bd.setlist_canciones = (bd.setlist_canciones as Record<string, unknown>[]).filter(x => x.setlist_id !== id)
  },
}
