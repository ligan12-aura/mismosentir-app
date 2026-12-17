export interface Cancion {
  id: string; titulo: string; artista: string; tono: string; compas: string
  bpm: number | null; etiqueta: string; nota: string; chart: string; letra: string
}
export interface Setlist { id: string; nombre: string; fecha: string | null; equipo_id: string }
export interface Equipo { id: string; nombre: string }
/** Una parte de la estructura. cancion_id indica que viene de otra canción. */
export interface Parte { seccion: string; veces: number; nota: string; cancion_id: string | null }
export interface Item {
  id: string; setlist_id: string; cancion_id: string; posicion: number
  tono: string; estructura: Parte[]; nota: string; pegada: boolean
  /** Versión propia de este setlist. Sin valor, se usa la de la canción. */
  chart?: string | null; chart_tono?: string | null; letra?: string | null
}
export type Rol = 'admin' | 'equipo'
export interface Miembro {
  correo: string; nombre: string; rol: Rol
  /** Puede crear y editar canciones para todos. */
  charts: boolean
  /** Qué toca; ver lib/instrumentos. */
  instrumentos: string[]
  equipos: { equipo_id: string; lider: boolean }[]
}
export interface Todo { canciones: Cancion[]; setlists: Setlist[]; items: Item[]; equipos: Equipo[] }

export type Tabla = 'canciones' | 'setlists' | 'setlist_canciones' | 'miembros' | 'equipos'
/** lidera: equipos cuyos setlists puede editar. */
export interface Sesion { correo: string; rol: Rol | null; charts: boolean; lidera: string[]; instrumentos?: string[] }

export interface Backend {
  sesion(): Promise<Sesion | null>
  entrar(): Promise<void>
  salir(): Promise<void>
  cargar(): Promise<Todo>
  miembros(): Promise<Miembro[]>
  crear(tabla: Tabla, fila: object): Promise<void>
  /** Cambia solo esos campos. Falla si la fila ya no existe. En miembros, el id es el correo. */
  cambiar(tabla: Tabla, id: string, campos: object): Promise<void>
  /** La fila como está ahora en la base, o null si ya no existe. */
  actual(tabla: Tabla, id: string): Promise<Record<string, unknown> | null>
  borrar(tabla: Tabla, id: string): Promise<void>
  /** Null lo saca del equipo. */
  ponerEnEquipo(equipo: string, correo: string, como: 'lider' | 'integrante' | null): Promise<void>
  guardarLetra(id: string, letra: string): Promise<void>
  guardarLetraSet(item: string, letra: string | null): Promise<void>
  guardarEstructura(item: string, partes: Parte[]): Promise<void>
}
