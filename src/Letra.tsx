import { tipoSeccion } from './Chart'
import { useEstado } from './lib/estado'
import type { Cancion } from './lib/tipos'

interface Parte { nombre: string; texto: string }

const SECCION = /^(?:\[(.+)\]|((?:estrofa|verso|pre-?\s?coro|coro|puente|intro|interludio|final|outro|tag)(?:\s*\d+)?)\s*:?)$/i

/** "[Coro]" o "Coro" solo en su línea abre una parte; lo demás es letra. */
export function leerLetra(t: string | undefined): Parte[] {
  const r: Parte[] = [{ nombre: '', texto: '' }]
  for (const l of (t ?? '').split(/\r?\n/)) {
    const m = l.trim().match(SECCION)
    if (m) r.push({ nombre: (m[1] ?? m[2]).trim(), texto: '' })
    else r[r.length - 1].texto += l + '\n'
  }
  return r.map(e => ({ ...e, texto: e.texto.trim() })).filter(e => e.nombre || e.texto)
}

/** Siguiente nombre libre: Estrofa, Estrofa 2, Estrofa 3… */
export function nombreLibre(tipo: string, t: string) {
  const n = leerLetra(t).filter(p => p.nombre.replace(/\s*\d+$/, '').toLowerCase() === tipo.toLowerCase()).length
  return n ? `${tipo} ${n + 1}` : tipo
}

export function Letra({ c, tam, editar = `#/cancion/${c.id}/letra` }: { c: Cancion; tam: number; editar?: string }) {
  const { sinRed } = useEstado()
  const partes = leerLetra(c.letra)
  if (!partes.length) return (
    <p className="vacio">
      Esta canción todavía no tiene letra.
      {!sinRed && <> <a href={editar}>Agregarla</a></>}
    </p>
  )
  return (
    <div className="letra" style={{ fontSize: Math.round(tam * 0.9) }}>
      {partes.map((e, i) => (
        <section key={i}>
          {e.nombre && <h3><span className={'marca ' + tipoSeccion(e.nombre)}>{e.nombre}</span></h3>}
          {e.texto && <p>{e.texto}</p>}
        </section>
      ))}
    </div>
  )
}
