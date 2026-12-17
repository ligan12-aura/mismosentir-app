import { useState, type InputHTMLAttributes } from 'react'
import { tipoSeccion } from '../Chart'
import { Icono, Tono, Ventana } from '../Piezas'
import { leerChart } from '../lib/chart'
import { nuevoId, useEstado } from '../lib/estado'
import { enSet } from '../lib/set'
import type { Item, Parte, Setlist } from '../lib/tipos'
import { Detalle, useBusqueda } from './Canciones'

type CampoProps = { valor: string; guardar(v: string): void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>

/** Campo que guarda al salir de él, no en cada tecla. */
function Campo({ valor, guardar, ...resto }: CampoProps) {
  const [v, set] = useState(valor)
  const [previo, setPrevio] = useState(valor)
  if (previo !== valor) { setPrevio(valor); set(valor) }
  return (
    <input {...resto} value={v} onChange={e => set(e.target.value)} onBlur={() => v !== valor && guardar(v)}
      onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />
  )
}

function mover<T>(l: T[], i: number, d: number): T[] {
  const n = [...l]
  ;[n[i], n[i + d]] = [n[i + d], n[i]]
  return n
}

export function SetlistVista({ id }: { id: string }) {
  const { setlists, items, canciones, admin, guardarSetlist, guardarItems, borrar } = useEstado()
  const [agregando, setAgregando] = useState(false)
  const [abierta, setAbierta] = useState<string | null>(null)
  const s = setlists.find(x => x.id === id)
  if (!s || !admin) return (
    <main>
      <a className="volver" href="#/setlists"><Icono n="atras" />Setlists</a>
      <p className="vacio">{s ? <a href={`#/setlist/${id}/tocar`}>Ver este setlist</a> : 'Este setlist ya no existe.'}</p>
    </main>
  )
  const lista = items.filter(i => i.setlist_id === id).sort((a, b) => a.posicion - b.posicion)
  const poner = (x: Partial<Setlist>) => guardarSetlist({ ...s, ...x })
  const ordenar = (l: Item[]) => guardarItems(
    l.map((i, n) => ({ i, n })).filter(({ i, n }) => i.posicion !== n).map(({ i, n }) => ({ ...i, posicion: n })),
  )
  const eliminar = async () => {
    if (confirm(`¿Borrar el setlist "${s.nombre}"? No se puede deshacer.`) && await borrar('setlists', id)) location.hash = '#/setlists'
  }

  return (
    <main>
      <div className="barra">
        <a className="solo" href="#/setlists" aria-label="Volver a setlists"><Icono n="atras" /></a>
        <b className="crece">Preparar setlist</b>
        {lista.length > 0 && <a className="principal" href={`#/setlist/${id}/tocar`}><Icono n="tocar" />Tocar</a>}
      </div>
      <div className="datos">
        <label>Nombre<Campo valor={s.nombre} guardar={v => v.trim() && poner({ nombre: v.trim() })} /></label>
        <label>Fecha<input type="date" value={s.fecha ?? ''} onChange={e => poner({ fecha: e.target.value || null })} /></label>
      </div>
      <ol className="orden">
        {lista.map((i, n) => {
          const c = canciones.find(x => x.id === i.cancion_id)
          if (!c) return null
          const cambiar = (x: Partial<Item>) => guardarItems([{ ...i, ...x }])
          const abierto = abierta === i.id
          const ultima = n === lista.length - 1
          const quitar = () => {
            const propio = i.estructura.length || i.chart != null || i.letra != null
            if (!propio || confirm(`¿Quitar "${c.titulo}" y lo que guardaste para ella en este set?`)) borrar('setlist_canciones', i.id)
          }
          return (
            <li key={i.id}>
              <div className="cancion">
                <span className="numero">{n + 1}</span>
                <span className="texto"><b>{c.titulo}</b><small>{[c.artista, i.tono !== c.tono && `original en ${c.tono}`, i.chart != null && 'chart de este set', i.letra != null && 'letra de este set'].filter(Boolean).join(' · ')}</small></span>
                <div className="mover">
                  <button className="solo" disabled={n === 0} onClick={() => ordenar(mover(lista, n, -1))} aria-label={`Subir ${c.titulo}`}><Icono n="arriba" /></button>
                  <button className="solo" disabled={ultima} onClick={() => ordenar(mover(lista, n, 1))} aria-label={`Bajar ${c.titulo}`}><Icono n="abajo" /></button>
                </div>
                <div className="acciones">
                  <Tono valor={i.tono} cambiar={tono => cambiar({ tono })} etiqueta={`Tono de ${c.titulo}`} />
                  <button aria-expanded={abierto} onClick={() => setAbierta(abierto ? null : i.id)}>
                    {abierto ? 'Cerrar estructura' : 'Estructura'}
                  </button>
                  <a className="boton" href={`#/setlist/${id}/chart/${i.id}/preparar`} aria-label={`Editar chart de ${c.titulo}`}>Chart</a>
                  <a className="boton" href={`#/setlist/${id}/letra/${i.id}/preparar`} aria-label={`Editar letra de ${c.titulo}`}>Letra</a>
                  <button className="solo" onClick={quitar} aria-label={`Quitar ${c.titulo}`}><Icono n="basura" /></button>
                </div>
              </div>
              {abierto ? <Estructura item={i} cambiar={cambiar} /> : i.estructura.length > 0 && <Tira partes={i.estructura} />}
              {!ultima && (
                <button className="union" aria-pressed={i.pegada} onClick={() => cambiar({ pegada: !i.pegada })}>
                  <Icono n="union" />{i.pegada ? 'Pegada con la siguiente' : 'Pegar con la siguiente'}
                </button>
              )}
            </li>
          )
        })}
      </ol>
      <button className="agregar" onClick={() => setAgregando(true)}><Icono n="mas" />Agregar canciones</button>
      <button className="peligro" onClick={eliminar}>Borrar setlist</button>
      {agregando && (
        <Agregar cerrar={() => setAgregando(false)} puestas={lista.map(i => i.cancion_id)}
          agregar={cid => guardarItems([{
            id: nuevoId(), setlist_id: id, cancion_id: cid, posicion: (lista.at(-1)?.posicion ?? -1) + 1,
            tono: canciones.find(c => c.id === cid)!.tono, estructura: [], nota: '', pegada: false,
          }])} />
      )}
    </main>
  )
}

export function Tira({ partes }: { partes: Parte[] }) {
  return (
    <ul className="tira">
      {partes.map((p, n) => <li key={n} className={'marca ' + tipoSeccion(p.seccion)}>{p.seccion}{p.veces > 1 && ` ×${p.veces}`}</li>)}
    </ul>
  )
}

function Agregar({ cerrar, agregar, puestas }: { cerrar(): void; agregar(id: string): void; puestas: string[] }) {
  const { lista, campo } = useBusqueda()
  return (
    <Ventana titulo="Agregar canciones" cerrar={cerrar}>
      {campo}
      <ul className="lista">
        {lista.map(c => {
          const veces = puestas.filter(x => x === c.id).length
          return (
            <li key={c.id}>
              <button onClick={() => agregar(c.id)}>
                <span className="texto"><b>{c.titulo}</b><small><Detalle c={c} /></small></span>
                {veces > 0 ? <span className="puesta">Agregada{veces > 1 && ` ×${veces}`}</span> : <span className="llave">{c.tono}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </Ventana>
  )
}

function Estructura({ item, cambiar }: { item: Item; cambiar(x: Partial<Item>): void }) {
  const { canciones } = useEstado()
  const [otra, setOtra] = useState('')
  const partes = item.estructura
  const poner = (estructura: Parte[]) => cambiar({ estructura })
  const editar = (n: number, x: Partial<Parte>) => poner(partes.map((p, k) => (k === n ? { ...p, ...x } : p)))
  const propia = canciones.find(c => c.id === item.cancion_id)
  const fuente = otra ? canciones.find(c => c.id === otra) : propia && enSet(propia, item)
  const secciones = fuente ? [...new Set(leerChart(fuente.chart).map(s => s.nombre))] : []
  const demas = canciones.filter(c => c.id !== item.cancion_id && c.chart).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'))
  return (
    <div className="estructura">
      {!partes.length && <p>Toca las secciones en el orden en que las van a tocar. Si no pones ninguna, se muestra el chart completo.</p>}
      <ol>
        {partes.map((p, n) => (
          <li key={n}>
            <span className="parte">
              <span className={'marca ' + tipoSeccion(p.seccion)}>{p.seccion}</span>
              {p.cancion_id && <small>de {canciones.find(c => c.id === p.cancion_id)?.titulo ?? 'canción borrada'}</small>}
            </span>
            <span className="veces-control">
              <button className="solo" disabled={p.veces <= 1} onClick={() => editar(n, { veces: p.veces - 1 })} aria-label="Una vez menos"><Icono n="menos" /></button>
              <b>×{p.veces}</b>
              <button className="solo" onClick={() => editar(n, { veces: p.veces + 1 })} aria-label="Una vez más"><Icono n="mas" /></button>
            </span>
            <Campo valor={p.nota} guardar={nota => editar(n, { nota })} placeholder="Nota: suave, solo voces…" aria-label={`Nota de ${p.seccion}`} />
            <span className="mover">
              <button className="solo" disabled={n === 0} onClick={() => poner(mover(partes, n, -1))} aria-label={`Subir ${p.seccion}`}><Icono n="arriba" /></button>
              <button className="solo" disabled={n === partes.length - 1} onClick={() => poner(mover(partes, n, 1))} aria-label={`Bajar ${p.seccion}`}><Icono n="abajo" /></button>
              <button className="solo" onClick={() => poner(partes.filter((_, k) => k !== n))} aria-label={`Quitar ${p.seccion}`}><Icono n="cerrar" /></button>
            </span>
          </li>
        ))}
      </ol>
      <div>
        <label>Agregar una sección de
          <select value={otra} onChange={e => setOtra(e.target.value)}>
            <option value="">Esta canción</option>
            {demas.map(c => <option key={c.id} value={c.id}>{c.titulo}{c.artista && ` (${c.artista})`}</option>)}
          </select>
        </label>
        <div className="fichas">
          {secciones.map(nombre => (
            <button key={nombre} className={'marca ' + tipoSeccion(nombre)}
              onClick={() => poner([...partes, { seccion: nombre, veces: 1, nota: '', cancion_id: otra || null }])}>+ {nombre}</button>
          ))}
          {!secciones.length && <span className="vacio">Esta canción no tiene chart todavía.</span>}
        </div>
      </div>
      <label>Nota para esta canción
        <Campo valor={item.nota} guardar={nota => cambiar({ nota })} placeholder="Parte el piano solo…" />
      </label>
    </div>
  )
}
