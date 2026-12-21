import type { Cancion } from './tipos'

export const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const clave = (c: Cancion) => sinTildes(c.titulo).replace(/^[^a-z0-9]+/, '')
export const porTitulo = (a: Cancion, b: Cancion) => clave(a).localeCompare(clave(b), 'es')

export const sinLetra = (l: Cancion[]) => l.filter(c => !c.letra?.trim()).sort(porTitulo)

/** La que viene después de esa en la lista; al llegar al final vuelve al principio. */
export function siguiente(l: Cancion[], id: string): string | undefined {
  const esta = l.find(c => c.id === id)
  const otras = sinLetra(l).filter(c => c.id !== id)
  return (esta && otras.find(c => porTitulo(c, esta) > 0) || otras[0])?.id
}
