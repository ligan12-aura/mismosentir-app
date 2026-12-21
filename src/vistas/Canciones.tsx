import { useMemo, useState } from 'react'
import { Icono } from '../Piezas'
import { sinTildes, useEstado } from '../lib/estado'
import { porTitulo, sinLetra } from '../lib/faltan'
import { TONOS, semitonoDe } from '../lib/musica'
import type { Cancion } from '../lib/tipos'

// Lo último que se buscó en Canciones, para no perderlo al volver de una canción.
let ultima = { texto: '', tono: '' }

export function useBusqueda(recordar = false) {
  const { canciones } = useEstado()
  const [{ texto, tono }, setBusqueda] = useState(recordar ? ultima : { texto: '', tono: '' })
  const poner = (x: Partial<typeof ultima>) => {
    const n = { texto, tono, ...x }
    setBusqueda(n)
    if (recordar) ultima = n
  }
  const porTexto = useMemo(() => {
    const q = sinTildes(texto).split(/\s+/).filter(Boolean)
    return canciones
      .filter(c => {
        const t = sinTildes(`${c.titulo} ${c.artista} ${c.etiqueta}`)
        return q.every(p => t.includes(p))
      })
      .sort(porTitulo)
  }, [canciones, texto])
  const enTono = (t: string) => porTexto.filter(c => semitonoDe(c.tono) === semitonoDe(t))
  const lista = tono ? enTono(tono) : porTexto
  const campo = (
    <div className="buscador">
      <input type="search" placeholder="Buscar canción o artista" aria-label="Buscar canción o artista"
        value={texto} onChange={e => poner({ texto: e.target.value })} enterKeyHint="search" autoCorrect="off" />
      <select aria-label="Filtrar por tono" className={tono ? 'activo' : undefined} value={tono} onChange={e => poner({ tono: e.target.value })}>
        <option value="">{tono ? 'Todos' : 'Tono'}</option>
        {TONOS.map(t => ({ t, n: enTono(t).length })).filter(({ t, n }) => n || t === tono).map(({ t, n }) => <option key={t} value={t}>{t} ({n})</option>)}
      </select>
    </div>
  )
  const vacio = !lista.length && (
    <p className="vacio">
      {tono ? `No hay canciones en ${tono} con esa búsqueda.` : 'No hay canciones con ese nombre.'}
      {tono && <button className="enlace" onClick={() => poner({ tono: '' })}>Ver todos los tonos</button>}
    </p>
  )
  return { lista, campo, vacio }
}

export const Detalle = ({ c }: { c: Cancion }) => (
  <>{[c.artista, c.etiqueta].filter(Boolean).join(' · ')}{!c.chart && <em> Chart pendiente</em>}</>
)

export function Canciones() {
  const { canciones, editaCharts, sinRed } = useEstado()
  const faltan = sinLetra(canciones).length
  const { lista, campo, vacio } = useBusqueda(true)
  return (
    <main>
      <header className="titulo">
        <h1>Canciones</h1>
        {editaCharts && <a className="boton" href="#/cancion/nueva"><Icono n="mas" />Nueva</a>}
      </header>
      {campo}
      {faltan > 0 && !sinRed && <a className="boton completar" href="#/letras"><Icono n="lapiz" />Completar letras<small>{faltan === 1 ? 'falta 1' : `faltan ${faltan}`}</small></a>}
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
      {vacio}
    </main>
  )
}
