import { tipoSeccion, type Bloque } from './Chart'
import { Icono } from './Piezas'
import { contarCompases, pulsosDe } from './lib/chart'

/** La canción como una lista de partes, sin acordes: para quien sigue la estructura. */
export function Mapa({ bloques, tam, sigue }: { bloques: Bloque[]; tam: number; sigue?: string }) {
  if (!bloques.length) return <p className="vacio">Esta canción todavía no tiene secciones.</p>
  return (
    <ol className="mapa" style={{ fontSize: tam }}>
      {bloques.map((b, i) => {
        const { compases, tiempos } = contarCompases(b.seccion, pulsosDe(b.compas))
        const largo = [
          compases && (compases === 1 ? '1 compás' : `${compases} compases`),
          tiempos && (tiempos === 1 ? '1 tiempo' : `${tiempos} tiempos`),
        ].filter(Boolean).join(' y ')
        return (
          <li key={i}>
            <span className={'marca ' + tipoSeccion(b.seccion.nombre)}>{b.seccion.nombre}</span>
            {b.veces > 1 && <b className="veces">×{b.veces}</b>}
            {largo && <span className="largo">{largo}{b.veces > 1 && ' cada vez'}</span>}
            {b.origen && <span className="largo">de {b.origen}</span>}
            {b.falta && <span className="largo">Ya no está en el chart</span>}
            {b.nota && <span className="indicacion">{b.nota}</span>}
          </li>
        )
      })}
      {sigue && <li className="sigue"><Icono n="union" />Sin pausa a {sigue}</li>}
    </ol>
  )
}
