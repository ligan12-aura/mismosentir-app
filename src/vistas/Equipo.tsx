import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Campo, Icono, alTocarBoton } from '../Piezas'
import { nuevoId, useEstado } from '../lib/estado'
import { INSTRUMENTOS, nombresDe } from '../lib/instrumentos'
import type { Backend, Equipo, Miembro } from '../lib/tipos'

declare global { interface Window { ponerApariencia(a: string): void } }

const APARIENCIAS = [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]

export function EquipoVista() {
  const { admin, correo, salir, equipos, dirige, editaCharts, instrumentos } = useEstado()
  const [apariencia, setApariencia] = useState(() => localStorage.getItem('apariencia') ?? 'auto')
  return (
    <main onPointerDown={alTocarBoton}>
      <header className="titulo"><h1>{admin ? 'Equipos' : 'Cuenta'}</h1></header>
      {admin ? <Administrar /> : (
        <>
          <h2 className="grupo">Tus equipos</h2>
          {equipos.length
            ? <ul className="lista">{equipos.map(e => <li key={e.id} className="miembro"><b className="texto">{e.nombre}</b><span className="puesta">{dirige(e.id) ? 'Líder' : 'Integrante'}</span></li>)}</ul>
            : <p>Todavía no estás en ningún equipo. Pídele a un admin que te agregue.</p>}
          {instrumentos.length > 0 && <p>Tocas: {nombresDe(instrumentos).join(', ')}.{instrumentos.includes('bateria') && ' Puedes cambiar la estructura de las canciones en los setlists de tus equipos.'}</p>}
          {editaCharts && <p>Puedes crear y editar charts para todos los equipos.</p>}
        </>
      )}
      <h2 className="grupo">En este dispositivo</h2>
      <div className="ajustes">
        <div className="apariencia">
          <div className="alterna" role="group" aria-label="Apariencia">
            {APARIENCIAS.map(([a, nombre]) => (
              <button key={a} aria-pressed={apariencia === a} onClick={() => { window.ponerApariencia(a); setApariencia(a) }}>{nombre}</button>
            ))}
          </div>
          {apariencia === 'auto' && <p className="ayuda">Claro u oscuro, según tu celular, tablet o computador.</p>}
        </div>
        <p>Entraste como {correo}. <button className="enlace" onClick={salir}>Cerrar sesión</button></p>
      </div>
    </main>
  )
}

