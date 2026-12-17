import { useMemo, useState } from 'react'
import { Icono } from '../Piezas'
import { sinTildes, useEstado } from '../lib/estado'
import type { Cancion } from '../lib/tipos'

const orden = (c: Cancion) => sinTildes(c.titulo).replace(/^[^a-z0-9]+/, '')

export function useBusqueda() {
  const { canciones } = useEstado()
  const [texto, setTexto] = useState('')
  const lista = useMemo(() => {
    const q = sinTildes(texto).split(/\s+/).filter(Boolean)
    return canciones
      .filter(c => {
        const t = sinTildes(`${c.titulo} ${c.artista} ${c.etiqueta}`)
        return q.every(p => t.includes(p))
      })
      .sort((a, b) => orden(a).localeCompare(orden(b), 'es'))
  }, [canciones, texto])
  const campo = (
    <input type="search" className="buscar" placeholder="Buscar canción o artista" aria-label="Buscar canción o artista"
      value={texto} onChange={e => setTexto(e.target.value)} enterKeyHint="search" autoCorrect="off" />
  )
  return { lista, campo }
}

export const Detalle = ({ c }: { c: Cancion }) => (
  <>{[c.artista, c.etiqueta].filter(Boolean).join(' · ')}{!c.chart && <em> Chart pendiente</em>}</>
)

export function Canciones() {
  const { editaCharts } = useEstado()
  const { lista, campo } = useBusqueda()
  return (
    <main>
      <header className="titulo">
        <h1>Canciones</h1>
        {editaCharts && <a className="boton" href="#/cancion/nueva"><Icono n="mas" />Nueva</a>}
      </header>
      {campo}
      <ul className="lista dos">
        {lista.map(c => (
          <li key={c.id}>
            <a href={`#/cancion/${c.id}`}>
              <span className="texto"><b>{c.titulo}</b><small><Detalle c={c} /></small></span>
              <span className="llave">{c.tono}</span>
            </a>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="vacio">No hay canciones con ese nombre.</p>}
    </main>
  )
}
