// Convierte charts/*.txt en supabase/datos_iniciales.sql
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { leerTexto } from './leer.mjs'

export const leerArchivos = (dir = 'charts') =>
  readdirSync(dir).filter(f => /^\d+\.txt$/.test(f)).sort()
    .flatMap(f => leerTexto(readFileSync(`${dir}/${f}`, 'utf8')))

if (process.argv[1]?.endsWith('charts.mjs')) {
  const cs = leerArchivos()
  const q = v => (v === null ? 'null' : typeof v === 'number' ? v : `'${v.replaceAll("'", "''")}'`)
  const cols = ['titulo', 'artista', 'tono', 'compas', 'bpm', 'etiqueta', 'nota', 'chart']
  writeFileSync('supabase/datos_iniciales.sql',
    `-- Generado por "npm run charts". Solo para una base vacía.\ninsert into public.canciones (${cols.join(', ')}) values\n` +
    cs.map(c => `(${cols.map(k => q(c[k])).join(', ')})`).join(',\n') + ';\n')
  console.log(`${cs.length} canciones`)
}
