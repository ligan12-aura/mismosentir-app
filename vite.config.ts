import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativa: funciona igual en GitHub Pages (/mismosentir-app/) y en local
export default defineConfig({ base: './', plugins: [react()] })
