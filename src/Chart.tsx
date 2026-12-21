import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { leerChart, pulsosDe, reparto, type Compas, type Seccion } from './lib/chart'
import { aGrado, partirAcorde, transponer, type Acorde } from './lib/musica'
import type { Cancion, Parte } from './lib/tipos'

/** Lugar de un acorde: sección, línea, compás y golpe. */
export interface Lugar { s: number; l: number; b: number; g: number }
/** Con esto el chart se puede tocar para editarlo. */
export interface Edicion {
  lugar: Lugar | null
  seccion: number | null
  tocar(x: Lugar): void
  tocarSeccion(s: number): void
  agregar(s: number): void
}

export interface Bloque {
  seccion: Seccion; veces: number; nota: string; tonoBase: string; compas: string; origen?: string
  /** La estructura la nombra, pero ya no existe en el chart. */
  falta?: boolean
}

export function tipoSeccion(n: string) {
  const s = n.toLowerCase()
  if (/estrofa|verso/.test(s)) return 'estrofa'
  if (/pre/.test(s)) return 'pre'
  if (/coro|te amo/.test(s)) return 'coro'
  if (/puente/.test(s)) return 'puente'
  return 'otro'
}

export const bloquesDe = (c: Cancion): Bloque[] =>
  leerChart(c.chart).map(seccion => ({ seccion, veces: 1, nota: '', tonoBase: c.tono, compas: c.compas }))

/** Las secciones en el orden en que se van a tocar. */
export function bloquesDeEstructura(partes: Parte[], propia: Cancion, canciones: Cancion[]): Bloque[] {
  return partes.map(p => {
    const c = p.cancion_id ? canciones.find(x => x.id === p.cancion_id) : propia
    const seccion = c && leerChart(c.chart).find(s => s.nombre === p.seccion)
    return {
      seccion: seccion ?? { nombre: p.seccion, lineas: [] },
      falta: !seccion,
      veces: p.veces, nota: p.nota, tonoBase: c?.tono ?? propia.tono, compas: c?.compas ?? propia.compas,
      origen: p.cancion_id ? c?.titulo : undefined,
    }
  })
}

export const mostrar = (s: string, de: string, a: string, grados: boolean): Acorde | null =>
  grados ? aGrado(s, de) : partirAcorde(transponer(s, de, a))

// Ancho aproximado en em, para decidir cuántos compases caben por fila.
const ancho = (a: Acorde | null) =>
  a ? a.raiz.length * 0.56 + a.cualidad.length * 0.31 + (a.bajo ? 0.25 + a.bajo.length * 0.46 : 0) + 0.3 : 0.9

