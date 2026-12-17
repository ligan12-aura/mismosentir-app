import { tipoSeccion } from './Chart'
import { sinTildes } from './lib/estado'
import type { Cancion, Parte } from './lib/tipos'

export interface Estrofa { nombre: string; texto: string; veces?: number; nota?: string; origen?: string }

/** "[Coro]" en su propia línea abre una sección; lo demás es letra. */
export function leerLetra(t: string | undefined): Estrofa[] {
  const r: Estrofa[] = [{ nombre: '', texto: '' }]
  for (const l of (t ?? '').split(/\r?\n/)) {
    const m = l.match(/^\s*\[(.+)\]\s*$/)
    if (m) r.push({ nombre: m[1].trim(), texto: '' })
    else r[r.length - 1].texto += l + '\n'
  }
  return r.map(e => ({ ...e, texto: e.texto.trim() })).filter(e => e.nombre || e.texto)
}

/** La letra en el orden de la estructura; si los nombres no calzan, la letra completa. */
export function letraDeEstructura(partes: Parte[], propia: Cancion, canciones: Cancion[]): Estrofa[] {
  const completa = leerLetra(propia.letra)
  let calzan = 0
  const r = partes.flatMap(p => {
    const c = p.cancion_id ? canciones.find(x => x.id === p.cancion_id) : propia
    const todas = leerLetra(c?.letra)
    const n = sinTildes(p.seccion)
    const iguales = todas.filter(e => sinTildes(e.nombre) === n)
    // "Estrofa" en el chart trae "Estrofa 1" y "Estrofa 2" de la letra
    const halladas = iguales.length ? iguales : todas.filter(e => sinTildes(e.nombre).replace(/\s*\d+$/, '') === n)
    if (halladas.length) calzan++
    const extra = { veces: p.veces, nota: p.nota, origen: p.cancion_id ? c?.titulo : undefined }
    return halladas.length ? halladas.map(e => ({ ...e, ...extra })) : [{ nombre: p.seccion, texto: '', ...extra }]
  })
  return calzan ? r : completa
}

export function Letra({ c, estrofas, tam, admin }: { c: Cancion; estrofas: Estrofa[]; tam: number; admin: boolean }) {
  if (!estrofas.some(e => e.texto)) return (
    <p className="vacio">
      Esta canción todavía no tiene letra.
      {admin && <> <a href={`#/cancion/${c.id}/editar`}>Agregarla</a></>}
    </p>
  )
  return (
    <div className="letra" style={{ fontSize: Math.round(tam * 0.9) }}>
      {estrofas.map((e, i) => (
        <section key={i}>
          {e.nombre && (
            <h3>
              <span className={'marca ' + tipoSeccion(e.nombre)}>{e.nombre}</span>
              {(e.veces ?? 1) > 1 && <b className="veces">×{e.veces}</b>}
              {e.origen && <span className="origen">de {e.origen}</span>}
              {e.nota && <span className="nota-parte">{e.nota}</span>}
            </h3>
          )}
          {e.texto && <p>{e.texto}</p>}
        </section>
      ))}
    </div>
  )
}
