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

/** Completando letras una tras otra. */
interface Cola { quedan: number; saltar(): void }
interface Props { c: Cancion; volver: string; subtitulo: string; acordes?: boolean; cola?: Cola; guardar(t: string, cambiada: boolean): void; children?: ReactNode }

export function EditorLetra({ c, volver, subtitulo, acordes, cola, guardar, children }: Props) {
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
  const pegar = async () => {
    try {
      const x = await navigator.clipboard.readText()
      if (x.trim()) escribir(x.replace(/\r\n?/g, '\n'))
      else avisar('No hay nada copiado.')
    } catch { avisar('Mantén apretado el cuadro y elige Pegar.') }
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
        <b className="crece">{cola ? (cola.quedan === 1 ? 'Falta 1' : `Faltan ${cola.quedan}`) : 'Editar letra'}</b>
        {cola && <button onClick={cola.saltar}>Saltar</button>}
        <button className="principal" onClick={() => guardar(escribirDoc(cambiarTexto(doc, t.trim(), c.tono)), cambiada)}>Guardar</button>
      </div>
      <header className="encabezado"><h1>{c.titulo}</h1><p>{subtitulo}</p></header>
      {children}
      <div className="alterna" role="group" aria-label="Editar">
        <button aria-pressed={!enAcordes} onClick={() => setEnAcordes(false)}>Letra</button>
        <button aria-pressed={enAcordes} onClick={() => setEnAcordes(true)}>Acordes</button>
      </div>
      {enAcordes ? <EditorAcordes doc={doc} cambiar={setDoc} delChart={delChart} /> : <>
      <div className="herramientas">
        <Buscar c={c} en="cifraclub.com">Cifra Club</Buscar>
        <Buscar c={c} en="lacuerda.net">LaCuerda</Buscar>
        {!t.trim() && <button onClick={pegar}>Pegar</button>}
      </div>
      <p className="ayuda">Si pegas una letra con los acordes encima, como las de Cifra Club, se ubican solos. Para marcar una parte, pon el cursor donde empieza y toca su nombre.{doc.acordes.length > 0 && ' Los acordes que ya pusiste siguen a su palabra, aunque aquí no se vean.'}</p>
      <div className="fichas">
        {TIPOS.map(x => <button key={x} className={'marca ' + tipoSeccion(x)} onMouseDown={e => e.preventDefault()} onClick={() => agregar(x)}>+ {x}</button>)}
      </div>
      <textarea ref={area} className="escribir" rows={18} aria-label="Letra" value={t} onChange={e => escribir(e.target.value)} />
      </>}
    </main>
  )
}

const Buscar = ({ c, en, children }: { c: Cancion; en: string; children: string }) => (
  <a className="boton" target="_blank" rel="noreferrer" aria-label={`Buscar en ${children}`}
    href={`https://www.google.com/search?q=${encodeURIComponent(`site:${en} ${c.titulo} ${c.artista}`.trim())}`}>Buscar en {children}</a>
)
