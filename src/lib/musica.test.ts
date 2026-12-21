import { describe, expect, it } from 'vitest'
// @ts-expect-error script sin tipos
import { leerArchivos } from '../../scripts/charts.mjs'
import { acordesInvalidos, contarCompases, escribirChart, leerAcorde, leerChart, leerLinea, pulsosDe, reparto } from './chart'
import { adivinarTono, cambiarTexto, copiarAcordes, escribirDoc, leerDoc, leerPegado, parteModelo, partesDe, trocear } from './letra'
import { siguiente, sinLetra } from './faltan'
import { vistaInicial } from './instrumentos'
import { chartEnTono, chartParaCancion, enSet } from './set'
import { TONOS, aGrado, partirAcorde, semitonoDe, transponer } from './musica'

const g = (s: string, t: string) => { const a = aGrado(s, t)!; return a.raiz + a.cualidad + (a.bajo ? '/' + a.bajo : '') }

describe('transponer', () => {
  it('escribe las notas según el tono', () => {
    expect(transponer('C#m7', 'E', 'F')).toBe('Dm7')
    expect(transponer('G#m7', 'E', 'F#')).toBe('A#m7')
    expect(transponer('G/B', 'C', 'Ab')).toBe('Eb/G')
    expect(transponer('F^7(9)', 'C', 'Bb')).toBe('Eb^7(9)')
    expect(transponer('C#/E#', 'F#', 'G')).toBe('D/F#')
  })
  it('Salmo 84 de E a F# coincide con la segunda página del chart original', () => {
    const o = ['A^7', 'C#m7', 'B', 'F#m7', 'G#m7'].map(a => transponer(a, 'E', 'F#'))
    expect(o).toEqual(['B^7', 'D#m7', 'C#', 'G#m7', 'A#m7'])
  })
})

describe('grados', () => {
  it('grados de la escala', () => {
    expect(['C', 'Dm7', 'Em7', 'F^7', 'G', 'Am7', 'Bm7(b5)'].map(a => g(a, 'C')))
      .toEqual(['I', 'IIm', 'IIIm', 'IV', 'V', 'VIm', 'VIIm(b5)'])
  })
  it('bajos y acordes fuera de la escala', () => {
    expect(g('D/F#', 'D')).toBe('I/III')
    expect(g('F', 'G')).toBe('bVII')
    expect(g('Eb', 'G')).toBe('bVI')
    expect(g('G7', 'G')).toBe('I7')
  })
})

describe('lectura del chart', () => {
  it('repeticiones, duraciones y notas', () => {
    const l = leerLinea('|: Bb Gm7 | F:3 Eb:1 :|x3 {1.} C/E || {Al coro}')
    expect(l).toHaveLength(3)
    expect(l[0].abre).toBe(true)
    expect(l[1]).toMatchObject({ cierra: true, veces: 3, golpes: [{ acorde: 'F', negras: 3 }, { acorde: 'Eb', negras: 1 }] })
    expect(l[2]).toMatchObject({ nota: '1.', doble: true, notaFinal: 'Al coro' })
  })
  it('escribe sin perder barras al borrar compases', () => {
    const s = leerChart('[A]\n|: G | C | D :|x3 {1.} E || {Al coro}')
    s[0].lineas[0][0].golpes = [{ acorde: '' }]
    s[0].lineas[0][2].golpes = []
    expect(escribirChart(s)).toBe('[A]\n|: C :|x3 {1.} E || {Al coro}')
  })
  it('la barra de repetición pasa a la otra línea si su compás queda vacío', () => {
    const s = leerChart('[A]\n| A |: B |\n| C :|')
    s[0].lineas[0][1].golpes = []
    expect(escribirChart(s)).toBe('[A]\n| A |\n|: C :|')
    const t = leerChart('[A]\n|: A | B |\n| C :|x3')
    t[0].lineas[1][0].golpes = []
    expect(escribirChart(t)).toBe('[A]\n|: A | B :|x3')
    const u = leerChart('[A]\n| A |: B :| C |')
    u[0].lineas[0][1].golpes = []
    expect(escribirChart(u)).toBe('[A]\n| A | C |')
  })
  it('rechaza texto que no es un acorde', () => {
    for (const x of ['Ghola', 'fa', 'do', 'Como', 'Gx']) expect(leerAcorde(x)).toBeNull()
    for (const x of ['G', 'Gadd9', 'G7sus4', 'Gdim7', 'G7(#11)', 'G7(b9,#5)', 'Gm11', 'G(#5)', 'G^7(sus2)', 'G6', 'G+']) expect(leerAcorde(x)).toBe(x)
  })
  it('entiende acordes escritos a mano', () => {
    expect(['am7', 'Fmaj7', 'd/f#', 'bb', 'C-7', 'G7(9)', '%', 'Bm7(b5)', 'hola', 'G:2'].map(leerAcorde))
      .toEqual(['Am7', 'F^7', 'D/F#', 'Bb', 'Cm7', 'G7(9)', '%', 'Bm7(b5)', null, null])
  })
  it('reparte el tiempo que falta', () => {
    expect(reparto(leerLinea('| E A/C#:1 |')[0]).pesos).toEqual([3, 1])
    expect(reparto(leerLinea('| B:2 |')[0]).ancho).toBe(0.5)
  })
})

