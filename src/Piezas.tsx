import { useEffect, useRef, useState, type InputHTMLAttributes, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { useEstado, usePreferencia } from './lib/estado'
import type { Acompana } from './Letra'
import { vistaInicial, type Vista } from './lib/instrumentos'
import { TONOS, semitonoDe } from './lib/musica'
import { confirmarSalida, ir, marcarSinGuardar } from './lib/salida'

const TRAZOS = {
  atras: 'M15 5l-7 7 7 7',
  adelante: 'M9 5l7 7-7 7',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  arriba: 'M6 15l6-6 6 6',
  abajo: 'M6 9l6 6 6-6',
  cerrar: 'M6 6l12 12M18 6L6 18',
  lapiz: 'M4 20h4L19 9l-4-4L4 16z',
  tocar: 'M7 4.5v15l12-7.5z',
  basura: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  deshacer: 'M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3',
  union: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1-1',
}
export const Icono = ({ n }: { n: keyof typeof TRAZOS }) => (
  <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><path d={TRAZOS[n]} /></svg>
)

export function Tono({ valor, cambiar, etiqueta = 'Tono' }: { valor: string; cambiar(t: string): void; etiqueta?: string }) {
  const mover = (d: number) => cambiar(TONOS[(semitonoDe(valor) + d + 12) % 12])
  return (
    <div className="tono" role="group" aria-label={etiqueta}>
      <button onClick={() => mover(-1)} aria-label="Bajar medio tono"><Icono n="menos" /></button>
      <select value={TONOS[semitonoDe(valor)]} onChange={e => cambiar(e.target.value)} aria-label={etiqueta}>
        {TONOS.map(t => <option key={t}>{t}</option>)}
      </select>
      <button onClick={() => mover(1)} aria-label="Subir medio tono"><Icono n="mas" /></button>
    </div>
  )
}

type CampoProps = { valor: string; guardar(v: string): void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>

/** Campo que guarda al salir de él, no en cada tecla. */
export function Campo({ valor, guardar, ...resto }: CampoProps) {
  const [v, set] = useState(valor)
  const [previo, setPrevio] = useState(valor)
  if (previo !== valor) { setPrevio(valor); set(valor) }
  return (
    <input {...resto} value={v} onChange={e => set(e.target.value)} onBlur={() => v !== valor && guardar(v)}
      onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />
  )
}

export function useVista() {
  const { instrumentos } = useEstado()
  const [vista, setVista] = usePreferencia<Vista>('vista', vistaInicial(instrumentos))
  const [tam, setTam] = usePreferencia('tam', matchMedia('(min-width: 700px)').matches ? 28 : 22)
  const [con, setCon] = usePreferencia<Acompana>('letra-con', vistaInicial(instrumentos) === 'letra' ? 'no' : 'acordes')
  const modo = (
    <div className="alterna vistas" role="group" aria-label="Mostrar">
      <button aria-pressed={vista === 'acordes'} onClick={() => setVista('acordes')}>Acordes</button>
      <button aria-pressed={vista === 'grados'} onClick={() => setVista('grados')}>Grados</button>
      <button aria-pressed={vista === 'letra'} onClick={() => setVista('letra')}>Letra</button>
      <button aria-pressed={vista === 'estructura'} onClick={() => setVista('estructura')}>Estructura</button>
    </div>
  )
  const tamano = (
    <div className="tamano" role="group" aria-label="Tamaño de letra">
        <button onClick={() => setTam(Math.max(14, tam - 2))} aria-label="Letra más chica"><small>A</small></button>
        <button onClick={() => setTam(Math.min(48, tam + 2))} aria-label="Letra más grande">A</button>
    </div>
  )
  const acompana = vista === 'letra' && (
    <div className="alterna" role="group" aria-label="Con la letra, mostrar">
      <button aria-pressed={con === 'no'} onClick={() => setCon('no')}>Solo letra</button>
      <button aria-pressed={con === 'acordes'} onClick={() => setCon('acordes')}>Con acordes</button>
      <button aria-pressed={con === 'grados'} onClick={() => setCon('grados')}>Con grados</button>
    </div>
  )
  return { vista, tam, con, modo, tamano, acompana }
}

/** Pide confirmar antes de cerrar la página o cambiar de pantalla con cambios sin guardar. */
export function useAvisoSalida(cambiada: boolean) {
  useEffect(() => {
    if (!cambiada) return
    marcarSinGuardar(true)
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', f)
    return () => { marcarSinGuardar(false); removeEventListener('beforeunload', f) }
  }, [cambiada])
}

/** La flecha de los editores. */
export function Cancelar({ a }: { a: string }) {
  const salir = (e: MouseEvent) => { e.preventDefault(); if (confirmarSalida()) ir(a) }
  return <a className="solo" href={a} aria-label="Cancelar" onClick={salir}><Icono n="atras" /></a>
}

export const Cargando = () => <main><p className="vacio">Cargando…</p></main>

/** En iPhone tocar un botón no saca el foco del campo: lo que se estaba escribiendo quedaría sin guardar. */
export function cerrarTeclado() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
/** Para onPointerDown: lo escrito se guarda antes de que actúe el botón. Los grupos con data-foco se encargan solos. */
export const alTocarBoton = (e: PointerEvent) => {
  const t = e.target as HTMLElement
  if (t.closest('button, a') && !t.closest('[data-foco]')) cerrarTeclado()
}

export function Ventana({ titulo, cerrar, chica, children }: { titulo: string; cerrar(): void; chica?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (ref.current?.open) return
    // Con el teclado del celular abierto, la ventana quedaría a medias.
    cerrarTeclado()
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} className={chica ? 'chica' : undefined} aria-label={titulo} onClose={cerrar} onClick={e => { if (e.target === ref.current) ref.current?.close() }}>
      <div className="ventana">
        <header>
          <h2>{titulo}</h2>
          <button className={chica ? undefined : 'principal'} onClick={() => ref.current?.close()}>{chica ? 'Cancelar' : 'Listo'}</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

/** Mantiene la pantalla encendida mientras se está tocando. */
export function usePantallaEncendida() {
  useEffect(() => {
    let w: WakeLockSentinel | undefined
    let vivo = true
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        w = await navigator.wakeLock?.request('screen')
        if (!vivo) w?.release()
      } catch { /* no disponible */ }
    }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { vivo = false; w?.release(); document.removeEventListener('visibilitychange', pedir) }
  }, [])
}
