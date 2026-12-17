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