describe('contar compases', () => {
  const n = (t: string, p = 4) => { const x = contarCompases(leerChart('[A]\n' + t)[0], p); return `${x.compases}+${x.tiempos}` }
  it('cuenta repeticiones, casillas y compases incompletos', () => {
    expect(n('| G | C D | % | C |')).toBe('4+0')
    expect(n('| G | |: C | D :| E ||')).toBe('6+0')
    expect(n('|: G | C :|x3')).toBe('6+0')
    expect(n('|: F | % | {1.} Am7 | % :|\n| {2.} C | % ||')).toBe('8+0')
    expect(n('| G | B:2 |')).toBe('1+2')
    expect(n('| G | C:2 D:1 |', 3)).toBe('2+0')
    expect(n('| G:3 C:3 | D |', pulsosDe('6/8'))).toBe('2+0')
    expect(['4/4', '3/4', '', '12/8'].map(pulsosDe)).toEqual([4, 3, 4, 12])
  })
})

describe('vista inicial', () => {
  it('según lo que toca', () => {
    expect(vistaInicial(['bateria'])).toBe('estructura')
    expect(vistaInicial(['voz'])).toBe('letra')
    for (const x of [[], undefined, ['guitarra'], ['voz', 'guitarra'], ['bateria', 'bajo'], ['bateria', 'voz']]) expect(vistaInicial(x)).toBe('acordes')
  })
})

describe('versión del set', () => {
  const c = { id: 'c', titulo: 'X', artista: '', tono: 'G', compas: '', bpm: null, etiqueta: '', nota: '', letra: 'general', chart: '[A]\n| G | C |' }
  const i = { id: 'i', setlist_id: 's', cancion_id: 'c', posicion: 0, tono: 'A', estructura: [], nota: '', pegada: false }
  it('usa la propia solo si existe', () => {
    expect(enSet(c, i)).toEqual(c)
    expect(enSet(c, { ...i, chart: null, chart_tono: null, letra: null })).toEqual(c)
    expect(enSet(c, { ...i, chart: '[A]\n| A |', chart_tono: 'A', letra: '' })).toMatchObject({ tono: 'A', chart: '[A]\n| A |', letra: '' })
  })
  it('lo editado en otro tono vuelve al tono de la canción', () => {
    expect(chartParaCancion('[A]\n| A | F#m7 |', 'A', c)).toBe('[A]\n| G | Em7 |')
  })
})

describe('todas las canciones', () => {
  const cs = leerArchivos() as { titulo: string; tono: string; chart: string; etiqueta: string; artista: string }[]
  it('son 99 y no se repiten', () => {
    expect(cs).toHaveLength(99)
    expect(new Set(cs.map(c => `${c.titulo}|${c.artista}|${c.etiqueta}`)).size).toBe(99)
  })
  it.each(cs.map(c => [c.titulo, c] as const))('%s', (_, c) => {
    expect(TONOS).toContain(c.tono)
    expect(acordesInvalidos(c.chart)).toEqual([])
    // Se pueden volver a escribir a mano
    for (const { acorde } of leerChart(c.chart).flatMap(s => s.lineas.flat()).flatMap(b => b.golpes)) expect(leerAcorde(acorde)).toBe(acorde)
    const limpiar = (x: unknown) => JSON.parse(JSON.stringify(x, (_, v) => (v === false ? undefined : v)))
    expect(limpiar(leerChart(escribirChart(leerChart(c.chart))))).toEqual(limpiar(leerChart(c.chart)))
    // Guardar para todos desde cualquier tono del set no altera lo que no se tocó
    for (const t of TONOS) expect(leerChart(chartParaCancion(chartEnTono(c.chart, c.tono, t), t, c as never))).toEqual(leerChart(escribirChart(leerChart(c.chart))))
    for (const s of leerChart(c.chart)) {
      expect(s.lineas.length).toBeGreaterThan(0)
      const bs = s.lineas.flat()
      // Cada cierre de repetición tiene de dónde volver y cada apertura se cierra
      expect(bs.filter(b => b.abre).length).toBeLessThanOrEqual(bs.filter(b => b.cierra).length)
      if (bs.some(b => b.cierra)) expect(bs.some(b => b.abre)).toBe(true)
      // Ida y vuelta por los 12 tonos: misma altura
      for (const b of bs) for (const { acorde } of b.golpes) {
        if (acorde === '%') continue
        for (const t of TONOS) {
          const x = partirAcorde(transponer(acorde, c.tono, t))!
          const d = (semitonoDe(t) - semitonoDe(c.tono) + 24) % 12
          expect((semitonoDe(partirAcorde(acorde)!.raiz) + d) % 12).toBe(semitonoDe(x.raiz))
        }
      }
    }
  })
})

