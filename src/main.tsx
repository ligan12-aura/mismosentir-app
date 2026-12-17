import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import './estilos.css'
import { App } from './App'
import { Proveedor } from './lib/estado'

createRoot(document.getElementById('root')!).render(<Proveedor><App /></Proveedor>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
  navigator.serviceWorker.ready.then(r => r.active?.postMessage({
    guardar: performance.getEntriesByType('resource').map(x => x.name).filter(x => x.startsWith(location.origin) && x.includes('/assets/')),
  }))
}
