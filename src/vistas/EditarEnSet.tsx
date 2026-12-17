import { useState } from 'react'
import { EditorChart, useChartEditable } from '../EditorChart'
import { Cancelar, Cargando, Icono, Ventana, alTocarBoton, useAvisoSalida } from '../Piezas'
import { useAlAbrir, useEstado } from '../lib/estado'
import { ir } from '../lib/salida'
import { chartEnTono, chartParaCancion, enSet } from '../lib/set'
import type { Cancion, Item, Setlist } from '../lib/tipos'
import { EditorLetra } from './EditarLetra'

interface Props { s: Setlist; i: Item; c: Cancion; volver: string }

/** Edita el chart o la letra de una canción desde un setlist y pregunta dónde guardar. */
export function EditarEnSet({ setlist, item, que, desde }: { setlist: string; item: string; que: 'chart' | 'letra'; desde?: string }) {
  const { setlists, items, canciones, dirige, editaCharts, sinRed, conectando } = useEstado()
  const s = setlists.find(x => x.id === setlist)
  const i = items.find(x => x.id === item && x.setlist_id === setlist)
  const c = canciones.find(x => x.id === i?.cancion_id)
  const volver = desde === 'preparar' ? `#/setlist/${setlist}` : `#/setlist/${setlist}/tocar/${item}`
  const falta = !s || !i || !c ? 'Esta canción ya no está en el setlist.'
    : sinRed ? 'Necesitas internet para editar.'
      : que === 'chart' && !dirige(s.equipo_id) && !(editaCharts && i.chart == null) ? 'No tienes permiso para editar este chart.' : ''
  // Incluye el tono del set: los acordes se escriben en el que había al abrir.
  const abierto = useAlAbrir(!falta && s && i && c ? { s, i, c } : null)
  if (abierto) return que === 'chart' ? <ChartEnSet {...abierto} volver={volver} /> : <LetraEnSet {...abierto} volver={volver} />
  if (conectando) return <Cargando />
  return (
    <main>
      <a className="volver" href={s ? volver : '#/setlists'}><Icono n="atras" />Volver</a>
      <p className="vacio">{falta}</p>
    </main>
  )
}

function ChartEnSet({ s, i, c, volver }: Props) {
  const { cambiar, dirige, editaCharts } = useEstado()
  const [puede] = useState({ enEste: dirige(s.equipo_id), general: editaCharts })
  const [inicial] = useState(() => { const e = enSet(c, i); return chartEnTono(e.chart, e.tono, i.tono) })
  const ch = useChartEditable(inicial)
  const [eligiendo, setEligiendo] = useState(false)
  useAvisoSalida(ch.cambiado)
  const salir = () => ir(volver)
  const sinPropio = () => cambiar('setlist_canciones', [{ id: i.id, chart: null, chart_tono: null }])
  const enEste = async () => {
    if (await cambiar('setlist_canciones', [{ id: i.id, chart: ch.texto(), chart_tono: i.tono }], { chart: i.chart })) salir()
  }
  const general = async () => {
    const chart = chartParaCancion(ch.texto(), i.tono, c)
    if (!await cambiar('canciones', [{ id: c.id, chart, tono: c.tono }], { chart: c.chart, tono: c.tono })) return
    if (i.chart == null || await sinPropio()) salir()
  }
  const usarGeneral = async () => {
    if (confirm('¿Descartar el chart de este set y usar el de la canción?') && await sinPropio()) salir()
  }
  return (
    <main className="editando" onPointerDown={alTocarBoton}>
      <div className="barra">
        <Cancelar a={volver} />
        <b className="crece">Editar chart</b>
        <button className="solo" disabled={!ch.puedeDeshacer} onClick={ch.deshacer} aria-label="Deshacer"><Icono n="deshacer" /></button>
        <button className="principal" onClick={() => (ch.cambiado || i.chart != null ? setEligiendo(true) : salir())}>Guardar</button>
      </div>
      <header className="encabezado"><h1>{c.titulo}<span className="llave">{i.tono}</span></h1><p>{s.nombre}</p></header>
      {i.chart != null && <Propia que="chart" usar={usarGeneral} />}
      <p className="ayuda">Toca un compás para cambiar sus acordes, o el nombre de una sección para editarla.</p>
      {i.estructura.length > 0 && <p className="ayuda">Este set tiene una estructura: si agregas una sección, súmala también ahí para que aparezca.</p>}
      <EditorChart id={c.id} secs={ch.secs} cambiar={ch.cambiar} tono={i.tono} compas={c.compas} />
      {eligiendo && <Donde s={s} que="chart" enEste={puede.enEste && enEste} general={puede.general && general} cerrar={() => setEligiendo(false)}
        detalle={i.tono !== c.tono ? `Queda en su tono, ${c.tono}.` : ''} />}
    </main>
  )
}

function LetraEnSet({ s, i, c, volver }: Props) {
  const { guardarLetra, guardarLetraSet } = useEstado()
  const [texto, setTexto] = useState<string | null>(null)
  const salir = () => ir(volver)
  const general = async () => {
    if (!await guardarLetra(c.id, texto!, c.letra)) return
    if (i.letra == null || await guardarLetraSet(i.id, null, i.letra)) salir()
  }
  const usarGeneral = async () => {
    if (confirm('¿Descartar la letra de este set y usar la de la canción?') && await guardarLetraSet(i.id, null, i.letra ?? null)) salir()
  }
  return (
    <EditorLetra c={enSet(c, i)} volver={volver} subtitulo={s.nombre}
      guardar={(t, cambiada) => (cambiada || i.letra != null ? setTexto(t) : salir())}>
      {i.letra != null && <Propia que="letra" usar={usarGeneral} />}
      {texto !== null && <Donde s={s} que="letra" general={general} cerrar={() => setTexto(null)}
        enEste={async () => { if (await guardarLetraSet(i.id, texto, i.letra ?? null)) salir() }} />}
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
  s: Setlist; que: 'chart' | 'letra'; detalle?: string
  /** false: no tiene permiso para guardar ahí. */
  enEste: false | (() => Promise<void>); general: false | (() => Promise<void>); cerrar(): void
}

function Donde({ s, que, detalle, enEste, general, cerrar }: DondeProps) {
  const [guardando, setGuardando] = useState(false)
  const hacer = (f: () => Promise<void>) => async () => { setGuardando(true); await f(); setGuardando(false) }
  return (
    <Ventana titulo="¿Dónde lo guardo?" cerrar={cerrar} chica>
      <div className="donde">
        {enEste && <button disabled={guardando} onClick={hacer(enEste)}>
          <b>Solo en este set</b>
          <small>“{s.nombre}”. {que === 'chart' ? 'El chart general' : 'La letra general'} no cambia.</small>
        </button>}
        {general && <button disabled={guardando} onClick={hacer(general)}>
          <b>Para todos los equipos</b>
          <small>Cambia la canción en la lista general. {detalle}</small>
        </button>}
      </div>
    </Ventana>
  )
}
