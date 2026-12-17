import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { haySinGuardar } from './salida'
import type { Backend, Cancion, Equipo, Item, Parte, Sesion, Setlist, Tabla, Todo } from './tipos'

const listo: Promise<Backend> = (import.meta.env.MODE === 'demo' ? import('./demo') : import('./supabase')).then(m => m.backend)

const VACIO: Todo = { canciones: [], setlists: [], items: [], equipos: [] }
const leerCopia = (): { todo: Todo; sesion: Sesion } | null => {
  try { return JSON.parse(localStorage.getItem('copia') ?? 'null') } catch { return null }
}

/** Tablas que están en pantalla, y dónde. */
interface Filas { canciones: Cancion; setlists: Setlist; setlist_canciones: Item; equipos: Equipo }
const DONDE = { canciones: 'canciones', setlists: 'setlists', setlist_canciones: 'items', equipos: 'equipos' } as const
type Cambio<T> = Partial<T> & { id: string }

// La base puede devolver las claves de la estructura en otro orden.
const texto = (v: unknown) => JSON.stringify(v ?? null, (_, x) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)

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
  /** Sin conexión o todavía sin datos frescos: se puede ver, pero no editar. */
  sinRed: boolean
  /** Muestra la copia mientras llegan los datos de la base. */
  conectando: boolean
  aviso: string
  avisar(t: string): void
  entrar(): void
  salir(): void
  api(): Promise<Backend>
  crear<T extends keyof Filas>(tabla: T, fila: Filas[T]): Promise<boolean>
  /**
   * Guarda solo los campos que vienen, para no pisar lo que otros cambiaron en los demás.
   * antes: lo que había al empezar a editar; si en la base ya es otra cosa, pregunta.
   */
  cambiar<T extends keyof Filas>(tabla: T, cambios: Cambio<Filas[T]>[], antes?: Partial<Filas[T]>): Promise<boolean>
  guardarLetra(id: string, letra: string, antes: string): Promise<boolean>
  /** Letra solo para un setlist; null vuelve a la de la canción. */
  guardarLetraSet(item: string, letra: string | null, antes: string | null): Promise<boolean>
  guardarEstructura(item: string, partes: Parte[]): Promise<boolean>
  borrar(tabla: Exclude<Tabla, 'miembros'>, id: string): Promise<boolean>
}

const Ctx = createContext<Estado>(null!)
export const useEstado = () => useContext(Ctx)

