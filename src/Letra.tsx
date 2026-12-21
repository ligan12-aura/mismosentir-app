import { useMemo } from 'react'
import { AcordeVista, mostrar, tipoSeccion } from './Chart'
import { useEstado } from './lib/estado'
import { leerDoc, partesDe, trocear, type Linea } from './lib/letra'
import type { Cancion } from './lib/tipos'

export type Acompana = 'no' | 'acordes' | 'grados'

interface Props { c: Cancion; tono: string; tam: number; con: Acompana; editar?: string }

export function Letra({ c, tono, tam, con, editar = `#/cancion/${c.id}/letra` }: Props) {
  const { sinRed } = useEstado()
  const doc = useMemo(() => leerDoc(c.letra), [c.letra])
  const partes = useMemo(() => partesDe(doc), [doc])
  if (!partes.length) return (
    <p className="vacio">
      Esta canción todavía no tiene letra.
      {!sinRed && <> <a href={editar}>Agregarla</a></>}
    </p>
  )
  const acordes = con !== 'no'
  const ver = (a: string) => mostrar(a, doc.tono || c.tono, tono, con === 'grados')
  // Sin acordes, una intro que solo tiene acordes no dice nada.
  const visibles = acordes ? partes : partes.filter(p => !p.lineas.length || p.lineas.some(l => l.texto.trim()))
  return (
    <div className="letra" style={{ fontSize: Math.round(tam * 0.9) }}>
      {acordes && !doc.acordes.length && (
        <p className="ayuda">Esta letra todavía no tiene acordes.{!sinRed && <> <a href={editar + (editar.includes('/setlist/') ? '' : '/acordes')}>Ponerlos</a></>}</p>
      )}
      {visibles.map((p, i) => (
        <section key={i}>
          {p.nombre && <h3><span className={'marca ' + tipoSeccion(p.nombre)}>{p.nombre}</span></h3>}
          {acordes
            ? p.lineas.map((l, k) => <LineaVista key={k} l={l} ver={ver} />)
            : p.lineas.length > 0 && <p>{p.lineas.filter(l => l.texto.trim() || !l.acordes.length).map(l => l.texto).join('\n')}</p>}
        </section>
      ))}
    </div>
  )
}

function LineaVista({ l, ver }: { l: Linea; ver(a: string): ReturnType<typeof mostrar> }) {
  if (!l.acordes.length) return <p className="linea">{l.texto || '\u00a0'}</p>
  const cantada = l.texto.trim() !== ''
  return (
    <p className="linea">
      {trocear(l).map((palabra, k) => (palabra.length === 1 && !palabra[0].acorde && !palabra[0].texto.trim()
        ? ' '
        : (
          <span key={k} className="palabra">
            {palabra.map((t, j) => {
              const a = t.acorde ? ver(t.acorde) : null
              return <span key={j} className="trozo">{palabra.some(x => x.acorde) && <b className="acorde">{a && <AcordeVista a={a} />}</b>}{cantada && <span>{t.texto.replace(/ /g, '\u00a0')}</span>}</span>
            })}
          </span>
        )))}
    </p>
  )
}
