import { Cargando, Icono } from '../Piezas'
import { useAlAbrir, useEstado } from '../lib/estado'
import { siguiente, sinLetra } from '../lib/faltan'
import { confirmarSalida, ir } from '../lib/salida'
import { Detalle } from './Canciones'
import { EditorLetra } from './EditarLetra'

const al = (id?: string) => (id ? `#/letras/${id}` : '#/letras')

/** Las canciones que no tienen letra, para completarlas una tras otra. */
export function CompletarLetras({ id }: { id?: string }) {
  const { canciones, sinRed, conectando, guardarLetra, avisar } = useEstado()
  const faltan = sinLetra(canciones)
  const actual = canciones.find(x => x.id === id)
  const abierta = useAlAbrir(!sinRed && actual ? actual : null)

  if (id && abierta) {
    // Al volver de copiar la letra se recargan los datos: puede que otro la haya puesto.
    const yaLista = !abierta.letra?.trim() && Boolean(actual?.letra?.trim())
    const seguir = () => ir(al(siguiente(canciones, id)), true)
    return (
      <EditorLetra c={abierta} volver="#/letras" subtitulo={abierta.artista}
        cola={{ quedan: faltan.length, saltar: () => { if (confirmarSalida()) seguir() } }}
        guardar={async (t, cambiada) => {
          if (!cambiada || !t.trim()) { avisar('Pega la letra, o toca Saltar para dejarla para después.'); return }
          if (await guardarLetra(id, t, abierta.letra)) seguir()
        }}>
        {yaLista && <p className="nota">Alguien del equipo ya puso esta letra. Toca Saltar para seguir con otra.</p>}
      </EditorLetra>
    )
  }
  if (conectando) return <Cargando />
  return (
    <main>
      <a className="volver" href="#/"><Icono n="atras" />Canciones</a>
      <header className="titulo"><h1>Completar letras</h1></header>
      {sinRed ? <p className="vacio">Necesitas internet para completar letras.</p>
        : !faltan.length ? <p className="vacio">Todas las canciones tienen letra.</p>
          : (
            <>
              <p className="ayuda">
                {canciones.length - faltan.length} de {canciones.length} canciones tienen letra. Al guardar una, pasas a la que sigue en esta lista. Si son varios, partan cada uno desde una canción distinta.
              </p>
              <a className="principal empezar" href={al(faltan[0].id)}>Empezar por la primera</a>
              <ul className="lista dos">
                {faltan.map(c => (
                  <li key={c.id}>
                    <a href={al(c.id)}>
                      <span className="texto"><b>{c.titulo}</b><small><Detalle c={c} /></small></span>
                      <span className="llave">{c.tono}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
    </main>
  )
}
