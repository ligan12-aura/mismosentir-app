import { useEffect, useMemo, useRef, useState } from 'react'
import { Chart, bloquesDe, bloquesDeEstructura } from '../Chart'
import { Letra, leerLetra, letraDeEstructura } from '../Letra'
import { Icono, usePantallaEncendida, useVista } from '../Piezas'
import { fechaLarga, useEstado } from '../lib/estado'
import type { Cancion, Item } from '../lib/tipos'
import { Tira } from './Setlist'

interface Props { item: Item; c: Cancion; n: number; vista: string; tam: number; unida: boolean }

function CancionEnVivo({ item, c, n, vista, tam, unida }: Props) {
  const { canciones, admin } = useEstado()
  const bloques = useMemo(
    () => (item.estructura.length ? bloquesDeEstructura(item.estructura, c, canciones) : bloquesDe(c)),
    [item, c, canciones],
  )
  const estrofas = useMemo(
    () => (item.estructura.length ? letraDeEstructura(item.estructura, c, canciones) : leerLetra(c.letra)),
    [item, c, canciones],
  )
  return (
    <article id={`v-${item.id}`} data-n={n} className={unida ? 'unida' : ''}>
      {unida && <p className="sigue"><Icono n="union" />Sin pausa</p>}
      <header className="encabezado">
        <h2><span className="numero">{n + 1}</span>{c.titulo}<span className="llave">{item.tono}</span></h2>
        <p>{[c.artista, c.compas, c.bpm && `${c.bpm} bpm`].filter(Boolean).join(' · ')}</p>
        {item.nota && <p className="nota">{item.nota}</p>}
        {item.estructura.length > 0 && <Tira partes={item.estructura} />}
      </header>
      {vista === 'letra' ? <Letra c={c} estrofas={estrofas} tam={tam} admin={admin} />
        : bloques.length ? <Chart bloques={bloques} tono={item.tono} grados={vista === 'grados'} tam={tam} /> : <p className="vacio">Chart pendiente.</p>}
    </article>
  )
}

export function Tocar({ id }: { id: string }) {
  const { setlists, items, canciones, admin } = useEstado()
  const { vista, tam, modo, tamano } = useVista()
  const [actual, setActual] = useState(0)
  const indice = useRef<HTMLElement>(null)
  usePantallaEncendida()
  const s = setlists.find(x => x.id === id)
  const lista = items
    .filter(i => i.setlist_id === id)
    .sort((a, b) => a.posicion - b.posicion)
    .flatMap(i => { const c = canciones.find(x => x.id === i.cancion_id); return c ? [{ i, c }] : [] })

  useEffect(() => {
    const ver = () => {
      const a = [...document.querySelectorAll<HTMLElement>('article[data-n]')]
        .filter(x => x.getBoundingClientRect().top < innerHeight * 0.35).at(-1)
      setActual(Number(a?.dataset.n ?? 0))
    }
    addEventListener('scroll', ver, { passive: true })
    return () => removeEventListener('scroll', ver)
  }, [])
  useEffect(() => {
    const b = indice.current?.children[actual] as HTMLElement | undefined
    if (b) indice.current!.scrollTo({ left: b.offsetLeft - 60 })
  }, [actual])

  if (!s) return (
    <main>
      <a className="volver" href="#/setlists"><Icono n="atras" />Setlists</a>
      <p className="vacio">Este setlist ya no existe.</p>
    </main>
  )
  return (
    <main className="tocar">
      <div className="fijo">
        <div className="barra">
          <a className="solo" href={admin ? `#/setlist/${id}` : '#/setlists'} aria-label="Volver"><Icono n="atras" /></a>
          {modo}
          {tamano}
        </div>
        <nav className="indice" ref={indice} aria-label="Canciones del setlist">
          {lista.map(({ i, c }, n) => (
            <button key={i.id} aria-current={n === actual ? 'true' : undefined}
              onClick={() => document.getElementById(`v-${i.id}`)?.scrollIntoView()}>
              {n + 1}. {c.titulo} <b>{i.tono}</b>
            </button>
          ))}
        </nav>
      </div>
      <p className="cual-setlist"><b>{s.nombre}</b>{s.fecha && ` · ${fechaLarga(s.fecha)}`}</p>
      {lista.map(({ i, c }, n) => (
        <CancionEnVivo key={i.id} item={i} c={c} n={n} vista={vista} tam={tam} unida={n > 0 && lista[n - 1].i.pegada} />
      ))}
      {!lista.length && <p className="vacio">Este setlist todavía no tiene canciones.</p>}
    </main>
  )
}
