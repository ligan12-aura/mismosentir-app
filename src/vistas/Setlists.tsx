import { useState } from 'react'
import { Icono } from '../Piezas'
import { fechaLarga, nuevoId, useEstado } from '../lib/estado'
import type { Setlist } from '../lib/tipos'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Los setlists de cada equipo por separado. */
export function Setlists() {
  const { setlists, items, canciones, equipos, admin, dirige, crear } = useEstado()
  const [creando, setCreando] = useState(false)
  const hoy = iso(new Date())

  const nuevo = async (equipo_id: string) => {
    const d = new Date()
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7)) // el próximo domingo
    const id = nuevoId()
    setCreando(true)
    const hecho = await crear('setlists', { id, nombre: 'Domingo', fecha: iso(d), equipo_id })
    setCreando(false)
    if (hecho) location.hash = `#/setlist/${id}`
  }
  const titulos = (s: Setlist) => items
    .filter(i => i.setlist_id === s.id)
    .sort((a, b) => a.posicion - b.posicion)
    .map(i => canciones.find(c => c.id === i.cancion_id)?.titulo)
    .filter(Boolean).join(', ') || 'Sin canciones'
  const lista = (l: Setlist[]) => (
    <ul className="lista dos">
      {l.map(s => (
        <li key={s.id}>
          <a href={`#/setlist/${s.id}${dirige(s.equipo_id) ? '' : '/tocar'}`}>
            <span className="texto"><b>{s.nombre}</b><small>{fechaLarga(s.fecha)}</small><small>{titulos(s)}</small></span>
          </a>
        </li>
      ))}
    </ul>
  )
  return (
    <main>
      <header className="titulo"><h1>Setlists</h1></header>
      {equipos.map(e => {
        const suyos = setlists.filter(s => s.equipo_id === e.id)
        const proximos = suyos.filter(s => !s.fecha || s.fecha >= hoy).sort((a, b) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9'))
        const pasados = suyos.filter(s => s.fecha && s.fecha < hoy).sort((a, b) => b.fecha!.localeCompare(a.fecha!))
        return (
          <section key={e.id} className="de-equipo" aria-label={e.nombre}>
            <header>
              <h2>{e.nombre}</h2>
              {dirige(e.id) && <button className="boton" disabled={creando} aria-label={`Nuevo setlist de ${e.nombre}`} onClick={() => nuevo(e.id)}><Icono n="mas" />Nuevo</button>}
            </header>
            {proximos.length ? lista(proximos) : <p className="vacio">{dirige(e.id) ? 'Nada próximo. Crea uno con “Nuevo”.' : 'No hay setlists próximos.'}</p>}
            {pasados.length > 0 && <details><summary>Anteriores ({pasados.length})</summary>{lista(pasados)}</details>}
          </section>
        )
      })}
      {!equipos.length && (
        <p className="vacio">{admin ? <>Crea el primer equipo en <a href="#/equipo">Equipos</a>.</> : 'Todavía no estás en ningún equipo. Pídele a un admin que te agregue.'}</p>
      )}
    </main>
  )
}
