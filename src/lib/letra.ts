// La letra con sus acordes. En la base es un solo texto: "{tono: G}" en la primera línea
// y cada acorde entre llaves justo antes de la sílaba: "{G}Santo, {D/F#}santo".
// Aquí se separa en texto limpio y acordes con su posición, para que quien edita la letra no los vea.
import { leerAcorde } from './chart'
import { TONOS, aGrado, partirAcorde } from './musica'

export interface AcordeLetra { pos: number; acorde: string }
/** tono: en el que están escritos los acordes. Vacío si nunca se anotó. */
export interface DocLetra { tono: string; texto: string; acordes: AcordeLetra[] }

const CABEZA = /^\{tono: ([A-G][#b]?)\}\n?/

export function leerDoc(t: string | null | undefined): DocLetra {
  let resto = (t ?? '').replace(/\r\n?/g, '\n')
  const cabeza = CABEZA.exec(resto)
  if (cabeza) resto = resto.slice(cabeza[0].length)
  const acordes: AcordeLetra[] = []
  let texto = ''
  let desde = 0
  for (const m of resto.matchAll(/\{([^{}\n]+)\}/g)) {
    if (!partirAcorde(m[1])) continue
    texto += resto.slice(desde, m.index)
    acordes.push({ pos: texto.length, acorde: m[1] })
    desde = m.index + m[0].length
  }
  return { tono: cabeza?.[1] ?? '', texto: texto + resto.slice(desde), acordes }
}

export function escribirDoc({ tono, texto, acordes }: DocLetra): string {
  if (!acordes.length) return texto
  let s = tono ? `{tono: ${tono}}\n` : ''
  let desde = 0
  for (const a of acordes) {
    s += texto.slice(desde, a.pos) + `{${a.acorde}}`
    desde = a.pos
  }
  return s + texto.slice(desde)
}

export const enOrden = (l: AcordeLetra[]) => [...l].sort((a, b) => a.pos - b.pos)

/** Cambia el texto y deja cada acorde sobre su palabra. Si lo que se pega ya trae acordes, los ubica. */
export function cambiarTexto(d: DocLetra, nuevo: string, tonoCancion: string): DocLetra {
  const viejo = d.texto
  let p = 0
  while (p < viejo.length && p < nuevo.length && viejo[p] === nuevo[p]) p++
  let s = 0
  while (s < viejo.length - p && s < nuevo.length - p && viejo[viejo.length - 1 - s] === nuevo[nuevo.length - 1 - s]) s++
  const fin = viejo.length - s
  const puesto = nuevo.slice(p, nuevo.length - s)
  const pegado = leerPegado(puesto)
  const largo = (pegado?.texto ?? puesto).length
  // Cambiar varias líneas de una vez es otra letra; dentro de una línea el acorde se queda.
  const otra = (viejo.slice(p, fin) + puesto).includes('\n') || (!puesto && fin - p > 1)
  const quedan = d.acordes.flatMap(a =>
    a.pos >= fin ? [{ ...a, pos: a.pos + largo - (fin - p) }]
      : a.pos < p ? [a]
        : otra ? [] : [{ ...a, pos: Math.min(a.pos, p + largo) }])
  if (!pegado) return { ...d, texto: nuevo, acordes: nuevo.trim() ? quedan : [] }
  return {
    tono: quedan.length && d.tono ? d.tono : pegado.tono || adivinarTono(pegado.acordes.map(a => a.acorde), tonoCancion),
    texto: nuevo.slice(0, p) + pegado.texto + nuevo.slice(nuevo.length - s),
    acordes: enOrden([...quedan.filter(a => a.pos < p), ...pegado.acordes.map(a => ({ ...a, pos: a.pos + p })), ...quedan.filter(a => a.pos >= p)]),
  }
}

/** Un acorde como se escribe en los cancioneros: "G7M", "D4", "Bm7(5-)". */
function acordeDeCancionero(t: string): string | null {
  if (!/^[A-G]/.test(t)) return null
  return leerAcorde(t.replace('7M', 'maj7').replace(/^([A-G][#b]?)4$/, '$1sus4').replace(/(\d)-(?=\))/, 'b$1').replace(/\/(\d+)$/, '($1)'))
}

/** Los acordes de una línea que solo tiene acordes, con su columna. Null si es letra. */
function lineaDeAcordes(l: string): { col: number; acorde: string }[] | null {
  const r: { col: number; acorde: string }[] = []
  for (const m of l.matchAll(/\S+/g)) {
    const t = m[0].replace(/^[(|]+(?=[A-G])/, '')
    const acorde = acordeDeCancionero(t) ?? acordeDeCancionero(t.replace(/[)|,]+$/, ''))
    if (acorde) r.push({ col: m.index, acorde })
    else if (!/^(?:[|()%\-–:.]+|\(?\d*[xX]\d*\)?)$/.test(m[0])) return null
  }
  return r.length ? r : null
}

const TABLATURA = /^\s*[A-Ga-g][#b]?\s*\|[^a-z]*-/
const TITULO = /^\s*\[([^\]]+)\]\s*(.*)$/
const TONO = /^\s*(?:tom|tono|key)\s*:\s*([A-G][#b]?)/i

/** Texto con los acordes en la línea de arriba, como en Cifra Club. Null si no trae acordes así. */
export function leerPegado(t: string): DocLetra | null {
  if (!t.includes('\n')) return null
  const lineas = t.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').replace(/\u00a0/g, ' ').split('\n').flatMap(l => {
    const m = TITULO.exec(l)
    return m && m[2] ? [`[${m[1]}]`, m[2]] : [l]
  })
  let tono = ''
  let texto = ''
  const acordes: AcordeLetra[] = []
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i].trimEnd()
    const deTono = TONO.exec(l)
    if (deTono) { tono = deTono[1]; continue }
    if (TABLATURA.test(l)) continue
    const arriba = lineaDeAcordes(l)
    if (!arriba) { texto += l + '\n'; continue }
    const abajo = lineas[i + 1]?.trimEnd() ?? ''
    const canta = abajo && !lineaDeAcordes(abajo) && !TITULO.test(abajo) && !TABLATURA.test(abajo)
    const letra = canta ? abajo : ''
    const margen = Math.min(arriba[0].col, letra.length - letra.trimStart().length)
    const limpia = letra.slice(margen)
    for (const a of arriba) acordes.push({ pos: texto.length + Math.min(a.col - margen, limpia.length), acorde: a.acorde })
    texto += limpia + '\n'
    if (canta) i++
  }
  return acordes.length > 1 ? { tono, texto: t.endsWith('\n') ? texto : texto.replace(/\n$/, ''), acordes } : null
}

const PROPIOS = ['I', 'IIm', 'IIIm', 'IV', 'V', 'VIm']

/** El tono que mejor calza con esos acordes; ante la duda, el de la canción. */
export function adivinarTono(acordes: string[], preferido: string): string {
  const puntos = (t: string) => acordes.reduce((s, a, i) => {
    const g = aGrado(a, t)
    if (!g) return s
    const grado = g.raiz + (/^m(?!aj)/.test(g.cualidad) ? 'm' : '')
    return s + (PROPIOS.includes(grado) ? 1 : 0) + (grado === 'I' && (i === 0 || i === acordes.length - 1) ? 0.5 : 0)
  }, 0)
  return [preferido, ...TONOS].reduce((mejor, t) => (puntos(t) > puntos(mejor) ? t : mejor))
}

/** Una línea de la letra. ini: dónde empieza dentro del texto. Los acordes llevan su lugar en la lista completa. */
export interface Linea { ini: number; texto: string; acordes: (AcordeLetra & { i: number })[] }
export interface ParteLetra { nombre: string; lineas: Linea[] }

const SECCION = /^(?:\[(.+)\]|((?:estrofa|verso|pre-?\s?coro|coro|puente|intro|interludio|final|outro|tag)(?:\s*\d+)?)\s*:?)$/i

/** "[Coro]" o "Coro" solo en su línea abre una parte; lo demás es letra. */
export function partesDe({ texto, acordes }: DocLetra): ParteLetra[] {
  const r: ParteLetra[] = [{ nombre: '', lineas: [] }]
  const todos = acordes.map((a, i) => ({ ...a, i }))
  let ini = 0
  for (const l of texto.split('\n')) {
    const m = l.trim().match(SECCION)
    if (m) r.push({ nombre: (m[1] ?? m[2]).trim(), lineas: [] })
    else r[r.length - 1].lineas.push({ ini, texto: l, acordes: todos.filter(a => a.pos >= ini && a.pos <= ini + l.length) })
    ini += l.length + 1
  }
  const vacia = (l?: Linea) => l && !l.texto.trim() && !l.acordes.length
  for (const p of r) {
    while (vacia(p.lineas[0])) p.lineas.shift()
    while (vacia(p.lineas.at(-1))) p.lineas.pop()
  }
  return r.filter(p => p.nombre || p.lineas.length)
}

/** Siguiente nombre libre: Estrofa, Estrofa 2, Estrofa 3… */
export function nombreLibre(tipo: string, d: DocLetra) {
  const n = partesDe(d).filter(p => sinNumero(p.nombre) === tipo.toLowerCase()).length
  return n ? `${tipo} ${n + 1}` : tipo
}
const sinNumero = (n: string) => n.replace(/\s*\d+$/, '').toLowerCase()

/** Un pedazo de palabra con el acorde que va encima. pos: dónde empieza en el texto. */
export interface Trozo { pos: number; texto: string; acorde?: string; i?: number }

/** La línea en palabras y espacios; cada palabra se corta donde cambia el acorde. */
export function trocear({ ini, texto, acordes }: Linea): Trozo[][] {
  const r: Trozo[][] = []
  for (const m of texto.matchAll(/\s+|\S+/g)) {
    const a = ini + m.index
    const z = a + m[0].length
    const aqui = acordes.filter(x => x.pos >= a && x.pos < z)
    const corte = (x: number, y: number) => texto.slice(x - ini, y - ini)
    const trozos: Trozo[] = aqui[0]?.pos === a ? [] : [{ pos: a, texto: corte(a, aqui[0]?.pos ?? z) }]
    aqui.forEach((x, k) => trozos.push({ ...x, texto: corte(x.pos, aqui[k + 1]?.pos ?? z) }))
    r.push(trozos)
  }
  // Los que suenan después de la última palabra, o en una línea sin letra.
  for (const x of acordes) if (x.pos >= ini + texto.length) r.push([{ ...x, texto: '' }])
  return r
}

/** Para una parte sin acordes, otra del mismo tipo que sí tiene. */
export const parteModelo = (p: ParteLetra, partes: ParteLetra[]) =>
  !p.nombre || p.lineas.some(l => l.acordes.length) ? undefined
    : partes.find(x => x !== p && sinNumero(x.nombre) === sinNumero(p.nombre) && x.lineas.some(l => l.acordes.length))

/** Copia los acordes línea por línea, cada uno sobre la palabra del mismo número. */
export function copiarAcordes(d: DocLetra, de: ParteLetra, a: ParteLetra): DocLetra {
  const palabras = (l: Linea) => [...l.texto.matchAll(/\S+/g)].map(m => ({ a: m.index, z: m.index + m[0].length }))
  const cantadas = (p: ParteLetra) => p.lineas.filter(l => l.texto.trim())
  const nuevos = cantadas(a).flatMap((l, n) => {
    const modelo = cantadas(de)[n]
    if (!modelo) return []
    const suyas = palabras(modelo), mias = palabras(l)
    return modelo.acordes.map(x => {
      const col = x.pos - modelo.ini
      const k = suyas.findIndex(w => col < w.z)
      const w = k < 0 ? undefined : mias[k]
      return { acorde: x.acorde, pos: l.ini + (w ? Math.min(w.a + Math.max(0, col - suyas[k].a), w.z - 1) : l.texto.length) }
    })
  })
  return { ...d, acordes: enOrden([...d.acordes, ...nuevos]) }
}
