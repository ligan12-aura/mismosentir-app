import { describe, expect, it } from 'vitest'
// @ts-expect-error script sin tipos
import { leerArchivos } from '../../scripts/charts.mjs'
import { acordesInvalidos, leerChart, leerLinea, reparto } from './chart'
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
  it('reparte el tiempo que falta', () => {
    expect(reparto(leerLinea('| E A/C#:1 |')[0]).pesos).toEqual([3, 1])
    expect(reparto(leerLinea('| B:2 |')[0]).ancho).toBe(0.5)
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
