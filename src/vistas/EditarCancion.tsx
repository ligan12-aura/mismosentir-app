import { useState } from 'react'
import { EditorChart, useChartEditable } from '../EditorChart'
import { Icono, cerrarTeclado, useAvisoSalida } from '../Piezas'
import { nuevoId, useEstado } from '../lib/estado'
import { TONOS } from '../lib/musica'
import type { Cancion } from '../lib/tipos'

const NUEVA: Omit<Cancion, 'id'> = {
  titulo: '', artista: '', tono: 'G', compas: '4/4', bpm: null, etiqueta: '', nota: '',
  letra: '',
  chart: '',
}

export function EditarCancion({ id }: { id: string }) {
  const { canciones, admin, editaCharts, guardarCancion, borrar, avisar } = useEstado()
  const original = canciones.find(x => x.id === id)
  const [inicial] = useState<Cancion>(() => original ?? { id: nuevoId(), ...NUEVA })
  const [c, setC] = useState(inicial)
  const poner = (x: Partial<Cancion>) => setC({ ...c, ...x })
  const ch = useChartEditable(inicial.chart)
  const cambiada = JSON.stringify(c) !== JSON.stringify(inicial) || ch.cambiado
  useAvisoSalida(cambiada)

  if (!editaCharts || (id !== 'nueva' && !original)) return (
    <main>
      <a className="volver" href="#/"><Icono n="atras" />Canciones</a>
      <p className="vacio">No puedes editar esta canción.</p>
    </main>
  )

  const guardar = async () => {
    if (!c.titulo.trim()) { avisar('Falta el título.'); return }
    if (await guardarCancion({ ...c, titulo: c.titulo.trim(), chart: ch.texto() })) location.hash = `#/cancion/${c.id}`
  }
  const eliminar = async () => {
    if (confirm(`¿Borrar "${inicial.titulo}"? No se puede deshacer.`) && await borrar('canciones', id)) location.hash = '#/'
  }
  return (
    <main className="editando">
      <div className="barra">
        <a className="solo" href={original ? `#/cancion/${id}` : '#/'} aria-label="Cancelar"
          onClick={e => { if (cambiada && !confirm('¿Salir sin guardar los cambios?')) e.preventDefault() }}><Icono n="atras" /></a>
        <b className="crece">{original ? 'Editar chart' : 'Canción nueva'}</b>
        <button className="solo" disabled={!ch.puedeDeshacer} onClick={ch.deshacer} aria-label="Deshacer"><Icono n="deshacer" /></button>
        <button className="principal" onPointerDown={cerrarTeclado} onClick={guardar}>Guardar</button>
      </div>
      <details className="datos-cancion" open={!original}>
        <summary>{original ? `${inicial.titulo}: título, tono y otros datos` : 'Datos de la canción'}</summary>
        <form onSubmit={e => e.preventDefault()}>
          <label>Título<input value={c.titulo} onChange={e => poner({ titulo: e.target.value })} /></label>
          <label>Artista<input value={c.artista} onChange={e => poner({ artista: e.target.value })} /></label>
          <div className="tres">
            <label>Tono<select value={c.tono} onChange={e => poner({ tono: e.target.value })}>{TONOS.map(t => <option key={t}>{t}</option>)}</select></label>
            <label>Compás<input value={c.compas} placeholder="4/4" onChange={e => poner({ compas: e.target.value })} /></label>
            <label>Bpm<input inputMode="numeric" value={c.bpm ?? ''} onChange={e => poner({ bpm: Number(e.target.value.replace(/\D/g, '')) || null })} /></label>
          </div>
          <label>Nota<input value={c.nota} onChange={e => poner({ nota: e.target.value })} /></label>
          {original && admin && <button type="button" className="peligro" onClick={eliminar}>Borrar canción</button>}
        </form>
      </details>
      <p className="ayuda">Toca un compás para cambiar sus acordes, o el nombre de una sección para editarla.</p>
      <EditorChart id={c.id} secs={ch.secs} cambiar={ch.cambiar} tono={c.tono} compas={c.compas} />
    </main>
  )
}
