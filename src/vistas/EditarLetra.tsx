import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tipoSeccion } from '../Chart'
import { nombreLibre } from '../Letra'
import { Icono, useAvisoSalida } from '../Piezas'
import { useEstado } from '../lib/estado'
import type { Cancion } from '../lib/tipos'

const TIPOS = ['Estrofa', 'Pre-coro', 'Coro', 'Puente']

export function EditarLetra({ id }: { id: string }) {
  const { canciones, sinRed, guardarLetra } = useEstado()
  const c = canciones.find(x => x.id === id)
  const volver = `#/cancion/${id}`
  if (!c || sinRed) return (
    <main>
      <a className="volver" href={c ? volver : '#/'}><Icono n="atras" />Volver</a>
      <p className="vacio">{c ? 'Necesitas internet para editar la letra.' : 'Esta canción ya no existe.'}</p>
    </main>
  )
  return <EditorLetra c={c} volver={volver} subtitulo={c.artista}
    guardar={async (t, cambiada) => { if (!cambiada || await guardarLetra(id, t)) location.hash = volver }} />
}

interface Props { c: Cancion; volver: string; subtitulo: string; guardar(t: string, cambiada: boolean): void; children?: ReactNode }

export function EditorLetra({ c, volver, subtitulo, guardar, children }: Props) {
  const [inicial] = useState(c.letra ?? '')
  const [t, setT] = useState(inicial)
  const area = useRef<HTMLTextAreaElement>(null)
  const cursor = useRef<number | null>(null)
  const cambiada = t !== inicial
  useAvisoSalida(cambiada)
  useEffect(() => {
    if (cursor.current === null) return
    area.current?.focus()
    area.current?.setSelectionRange(cursor.current, cursor.current)
    cursor.current = null
  }, [t])

  // Pone el título de la parte al comienzo de la línea donde está el cursor.
  const agregar = (tipo: string) => {
    const pos = area.current?.selectionStart ?? t.length
    const ini = t.lastIndexOf('\n', pos - 1) + 1
    const antes = t.slice(0, ini).trimEnd()
    const cabeza = (antes ? antes + '\n\n' : '') + `[${nombreLibre(tipo, t)}]\n`
    cursor.current = cabeza.length
    setT(cabeza + t.slice(ini))
  }
  return (
    <main>
      <div className="barra">
        <a className="solo" href={volver} aria-label="Cancelar"
          onClick={e => { if (cambiada && !confirm('¿Salir sin guardar los cambios?')) e.preventDefault() }}><Icono n="atras" /></a>
        <b className="crece">Editar letra</b>
        <button className="principal" onClick={() => guardar(t.trim(), cambiada)}>Guardar</button>
      </div>
      <header className="encabezado"><h1>{c.titulo}</h1><p>{subtitulo}</p></header>
      {children}
      <p className="ayuda">
        Pon el cursor donde empieza cada parte y toca su nombre.{' '}
        <a target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent(`letra ${c.titulo} ${c.artista}`)}`}>Buscar la letra</a>
      </p>
      <div className="fichas">
        {TIPOS.map(x => <button key={x} className={'marca ' + tipoSeccion(x)} onMouseDown={e => e.preventDefault()} onClick={() => agregar(x)}>+ {x}</button>)}
      </div>
      <textarea ref={area} className="escribir" rows={18} aria-label="Letra" value={t} onChange={e => setT(e.target.value)} />
    </main>
  )
}
