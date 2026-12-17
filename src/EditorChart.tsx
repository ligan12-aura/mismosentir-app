import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Chart, tipoSeccion, type Edicion, type Lugar } from './Chart'
import { Icono } from './Piezas'
import { escribirChart, leerAcorde, leerChart, pulsosDe, type Compas, type Seccion } from './lib/chart'
import { useEstado } from './lib/estado'
import { partirAcorde, transponer } from './lib/musica'

const DEL_TONO = ['C', 'Dm7', 'Em7', 'F', 'G', 'Am7', 'C/E', 'G/B', 'F^7', 'Bm7(b5)']
const TIPOS = ['', 'm7', '^7', '7', 'm', '^7(9)', 'm7(9)', 'sus4', 'sus2', '7(9)', '7sus4', '(#5)', 'm7(b5)']
const BAJOS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B']
const SECCIONES = ['Intro', 'Estrofa', 'Pre-coro', 'Coro', 'Puente', 'Inter', 'Final']

const bonito = (a: string) => a.replace('^7', 'Δ7')
const vacio = (): Compas => ({ golpes: [{ acorde: '' }] })
export const seccionNueva = (nombre: string): Seccion => ({ nombre, lineas: [[vacio()]] })

const sinNumero = (n: string) => n.replace(/\s\d+$/, '')

/** La última sección de ese tipo que ya tiene acordes: "Puente" encuentra Puente, Puente 2 o Puente - Sube. */
export function seccionParecida(tipo: string, secs: Seccion[]) {
  const t = tipo.toLowerCase()
  const llenas = secs.filter(s => s.lineas.flat().some(c => c.golpes.some(g => g.acorde)))
  return llenas.filter(s => sinNumero(s.nombre).toLowerCase() === t).pop()
    ?? llenas.filter(s => s.nombre.toLowerCase().startsWith(t + ' ')).pop()
}

/** Coro, Coro 2, Coro 3… El setlist busca las secciones por nombre, así que no se repiten. */
function nombreUnico(base: string, secs: Seccion[]) {
  const b = sinNumero(base)
  let n = b
  for (let i = 2; secs.some(s => s.nombre === n); i++) n = `${b} ${i}`
  return n
}

/** Estado de un chart mientras se edita, con deshacer. */
export function useChartEditable(inicial: string) {
  const [secs, setSecs] = useState<Seccion[]>(() => (inicial ? leerChart(inicial) : [seccionNueva('Estrofa')]))
  const [pasado, setPasado] = useState<Seccion[][]>([])
  const [base] = useState(() => escribirChart(secs))
  const ahora = escribirChart(secs)
  return {
    secs,
    cambiar: (x: Seccion[]) => { setPasado([...pasado.slice(-99), secs]); setSecs(x) },
    puedeDeshacer: pasado.length > 0,
    /** Devuelve las secciones a las que volvió. */
    deshacer: () => { const x = pasado[pasado.length - 1]; setSecs(x); setPasado(pasado.slice(0, -1)); return x },
    cambiado: ahora !== base,
    /** Sin ningún acorde, el chart queda vacío: pendiente. */
    texto: () => (!secs.some(s => s.lineas.flat().some(x => x.golpes.some(g => g.acorde))) ? '' : ahora === base ? inicial : ahora),
  }
}

type Editar = (f: (x: Seccion[]) => Lugar | null | void) => void
interface Props { id: string; secs: Seccion[]; cambiar(s: Seccion[]): void; tono: string; compas: string }