describe('letra con acordes', () => {
  // Texto inventado para probar.
  const PEGADO = ['Tono: G', '[Intro] G  C/E  D4', '', '[Estrofa]', 'G        C7M', 'Canto la prueba', '    Em   D/F#     G', 'una línea más', 'sin acordes aquí', 'E|--3--5--|', '', 'Coro', 'C  D', 'Fin'].join('\n')
  const d = cambiarTexto({ tono: 'D', texto: '', acordes: [] }, PEGADO, 'D')
  it('ubica los acordes que vienen encima', () => {
    expect(d.tono).toBe('G')
    expect(escribirDoc(d)).toBe('{tono: G}\n[Intro]\n{G}{C/E}{Dsus4}\n\n[Estrofa]\n{G}Canto la {C^7}prueba\nuna {Em}línea{D/F#} más{G}\nsin acordes aquí\n\nCoro\n{C}Fin{D}')
  })
  it('se guarda y se lee igual', () => {
    expect(leerDoc(escribirDoc(d))).toEqual(d)
    expect(leerDoc('[A]\nhola {x} mundo')).toEqual({ tono: '', texto: '[A]\nhola {x} mundo', acordes: [] })
    expect(escribirDoc(leerDoc('solo letra'))).toBe('solo letra')
  })
  it('al editar la letra, el acorde sigue a su palabra', () => {
    const a = leerDoc('{tono: G}\nhola {G}mundo\notra {C}vez')
    const con = (t: string) => escribirDoc(cambiarTexto(a, t, 'G')).slice(10)
    expect(con('hola mundo\notra vez')).toBe('hola {G}mundo\notra {C}vez')
    expect(con('hola gran mundo\notra vez')).toBe('hola gran {G}mundo\notra {C}vez')
    expect(con('hola Mundo\notra vez')).toBe('hola {G}Mundo\notra {C}vez')
    expect(con('hola mundo\n[Coro]\notra vez')).toBe('hola {G}mundo\n[Coro]\notra {C}vez')
    expect(con('hola mundo')).toBe('hola {G}mundo')
    expect(cambiarTexto(a, '', 'G').acordes).toEqual([])
    expect(cambiarTexto(a, 'nada\nque ver', 'G').acordes).toEqual([])
  })
  it('no confunde letra con acordes', () => {
    for (const t of ['A Dios\nGloria', 'Amén\nFe', 'Dame\nEl día']) expect(leerPegado(t)).toBeNull()
  })
  it('adivina el tono', () => {
    expect(adivinarTono(['D', 'A', 'Bm7', 'G'], 'G')).toBe('D')
    expect(adivinarTono(['E', 'B', 'C#m', 'A'], 'D')).toBe('E')
    expect(adivinarTono(['G', 'C'], 'C')).toBe('C')
  })
  it('corta la línea por palabra y por acorde', () => {
    const [p] = partesDe(leerDoc('ale{G}luya {C}x{D}'))
    expect(trocear(p.lineas[0]).map(w => w.map(t => `${t.acorde ?? ''}:${t.texto}`))).toEqual([[':ale', 'G:luya'], [': '], ['C:x'], ['D:']])
  })
  it('copia los acordes a otra parte del mismo tipo', () => {
    const x = leerDoc('[Estrofa]\n{G}uno dos {C}tres{D}\n[Estrofa 2]\ncuatro cinco seis\n[Coro]\nsiete')
    const [e1, e2, coro] = partesDe(x)
    expect(parteModelo(e2, [e1, e2, coro])).toBe(e1)
    expect(parteModelo(coro, [e1, e2, coro])).toBeUndefined()
    expect(escribirDoc(copiarAcordes(x, e1, e2))).toBe('[Estrofa]\n{G}uno dos {C}tres{D}\n[Estrofa 2]\n{G}cuatro cinco {C}seis{D}\n[Coro]\nsiete')
  })
})

describe('canciones sin letra', () => {
  const c = (id: string, titulo: string, letra = '') => ({ id, titulo, letra, artista: '', tono: 'G', compas: '', bpm: null, etiqueta: '', nota: '', chart: '' })
  const l = [c('3', 'Zoe'), c('1', '¡Ábreme!'), c('x', 'Bien', 'ya tiene'), c('2', 'Mar')]
  it('van en orden y sin las completas', () => expect(sinLetra(l).map(x => x.id)).toEqual(['1', '2', '3']))
  it('pasa a la que sigue y da la vuelta', () => {
    expect(siguiente(l, '1')).toBe('2')
    expect(siguiente(l, 'x')).toBe('2')
    expect(siguiente(l, '3')).toBe('1')
    expect(siguiente([c('1', 'A')], '1')).toBeUndefined()
  })
})
