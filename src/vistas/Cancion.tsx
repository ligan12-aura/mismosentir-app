import { useMemo, useState } from 'react'
import { Chart, bloquesDe } from '../Chart'
import { Icono, Tono, usePantallaEncendida, useVista } from '../Piezas'
import { useEstado } from '../lib/estado'

export function CancionVista({ id }: { id: string }) {
  const { canciones, admin } = useEstado()
  const c = canciones.find(x => x.id === id)
  const [elegido, setElegido] = useState<string | null>(null)
  const { grados, tam, modo, letra } = useVista()
  usePantallaEncendida()
  const bloques = useMemo(() => (c ? bloquesDe(c) : []), [c])
  if (!c) return (
    <main>
      <a className="volver" href="#/"><Icono n="atras" />Canciones</a>
      <p className="vacio">Esta canción ya no existe.</p>
    </main>
  )
  const tono = elegido ?? c.tono
  return (
    <main>
      <div className="barra">
        <a className="solo" href="#/" aria-label="Volver a canciones"><Icono n="atras" /></a>
        <Tono valor={tono} cambiar={setElegido} />
        {modo}
      </div>
      <header className="encabezado">
        <h1>{c.titulo}</h1>
        <p>
          {[c.artista, c.compas, c.bpm && `${c.bpm} bpm`].filter(Boolean).join(' · ')}
          {tono !== c.tono && <button className="enlace" onClick={() => setElegido(null)}>Volver a {c.tono}</button>}
        </p>
        <div className="herramientas">
          {letra}
          {admin && <a className="boton" href={`#/cancion/${id}/editar`}><Icono n="lapiz" />Editar</a>}
        </div>
        {c.nota && <p className="nota">{c.nota}</p>}
      </header>
      <Chart bloques={bloques} tono={tono} grados={grados} tam={tam} />
    </main>
  )
}
