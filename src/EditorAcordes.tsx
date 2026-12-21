import { useState } from 'react'
import { AcordeVista, tipoSeccion } from './Chart'
import { Icono } from './Piezas'
import { leerAcorde } from './lib/chart'
import { useEstado } from './lib/estado'
import { copiarAcordes, enOrden, parteModelo, partesDe, trocear, type DocLetra, type Linea } from './lib/letra'
import { TONOS, partirAcorde, transponer } from './lib/musica'

const DEL_TONO = ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'G/B', 'C/E']

/** Dónde se está poniendo: i es el acorde elegido, o null si ahí todavía no hay. */
interface Lugar { pos: number; i: number | null; linea: Linea }
interface Props { doc: DocLetra; cambiar(d: DocLetra): void; delChart: string[] }

/** La letra se toca para poner acordes encima. */
export function EditorAcordes({ doc, cambiar, delChart }: Props) {
  const { avisar } = useEstado()
  const [lugar, setLugar] = useState<Lugar | null>(null)
  const partes = partesDe(doc)
  const usados = doc.acordes.map(a => a.acorde)
  const teclas = [...new Set([...usados, ...delChart, ...DEL_TONO.map(x => transponer(x, 'C', doc.tono))])]
  const elegido = lugar?.i != null ? doc.acordes[lugar.i] : undefined

  const poner = (acorde: string) => {
    if (!lugar) return
    const nuevo = { pos: elegido?.pos ?? lugar.pos, acorde }
    const acordes = elegido ? doc.acordes.map(a => (a === elegido ? nuevo : a)) : enOrden([...doc.acordes, nuevo])
    cambiar({ ...doc, acordes })
    setLugar({ ...lugar, i: acordes.indexOf(nuevo) })
  }
  const correr = (d: number) => {
    if (!lugar || !elegido) return
    const { ini, texto } = lugar.linea
    const nuevo = { ...elegido, pos: Math.max(ini, Math.min(ini + texto.length, elegido.pos + d)) }
    const acordes = enOrden(doc.acordes.map(a => (a === elegido ? nuevo : a)))
    cambiar({ ...doc, acordes })
    setLugar({ ...lugar, pos: nuevo.pos, i: acordes.indexOf(nuevo) })
  }
  const borrar = () => {
    cambiar({ ...doc, acordes: doc.acordes.filter(a => a !== elegido) })
    setLugar(null)
  }
  const escrito = (t: string) => {
    if (!t.trim()) return
    const a = leerAcorde(t)
    if (a && a !== '%') poner(a)
    else avisar(`No entiendo el acorde "${t.trim()}".`)
  }
  if (!partes.length) return <p className="vacio">Primero escribe o pega la letra.</p>
  return (
    <div className={'poner-acordes' + (lugar ? ' con-teclado' : '')}>
      <label className="escritos">Los acordes están escritos en
        <select value={doc.tono} onChange={e => cambiar({ ...doc, tono: e.target.value })}>
          {[...new Set([...TONOS, doc.tono])].map(t => <option key={t}>{t}</option>)}
        </select>
      </label>
      <p className="ayuda">Toca una palabra para poner un acorde encima, o + para uno al final de la línea.</p>
      <div className="letra">
        {partes.map((p, n) => {
          const modelo = parteModelo(p, partes)
          return (
            <section key={n}>
              {p.nombre && <h3><span className={'marca ' + tipoSeccion(p.nombre)}>{p.nombre}</span></h3>}
              {modelo && <button className="copiar" onClick={() => { cambiar(copiarAcordes(doc, modelo, p)); setLugar(null) }}>Usar los acordes de {modelo.nombre}</button>}
              {p.lineas.map(l => (
                <p key={l.ini} className="linea">
                  {trocear(l).map((palabra, k) => (palabra.length === 1 && !palabra[0].acorde && !palabra[0].texto.trim()
                    ? ' '
                    : (
                      <span key={k} className="palabra">
                        {palabra.map((t, j) => {
                          const a = t.acorde ? partirAcorde(t.acorde) : null
                          const aqui = lugar !== null && (t.i !== undefined ? lugar.i === t.i : lugar.i === null && lugar.pos === t.pos && t.texto !== '')
                          return (
                            <button key={j} className="trozo" aria-pressed={aqui} aria-label={[t.texto.trim() || 'Sin letra', t.acorde].filter(Boolean).join(', ')}
                              onClick={() => setLugar({ pos: t.pos, i: t.i ?? null, linea: l })}>
                              <b className="acorde">{a && <AcordeVista a={a} />}</b><span>{t.texto.replace(/ /g, '\u00a0')}</span>
                            </button>
                          )
                        })}
                      </span>
                    )))}
                  <button className="al-final" aria-label={`Acorde al final de: ${l.texto.trim() || 'línea sin letra'}`}
                    aria-pressed={lugar !== null && lugar.i === null && lugar.pos === l.ini + l.texto.length}
                    onClick={() => setLugar({ pos: l.ini + l.texto.length, i: null, linea: l })}>+</button>
                </p>
              ))}
            </section>
          )
        })}
      </div>
      {lugar && (
        <div className="teclado" role="group" aria-label="Acorde">
          <div className="dentro">
            <div className="fila-t">
              <button className="solo" disabled={!elegido} onClick={() => correr(-1)} aria-label="Correr a la izquierda"><Icono n="atras" /></button>
              <button className="solo" disabled={!elegido} onClick={() => correr(1)} aria-label="Correr a la derecha"><Icono n="adelante" /></button>
              <button className="solo" disabled={!elegido} onClick={borrar} aria-label="Borrar acorde"><Icono n="basura" /></button>
              <span className="crece" />
              <button className="principal" onClick={() => setLugar(null)}>Listo</button>
            </div>
            <div className="elegir">
              {teclas.map(x => <button key={x} aria-pressed={elegido?.acorde === x} onClick={() => poner(x)}><span><AcordeVista a={partirAcorde(x)!} /></span></button>)}
            </div>
            <OtroAcorde key={`${lugar.pos}-${lugar.i}`} listo={escrito} />
          </div>
        </div>
      )}
    </div>
  )
}

function OtroAcorde({ listo }: { listo(t: string): void }) {
  const [t, setT] = useState('')
  return (
    <form className="fila-t" onSubmit={e => { e.preventDefault(); listo(t); setT('') }}>
      <input value={t} onChange={e => setT(e.target.value)} placeholder="Otro: Dsus4, A/C#" aria-label="Escribir otro acorde"
        autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" />
      <button disabled={!t.trim()}>Poner</button>
    </form>
  )
}
