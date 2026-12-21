import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tipoSeccion } from '../Chart'
import { EditorAcordes } from '../EditorAcordes'
import { Cancelar, Cargando, Icono, useAvisoSalida } from '../Piezas'
import { useAlAbrir, useEstado } from '../lib/estado'
import { leerChart } from '../lib/chart'
import { cambiarTexto, escribirDoc, leerDoc, nombreLibre } from '../lib/letra'
import { partirAcorde, transponer } from '../lib/musica'
import { ir } from '../lib/salida'
import type { Cancion } from '../lib/tipos'

const TIPOS = ['Estrofa', 'Pre-coro', 'Coro', 'Puente']

export function EditarLetra({ id, acordes }: { id: string; acordes?: boolean }) {
  const { canciones, sinRed, conectando, guardarLetra } = useEstado()
  const c = canciones.find(x => x.id === id)
  const volver = `#/cancion/${id}`
  const abierta = useAlAbrir(!sinRed && c ? c : null)
  if (abierta) return <EditorLetra c={abierta} volver={volver} subtitulo={abierta.artista} acordes={acordes}
    guardar={async (t, cambiada) => { if (!cambiada || await guardarLetra(id, t, abierta.letra)) ir(volver) }} />
  if (conectando) return <Cargando />
  return (
    <main>
      <a className="volver" href={c ? volver : '#/'}><Icono n="atras" />Volver</a>
      <p className="vacio">{c ? 'Necesitas internet para editar la letra.' : 'Esta canción ya no existe.'}</p>
    </main>
  )
}

interface Props { c: Cancion; volver: string; subtitulo: string; acordes?: boolean; guardar(t: string, cambiada: boolean): void; children?: ReactNode }

export function EditorLetra({ c, volver, subtitulo, acordes, guardar, children }: Props) {
  const { avisar } = useEstado()
  const [inicial] = useState(() => { const d = leerDoc(c.letra); return { ...d, tono: d.tono || c.tono } })
  const [doc, setDoc] = useState(inicial)
  const [enAcordes, setEnAcordes] = useState(Boolean(acordes && inicial.texto.trim()))
  const t = doc.texto
  const area = useRef<HTMLTextAreaElement>(null)
  const cursor = useRef<number | null>(null)
  const cambiada = escribirDoc(doc) !== escribirDoc(inicial)
  useAvisoSalida(cambiada)
  useEffect(() => {
    if (cursor.current === null) return
    area.current?.focus()
    area.current?.setSelectionRange(cursor.current, cursor.current)
    cursor.current = null
  }, [t])

  const escribir = (nuevo: string) => {
    const d = cambiarTexto(doc, nuevo, c.tono)
    setDoc(d)
    if (d.texto !== nuevo) { setEnAcordes(true); avisar(`Listo: ${d.acordes.length} acordes ubicados. Revisa que el tono sea ${d.tono}.`) }
  }
  const delChart = [...new Set(leerChart(c.chart).flatMap(s => s.lineas.flat()).flatMap(x => x.golpes).map(g => g.acorde).filter(a => partirAcorde(a)))]
    .map(a => transponer(a, c.tono, doc.tono))
  // Pone el título de la parte al comienzo de la línea donde está el cursor.
  const agregar = (tipo: string) => {
    const pos = area.current?.selectionStart ?? t.length
    const ini = t.lastIndexOf('\n', pos - 1) + 1
    const antes = t.slice(0, ini).trimEnd()
    const cabeza = (antes ? antes + '\n\n' : '') + `[${nombreLibre(tipo, doc)}]\n`
    cursor.current = cabeza.length
    setDoc(cambiarTexto(doc, cabeza + t.slice(ini), c.tono))
  }
  return (
    <main>
      <div className="barra">
        <Cancelar a={volver} />
        <b className="crece">Editar letra</b>
        <button className="principal" onClick={() => guardar(escribirDoc(cambiarTexto(doc, t.trim(), c.tono)), cambiada)}>Guardar</button>
      </div>
      <header className="encabezado"><h1>{c.titulo}</h1><p>{subtitulo}</p></header>
      {children}
      <div className="alterna" role="group" aria-label="Editar">
        <button aria-pressed={!enAcordes} onClick={() => setEnAcordes(false)}>Letra</button>
        <button aria-pressed={enAcordes} onClick={() => setEnAcordes(true)}>Acordes</button>
      </div>
      {enAcordes ? <EditorAcordes doc={doc} cambiar={setDoc} delChart={delChart} /> : <>
      <p className="ayuda">
        Pon el cursor donde empieza cada parte y toca su nombre.{' '}
        <a target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent(`letra ${c.titulo} ${c.artista}`)}`}>Buscar la letra</a>
      </p>
      <p className="ayuda">Si pegas una letra con los acordes encima, como las de Cifra Club, se ubican solos.{doc.acordes.length > 0 && ' Los acordes que ya pusiste siguen a su palabra, aunque aquí no se vean.'}</p>
      <div className="fichas">
        {TIPOS.map(x => <button key={x} className={'marca ' + tipoSeccion(x)} onMouseDown={e => e.preventDefault()} onClick={() => agregar(x)}>+ {x}</button>)}
      </div>
      <textarea ref={area} className="escribir" rows={18} aria-label="Letra" value={t} onChange={e => escribir(e.target.value)} />
      </>}
    </main>
  )
}
