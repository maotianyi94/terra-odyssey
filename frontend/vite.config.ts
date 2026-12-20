import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3095',
        changeOrigin: true,
      },
    },
  },
  build: {
    modulePreload: {
      resolveDependencies: (file, deps) =>
        /^(VehicleDetail|ParisCity|MonaCrowd|TravelPanels|LouvreRoute|WorldArchitectures|MuseumRooms|PaintingRooms)-/.test(
          file.split('/').pop()!
        )
          ? []
          : deps,
    },
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
})
