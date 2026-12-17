import { Icono } from '../Piezas'
import { fechaLarga, nuevoId, useEstado } from '../lib/estado'
import type { Setlist } from '../lib/tipos'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function Setlists() {
  const { setlists, items, canciones, admin, guardarSetlist } = useEstado()
  const hoy = iso(new Date())
  const proximos = setlists.filter(s => !s.fecha || s.fecha >= hoy).sort((a, b) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9'))
  const pasados = setlists.filter(s => s.fecha && s.fecha < hoy).sort((a, b) => b.fecha!.localeCompare(a.fecha!))

  const crear = async () => {
    const d = new Date()
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7)) // el próximo domingo
    const id = nuevoId()
    if (await guardarSetlist({ id, nombre: 'Domingo', fecha: iso(d) })) location.hash = `#/setlist/${id}`
  }
  const titulos = (s: Setlist) => items
    .filter(i => i.setlist_id === s.id)
    .sort((a, b) => a.posicion - b.posicion)
    .map(i => canciones.find(c => c.id === i.cancion_id)?.titulo)
    .filter(Boolean).join(', ') || 'Sin canciones'

  const grupo = (titulo: string, l: Setlist[]) => l.length > 0 && (
    <>
      <h2 className="grupo">{titulo}</h2>
      <ul className="lista dos">
        {l.map(s => (
          <li key={s.id}>
            <a href={`#/setlist/${s.id}${admin ? '' : '/tocar'}`}>
              <span className="texto"><b>{s.nombre}</b><small>{fechaLarga(s.fecha)}</small><small>{titulos(s)}</small></span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
  return (
    <main>
      <header className="titulo">
        <h1>Setlists</h1>
        {admin && <button className="boton" onClick={crear}><Icono n="mas" />Nuevo</button>}
      </header>
      {grupo('Próximos', proximos)}
      {grupo('Anteriores', pasados)}
      {!setlists.length && (
        <p className="vacio">
          {admin ? 'Crea el primero con “Nuevo”: agregas las canciones en orden, con el tono y la estructura de ese día.' : 'Todavía no hay setlists.'}
        </p>
      )}
    </main>
  )
}
