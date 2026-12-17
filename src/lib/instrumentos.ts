export const INSTRUMENTOS = [
  ['voz', 'Voz'], ['guitarra', 'Guitarra'], ['bajo', 'Bajo'], ['teclado', 'Teclado'], ['bateria', 'Batería'], ['otro', 'Otro'],
] as const

export const nombresDe = (l: string[] = []) => INSTRUMENTOS.filter(([id]) => l.includes(id)).map(([, n]) => n)

export type Vista = 'acordes' | 'grados' | 'letra' | 'estructura'

/** Con qué vista parte cada uno, hasta que elija otra en su dispositivo. */
export function vistaInicial(l: string[] = []): Vista {
  if (l.length === 1 && l[0] === 'bateria') return 'estructura'
  if (l.length === 1 && l[0] === 'voz') return 'letra'
  return 'acordes'
}
