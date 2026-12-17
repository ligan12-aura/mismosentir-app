import { escribirChart, leerChart } from './chart'
import { transponer } from './musica'
import type { Cancion, Item } from './tipos'

/** La canción como se toca en ese setlist: con su chart y su letra propios, si los tiene. */
export const enSet = (c: Cancion, i: Item): Cancion => ({
  ...c,
  chart: i.chart ?? c.chart,
  tono: (i.chart != null && i.chart_tono) || c.tono,
  letra: i.letra ?? c.letra,
})

function cambiarAcordes(chart: string, f: (a: string) => string) {
  const secs = leerChart(chart)
  for (const g of secs.flatMap(s => s.lineas.flat()).flatMap(c => c.golpes)) if (g.acorde !== '%') g.acorde = f(g.acorde)
  return escribirChart(secs)
}

export const chartEnTono = (chart: string, de: string, a: string) =>
  de === a ? chart : cambiarAcordes(chart, x => transponer(x, de, a))

/** Lleva un chart editado en otro tono al tono de la canción, sin alterar cómo estaban escritos sus acordes. */
export function chartParaCancion(chart: string, tono: string, c: Cancion) {
  if (tono === c.tono) return chart
  const escritos = new Map<string, string>()
  cambiarAcordes(c.chart, x => { const t = transponer(x, c.tono, tono); if (!escritos.has(t)) escritos.set(t, x); return x })
  return cambiarAcordes(chart, x => escritos.get(x) ?? transponer(x, tono, c.tono))
}
