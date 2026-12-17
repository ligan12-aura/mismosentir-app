// Lee el formato de charts/*.txt
export function leerTexto(texto) {
  return texto.split(/^## /m).slice(1).map(bloque => {
    const [cabeza, ...lineas] = bloque.split(/\r?\n/)
    const [titulo, artista = '', tono = 'C', compas = ''] = cabeza.split('|').map(x => x.trim())
    const c = { titulo, artista, tono, compas, bpm: null, etiqueta: '', nota: '', chart: '' }
    const cuerpo = []
    for (const l of lineas) {
      const m = /^(src|tag|note|bpm): (.*)$/.exec(l)
      if (!m) { cuerpo.push(l); continue }
      if (m[1] === 'tag') c.etiqueta = m[2]
      if (m[1] === 'note') c.nota = m[2]
      if (m[1] === 'bpm') c.bpm = Number(m[2])
    }
    c.chart = cuerpo.join('\n').trim()
    return c
  })
}