function Administrar() {
  const { equipos, setlists, crear, cambiar, borrar, api, avisar } = useEstado()
  const [lista, setLista] = useState<Miembro[]>([])
  const [abierta, setAbierta] = useState<string | null>(null)
  const [equipo, setEquipo] = useState('')
  const [nuevo, setNuevo] = useState({ nombre: '', correo: '', equipo: '', lider: false })

  const cola = useRef<Promise<void>>(Promise.resolve())
  const faltan = useRef(0)

  // El cambio se ve al tiro y se guarda en orden; al terminar el último se vuelve a leer la lista.
  const hacer = (f?: (b: Backend) => Promise<void>, cambio?: (l: Miembro[]) => Miembro[]) => {
    if (cambio) setLista(cambio)
    faltan.current++
    cola.current = cola.current.then(async () => {
      try {
        const b = await api()
        try { await f?.(b) } catch (e) { avisar((e as Error).message) }
        if (faltan.current > 1) return
        const l = await b.miembros()
        if (faltan.current === 1) setLista(l)
      } catch (e) { avisar((e as Error).message) } finally { faltan.current-- }
    })
  }
  useEffect(() => { hacer() }, []) // solo al abrir

  const crearEquipo = async (e: FormEvent) => {
    e.preventDefault()
    const nombre = equipo.trim()
    if (equipos.some(x => x.nombre.toLowerCase() === nombre.toLowerCase())) { avisar('Ya hay un equipo con ese nombre.'); return }
    if (nombre && await crear('equipos', { id: nuevoId(), nombre })) setEquipo('')
  }
  const borrarEquipo = async (e: Equipo) => {
    if (setlists.some(s => s.equipo_id === e.id)) { avisar(`Borra primero los setlists de ${e.nombre}.`); return }
    if (confirm(`¿Borrar el equipo "${e.nombre}"? Sus integrantes siguen teniendo acceso a la app.`) && await borrar('equipos', e.id)) hacer()
  }
  const agregar = (e: FormEvent) => {
    e.preventDefault()
    const correo = nuevo.correo.trim().toLowerCase()
    if (lista.some(x => x.correo === correo)) { avisar('Esa persona ya está en la lista.'); setAbierta(correo); return }
    const en = nuevo.equipo || equipos[0]?.id
    hacer(async b => {
      await b.crear('miembros', { correo, nombre: nuevo.nombre.trim() })
      setNuevo({ nombre: '', correo: '', equipo: nuevo.equipo, lider: false })
      if (en) await b.ponerEnEquipo(en, correo, nuevo.lider ? 'lider' : 'integrante')
      setAbierta(correo) // para elegir al tiro qué toca
    })
  }
  return (
    <>
      <ul className="lista">
        {equipos.map(e => {
          const suyos = lista.filter(m => m.equipos.some(x => x.equipo_id === e.id)).length
          return (
            <li key={e.id} className="miembro">
              <Campo valor={e.nombre} aria-label="Nombre del equipo" guardar={v => v.trim() && cambiar('equipos', [{ id: e.id, nombre: v.trim() }])} />
              <small className="puesta">{suyos === 1 ? '1 persona' : `${suyos} personas`}</small>
              <button className="solo" aria-label={`Borrar ${e.nombre}`} onClick={() => borrarEquipo(e)}><Icono n="basura" /></button>
            </li>
          )
        })}
      </ul>
      <form className="agregar-equipo" onSubmit={crearEquipo}>
        <input value={equipo} onChange={e => setEquipo(e.target.value)} placeholder="Nombre del equipo nuevo" aria-label="Nombre del equipo nuevo" />
        <button disabled={!equipo.trim()}><Icono n="mas" />Crear</button>
      </form>

      <h2 className="grupo">Personas</h2>
      <p className="ayuda">Todos ven las canciones y pueden editar las letras. Toca a una persona para cambiar sus equipos y permisos.</p>
      <ul className="lista">
        {lista.map(m => (
          <Persona key={m.correo} m={m} abierta={abierta === m.correo} abrir={() => setAbierta(abierta === m.correo ? null : m.correo)} hacer={hacer} />
        ))}
      </ul>

      <h2 className="grupo">Agregar persona</h2>
      <form className="nuevo" onSubmit={agregar}>
        <label>Nombre<input value={nuevo.nombre} onChange={e => setNuevo({ ...nuevo, nombre: e.target.value })} /></label>
        <label>Correo Gmail<input type="email" required autoCapitalize="none" value={nuevo.correo} onChange={e => setNuevo({ ...nuevo, correo: e.target.value })} /></label>
        {equipos.length > 0 && (
          <>
            <label>Equipo
              <select value={nuevo.equipo || equipos[0].id} onChange={e => setNuevo({ ...nuevo, equipo: e.target.value })}>
                {equipos.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </label>
            <label>En el equipo es
              <select value={nuevo.lider ? 'lider' : 'integrante'} onChange={e => setNuevo({ ...nuevo, lider: e.target.value === 'lider' })}>
                <option value="integrante">Integrante</option><option value="lider">Líder</option>
              </select>
            </label>
          </>
        )}
        <button className="principal">Agregar persona</button>
      </form>
    </>
  )
}

interface PersonaProps { m: Miembro; abierta: boolean; abrir(): void; hacer(f: (b: Backend) => Promise<void>, cambio?: (l: Miembro[]) => Miembro[]): void }

function Persona({ m, abierta, abrir, hacer }: PersonaProps) {
  const { correo, equipos } = useEstado()
  const yo = m.correo === correo.toLowerCase()
  const quien = m.nombre || m.correo
  const con = (x: Partial<Miembro>) => (l: Miembro[]) => l.map(y => (y.correo === m.correo ? { ...y, ...x } : y))
  const cambiar = (x: Partial<Pick<Miembro, 'nombre' | 'rol' | 'charts' | 'instrumentos'>>) =>
    hacer(b => b.cambiar('miembros', m.correo, x), con(x))
  const ponerEn = (id: string, como: 'lider' | 'integrante' | null) => hacer(b => b.ponerEnEquipo(id, m.correo, como),
    con({ equipos: [...m.equipos.filter(x => x.equipo_id !== id), ...(como ? [{ equipo_id: id, lider: como === 'lider' }] : [])] }))
  const en = (id: string) => { const p = m.equipos.find(x => x.equipo_id === id); return p ? (p.lider ? 'lider' : 'integrante') : '' }
  const resumen = [
    m.rol === 'admin' && 'Admin',
    ...equipos.filter(e => en(e.id)).map(e => (en(e.id) === 'lider' ? `${e.nombre} (líder)` : e.nombre)),
    ...nombresDe(m.instrumentos),
    m.charts && m.rol !== 'admin' && 'Edita charts',
  ].filter(Boolean).join(' · ') || 'Sin equipo'
  return (
    <li className="persona">
      <button aria-expanded={abierta} onClick={abrir}>
        <span className="texto"><b>{quien}{yo && ' (tú)'}</b><small>{resumen}</small></span>
        <Icono n={abierta ? 'arriba' : 'abajo'} />
      </button>
      {abierta && (
        <div className="permisos">
          <p className="ayuda">{m.correo}</p>
          <label>Nombre<Campo valor={m.nombre} guardar={v => cambiar({ nombre: v.trim() })} /></label>
          <div role="group" aria-label="Qué toca">
            <p className="ayuda">Qué toca. La voz parte viendo la letra. La batería parte viendo la estructura y puede cambiarla en los setlists de sus equipos.</p>
            <div className="fichas">
              {INSTRUMENTOS.map(([id, nombre]) => {
                const toca = m.instrumentos.includes(id)
                return (
                  <button key={id} aria-pressed={toca}
                    onClick={() => cambiar({ instrumentos: toca ? m.instrumentos.filter(x => x !== id) : [...m.instrumentos, id] })}>{nombre}</button>
                )
              })}
            </div>
          </div>
          {equipos.map(e => (
            <label key={e.id} className="fila">{e.nombre}
              <select value={en(e.id)} onChange={x => ponerEn(e.id, (x.target.value || null) as 'lider' | 'integrante' | null)}>
                <option value="">No está</option>
                <option value="integrante">Integrante</option>
                <option value="lider">Líder: crea setlists</option>
              </select>
            </label>
          ))}
          <label className="marcar">
            <input type="checkbox" checked={m.charts || m.rol === 'admin'} disabled={m.rol === 'admin'} onChange={e => cambiar({ charts: e.target.checked })} />
            <span>Editor de charts<small>Crea y edita canciones para todos los equipos</small></span>
          </label>
          <label className="marcar">
            <input type="checkbox" checked={m.rol === 'admin'} disabled={yo}
              onChange={e => {
                const rol = e.target.checked ? 'admin' : 'equipo'
                if (rol === 'equipo' || confirm(`¿Hacer admin a ${quien}? Podrá ver y cambiar todo, también quitar personas.`)) cambiar({ rol })
              }} />
            <span>Admin<small>Ve todos los equipos y puede cambiar todo</small></span>
          </label>
          {!yo && (
            <button className="peligro" onClick={() => {
              if (confirm(`¿Quitar a ${quien}? Ya no podrá entrar a la app.`)) hacer(b => b.borrar('miembros', m.correo))
            }}>Quitar de la app</button>
          )}
        </div>
      )}
    </li>
  )
}
