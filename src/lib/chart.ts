import { partirAcorde } from './musica'

// Formato de texto de los charts:
//   [Coro]                 nombre de la sección
//   |: G | D/F# | % :|x3   compases, repeticiones, "%" repite el compás
//   Am7:3 G/B:1            duración en negras (opcional)
//   {Al coro} / {1.}       indicación o casilla sobre el compás siguiente
//   F^7                    ^7 = maj7 (Δ7)

export interface Golpe { acorde: string; negras?: number }
export interface Compas {
  golpes: Golpe[]
  abre?: boolean
  cierra?: boolean
  veces?: number
  doble?: boolean
  nota?: string
  notaFinal?: string
}
export interface Seccion { nombre: string; lineas: Compas[][] }

export function leerLinea(linea: string): Compas[] {
  const piezas = linea.match(/\|:|:\|(?:x\d+)?|\|\||\||\{[^}]*\}|[^\s|{}]+/g) ?? []
  const res: Compas[] = []
  let actual: Compas = { golpes: [] }
  const cerrar = () => {
    if (actual.golpes.length) {
      res.push(actual)
      actual = { golpes: [] }
    }
  }
  for (const p of piezas) {
    if (p === '|:') { cerrar(); actual.abre = true }
    else if (p.startsWith(':|')) {
      cerrar()
      const u = res[res.length - 1]
      if (u) { u.cierra = true; if (p.length > 2) u.veces = Number(p.slice(3)) }
    } else if (p === '||') { cerrar(); if (res.length) res[res.length - 1].doble = true }
    else if (p === '|') cerrar()
    else if (p[0] === '{') {
      // Dentro de un compás ya empezado la indicación es de ese compás.
      const t = p.slice(1, -1).trim()
      actual.nota = actual.nota ? `${actual.nota} ${t}` : t
    } else {
      const m = /^(.+?):(\d+(?:\.\d+)?)$/.exec(p)
      actual.golpes.push(m ? { acorde: m[1], negras: Number(m[2]) } : { acorde: p })
    }
  }
  cerrar()
  if (actual.nota && res.length) res[res.length - 1].notaFinal = actual.nota
  return res
}

export function leerChart(texto: string): Seccion[] {
  const secs: Seccion[] = []
  for (const cruda of texto.split(/\r?\n/)) {
    const l = cruda.trim()
    if (!l) continue
    const m = /^\[(.+)\]$/.exec(l)
    if (m) { secs.push({ nombre: m[1].trim(), lineas: [] }); continue }
    if (!secs.length) secs.push({ nombre: 'A', lineas: [] })
    const c = leerLinea(l)
    if (c.length) secs[secs.length - 1].lineas.push(c)
  }
  return secs
}

/** Acordes que no se entienden, para avisar al editar. */
export function acordesInvalidos(texto: string): string[] {
  const malos = new Set<string>()
  for (const s of leerChart(texto))
    for (const l of s.lineas) for (const c of l) for (const g of c.golpes)
      if (g.acorde !== '%' && !partirAcorde(g.acorde)) malos.add(g.acorde)
  return [...malos]
}

/** Tiempos de un compás: 6/8 se cuenta en 6, 3/4 en 3. Sin compás escrito, 4. */
export const pulsosDe = (compas: string) => Number(/^\s*(\d+)\s*\/\s*\d+/.exec(compas)?.[1]) || 4

/** Ancho relativo de cada acorde y, si el compás es incompleto, del compás. */
export function reparto(c: Compas, pulsos = 4): { pesos: number[]; ancho: number } {
  const puestos = c.golpes.reduce((s, g) => s + (g.negras ?? 0), 0)
  const libres = c.golpes.filter(g => g.negras === undefined).length
  const resto = libres ? Math.max(pulsos - puestos, libres * 0.5) / libres : 0
  return {
    pesos: c.golpes.map(g => g.negras ?? resto),
    ancho: libres || puestos >= pulsos ? 1 : Math.max(puestos / pulsos, 0.5),
  }
}

const limpio = (t: string) => t.replace(/[{}|[\]]/g, '').trim()

