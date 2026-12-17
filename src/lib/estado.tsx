import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Backend, Cancion, Equipo, Item, Parte, Sesion, Setlist, Tabla, Todo } from './tipos'

const listo: Promise<Backend> = (import.meta.env.MODE === 'demo' ? import('./demo') : import('./supabase')).then(m => m.backend)

const VACIO: Todo = { canciones: [], setlists: [], items: [], equipos: [] }
const leerCopia = (): { todo: Todo; sesion: Sesion } | null => {
  try { return JSON.parse(localStorage.getItem('copia') ?? 'null') } catch { return null }
}

interface Estado extends Todo {
  fase: 'cargando' | 'fuera' | 'sin-permiso' | 'dentro'
  correo: string
  admin: boolean
  instrumentos: string[]
  /** Puede crear y editar canciones. */
  editaCharts: boolean
  /** Puede crear y editar los setlists de ese equipo. */
  dirige(equipo_id: string | undefined): boolean
  /** Puede cambiar la estructura en los setlists de ese equipo: quien lo dirige y sus bateristas. */
  editaEstructura(equipo_id: string | undefined): boolean
  sinRed: boolean
  aviso: string
  avisar(t: string): void
  entrar(): void
  salir(): void
  api(): Promise<Backend>
  guardarCancion(c: Cancion): Promise<boolean>
  guardarLetra(id: string, letra: string): Promise<boolean>
  /** Letra solo para un setlist; null vuelve a la de la canción. */
  guardarLetraSet(item: string, letra: string | null): Promise<boolean>
  guardarEstructura(item: string, partes: Parte[]): Promise<boolean>
  guardarEquipo(e: Equipo): Promise<boolean>
  guardarSetlist(s: Setlist): Promise<boolean>
  /** Guarda canciones de un setlist (nuevas o cambiadas). */
  guardarItems(i: Item[]): Promise<boolean>
  borrar(tabla: Exclude<Tabla, 'miembros'>, id: string): Promise<boolean>
}

const Ctx = createContext<Estado>(null!)
export const useEstado = () => useContext(Ctx)

const mezclar = <T extends { id: string }>(viejas: T[], nuevas: T[]) => {
  const m = new Map(viejas.map(x => [x.id, x]))
  for (const n of nuevas) m.set(n.id, n)
  return [...m.values()]
}