export function Proveedor({ children }: { children: ReactNode }) {
  const [todo, setTodo] = useState<Todo>(VACIO)
  const [sesion, setSesion] = useState<Sesion | null>(null)
  const [fase, setFase] = useState<Estado['fase']>('cargando')
  const [red, setRed] = useState<'conectando' | 'bien' | 'mal'>('conectando')
  const sinRed = red !== 'bien'
  const [aviso, setAviso] = useState('')
  const pendientes = useRef(0)
  /** Lo último que la base confirmó. Es lo que va a la copia de este dispositivo. */
  const confirmado = useRef<{ todo: Todo; sesion: Sesion } | null>(null)
  const recarga = useRef(0)
  const cambios = useRef(0)
  const porRecargar = useRef(false)
  const cola = useRef<Promise<unknown>>(Promise.resolve())

  const avisar = useCallback((t: string) => setAviso(t), [])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(''), 5000)
    return () => clearTimeout(t)
  }, [aviso])

  const confirmar = (x: { todo: Todo; sesion: Sesion }) => {
    confirmado.current = x
    try { localStorage.setItem('copia', JSON.stringify(x)) } catch { /* sin espacio */ }
  }

  const refrescar = useCallback(async (): Promise<void> => {
    if (pendientes.current) { porRecargar.current = true; return }
    porRecargar.current = false
    const esta = ++recarga.current
    const desde = cambios.current
    /** Se pidió otra recarga, o alguien guardó algo mientras tanto: esto ya es viejo. */
    const vieja = () => {
      if (esta !== recarga.current) return true
      if (pendientes.current) { porRecargar.current = true; return true }
      if (desde === cambios.current) return false
      refrescar()
      return true
    }
    const b = await listo
    try {
      const s = await b.sesion()
      if (vieja()) return
      if (!s && !navigator.onLine) throw new Error('sin red')
      if (!s?.rol) {
        // No se cierra un editor con cambios: todavía se puede copiar lo escrito.
        if (haySinGuardar()) { setAviso('Ya no tienes acceso para guardar. Copia lo que escribiste y vuelve a entrar.'); return }
        confirmado.current = null; localStorage.removeItem('copia')
        if (!s) { setTodo(VACIO); setFase('fuera'); return }
        setSesion(s); setTodo(VACIO); setFase('sin-permiso'); return
      }
      const t = await b.cargar()
      if (vieja()) return
      confirmar({ todo: t, sesion: s })
      setSesion(s); setTodo(t); setFase('dentro'); setRed('bien')
    } catch {
      if (vieja()) return
      // Sin internet: se muestra lo último que se descargó.
      const c = confirmado.current
      if (c) { setTodo(c.todo); setSesion(c.sesion); setFase('dentro'); setRed('mal') }
      else { setFase('fuera'); setAviso('No se pudo conectar. Revisa tu internet.') }
    }
  }, [])

  useEffect(() => {
    // La copia aparece de inmediato; los datos frescos llegan por detrás.
    const c = leerCopia()
    if (c) {
      confirmado.current = { todo: { ...VACIO, ...c.todo }, sesion: c.sesion }
      setTodo(confirmado.current.todo); setSesion(c.sesion); setFase('dentro')
    }
    const lenta = setTimeout(() => setRed(r => (r === 'conectando' ? 'mal' : r)), 4000)
    refrescar()
    const ver = () => { if (document.visibilityState === 'visible') refrescar() }
    document.addEventListener('visibilitychange', ver)
    addEventListener('online', refrescar)
    return () => { clearTimeout(lenta); document.removeEventListener('visibilitychange', ver); removeEventListener('online', refrescar) }
  }, [refrescar])

  // Cambia la pantalla al tiro y guarda en orden; si falla, vuelve a lo que hay en la base.
  const aplicar = async (cambio: (t: Todo) => Todo, guardar: (b: Backend) => Promise<void>) => {
    setTodo(cambio)
    pendientes.current++
    const tarea = cola.current.then(async () => guardar(await listo))
    cola.current = tarea.catch(() => {})
    try {
      await tarea
      if (confirmado.current) confirmar({ ...confirmado.current, todo: cambio(confirmado.current.todo) })
      if (sinRed) porRecargar.current = true // volvió la conexión
      return true
    } catch (e) {
      setAviso(e instanceof Error ? e.message : String(e))
      porRecargar.current = true
      return false
    } finally {
      pendientes.current--
      cambios.current++
      if (!pendientes.current && porRecargar.current) refrescar()
    }
  }

  /** Antes de reemplazar algo que tomó rato escribir, mira si otra persona lo cambió. */
  const sinChoque = async (tabla: keyof Filas, id: string, antes: object) => {
    try {
      await cola.current
      const f = await (await listo).actual(tabla, id)
      if (!f) { setAviso('No se pudo guardar: ya no existe.'); return false }
      return Object.entries(antes).every(([k, v]) => texto(f[k]) === texto(v))
        || confirm('Otra persona cambió esto mientras lo editabas. ¿Reemplazar su versión con la tuya?\n\nSi cancelas, tu versión sigue abierta aquí para que la copies.')
    } catch (e) { setAviso(e instanceof Error ? e.message : String(e)); return false }
  }
  const enPantalla = <T extends keyof Filas>(tabla: T, l: Cambio<Filas[T]>[]) => (t: Todo): Todo =>
    ({ ...t, [DONDE[tabla]]: (t[DONDE[tabla]] as { id: string }[]).map(f => ({ ...f, ...l.find(x => x.id === f.id) })) })

  const dirige = (e: string | undefined) => Boolean(e) && !sinRed && (sesion?.rol === 'admin' || Boolean(sesion?.lidera?.includes(e!)))
  const v: Estado = {
    ...todo, fase, sinRed, conectando: red === 'conectando', aviso, avisar,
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
      recarga.current++; confirmado.current = null // una recarga en camino ya no cuenta
      localStorage.removeItem('copia'); setTodo(VACIO); setSesion(null); setFase('fuera')
    },
    crear: (tabla, fila) => aplicar(t => ({ ...t, [DONDE[tabla]]: [...t[DONDE[tabla]], fila] }), b => b.crear(tabla, fila)),
    cambiar: async (tabla, l, antes) => {
      if (antes && !await sinChoque(tabla, l[0].id, antes)) return false
      return aplicar(enPantalla(tabla, l), async b => { for (const { id, ...campos } of l) await b.cambiar(tabla, id, campos) })
    },
    guardarLetra: async (id, letra, antes) => await sinChoque('canciones', id, { letra: antes })
      && aplicar(enPantalla('canciones', [{ id, letra }]), b => b.guardarLetra(id, letra)),
    guardarLetraSet: async (id, letra, antes) => await sinChoque('setlist_canciones', id, { letra: antes })
      && aplicar(enPantalla('setlist_canciones', [{ id, letra }]), b => b.guardarLetraSet(id, letra)),
    guardarEstructura: (id, estructura) => {
      const antes = todo.items.find(i => i.id === id)?.estructura
      return aplicar(enPantalla('setlist_canciones', [{ id, estructura }]), async b => {
        const f = await b.actual('setlist_canciones', id)
        if (!f) throw new Error('Esta canción ya no está en el setlist.')
        if (texto(f.estructura) !== texto(antes)) throw new Error('Otra persona cambió esta estructura. Ya ves la suya: repite tu cambio si hace falta.')
        await b.guardarEstructura(id, estructura)
      })
    },
    borrar: (tabla, id) => aplicar(t => ({
      equipos: tabla === 'equipos' ? t.equipos.filter(x => x.id !== id) : t.equipos,
      canciones: tabla === 'canciones' ? t.canciones.filter(x => x.id !== id) : t.canciones,
      setlists: tabla === 'setlists' ? t.setlists.filter(x => x.id !== id) : t.setlists,
      items: t.items.filter(x => (tabla === 'setlists' ? x.setlist_id : x.id) !== id),
    }), b => b.borrar(tabla, id)),
  }
  return <Ctx value={v}>{children}</Ctx>
}

/** Lo que había al abrir un editor. Desde ahí no cambia, aunque se corte la red o lleguen datos nuevos. */
export function useAlAbrir<T>(valor: T | null): T | null {
  const [v, set] = useState(valor)
  if (v === null && valor !== null) set(valor)
  return v ?? valor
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
