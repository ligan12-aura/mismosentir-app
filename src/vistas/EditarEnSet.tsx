import { useState } from 'react'
import { EditorChart, useChartEditable } from '../EditorChart'
import { Icono, Ventana, useAvisoSalida } from '../Piezas'
import { useEstado } from '../lib/estado'
import { chartEnTono, chartParaCancion, enSet } from '../lib/set'
import type { Cancion, Item, Setlist } from '../lib/tipos'
import { EditorLetra } from './EditarLetra'

interface Props { s: Setlist; i: Item; c: Cancion; volver: string }

/** Edita el chart o la letra de una canción desde un setlist y pregunta dónde guardar. */
export function EditarEnSet({ setlist, item, que, desde }: { setlist: string; item: string; que: 'chart' | 'letra'; desde?: string }) {
  const { setlists, items, canciones, dirige, editaCharts, sinRed } = useEstado()
  const s = setlists.find(x => x.id === setlist)
  const i = items.find(x => x.id === item && x.setlist_id === setlist)
  const c = canciones.find(x => x.id === i?.cancion_id)
  const volver = desde === 'preparar' ? `#/setlist/${setlist}` : `#/setlist/${setlist}/tocar/${item}`
  const falta = !s || !i || !c ? 'Esta canción ya no está en el setlist.'
    : sinRed ? 'Necesitas internet para editar.'
      : que === 'chart' && !dirige(s.equipo_id) && !(editaCharts && i.chart == null) ? 'No tienes permiso para editar este chart.' : ''
  if (falta || !s || !i || !c) return (
    <main>
      <a className="volver" href={s ? volver : '#/setlists'}><Icono n="atras" />Volver</a>
      <p className="vacio">{falta}</p>
    </main>
  )
  return que === 'chart' ? <ChartEnSet s={s} i={i} c={c} volver={volver} /> : <LetraEnSet s={s} i={i} c={c} volver={volver} />
}

function ChartEnSet({ s, i, c, volver }: Props) {
  const { guardarItems, guardarCancion, dirige, editaCharts } = useEstado()
  const [inicial] = useState(() => { const e = enSet(c, i); return chartEnTono(e.chart, e.tono, i.tono) })
  const ch = useChartEditable(inicial)
  const [eligiendo, setEligiendo] = useState(false)
  useAvisoSalida(ch.cambiado)
  const salir = () => { location.hash = volver }
  const enEste = async () => { if (await guardarItems([{ ...i, chart: ch.texto(), chart_tono: i.tono }])) salir() }
  const general = async () => {
    if (!await guardarCancion({ ...c, chart: chartParaCancion(ch.texto(), i.tono, c) })) return
    if (i.chart == null || await guardarItems([{ ...i, chart: null, chart_tono: null }])) salir()
  }
  const usarGeneral = async () => {
    if (confirm('¿Descartar el chart de este set y usar el de la canción?') && await guardarItems([{ ...i, chart: null, chart_tono: null }])) salir()
  }
  return (
    <main className="editando">
      <div className="barra">
        <a className="solo" href={volver} aria-label="Cancelar"
          onClick={e => { if (ch.cambiado && !confirm('¿Salir sin guardar los cambios?')) e.preventDefault() }}><Icono n="atras" /></a>
        <b className="crece">Editar chart</b>
        <button className="solo" disabled={!ch.puedeDeshacer} onClick={ch.deshacer} aria-label="Deshacer"><Icono n="deshacer" /></button>
        <button className="principal" onClick={() => (ch.cambiado || i.chart != null ? setEligiendo(true) : salir())}>Guardar</button>
      </div>
      <header className="encabezado"><h1>{c.titulo}<span className="llave">{i.tono}</span></h1><p>{s.nombre}</p></header>
      {i.chart != null && <Propia que="chart" usar={usarGeneral} />}
      <p className="ayuda">Toca un compás para cambiar sus acordes, o el nombre de una sección para editarla.</p>
      {i.estructura.length > 0 && <p className="ayuda">Este set tiene una estructura: si agregas una sección, súmala también ahí para que aparezca.</p>}
      <EditorChart id={c.id} secs={ch.secs} cambiar={ch.cambiar} tono={i.tono} compas={c.compas} />
      {eligiendo && <Donde s={s} c={c} que="chart" enEste={dirige(s.equipo_id) && enEste} general={editaCharts && general} cerrar={() => setEligiendo(false)}
        detalle={i.tono !== c.tono ? `Queda escrito en ${c.tono}, el tono de la canción.` : ''} />}
    </main>
  )
}

function LetraEnSet({ s, i, c, volver }: Props) {
  const { guardarLetra, guardarLetraSet } = useEstado()
  const [texto, setTexto] = useState<string | null>(null)
  const salir = () => { location.hash = volver }
  const general = async () => {
    if (!await guardarLetra(c.id, texto!)) return
    if (i.letra == null || await guardarLetraSet(i.id, null)) salir()
  }
  const usarGeneral = async () => {
    if (confirm('¿Descartar la letra de este set y usar la de la canción?') && await guardarLetraSet(i.id, null)) salir()
  }
  return (
    <EditorLetra c={enSet(c, i)} volver={volver} subtitulo={s.nombre}
      guardar={(t, cambiada) => (cambiada || i.letra != null ? setTexto(t) : salir())}>
      {i.letra != null && <Propia que="letra" usar={usarGeneral} />}
      {texto !== null && <Donde s={s} c={c} que="letra" general={general} cerrar={() => setTexto(null)}
        enEste={async () => { if (await guardarLetraSet(i.id, texto)) salir() }} />}
    </EditorLetra>
  )
}

const Propia = ({ que, usar }: { que: 'chart' | 'letra'; usar(): void }) => (
  <p className="nota propia">
    {que === 'chart' ? 'Este set tiene su propio chart.' : 'Este set tiene su propia letra.'}
    <button className="enlace" onClick={usar}>{que === 'chart' ? 'Usar el de la canción' : 'Usar la de la canción'}</button>
  </p>
)

interface DondeProps {
  s: Setlist; c: Cancion; que: 'chart' | 'letra'; detalle?: string
  /** false: no tiene permiso para guardar ahí. */
  enEste: false | (() => Promise<void>); general: false | (() => Promise<void>); cerrar(): void
}

function Donde({ s, c, que, detalle, enEste, general, cerrar }: DondeProps) {
  const [guardando, setGuardando] = useState(false)
  const hacer = (f: () => Promise<void>) => async () => { setGuardando(true); await f(); setGuardando(false) }
  return (
    <Ventana titulo="¿Dónde lo guardo?" cerrar={cerrar} chica>
      <div className="donde">
        {enEste && <button disabled={guardando} onClick={hacer(enEste)}>
          <b>Solo en este set</b>
          <small>{s.nombre}. {que === 'chart' ? 'El chart' : 'La letra'} de la canción no cambia.</small>
        </button>}
        {general && <button disabled={guardando} onClick={hacer(general)}>
          <b>En la canción, para todos los equipos</b>
          <small>Cambia “{c.titulo}” en Canciones y en los sets que no tengan su propia versión. {detalle}</small>
        </button>}
      </div>
    </Ventana>
  )
}