export function Proveedor({ children }: { children: ReactNode }) {
  const [todo, setTodo] = useState<Todo>(VACIO)
  const [sesion, setSesion] = useState<Sesion | null>(null)
  const [fase, setFase] = useState<Estado['fase']>('cargando')
  const [sinRed, setSinRed] = useState(false)
  const [aviso, setAviso] = useState('')
  const pendientes = useRef(0)
  const cola = useRef<Promise<unknown>>(Promise.resolve())

  const avisar = useCallback((t: string) => setAviso(t), [])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(''), 5000)
    return () => clearTimeout(t)
  }, [aviso])

  const refrescar = useCallback(async () => {
    if (pendientes.current) return
    const b = await listo
    try {
      const s = await b.sesion()
      if (!s && navigator.onLine) { setFase('fuera'); return }
      if (!s) throw new Error('sin red')
      setSesion(s)
      if (!s.rol) { localStorage.removeItem('copia'); setTodo(VACIO); setFase('sin-permiso'); return }
      const t = await b.cargar()
      if (pendientes.current) return
      setTodo(t); setFase('dentro'); setSinRed(false)
    } catch {
      // Sin internet: se muestra lo último que se descargó.
      const c = leerCopia()
      if (c) { setTodo({ ...VACIO, ...c.todo }); setSesion(c.sesion); setFase('dentro'); setSinRed(true) }
      else { setFase('fuera'); setAviso('No se pudo conectar. Revisa tu internet.') }
    }
  }, [])

  useEffect(() => {
    refrescar()
    const ver = () => { if (document.visibilityState === 'visible') refrescar() }
    document.addEventListener('visibilitychange', ver)
    addEventListener('online', refrescar)
    return () => { document.removeEventListener('visibilitychange', ver); removeEventListener('online', refrescar) }
  }, [refrescar])

  useEffect(() => {
    if (fase === 'dentro' && sesion) {
      try { localStorage.setItem('copia', JSON.stringify({ todo, sesion })) } catch { /* sin espacio */ }
    }
  }, [todo, sesion, fase])

  // Cambia la pantalla al tiro y guarda en orden; si falla, vuelve a lo que hay en la base.
  const aplicar = async (cambio: (t: Todo) => Todo, guardar: (b: Backend) => Promise<void>) => {
    setTodo(cambio)
    pendientes.current++
    const tarea = cola.current.then(async () => guardar(await listo))
    cola.current = tarea.catch(() => {})
    try { await tarea; return true }
    catch (e) { setAviso(e instanceof Error ? e.message : String(e)); return false }
    finally {
      pendientes.current--
      tarea.catch(() => refrescar())
    }
  }

  const dirige = (e: string | undefined) => Boolean(e) && !sinRed && (sesion?.rol === 'admin' || Boolean(sesion?.lidera?.includes(e!)))
  const v: Estado = {
    ...todo, fase, sinRed, aviso, avisar,
    correo: sesion?.correo ?? '',
    admin: sesion?.rol === 'admin' && !sinRed,
    instrumentos: sesion?.instrumentos ?? [],
    editaCharts: Boolean(sesion?.charts) && !sinRed,
    dirige,
    editaEstructura: e => dirige(e) || (!sinRed && Boolean(sesion?.instrumentos?.includes('bateria')) && todo.equipos.some(x => x.id === e)),
    api: () => listo,
    entrar: async () => { try { await (await listo).entrar() } catch (e) { setAviso(String(e)) } },
    salir: async () => {
      await (await listo).salir()
      localStorage.removeItem('copia'); setTodo(VACIO); setSesion(null); setFase('fuera')
    },
    guardarCancion: c => aplicar(t => ({ ...t, canciones: mezclar(t.canciones, [c]) }),
      // La letra va aparte: así no se pisa lo que otra persona haya escrito mientras tanto.
      ({ guardar }) => { const { letra: _, ...resto } = c; return guardar('canciones', [{ ...resto, actualizado: new Date().toISOString() }]) }),
    guardarLetra: (id, letra) => aplicar(t => ({ ...t, canciones: t.canciones.map(c => (c.id === id ? { ...c, letra } : c)) }),
      b => b.guardarLetra(id, letra)),
    guardarLetraSet: (id, letra) => aplicar(t => ({ ...t, items: t.items.map(i => (i.id === id ? { ...i, letra } : i)) }),
      b => b.guardarLetraSet(id, letra)),
    guardarEstructura: (id, estructura) => aplicar(t => ({ ...t, items: t.items.map(i => (i.id === id ? { ...i, estructura } : i)) }),
      b => b.guardarEstructura(id, estructura)),
    guardarEquipo: e => aplicar(t => ({ ...t, equipos: mezclar(t.equipos, [e]) }), b => b.guardar('equipos', [e])),
    guardarSetlist: s => aplicar(t => ({ ...t, setlists: mezclar(t.setlists, [s]) }), b => b.guardar('setlists', [s])),
    // Letra y estructura van aparte: otras personas las pueden estar cambiando.
    guardarItems: i => aplicar(t => ({ ...t, items: mezclar(t.items, i) }), b => b.guardar('setlist_canciones', i.map(({ letra: _, estructura: __, ...resto }) => resto))),
    borrar: (tabla, id) => aplicar(t => ({
      equipos: tabla === 'equipos' ? t.equipos.filter(x => x.id !== id) : t.equipos,
      canciones: tabla === 'canciones' ? t.canciones.filter(x => x.id !== id) : t.canciones,
      setlists: tabla === 'setlists' ? t.setlists.filter(x => x.id !== id) : t.setlists,
      items: t.items.filter(x => (tabla === 'setlists' ? x.setlist_id : x.id) !== id),
    }), b => b.borrar(tabla, id)),
  }
  return <Ctx value={v}>{children}</Ctx>
}

/** Preferencia guardada en este dispositivo. */
export function usePreferencia<T>(clave: string, inicial: T) {
  const [v, set] = useState<T>(() => {
    try { const g = localStorage.getItem(clave); return g === null ? inicial : JSON.parse(g) } catch { return inicial }
  })
  return [v, (n: T) => { set(n); localStorage.setItem(clave, JSON.stringify(n)) }] as const
}

export const nuevoId = () => crypto.randomUUID()
export const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const fechaLarga = (f: string | null) =>
  f ? new Date(f + 'T12:00').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }) : ''
