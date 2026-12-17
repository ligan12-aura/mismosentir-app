import { useEffect, useState, type FormEvent } from 'react'
import { Icono } from '../Piezas'
import { useEstado } from '../lib/estado'
import type { Backend, Miembro, Rol } from '../lib/tipos'

declare global { interface Window { ponerApariencia(a: string): void } }

const APARIENCIAS = [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]
const VACIO: Miembro = { correo: '', nombre: '', rol: 'equipo' }

export function Equipo() {
  const { admin, correo, salir, api, avisar } = useEstado()
  const [lista, setLista] = useState<Miembro[]>([])
  const [nuevo, setNuevo] = useState(VACIO)
  const [apariencia, setApariencia] = useState(() => localStorage.getItem('apariencia') ?? 'auto')

  const hacer = async (f?: (b: Backend) => Promise<void>) => {
    const b = await api()
    try { await f?.(b) } catch (e) { avisar((e as Error).message) }
    try { setLista(await b.miembros()) } catch (e) { avisar((e as Error).message) }
  }
  useEffect(() => { if (admin) hacer() }, [admin]) // solo al abrir

  const agregar = (e: FormEvent) => {
    e.preventDefault()
    const m = { ...nuevo, correo: nuevo.correo.trim().toLowerCase(), nombre: nuevo.nombre.trim() }
    if (lista.some(x => x.correo === m.correo)) { avisar('Ese correo ya está en el equipo.'); return }
    hacer(async b => { await b.guardar('miembros', [m]); setNuevo(VACIO) })
  }
  const quitar = (m: Miembro) => {
    if (confirm(`¿Quitar a ${m.nombre || m.correo}? Ya no podrá entrar.`)) hacer(b => b.borrar('miembros', m.correo))
  }
  return (
    <main>
      <header className="titulo"><h1>{admin ? 'Equipo' : 'Cuenta'}</h1></header>
      {admin && (
        <>
          <p>Cada persona entra con su cuenta de Google. El equipo ve los charts y setlists, y puede editar las letras. Un admin además edita todo lo demás y maneja esta lista.</p>
          <ul className="lista">
            {lista.map(m => (
              <li key={m.correo} className="miembro">
                <span className="texto"><b>{m.nombre || m.correo}</b>{m.nombre && <small>{m.correo}</small>}</span>
                {m.correo === correo.toLowerCase() ? <span className="puesta">Admin, eres tú</span> : (
                  <>
                    <select aria-label={`Rol de ${m.nombre || m.correo}`} value={m.rol}
                      onChange={e => { const rol = e.target.value as Rol; hacer(b => b.guardar('miembros', [{ ...m, rol }])) }}>
                      <option value="equipo">Equipo</option><option value="admin">Admin</option>
                    </select>
                    <button className="solo" aria-label={`Quitar a ${m.nombre || m.correo}`} onClick={() => quitar(m)}><Icono n="basura" /></button>
                  </>
                )}
              </li>
            ))}
          </ul>
          <form className="nuevo" onSubmit={agregar}>
            <label>Nombre<input value={nuevo.nombre} onChange={e => setNuevo({ ...nuevo, nombre: e.target.value })} /></label>
            <label>Correo Gmail<input type="email" required autoCapitalize="none" value={nuevo.correo} onChange={e => setNuevo({ ...nuevo, correo: e.target.value })} /></label>
            <label>Rol
              <select value={nuevo.rol} onChange={e => setNuevo({ ...nuevo, rol: e.target.value as Rol })}>
                <option value="equipo">Equipo</option><option value="admin">Admin</option>
              </select>
            </label>
            <button className="principal">Agregar al equipo</button>
          </form>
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
