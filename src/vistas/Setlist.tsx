import { useState } from 'react'
import { tipoSeccion } from '../Chart'
import { Campo, Cargando, Icono, Tono, Ventana, alTocarBoton } from '../Piezas'
import { nuevoId, useEstado } from '../lib/estado'
import type { Item, Parte, Setlist } from '../lib/tipos'
import { Detalle, useBusqueda } from './Canciones'
import { Estructura, mover } from './Estructura'

export function SetlistVista({ id }: { id: string }) {
  const { setlists, items, canciones, equipos, dirige, conectando, crear, cambiar: guardar, guardarEstructura, borrar } = useEstado()
  const [agregando, setAgregando] = useState(false)
  const [abierta, setAbierta] = useState<string | null>(null)
  const s = setlists.find(x => x.id === id)
  if (conectando) return <Cargando />
  if (!s || !dirige(s.equipo_id)) return (
    <main>
      <a className="volver" href="#/setlists"><Icono n="atras" />Setlists</a>
      <p className="vacio">{s ? <a href={`#/setlist/${id}/tocar`}>Ver este setlist</a> : 'Este setlist ya no existe.'}</p>
    </main>
  )
  const lista = items.filter(i => i.setlist_id === id).sort((a, b) => a.posicion - b.posicion)
  const poner = (x: Partial<Setlist>) => guardar('setlists', [{ id, ...x }])
  const ordenar = (l: Item[]) => guardar('setlist_canciones',
    l.map((i, n) => ({ i, n })).filter(({ i, n }) => i.posicion !== n).map(({ i, n }) => ({ id: i.id, posicion: n })),
  )
  const eliminar = async () => {
    if (confirm(`¿Borrar el setlist "${s.nombre}"? No se puede deshacer.`) && await borrar('setlists', id)) location.hash = '#/setlists'
  }

  return (
    <main onPointerDown={alTocarBoton}>
      <div className="barra">
        <a className="solo" href="#/setlists" aria-label="Volver a setlists"><Icono n="atras" /></a>
        <b className="crece">{equipos.find(e => e.id === s.equipo_id)?.nombre}</b>
        {lista.length > 0 && <a className="principal" href={`#/setlist/${id}/tocar`}><Icono n="tocar" />Tocar</a>}
      </div>
      <div className="datos">
        <label>Nombre<Campo valor={s.nombre} guardar={v => v.trim() && poner({ nombre: v.trim() })} /></label>
        <label>Fecha<input type="date" value={s.fecha ?? ''} onChange={e => poner({ fecha: e.target.value || null })} /></label>
      </div>
      {lista.length > 0 && <p className="ayuda">Toca una canción para cambiar su tono, estructura, chart o letra.</p>}
      <ol className="orden">
        {lista.map((i, n) => {
          const c = canciones.find(x => x.id === i.cancion_id)
          if (!c) return null
          const cambiar = (x: Partial<Item>) => guardar('setlist_canciones', [{ id: i.id, ...x }])
          const abierto = abierta === i.id
          const ultima = n === lista.length - 1
          const quitar = () => {
            const propio = i.estructura.length || i.chart != null || i.letra != null
            if (!propio || confirm(`¿Quitar "${c.titulo}" y lo que guardaste para ella en este set?`)) borrar('setlist_canciones', i.id)
          }
          return (
            <li key={i.id} className={abierto ? 'abierta' : undefined}>
              <div className="cancion">
                <button className="abrir" aria-expanded={abierto} onClick={() => setAbierta(abierto ? null : i.id)}>
                  <span className="numero">{n + 1}</span>
                  <span className="texto">
                    <b>{c.titulo}</b>
                    <small>{[i.estructura.map(p => p.seccion + (p.veces > 1 ? ` ×${p.veces}` : '')).join(' · ') || c.artista, i.chart != null && 'chart de este set', i.letra != null && 'letra de este set'].filter(Boolean).join(' · ')}</small>
                  </span>
                  {i.pegada && !ultima && <span className="pegada" role="img" aria-label="Pegada con la siguiente"><Icono n="union" /></span>}
                  <span className="llave">{i.tono}</span>
                </button>
                <div className="mover">
                  <button className="solo" disabled={n === 0} onClick={() => ordenar(mover(lista, n, -1))} aria-label={`Subir ${c.titulo}`}><Icono n="arriba" /></button>
                  <button className="solo" disabled={ultima} onClick={() => ordenar(mover(lista, n, 1))} aria-label={`Bajar ${c.titulo}`}><Icono n="abajo" /></button>
                </div>
              </div>
              {abierto && (
                <div className="opciones">
                  <div className="acciones">
                    <Tono valor={i.tono} cambiar={tono => cambiar({ tono })} etiqueta={`Tono de ${c.titulo}`} />
                    <a className="boton" href={`#/setlist/${id}/chart/${i.id}/preparar`} aria-label={`Editar chart de ${c.titulo}`}>Chart</a>
                    <a className="boton" href={`#/setlist/${id}/letra/${i.id}/preparar`} aria-label={`Editar letra de ${c.titulo}`}>Letra</a>
                    <button className="solo" onClick={quitar} aria-label={`Quitar ${c.titulo}`}><Icono n="basura" /></button>
                    {i.tono !== c.tono && <small>Original en {c.tono}</small>}
                  </div>
                  {!ultima && (
                    <button className="union" aria-pressed={i.pegada} onClick={() => cambiar({ pegada: !i.pegada })}>
                      <Icono n="union" />{i.pegada ? 'Pegada con la siguiente' : 'Pegar con la siguiente'}
                    </button>
                  )}
                  <Estructura item={i} poner={e => guardarEstructura(i.id, e)}>
                    <label>Nota para esta canción
                      <Campo valor={i.nota} guardar={nota => cambiar({ nota })} placeholder="Parte el piano solo…" />
                    </label>
                  </Estructura>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <button className="agregar" onClick={() => setAgregando(true)}><Icono n="mas" />Agregar canciones</button>
      <button className="peligro" onClick={eliminar}>Borrar setlist</button>
      {agregando && (
        <Agregar cerrar={() => setAgregando(false)} puestas={lista.map(i => i.cancion_id)}
          agregar={cid => crear('setlist_canciones', {
            id: nuevoId(), setlist_id: id, cancion_id: cid, posicion: (lista.at(-1)?.posicion ?? -1) + 1,
            tono: canciones.find(c => c.id === cid)!.tono, estructura: [], nota: '', pegada: false,
          })} />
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
  const { lista, campo, vacio } = useBusqueda()
  return (
    <Ventana titulo="Agregar canciones" cerrar={cerrar}>
      {campo}
      {vacio || <ul className="lista">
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
      </ul>}
    </Ventana>
  )
}
