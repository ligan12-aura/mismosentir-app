import { useState, type ReactNode } from 'react'
import { tipoSeccion } from '../Chart'
import { Campo, Icono } from '../Piezas'
import { leerChart } from '../lib/chart'
import { useEstado } from '../lib/estado'
import { enSet } from '../lib/set'
import type { Item, Parte } from '../lib/tipos'

export function mover<T>(l: T[], i: number, d: number): T[] {
  const n = [...l]
  ;[n[i], n[i + d]] = [n[i + d], n[i]]
  return n
}

interface Props { item: Item; poner(partes: Parte[]): void; desdeChart?: boolean; children?: ReactNode }

/** desdeChart: sin estructura propia, parte con las secciones del chart para cambiarlas ahí mismo. */
export function Estructura({ item, poner, desdeChart, children }: Props) {
  const { canciones } = useEstado()
  const [otra, setOtra] = useState('')
  const propia = canciones.find(c => c.id === item.cancion_id)
  const delSet = propia && enSet(propia, item)
  const partes: Parte[] = item.estructura.length || !desdeChart || !delSet ? item.estructura
    : leerChart(delSet.chart).map(s => ({ seccion: s.nombre, veces: 1, nota: '', cancion_id: null }))
  const editar = (n: number, x: Partial<Parte>) => poner(partes.map((p, k) => (k === n ? { ...p, ...x } : p)))
  const fuente = otra ? canciones.find(c => c.id === otra) : delSet
  const secciones = fuente ? [...new Set(leerChart(fuente.chart).map(s => s.nombre))] : []
  const demas = canciones.filter(c => c.id !== item.cancion_id && c.chart).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'))
  return (
    <div className="estructura">
      {!partes.length && <p>Toca las secciones en el orden en que las van a tocar. Si no pones ninguna, se muestra el chart completo.</p>}
      <ol>
        {partes.map((p, n) => (
          <li key={n}>
            <span className="parte">
              <span className={'marca ' + tipoSeccion(p.seccion)}>{p.seccion}</span>
              {p.cancion_id && <small>de {canciones.find(c => c.id === p.cancion_id)?.titulo ?? 'canción borrada'}</small>}
            </span>
            <span className="veces-control">
              <button className="solo" disabled={p.veces <= 1} onClick={() => editar(n, { veces: p.veces - 1 })} aria-label={`${p.seccion}: una vez menos`}><Icono n="menos" /></button>
              <b>×{p.veces}</b>
              <button className="solo" onClick={() => editar(n, { veces: p.veces + 1 })} aria-label={`${p.seccion}: una vez más`}><Icono n="mas" /></button>
            </span>
            <Campo valor={p.nota} guardar={nota => editar(n, { nota })} placeholder="Nota: suave, solo voces…" aria-label={`Nota de ${p.seccion}`} />
            <span className="mover">
              <button className="solo" disabled={n === 0} onClick={() => poner(mover(partes, n, -1))} aria-label={`Subir ${p.seccion}`}><Icono n="arriba" /></button>
              <button className="solo" disabled={n === partes.length - 1} onClick={() => poner(mover(partes, n, 1))} aria-label={`Bajar ${p.seccion}`}><Icono n="abajo" /></button>
              <button className="solo" onClick={() => poner(partes.filter((_, k) => k !== n))} aria-label={`Quitar ${p.seccion}`}><Icono n="cerrar" /></button>
            </span>
          </li>
        ))}
      </ol>
      <div>
        <label>Agregar una sección de
          <select value={otra} onChange={e => setOtra(e.target.value)}>
            <option value="">Esta canción</option>
            {demas.map(c => <option key={c.id} value={c.id}>{c.titulo}{c.artista && ` (${c.artista})`}</option>)}
          </select>
        </label>
        <div className="fichas">
          {secciones.map(nombre => (
            <button key={nombre} className={'marca ' + tipoSeccion(nombre)}
              onClick={() => poner([...partes, { seccion: nombre, veces: 1, nota: '', cancion_id: otra || null }])}>+ {nombre}</button>
          ))}
          {!secciones.length && <span className="vacio">Esta canción no tiene chart todavía.</span>}
        </div>
      </div>
      {children}
    </div>
  )
}
