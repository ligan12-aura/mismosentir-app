import { useEffect, useState, type ReactNode } from 'react'
import { useEstado } from './lib/estado'
import { confirmarSalida } from './lib/salida'
import { Canciones } from './vistas/Canciones'
import { CancionVista } from './vistas/Cancion'
import { CompletarLetras } from './vistas/CompletarLetras'
import { EditarCancion } from './vistas/EditarCancion'
import { EditarLetra } from './vistas/EditarLetra'
import { EditarEnSet } from './vistas/EditarEnSet'
import { EquipoVista } from './vistas/Equipo'
import { SetlistVista } from './vistas/Setlist'
import { Setlists } from './vistas/Setlists'
import { Tocar } from './vistas/Tocar'

const partir = (hash: string) => hash.replace(/^#\/?/, '').split('/')

function useRuta() {
  const [r, set] = useState(() => partir(location.hash))
  useEffect(() => {
    let actual = location.hash
    const f = () => {
      if (location.hash === actual) return
      // El botón Atrás del teléfono llega hasta aquí sin pasar por la flecha de la app.
      if (!confirmarSalida()) { location.hash = actual; return }
      actual = location.hash
      set(partir(actual)); scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return r
}

export function App() {
  const e = useEstado()
  const [a, id, b, item, desde] = useRuta()
  const aviso = <div className="aviso" role="status">{e.aviso && <span>{e.aviso}</span>}</div>

  if (e.fase === 'cargando') return <main className="portada"><p>Cargando…</p></main>
  if (e.fase === 'fuera') return (
    <main className="portada">
      <img src="./icono.svg" alt="" width="72" height="72" />
      <h1>mismosentir</h1>
      <p>Charts y setlists para equipos de alabanza.</p>
      <button className="principal" onClick={e.entrar}>Entrar con Google</button>
      <a href="./privacidad.html">Privacidad</a>
      {aviso}
    </main>
  )
  if (e.fase === 'sin-permiso') return (
    <main className="portada">
      <h1>Falta tu acceso</h1>
      <p><b>{e.correo}</b> todavía no tiene acceso. Pídele a un admin que agregue este correo y vuelve a entrar.</p>
      <button className="principal" onClick={e.salir}>Entrar con otra cuenta</button>
      {aviso}
    </main>
  )

  let vista: ReactNode
  let menu = false
  if (a === 'cancion' && (b === 'editar' || id === 'nueva')) vista = <EditarCancion key={id} id={id} />
  else if (a === 'cancion' && b === 'letra') vista = <EditarLetra key={id} id={id} acordes={item === 'acordes'} />
  else if (a === 'letras') vista = <CompletarLetras key={id} id={id} />
  else if (a === 'cancion') vista = <CancionVista key={id} id={id} />
  else if (a === 'setlist' && b === 'tocar') vista = <Tocar key={id} id={id} ir={item} />
  else if (a === 'setlist' && (b === 'chart' || b === 'letra')) vista = <EditarEnSet key={b + item} setlist={id} item={item} que={b} desde={desde} />
  else if (a === 'setlist') vista = <SetlistVista key={id} id={id} />
  else {
    menu = true
    vista = a === 'setlists' ? <Setlists /> : a === 'equipo' ? <EquipoVista /> : <Canciones />
  }
  const en = (x: string) => ((a === 'setlists' || a === 'equipo' ? a : '') === x ? 'page' as const : undefined)
  return (
    <>
      {menu && (
        <nav className="menu" aria-label="Principal">
          <a href="#/" aria-current={en('')}>Canciones</a>
          <a href="#/setlists" aria-current={en('setlists')}>Setlists</a>
          <a href="#/equipo" aria-current={en('equipo')}>{e.admin ? 'Equipos' : 'Cuenta'}</a>
        </nav>
      )}
      {e.sinRed && !e.conectando && <p className="sin-red">Sin internet. Estás viendo la última copia guardada.</p>}
      {vista}
      {aviso}
    </>
  )
}