export function EditorChart({ id, secs, cambiar, tono, compas }: Props) {
  const { items } = useEstado()
  const [elegido, setLugar] = useState<Lugar | null>(null)
  const [elegida, setSeccion] = useState<number | null>(null)
  const [pestana, setPestana] = useState<'acorde' | 'compas'>('acorde')

  // Al deshacer, lo elegido puede haber dejado de existir.
  const c = elegido ? secs[elegido.s]?.lineas[elegido.l]?.[elegido.b] : undefined
  const lugar = c && elegido ? { ...elegido, g: Math.min(elegido.g, c.golpes.length - 1) } : null
  const seccion = elegida !== null && secs[elegida] ? elegida : null

  const editar: Editar = f => {
    const x = structuredClone(secs)
    const l = f(x)
    cambiar(x)
    if (l !== undefined) { setLugar(l); if (l) setSeccion(null) }
  }
  const agregar = (s: number) => editar(x => {
    const ls = x[s].lineas
    if (!ls.length) ls.push([])
    ls[ls.length - 1].push(vacio())
    return { s, l: ls.length - 1, b: ls[ls.length - 1].length - 1, g: 0 }
  })

  const agregarSeccion = (tipo: string) => {
    const igual = seccionParecida(tipo, secs)
    editar(x => {
      const nombre = nombreUnico(tipo, x)
      if (igual) { x.push({ nombre, lineas: structuredClone(igual.lineas) }); return null }
      x.push(seccionNueva(nombre))
      return { s: x.length - 1, l: 0, b: 0, g: 0 }
    })
    if (igual) setSeccion(secs.length)
  }
  // También las secciones con nombre propio de esta canción.
  const tipos = [...new Set([...SECCIONES, ...secs.map(s => sinNumero(s.nombre.trim())).filter(n => n && !SECCIONES.some(t => t.toLowerCase() === n.toLowerCase()))])]

  const edicion: Edicion = {
    lugar, seccion, agregar,
    tocar: x => { setLugar(x); setSeccion(null) },
    tocarSeccion: s => { setSeccion(s === seccion ? null : s); setLugar(null) },
  }
  const bloques = useMemo(() => secs.map(s => ({ seccion: s, veces: 1, nota: '', tonoBase: tono, compas })), [secs, tono, compas])

  const clave = lugar ? `${lugar.s}-${lugar.l}-${lugar.b}` : seccion
  useEffect(() => {
    if (clave !== null) document.querySelector('.editable .elegido, .editable .marca[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }, [clave, pestana])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setLugar(null); setSeccion(null) } }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [])

  const usada = seccion !== null && items.some(i => i.estructura.some(p =>
    p.seccion === secs[seccion].nombre && (p.cancion_id ?? i.cancion_id) === id))

  return (
    <>
      <Chart bloques={bloques} tono={tono} grados={false} tam={24} edicion={edicion} />
      <div className="nueva-seccion">
        <b>Agregar sección</b>
        {secs.some(s => seccionParecida(s.nombre, secs)) && <p className="ayuda">Si la sección ya existe, se agrega con los mismos acordes.</p>}
        <div className="fichas">
          {tipos.map(n => (
            <button key={n} type="button" className={'marca ' + tipoSeccion(n)} onClick={() => agregarSeccion(n)}>+ {n}</button>
          ))}
        </div>
      </div>
      {(lugar || seccion !== null) && (
        <div className="teclado" role="region" aria-label="Editar">
          <div className="dentro">
            {lugar && c && (
              <>
                <div className="fila-t">
                  <div className="alterna">
                    <button type="button" aria-pressed={pestana === 'acorde'} onClick={() => setPestana('acorde')}>Acorde</button>
                    <button type="button" aria-pressed={pestana === 'compas'} onClick={() => setPestana('compas')}>Compás</button>
                  </div>
                  <span className="crece" />
                  <button type="button" className="principal" onClick={() => setLugar(null)}>Listo</button>
                </div>
                {pestana === 'acorde'
                  ? <TeclasAcorde lugar={lugar} c={c} tono={tono} pulsos={pulsosDe(compas)} secs={secs} editar={editar} ir={setLugar} agregar={agregar} />
                  : <TeclasCompas lugar={lugar} c={c} secs={secs} editar={editar} />}
              </>
            )}
            {seccion !== null && <TeclasSeccion key={seccion} s={seccion} secs={secs} editar={editar} elegir={setSeccion} usada={usada} />}
          </div>
        </div>
      )}
    </>
  )
}

interface AcordeProps {
  lugar: Lugar; c: Compas; tono: string; pulsos: number; secs: Seccion[]
  editar: Editar; ir(l: Lugar): void; agregar(s: number): void
}

function TeclasAcorde({ lugar, c, tono, pulsos, secs, editar, ir, agregar }: AcordeProps) {
  const { avisar } = useEstado()
  const { s, l, b, g } = lugar
  const golpe = c.golpes[g]
  const pendiente = useRef<string | null>(null) // escrito y todavía sin poner en el chart
  const a = partirAcorde(golpe.acorde)
  const poner = (acorde: string) => editar(x => { x[s].lineas[l][b].golpes[g].acorde = acorde })
  const armar = (raiz: string, cualidad: string, bajo: string) => poner(raiz + cualidad + (bajo && bajo !== raiz ? '/' + bajo : ''))

  const otro = (x: Seccion[]): Lugar => {
    x[s].lineas[l][b].golpes.splice(g + 1, 0, { acorde: '' })
    return { s, l, b, g: g + 1 }
  }
  const proximo = (): Lugar | null => {
    const ls = secs[s].lineas
    return b + 1 < ls[l].length ? { s, l, b: b + 1, g: 0 } : l + 1 < ls.length ? { s, l: l + 1, b: 0, g: 0 } : null
  }
  const siguiente = () => { const p = proximo(); if (p) ir(p); else agregar(s) }
  const borrar = () => editar(x => {
    const este = x[s].lineas[l][b]
    if (este.golpes.length === 1) return quitarCompas(x, lugar)
    este.golpes.splice(g, 1)
    return { s, l, b, g: Math.max(0, g - 1) }
  })
  // Con teclado: Enter pasa al compás siguiente, espacio agrega otro acorde al compás.
  const escrito = (t: string, luego?: 'compas' | 'acorde') => {
    if (!t.trim()) return
    const n = leerAcorde(t)
    if (n === null) { avisar(`No reconozco el acorde "${t}".`); return }
    if (n === golpe.acorde && luego !== 'acorde') { if (luego) siguiente(); return }
    editar(x => {
      x[s].lineas[l][b].golpes[g].acorde = n
      if (!luego) return undefined
      if (luego === 'acorde') return otro(x)
      const p = proximo()
      if (p) return p
      x[s].lineas[l].push(vacio())
      return { s, l, b: b + 1, g: 0 }
    })
  }
  // Estos botones no le quitan el foco al campo: primero se pone lo que se alcanzó a escribir.
  const avanzar = (luego: 'compas' | 'acorde') => {
    const t = pendiente.current
    if (t?.trim()) escrito(t, luego)
    else if (luego === 'compas') siguiente()
    else editar(otro)
  }
  return (
    <div className="teclas" data-foco onMouseDown={e => { if ((e.target as HTMLElement).closest('button')) e.preventDefault() }}>
      <div className="corrida" role="group" aria-label="Acordes del tono">
        {[...DEL_TONO.map(x => transponer(x, 'C', tono)), '%'].map(x => (
          <button key={x} type="button" aria-pressed={golpe.acorde === x} onClick={() => poner(x)}>{bonito(x)}</button>
        ))}
      </div>
      <div className="notas" role="group" aria-label="Nota">
        {[...'CDEFGAB'].map(x => (
          <button key={x} type="button" aria-pressed={a?.raiz[0] === x} onClick={() => poner(x + (a?.cualidad ?? ''))}>{x}</button>
        ))}
        {['#', 'b'].map(x => (
          <button key={x} type="button" disabled={!a} aria-pressed={a?.raiz[1] === x} aria-label={x === '#' ? 'Sostenido' : 'Bemol'}
            onClick={() => a && armar(a.raiz[0] + (a.raiz[1] === x ? '' : x), a.cualidad, a.bajo)}>{x === '#' ? '♯' : '♭'}</button>
        ))}
      </div>
      <div className="corrida" role="group" aria-label="Tipo de acorde">
        {TIPOS.map(x => (
          <button key={x} type="button" disabled={!a} aria-pressed={a?.cualidad === x}
            onClick={() => a && armar(a.raiz, x, a.bajo)}>{bonito(x) || 'mayor'}</button>
        ))}
      </div>
      <div className="tres">
        <label>Bajo
          <select disabled={!a} value={a?.bajo ?? ''} onChange={e => a && armar(a.raiz, a.cualidad, e.target.value)}>
            <option value="">–</option>
            {[...new Set([...BAJOS, ...(a?.bajo ? [a.bajo] : [])])].map(x => <option key={x} value={x}>/{x}</option>)}
          </select>
        </label>
        <label>Tiempos
          <select value={golpe.negras ?? ''} onChange={e => {
            const n = Number(e.target.value) || undefined
            editar(x => { x[s].lineas[l][b].golpes[g].negras = n })
          }}>
            <option value="">Auto</option>
            {[...new Set([1, 2, 3, 4, ...(pulsos === 6 ? [5, 6] : []), ...(golpe.negras ? [golpe.negras] : [])])].map(n => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label>Escribir
          <Escribir key={`${s}-${l}-${b}-${g}-${golpe.acorde}`} valor={golpe.acorde.replace('^7', 'maj7')} listo={escrito} pendiente={pendiente} />
        </label>
      </div>
      <div className="fila-t">
        <button type="button" className="solo" onClick={borrar} aria-label="Borrar acorde"><Icono n="basura" /></button>
        <button type="button" className="crece" disabled={!golpe.acorde} onClick={() => avanzar('acorde')}>+ Acorde</button>
        <button type="button" className="crece principal" disabled={!golpe.acorde} onClick={() => avanzar('compas')} aria-label="Compás siguiente">Siguiente</button>
      </div>
    </div>
  )
}

interface EscribirProps { valor: string; listo(t: string, luego?: 'compas' | 'acorde'): void; pendiente: RefObject<string | null> }

function Escribir({ valor, listo, pendiente }: EscribirProps) {
  const [t, setT] = useState(valor)
  useEffect(() => { pendiente.current = t === valor ? null : t }, [t, valor, pendiente])
  return (
    <input value={t} placeholder="D/F#" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
      // Con mouse y teclado se escribe de inmediato; en el celular no se abre el teclado solo.
      autoFocus={matchMedia('(hover: hover) and (pointer: fine)').matches} onFocus={e => e.target.select()}
      onChange={e => setT(e.target.value)} onBlur={() => { if (t !== valor) listo(t) }}
      onKeyDown={e => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        listo(t, e.key === ' ' ? 'acorde' : 'compas')
      }} />
  )
}

function quitarCompas(x: Seccion[], { s, l, b }: Lugar): Lugar | null {
  const ls = x[s].lineas
  const [c] = ls[l].splice(b, 1)
  // Las barras de repetición pasan al compás vecino.
  const sig = ls[l][b]
  const ant = ls[l][b - 1]
  const despues = sig ?? ls[l + 1]?.[0]
  const antes = ant ?? ls[l - 1]?.at(-1)
  if (c.abre && !c.cierra && despues) despues.abre = true
  if (c.cierra && !c.abre && antes) { antes.cierra = true; antes.veces = c.veces }
  if (c.doble && ant) ant.doble = true
  if (c.notaFinal && ant) ant.notaFinal = c.notaFinal
  if (!ls[l].length) ls.splice(l, 1)
  if (ant) return { s, l, b: b - 1, g: ant.golpes.length - 1 }
  return sig ? { s, l, b, g: 0 } : null
}

function TeclasCompas({ lugar, c, secs, editar }: { lugar: Lugar; c: Compas; secs: Seccion[]; editar: Editar }) {
  const { s, l, b } = lugar
  const poner = (f: (c: Compas) => void) => editar(x => { f(x[s].lineas[l][b]) })
  const ultimo = b === secs[s].lineas[l].length - 1
  const veces = c.veces ?? 2
  return (
    <div className="teclas">
      <div className="fichas">
        <button type="button" aria-pressed={Boolean(c.abre)} onClick={() => poner(x => { x.abre = !x.abre })}>Abre repetición</button>
        <button type="button" aria-pressed={Boolean(c.cierra)} onClick={() => poner(x => { x.cierra = !x.cierra; delete x.veces })}>Cierra repetición</button>
        {c.cierra && (
          <span className="veces-control">
            <button type="button" className="solo" disabled={veces <= 2} aria-label="Una vez menos" onClick={() => poner(x => { x.veces = veces - 1 })}><Icono n="menos" /></button>
            <b>×{veces}</b>
            <button type="button" className="solo" aria-label="Una vez más" onClick={() => poner(x => { x.veces = veces + 1 })}><Icono n="mas" /></button>
          </span>
        )}
        <button type="button" aria-pressed={Boolean(c.doble)} onClick={() => poner(x => { x.doble = !x.doble })}>Doble barra</button>
        <button type="button" disabled={l === 0 && b === 0} aria-pressed={b === 0} onClick={() => editar(x => {
          const ls = x[s].lineas
          if (b > 0) { ls.splice(l + 1, 0, ls[l].splice(b)); return { s, l: l + 1, b: 0, g: 0 } }
          const largo = ls[l - 1].length
          ls[l - 1].push(...ls.splice(l, 1)[0])
          return { s, l: l - 1, b: largo, g: 0 }
        })}>Empieza línea</button>
        {['1.', '2.'].map(n => (
          <button key={n} type="button" aria-pressed={c.nota === n} onClick={() => poner(x => { x.nota = x.nota === n ? undefined : n })}>Casilla {n}</button>
        ))}
      </div>
      <div className="dos-c">
        <label>Indicación arriba
          <input value={c.nota ?? ''} onChange={e => { const v = e.target.value; poner(x => { x.nota = v || undefined }) }} />
        </label>
        {ultimo && (
          <label>Al terminar
            <input value={c.notaFinal ?? ''} placeholder="Al coro" onChange={e => { const v = e.target.value; poner(x => { x.notaFinal = v || undefined }) }} />
          </label>
        )}
      </div>
      <div className="fichas">
        <button type="button" onClick={() => editar(x => {
          const nuevo = vacio()
          const este = x[s].lineas[l][b]
          if (este.abre) { nuevo.abre = true; delete este.abre }
          x[s].lineas[l].splice(b, 0, nuevo)
          return { s, l, b, g: 0 }
        })}>Insertar antes</button>
        <button type="button" onClick={() => editar(x => {
          const { abre: _, nota: __, ...copia } = structuredClone(x[s].lineas[l][b])
          const este = x[s].lineas[l][b]
          delete este.cierra; delete este.veces; delete este.doble; delete este.notaFinal
          x[s].lineas[l].splice(b + 1, 0, copia)
          return { s, l, b: b + 1, g: 0 }
        })}>Duplicar</button>
        <button type="button" className="rojo" onClick={() => editar(x => quitarCompas(x, lugar))}>Borrar compás</button>
      </div>
    </div>
  )
}

interface SeccionProps { s: number; secs: Seccion[]; editar: Editar; elegir(s: number | null): void; usada: boolean }

function TeclasSeccion({ s, secs, editar, elegir, usada }: SeccionProps) {
  const nombre = secs[s].nombre
  const otras = secs.filter((_, i) => i !== s)
  const mover = (d: number) => {
    editar(x => { const [m] = x.splice(s, 1); x.splice(s + d, 0, m) })
    elegir(s + d)
  }
  return (
    <div className="teclas">
      <div className="fila-t">
        <input className="crece" aria-label="Nombre de la sección" value={nombre}
          onChange={e => { const v = e.target.value; editar(x => { x[s].nombre = v }) }} />
        <button type="button" className="principal" onClick={() => elegir(null)}>Listo</button>
      </div>
      <div className="corrida">
        {SECCIONES.map(n => (
          <button key={n} type="button" className={'marca ' + tipoSeccion(n)} onClick={() => editar(x => { x[s].nombre = nombreUnico(n, otras) })}>{n}</button>
        ))}
      </div>
      {otras.some(o => o.nombre === nombre) && <p className="error">Ya hay otra sección con este nombre. En la estructura del setlist solo aparecería la primera.</p>}
      {usada && <p className="ayuda">Esta sección está en la estructura de un setlist. Si le cambias el nombre, vuelve a elegirla ahí.</p>}
      <div className="fichas">
        <button type="button" disabled={s === 0} onClick={() => mover(-1)}><Icono n="arriba" />Subir</button>
        <button type="button" disabled={s === secs.length - 1} onClick={() => mover(1)}><Icono n="abajo" />Bajar</button>
        <button type="button" onClick={() => {
          editar(x => { x.splice(s + 1, 0, { ...structuredClone(x[s]), nombre: nombreUnico(nombre, x) }) })
          elegir(s + 1)
        }}>Duplicar</button>
        <button type="button" onClick={() => editar(x => { x[s].lineas = [[vacio()]]; return { s, l: 0, b: 0, g: 0 } })}>Vaciar acordes</button>
        <button type="button" className="rojo" onClick={() => { editar(x => { x.splice(s, 1) }); elegir(null) }}>Borrar sección</button>
      </div>
    </div>
  )
}