function Raiz({ t }: { t: string }) {
  return <>{t.split(/([#b])/).map((x, i) => (x === '#' || x === 'b' ? <sup key={i} className="alt">{x}</sup> : x))}</>
}

export function AcordeVista({ a }: { a: Acorde }) {
  return (
    <span className="acorde">
      <Raiz t={a.raiz} />
      {a.cualidad && (
        <span className="cual">
          {a.cualidad.split('^').map((p, i) => (
            <span key={i}>
              {i > 0 && <svg className="delta" viewBox="0 0 12 11" role="img" aria-label="maj"><path d="M6 1.5 11 10H1Z" /></svg>}
              {p}
            </span>
          ))}
        </span>
      )}
      {a.bajo && <span className="bajo">/<Raiz t={a.bajo} /></span>}
    </span>
  )
}

const Negras = ({ n }: { n: number }) => (
  <span className="negras" role="img" aria-label={`${n} tiempos`}>
    {Array.from({ length: Math.round(n) }, (_, i) => (
      <svg key={i} viewBox="0 0 8 16"><path d="M6.6 1v11" /><ellipse cx="4.2" cy="12.6" rx="2.9" ry="2.1" /></svg>
    ))}
  </span>
)

const Simil = () => (
  <span className="golpe simil">
    <svg viewBox="0 0 20 16" role="img" aria-label="repetir compás">
      <path d="M4 14 16 2" /><circle cx="5" cy="4.5" r="1.9" /><circle cx="15" cy="11.5" r="1.9" />
    </svg>
  </span>
)

const muestraVeces = (c: Compas) => Boolean(c.cierra && c.veces && c.veces > 2)

interface CompasProps {
  c: Compas; ver(s: string): Acorde | null; pulsos: number; arriba: boolean
  elegido?: number; tocar?(g: number): void
}

function CompasVista({ c, ver, pulsos, arriba, elegido, tocar }: CompasProps) {
  const { pesos } = reparto(c, pulsos)
  const casilla = c.nota && /^\d\.$/.test(c.nota)
  return (
    <div className={['compas', c.abre && 'abre', c.cierra && 'cierra', c.doble && 'doble', elegido !== undefined && 'elegido'].filter(Boolean).join(' ')}
      onClick={tocar && (() => tocar(0))}>
      {arriba && (
        <div className={'sobre' + (casilla ? ' casilla' : '')}>
          <span>{c.nota}</span>
          <span className="fin">{c.notaFinal} {muestraVeces(c) && <b>×{c.veces}</b>}</span>
        </div>
      )}
      <div className="golpes" style={{ gridTemplateColumns: pesos.map(p => `minmax(min-content, ${p}fr)`).join(' ') }}>
        {c.golpes.map((g, i) => {
          const a = ver(g.acorde)
          const dentro = g.acorde === '%' ? <Simil /> : (
            <span className="golpe">
              {g.negras !== undefined && <Negras n={g.negras} />}
              {a ? <AcordeVista a={a} /> : <span className={g.acorde ? 'acorde malo' : 'acorde hueco'}>{g.acorde || '+'}</span>}
            </span>
          )
          if (!tocar) return <Fragment key={i}>{dentro}</Fragment>
          return (
            <button key={i} type="button" className="toque" aria-pressed={elegido === i} aria-label={g.acorde || 'Compás vacío'}
              onClick={e => { e.stopPropagation(); tocar(i) }}>{dentro}</button>
          )
        })}
      </div>
    </div>
  )
}

interface SeccionProps { b: Bloque; s: number; tono: string; grados: boolean; em: number; edicion?: Edicion }

function SeccionVista({ b, s, tono, grados, em, edicion }: SeccionProps) {
  const pulsos = pulsosDe(b.compas)
  const ver = (s: string) => mostrar(s, b.tonoBase, tono, grados)
  const necesario = Math.max(0, ...b.seccion.lineas.flat().map(c => {
    const w = c.golpes.map(g => Math.max(g.acorde === '%' ? 1 : ancho(ver(g.acorde)), (g.negras ?? 0) * 0.3))
    return w.reduce((x, y) => x + y, 0.45 + (c.abre ? 0.3 : 0) + (c.cierra ? 0.4 : 0))
  }))
  const n = necesario * 4 <= em ? 4 : necesario * 2 <= em ? 2 : 1
  return (
    <section className="seccion">
      <h3>
        {edicion
          ? <button type="button" className={'marca ' + tipoSeccion(b.seccion.nombre)} aria-pressed={edicion.seccion === s}
              aria-label={`Editar sección ${b.seccion.nombre}`} onClick={() => edicion.tocarSeccion(s)}>{b.seccion.nombre || 'Sin nombre'}</button>
          : <span className={'marca ' + tipoSeccion(b.seccion.nombre)}>{b.seccion.nombre}</span>}
        {b.veces > 1 && <b className="veces">×{b.veces}</b>}
        {b.origen && <span className="origen">de {b.origen}</span>}
        {b.nota && <span className="nota-parte">{b.nota}</span>}
      </h3>
      {!edicion && !b.seccion.lineas.length && <p className="vacio">{b.falta ? 'Esta sección ya no está en el chart.' : 'Sin acordes todavía.'}</p>}
      {b.seccion.lineas.map((linea, i) => {
        const anacrusa = linea.length > 1 && reparto(linea[0], pulsos).ancho < 1 ? 1 : 0
        const filas: { desde: number; fila: Compas[] }[] = []
        for (let k = 0; k < linea.length;) {
          const toma = k === 0 ? n + anacrusa : n
          filas.push({ desde: k, fila: linea.slice(k, k + toma) })
          k += toma
        }
        return filas.map(({ desde, fila }, k) => {
          const sobra = n - (fila.length - (k === 0 ? anacrusa : 0))
          const x = edicion?.lugar
          const arriba = fila.some(x => x.nota || x.notaFinal || muestraVeces(x))
          return (
            <div key={`${i}-${k}`} className="fila" style={{
              gridTemplateColumns: fila.map(c => `minmax(min-content, ${reparto(c, pulsos).ancho}fr)`).join(' ') + (sobra > 0 ? ` ${sobra}fr` : ''),
            }}>
              {fila.map((c, j) => (
                <CompasVista key={j} c={c} ver={ver} pulsos={pulsos} arriba={arriba}
                  elegido={x && x.s === s && x.l === i && x.b === desde + j ? x.g : undefined}
                  tocar={edicion && (g => edicion.tocar({ s, l: i, b: desde + j, g }))} />
              ))}
            </div>
          )
        })
      })}
      {edicion && <button type="button" className="mas-compas" onClick={() => edicion.agregar(s)}>+ Compás</button>}
    </section>
  )
}

interface ChartProps { bloques: Bloque[]; tono: string; grados: boolean; tam: number; edicion?: Edicion }

export function Chart({ bloques, tono, grados, tam, edicion }: ChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [px, setPx] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current!
    const medir = () => setPx(el.clientWidth)
    medir()
    const o = new ResizeObserver(medir)
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const contenido = useMemo(() => px > 0 && bloques.map((b, i) => (
    <SeccionVista key={i} s={i} b={b} tono={tono} grados={grados} em={px / tam} edicion={edicion} />
  )), [px, bloques, tono, grados, tam, edicion])
  return <div className={edicion ? 'chart editable' : 'chart'} ref={ref} style={{ fontSize: tam }}>{contenido}</div>
}