/** Descarta los compases que quedaron vacíos sin perder sus barras de repetición, que pueden pasar a otra línea. */
function sinVacios(lineas: Compas[][]): Compas[][] {
  let abre = false
  let previo: Compas | undefined
  return lineas.map(linea => {
    const cs: Compas[] = []
    for (const c of linea) {
      const golpes = c.golpes.filter(g => g.acorde)
      if (golpes.length) { previo = { ...c, golpes, abre: c.abre || abre }; cs.push(previo); abre = false }
      else {
        if (c.abre) abre = true
        if (c.cierra && abre) abre = false // toda la repetición quedó vacía
        else if (c.cierra && previo) { previo.cierra = true; previo.veces = c.veces }
        if (previo && c.doble) previo.doble = true
      }
    }
    const fin = linea.map(c => limpio(c.notaFinal ?? '')).filter(Boolean).pop()
    if (cs.length) cs[cs.length - 1].notaFinal = fin
    return cs
  })
}

function escribirLinea(cs: Compas[]): string {
  if (!cs.length) return ''
  let s = ''
  cs.forEach((c, i) => {
    const cerrado = i > 0 && (cs[i - 1].cierra || cs[i - 1].doble)
    s += c.abre ? ' |:' : cerrado ? '' : ' |'
    const nota = limpio(c.nota ?? '')
    if (nota) s += ` {${nota}}`
    s += c.golpes.map(g => ` ${g.acorde}${g.negras ? `:${g.negras}` : ''}`).join('')
    if (c.cierra) s += ` :|${c.veces ? `x${c.veces}` : ''}`
    if (c.doble) s += ' ||'
  })
  const u = cs[cs.length - 1]
  if (!u.cierra && !u.doble) s += ' |'
  return (s + (u.notaFinal ? ` {${u.notaFinal}}` : '')).trim()
}

/** Lo contrario de leerChart. */
export const escribirChart = (secs: Seccion[]) =>
  secs.map(s => [`[${limpio(s.nombre) || 'Sección'}]`, ...sinVacios(s.lineas).map(escribirLinea).filter(Boolean)].join('\n')).join('\n\n')

/** Lo que puede seguir a la nota: m7, ^7(9), sus4, 7(#11), add9, dim7… */
const CUALIDAD = /^(?:m|\^|maj|dim|aug|alt|sus[24]?|add|no|omit|[#b]?\d|[+°ºø(),])*$/

/** Acorde escrito a mano: "am7", "Fmaj7", "d/f#", "%". Null si no se entiende. */
export function leerAcorde(t: string): string | null {
  const s = t.replace(/\s/g, '').replace(/♯/g, '#').replace(/♭/g, 'b')
  if (s === '%') return s
  if (/[:|{}]/.test(s)) return null
  const x = s
    .replace(/^[a-g]/, m => m.toUpperCase())
    .replace(/\/([a-g])(?=[#b]?$)/, (_, n: string) => '/' + n.toUpperCase())
    .replace(/maj9|M9/, '^7(9)').replace(/[Mm]aj7|M7|[Δ△]7?/, '^7')
    .replace(/min|-(?=\d|$|\/|\()/, 'm')
  const a = partirAcorde(x)
  return a && CUALIDAD.test(a.cualidad) ? x : null
}

/** Cuántos compases se tocan en una pasada de la sección, contando sus repeticiones y casillas. */
export function contarCompases(seccion: Seccion, pulsos = 4): { compases: number; tiempos: number } {
  let total = 0 // en tiempos
  let tramo = 0
  let hastaCasilla: number | null = null
  for (const c of seccion.lineas.flat()) {
    if (c.abre) { total += tramo; tramo = 0; hastaCasilla = null }
    if (c.nota === '1.') hastaCasilla = tramo
    const puestos = c.golpes.reduce((s, g) => s + (g.negras ?? 0), 0)
    tramo += c.golpes.some(g => g.negras === undefined) ? pulsos : puestos
    if (c.cierra) {
      // La casilla 1 no se toca en la última vuelta: ahí va la 2.
      total += tramo + ((c.veces ?? 2) - 1) * tramo - (hastaCasilla === null ? 0 : tramo - hastaCasilla)
      tramo = 0; hastaCasilla = null
    }
  }
  total += tramo
  return { compases: Math.floor(total / pulsos), tiempos: total % pulsos }
}
