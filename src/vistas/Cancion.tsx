import { useMemo, useState } from 'react'
import { Chart, bloquesDe } from '../Chart'
import { Letra } from '../Letra'
import { Mapa } from '../Mapa'
import { Icono, Tono, usePantallaEncendida, useVista } from '../Piezas'
import { useEstado } from '../lib/estado'

export function CancionVista({ id }: { id: string }) {
  const { canciones, editaCharts, sinRed } = useEstado()
  const c = canciones.find(x => x.id === id)
  const [elegido, setElegido] = useState<string | null>(null)
  const { vista, tam, con, modo, tamano, acompana } = useVista()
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
        {modo}
      </div>
      <header className="encabezado">
        <h1>{c.titulo}</h1>
        <p>
          {[c.artista, c.compas, c.bpm && `${c.bpm} bpm`].filter(Boolean).join(' · ')}
          {tono !== c.tono && <button className="enlace" onClick={() => setElegido(null)}>Volver a {c.tono}</button>}
        </p>
        <div className="herramientas">
          <Tono valor={tono} cambiar={setElegido} />
          {tamano}
          {vista === 'letra'
            ? !sinRed && <a className="boton" href={`#/cancion/${id}/letra`}><Icono n="lapiz" />Editar</a>
            : vista !== 'estructura' && editaCharts && <a className="boton" href={`#/cancion/${id}/editar`}><Icono n="lapiz" />Editar</a>}
        </div>
        {acompana && <div className="herramientas">{acompana}</div>}
        {c.nota && <p className="nota">{c.nota}</p>}
      </header>
      {vista === 'letra'
        ? <Letra c={c} tono={tono} tam={tam} con={con} />
        : vista === 'estructura' ? <Mapa bloques={bloques} tam={tam} />
        : <Chart bloques={bloques} tono={tono} grados={vista === 'grados'} tam={tam} />}
    </main>
  )
}
