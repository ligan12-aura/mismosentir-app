// Acordes: transposición y grados romanos.

export const TONOS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

const LETRAS = 'CDEFGAB'
const SEMITONOS = [0, 2, 4, 5, 7, 9, 11] // escala mayor
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const mod = (n: number, m: number) => ((n % m) + m) % m

interface Nota { letra: number; alt: number }

function leerNota(s: string): Nota | null {
  const m = /^([A-G])([#b]?)$/.exec(s)
  if (!m) return null
  return { letra: LETRAS.indexOf(m[1]), alt: m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0 }
}
const altura = (n: Nota) => SEMITONOS[n.letra] + n.alt

export const semitonoDe = (tono: string) => {
  const n = leerNota(tono)
  return n ? mod(altura(n), 12) : 0
}

/** Distancia desde la tónica: grado (0-6) y alteración respecto de la escala mayor. */
function intervalo(n: Nota, tonica: Nota) {
  const grado = mod(n.letra - tonica.letra, 7)
  const real = mod(altura(n) - altura(tonica), 12)
  let alt = real - SEMITONOS[grado]
  if (alt > 6) alt -= 12
  if (alt < -6) alt += 12
  return { grado, alt }
}

function escribir(grado: number, altGrado: number, tonica: Nota): string {
  const letra = mod(tonica.letra + grado, 7)
  const total = mod(altura(tonica) + SEMITONOS[grado] + altGrado, 12)
  let alt = total - SEMITONOS[letra]
  if (alt > 6) alt -= 12
  if (alt < -6) alt += 12
  const diatonica = altGrado === 0
  const rara = Math.abs(alt) > 1 || (alt !== 0 && !diatonica && ['E#', 'B#', 'Cb', 'Fb'].includes(LETRAS[letra] + (alt > 0 ? '#' : 'b')))
  if (rara) return ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][total]
  return LETRAS[letra] + (alt === 1 ? '#' : alt === -1 ? 'b' : '')
}

export interface Acorde { raiz: string; cualidad: string; bajo: string }

export function partirAcorde(s: string): Acorde | null {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s)
  return m ? { raiz: m[1], cualidad: m[2], bajo: m[3] ?? '' } : null
}

export function transponer(s: string, de: string, a: string): string {
  const ac = partirAcorde(s)
  const t0 = leerNota(de), t1 = leerNota(a)
  if (!ac || !t0 || !t1 || de === a) return s
  const mover = (x: string) => {
    const i = intervalo(leerNota(x)!, t0)
    return escribir(i.grado, i.alt, t1)
  }
  return mover(ac.raiz) + ac.cualidad + (ac.bajo ? '/' + mover(ac.bajo) : '')
}

/** Grado romano: I, IIm, V/VII... Las séptimas propias de la escala se omiten. */
export function aGrado(s: string, tono: string): Acorde | null {
  const ac = partirAcorde(s)
  const t = leerNota(tono)
  if (!ac || !t) return null
  const rom = (x: string) => {
    const i = intervalo(leerNota(x)!, t)
    return (i.alt > 0 ? '#'.repeat(i.alt) : 'b'.repeat(-i.alt)) + ROMANOS[i.grado]
  }
  const simple: Record<string, string> = { m7: 'm', '^7': '', 'm7(b5)': 'm(b5)' }
  return {
    raiz: rom(ac.raiz),
    cualidad: simple[ac.cualidad] ?? ac.cualidad,
    bajo: ac.bajo ? rom(ac.bajo) : '',
  }
}
