import { useRef, useState } from 'react'
import { EditorChart, useChartEditable } from '../EditorChart'
import { Cancelar, Cargando, Icono, alTocarBoton, useAvisoSalida } from '../Piezas'
import { escribirChart, leerChart } from '../lib/chart'
import { nuevoId, useAlAbrir, useEstado } from '../lib/estado'
import { TONOS } from '../lib/musica'
import { ir } from '../lib/salida'
import { chartEnTono } from '../lib/set'
import type { Cancion } from '../lib/tipos'

const CAMPOS = ['titulo', 'artista', 'tono', 'compas', 'bpm', 'etiqueta', 'nota', 'chart'] as const
const NUEVA: Cancion = {
  id: '', titulo: '', artista: '', tono: 'G', compas: '4/4', bpm: null, etiqueta: '', nota: '',
  letra: '',
  chart: '',
}

export function EditarCancion({ id }: { id: string }) {
  const { canciones, editaCharts, conectando } = useEstado()
  const inicial = useAlAbrir<Cancion>(!editaCharts ? null : id === 'nueva' ? NUEVA : canciones.find(x => x.id === id) ?? null)
  if (inicial) return <Editor inicial={inicial} nueva={id === 'nueva'} />
  if (conectando) return <Cargando />
  return (
    <main>
      <a className="volver" href="#/"><Icono n="atras" />Canciones</a>
      <p className="vacio">No puedes editar esta canción.</p>
    </main>
  )
}

function Editor({ inicial, nueva }: { inicial: Cancion; nueva: boolean }) {
  const { admin, crear, cambiar, borrar, avisar } = useEstado()
  const [c, setC] = useState(() => (nueva ? { ...inicial, id: nuevoId() } : inicial))
  const poner = (x: Partial<Cancion>) => setC({ ...c, ...x })
  const ch = useChartEditable(inicial.chart)
  // Tono en que están escritos los acordes: cambiar el tono de la canción no los mueve solo.
  const [escritoEn, setEscritoEn] = useState(inicial.tono)
  const transpuesto = useRef<{ secs: unknown; tono: string } | null>(null)
  const cambiada = CAMPOS.some(k => c[k] !== inicial[k]) || ch.cambiado
  useAvisoSalida(cambiada)

  const transponerTodo = () => {
    transpuesto.current = { secs: ch.secs, tono: escritoEn }
    ch.cambiar(leerChart(chartEnTono(escribirChart(ch.secs), escritoEn, c.tono)))
    setEscritoEn(c.tono)
  }
  const deshacer = () => {
    const x = ch.deshacer()
    if (x === transpuesto.current?.secs) setEscritoEn(transpuesto.current.tono)
  }
  const guardar = async () => {
    if (!c.titulo.trim()) { avisar('Falta el título.'); return }
    if (c.bpm !== null && (c.bpm < 20 || c.bpm > 300)) { avisar('Los bpm van entre 20 y 300.'); return }
    const listo: Cancion = { ...c, titulo: c.titulo.trim(), chart: ch.texto() }
    if (nueva) { if (await crear('canciones', listo)) ir(`#/cancion/${c.id}`); return }
    const campos = CAMPOS.filter(k => listo[k] !== inicial[k])
    // El chart y su tono van siempre juntos: uno sin el otro no se entiende.
    if (campos.includes('chart') !== campos.includes('tono')) campos.push(campos.includes('chart') ? 'tono' : 'chart')
    const elegir = (x: Cancion) => Object.fromEntries(campos.map(k => [k, x[k]]))
    if (!campos.length || await cambiar('canciones', [{ id: c.id, ...elegir(listo) }], elegir(inicial))) ir(`#/cancion/${c.id}`)
  }
  const eliminar = async () => {
    if (confirm(`¿Borrar "${inicial.titulo}"? No se puede deshacer.`) && await borrar('canciones', c.id)) ir('#/')
  }
  return (
    <main className="editando" onPointerDown={alTocarBoton}>
      <div className="barra">
        <Cancelar a={nueva ? '#/' : `#/cancion/${c.id}`} />
        <b className="crece">{nueva ? 'Canción nueva' : 'Editar chart'}</b>
        <button className="solo" disabled={!ch.puedeDeshacer} onClick={deshacer} aria-label="Deshacer"><Icono n="deshacer" /></button>
        <button className="principal" onClick={guardar}>Guardar</button>
      </div>
      <details className="datos-cancion" open={nueva}>
        <summary>{nueva ? 'Datos de la canción' : `${inicial.titulo}: título, tono y otros datos`}</summary>
        <form onSubmit={e => e.preventDefault()}>
          <label>Título<input value={c.titulo} onChange={e => poner({ titulo: e.target.value })} /></label>
          <label>Artista<input value={c.artista} onChange={e => poner({ artista: e.target.value })} /></label>
          <div className="tres">
            <label>Tono<select value={c.tono} onChange={e => poner({ tono: e.target.value })}>{TONOS.map(t => <option key={t}>{t}</option>)}</select></label>
            <label>Compás<input value={c.compas} placeholder="4/4" onChange={e => poner({ compas: e.target.value })} /></label>
            <label>Bpm<input inputMode="numeric" value={c.bpm ?? ''} onChange={e => poner({ bpm: Number(e.target.value.replace(/\D/g, '')) || null })} /></label>
          </div>
          {c.tono !== escritoEn && ch.texto() && (
            <p className="ayuda">
              Los acordes siguen como estaban, en {escritoEn}. Si solo corriges el tono, déjalos así.{' '}
              <button type="button" className="enlace" onClick={transponerTodo}>Pasar los acordes a {c.tono}</button>
            </p>
          )}
          <label>Nota<input value={c.nota} onChange={e => poner({ nota: e.target.value })} /></label>
          {!nueva && admin && <button type="button" className="peligro" onClick={eliminar}>Borrar canción</button>}
        </form>
      </details>
      <p className="ayuda">Toca un compás para cambiar sus acordes, o el nombre de una sección para editarla.</p>
      <EditorChart id={c.id} secs={ch.secs} cambiar={ch.cambiar} tono={c.tono} compas={c.compas} />
    </main>
  )
}
