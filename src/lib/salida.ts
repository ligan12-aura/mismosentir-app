// Cambios sin guardar del editor abierto. Lo consultan el botón Atrás y la recarga de datos.
let sinGuardar = false

export const haySinGuardar = () => sinGuardar
export const marcarSinGuardar = (v: boolean) => { sinGuardar = v }
export const confirmarSalida = () => !sinGuardar || confirm('¿Salir sin guardar los cambios?')

/** Cambia de pantalla sin preguntar: ya se guardó, o la persona ya dijo que sí. */
export function ir(hash: string, reemplazar = false) {
  sinGuardar = false
  if (reemplazar) location.replace(hash) // Atrás no vuelve a pasar por esta
  else location.hash = hash
}
