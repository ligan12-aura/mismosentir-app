import { useEffect, useMemo, useRef, useState } from 'react'
import { Chart, bloquesDe, bloquesDeEstructura } from '../Chart'
import { Letra, type Acompana } from '../Letra'
import { Mapa } from '../Mapa'
import { Icono, alTocarBoton, usePantallaEncendida, useVista } from '../Piezas'
import { fechaLarga, useEstado } from '../lib/estado'
import { enSet } from '../lib/set'
import type { Cancion, Item } from '../lib/tipos'
import { Estructura } from './Estructura'
import { Tira } from './Setlist'

interface Props { item: Item; c: Cancion; n: number; vista: string; tam: number; con: Acompana; unida: boolean; sigue?: string }

function CancionEnVivo({ item, c: cancion, n, vista, tam, con, unida, sigue }: Props) {
  const { canciones, setlists, dirige, editaCharts, editaEstructura, guardarEstructura, sinRed } = useEstado()
  const c = useMemo(() => enSet(cancion, item), [cancion, item])
  const puedeChart = dirige(setlists.find(s => s.id === item.setlist_id)?.equipo_id) || (editaCharts && item.chart == null)
  const [abierta, setAbierta] = useState(false)
  const editando = abierta && vista === 'estructura'
  const editar = `#/setlist/${item.setlist_id}/${vista === 'letra' ? 'letra' : 'chart'}/${item.id}`
  const bloques = useMemo(
    () => (item.estructura.length ? bloquesDeEstructura(item.estructura, c, canciones) : bloquesDe(c)),
    [item, c, canciones],
  )
  return (
    <article id={`v-${item.id}`} data-n={n} className={unida ? 'unida' : ''}>
      {unida && vista !== 'estructura' && <p className="sigue"><Icono n="union" />Sin pausa</p>}
      <header className="encabezado">
        {(vista === 'letra' ? !sinRed : vista !== 'estructura' && puedeChart) && (
          <a className="solo editar-set" href={editar} aria-label={`Editar ${vista === 'letra' ? 'letra' : 'chart'} de ${c.titulo}`}><Icono n="lapiz" /></a>
        )}
        {vista === 'estructura' && editaEstructura(setlists.find(s => s.id === item.setlist_id)?.equipo_id) && (
          <button className="solo editar-set" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}
            aria-label={`${abierta ? 'Terminar de editar' : 'Editar'} la estructura de ${c.titulo}`}><Icono n={abierta ? 'cerrar' : 'lapiz'} /></button>
        )}
        <h2><span className="numero">{n + 1}</span>{c.titulo}<span className="llave">{item.tono}</span></h2>
        <p>{[c.artista, c.compas, c.bpm && `${c.bpm} bpm`].filter(Boolean).join(' · ')}</p>
        {item.nota && <p className="nota">{item.nota}</p>}
        {vista !== 'estructura' && item.estructura.length > 0 && <Tira partes={item.estructura} />}
      </header>
      {vista === 'letra' ? <Letra c={c} tono={item.tono} tam={tam} con={con} editar={editar} />
        : editando ? (
          <Estructura item={item} poner={e => guardarEstructura(item.id, e)} desdeChart>
            <p className="ayuda">Se guarda solo y lo ve todo el equipo en este set.</p>
            <button className="principal" onClick={() => setAbierta(false)}>Listo</button>
          </Estructura>
        )
        : vista === 'estructura' ? <Mapa bloques={bloques} tam={tam} sigue={sigue} />
        : bloques.length ? <Chart bloques={bloques} tono={item.tono} grados={vista === 'grados'} tam={tam} /> : <p className="vacio">Chart pendiente.</p>}
    </article>
  )
}

export function Tocar({ id, ir }: { id: string; ir?: string }) {
  const { setlists, items, canciones, equipos, dirige } = useEstado()
  const { vista, tam, con, modo, tamano, acompana } = useVista()
  const [actual, setActual] = useState(0)
  const indice = useRef<HTMLElement>(null)
  const elegida = useRef(false) // tocada en el índice: queda marcada hasta que se mueva la página a mano
  usePantallaEncendida()
  const s = setlists.find(x => x.id === id)
  const lista = items
    .filter(i => i.setlist_id === id)
    .sort((a, b) => a.posicion - b.posicion)
    .flatMap(i => { const c = canciones.find(x => x.id === i.cancion_id); return c ? [{ i, c }] : [] })

  // Al volver de editar, sigue en la misma canción.
  useEffect(() => {
    const art = ir && document.getElementById(`v-${ir}`)
    if (!art) return
    // Los charts toman su alto un instante después de aparecer.
    const ver = new ResizeObserver(() => art.scrollIntoView())
    ver.observe(art.parentElement!)
    const t = setTimeout(() => ver.disconnect(), 400)
    return () => { clearTimeout(t); ver.disconnect() }
  }, [ir])
  useEffect(() => {
    const ver = () => {
      if (elegida.current) return
      const todas = [...document.querySelectorAll<HTMLElement>('article[data-n]')]
      // Una última canción corta no llega arriba: se marca al llegar al final.
      const alFinal = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2
      const a = (alFinal ? todas : todas.filter(x => x.getBoundingClientRect().top < innerHeight * 0.35)).at(-1)
      setActual(Number(a?.dataset.n ?? 0))
    }
    const soltar = () => { elegida.current = false }
    const gestos = ['pointerdown', 'wheel', 'touchmove', 'keydown']
    addEventListener('scroll', ver, { passive: true })
    for (const g of gestos) addEventListener(g, soltar, { passive: true })
    return () => { removeEventListener('scroll', ver); for (const g of gestos) removeEventListener(g, soltar) }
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
    <main className="tocar" onPointerDown={alTocarBoton}>
      <div className="fijo">
        <div className="barra">
          <a className="solo" href={dirige(s.equipo_id) ? `#/setlist/${id}` : '#/setlists'} aria-label="Volver"><Icono n="atras" /></a>
          {modo}
        </div>
        <nav className="indice" ref={indice} aria-label="Canciones del setlist">
          {lista.map(({ i, c }, n) => (
            <button key={i.id} aria-current={n === actual ? 'true' : undefined}
              onClick={() => { elegida.current = true; setActual(n); document.getElementById(`v-${i.id}`)?.scrollIntoView() }}>
              {n + 1}. {c.titulo} <b>{i.tono}</b>
            </button>
          ))}
        </nav>
      </div>
      <div className="cual-setlist">
        <p><b>{s.nombre}</b>{equipos.length > 1 && ` · ${equipos.find(e => e.id === s.equipo_id)?.nombre}`}{s.fecha && ` · ${fechaLarga(s.fecha)}`}</p>
        {tamano}
      </div>
      {acompana && <div className="acompana">{acompana}</div>}
      {lista.map(({ i, c }, n) => (
        <CancionEnVivo key={i.id} item={i} c={c} n={n} vista={vista} tam={tam} con={con} unida={n > 0 && lista[n - 1].i.pegada}
          sigue={i.pegada ? lista[n + 1]?.c.titulo : undefined} />
      ))}
      {!lista.length && <p className="vacio">Este setlist todavía no tiene canciones.</p>}
    </main>
  )
}
