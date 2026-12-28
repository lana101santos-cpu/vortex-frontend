import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { marca } from './marca.vite.mjs'
import { cofre } from './cofre.vite.mjs'

export default defineConfig({
  plugins: [marca(), react(), cofre()],
  build: {
    outDir: 'dist',
  },
})
