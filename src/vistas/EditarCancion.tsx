import { useEffect, useMemo, useState } from 'react'
import { Chart, bloquesDe } from '../Chart'
import { Icono } from '../Piezas'
import { acordesInvalidos } from '../lib/chart'
import { nuevoId, useEstado } from '../lib/estado'
import { TONOS } from '../lib/musica'
import type { Cancion } from '../lib/tipos'

const NUEVA: Omit<Cancion, 'id'> = {
  titulo: '', artista: '', tono: 'G', compas: '4/4', bpm: null, etiqueta: '', nota: '',
  letra: '',
  chart: '[Estrofa]\n|: G | D/F# | Em7 | C :|\n\n[Coro]\n|: C | D | Em7 | G/B :|',
}

const AYUDA = [
  ['[Coro]', 'Nombre de la sección, en su propia línea'],
  ['| G | D/F# ||', 'Compases. Con || cierras la sección'],
  ['|: G | C :|x3', 'Repetición, y cuántas veces'],
  ['%', 'Repetir el compás anterior'],
  ['Am7:3 G/B:1', 'Tres tiempos y un tiempo'],
  ['F^7', 'Mayor séptima (Δ7)'],
  ['{Al coro}', 'Indicación. Con {1.} y {2.} haces casillas'],
]

export function EditarCancion({ id }: { id: string }) {
  const { canciones, admin, guardarCancion, borrar, avisar } = useEstado()
  const original = canciones.find(x => x.id === id)
  const [inicial] = useState<Cancion>(() => original ?? { id: nuevoId(), ...NUEVA })
  const [c, setC] = useState(inicial)
  const poner = (x: Partial<Cancion>) => setC({ ...c, ...x })
  const bloques = useMemo(() => bloquesDe(c), [c])
  const malos = useMemo(() => acordesInvalidos(c.chart), [c.chart])
  const cambiada = JSON.stringify(c) !== JSON.stringify(inicial)
  useEffect(() => {
    if (!cambiada) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', f)
    return () => removeEventListener('beforeunload', f)
  }, [cambiada])

  if (!admin || (id !== 'nueva' && !original)) return (
    <main>
      <a className="volver" href="#/"><Icono n="atras" />Canciones</a>
      <p className="vacio">No puedes editar esta canción.</p>
    </main>
  )

  const guardar = async () => {
    if (!c.titulo.trim()) { avisar('Falta el título.'); return }
    if (await guardarCancion({ ...c, titulo: c.titulo.trim() })) location.hash = `#/cancion/${c.id}`
  }
  const eliminar = async () => {
    if (confirm(`¿Borrar "${inicial.titulo}"? No se puede deshacer.`) && await borrar('canciones', id)) location.hash = '#/'
  }
  return (
    <main className="ancho">
      <div className="barra">
        <a className="solo" href={original ? `#/cancion/${id}` : '#/'} aria-label="Cancelar"
          onClick={e => { if (cambiada && !confirm('¿Salir sin guardar los cambios?')) e.preventDefault() }}><Icono n="atras" /></a>
        <b className="crece">{original ? 'Editar canción' : 'Canción nueva'}</b>
        <button className="principal" onClick={guardar}>Guardar</button>
      </div>
      <div className="editor">
        <form onSubmit={e => e.preventDefault()}>
          <label>Título<input value={c.titulo} onChange={e => poner({ titulo: e.target.value })} /></label>
          <label>Artista<input value={c.artista} onChange={e => poner({ artista: e.target.value })} /></label>
          <div className="tres">
            <label>Tono<select value={c.tono} onChange={e => poner({ tono: e.target.value })}>{TONOS.map(t => <option key={t}>{t}</option>)}</select></label>
            <label>Compás<input value={c.compas} placeholder="4/4" onChange={e => poner({ compas: e.target.value })} /></label>
            <label>Bpm<input inputMode="numeric" value={c.bpm ?? ''} onChange={e => poner({ bpm: Number(e.target.value.replace(/\D/g, '')) || null })} /></label>
          </div>
          <label>Chart<textarea className="codigo" rows={16} spellCheck={false} autoCapitalize="off" autoCorrect="off"
            value={c.chart} onChange={e => poner({ chart: e.target.value })} /></label>
          {malos.length > 0 && <p className="error">No reconozco: {malos.join(', ')}</p>}
          <details>
            <summary>Cómo se escribe un chart</summary>
            <dl>{AYUDA.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
          </details>
          <label>Letra<textarea rows={14} value={c.letra ?? ''} placeholder={'[Estrofa 1]\n…\n\n[Coro]\n…'} onChange={e => poner({ letra: e.target.value })} /></label>
          <p className="ayuda">
            Separa las partes con [Estrofa 1], [Coro]… Si usas los mismos nombres del chart, en el setlist la letra sigue la estructura.{' '}
            {c.titulo && <a target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent(`letra ${c.titulo} ${c.artista}`)}`}>Buscar la letra</a>}
          </p>
          <label>Nota<input value={c.nota} onChange={e => poner({ nota: e.target.value })} /></label>
          {original && <button type="button" className="peligro" onClick={eliminar}>Borrar canción</button>}
        </form>
        <div className="previa"><Chart bloques={bloques} tono={c.tono} grados={false} tam={20} /></div>
      </div>
    </main>
  )
}
