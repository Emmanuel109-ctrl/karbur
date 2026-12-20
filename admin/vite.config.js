import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Le serveur de developpement redirige /api vers l'API NestJS locale.
// En production, definir VITE_API_URL (par exemple https://api.exemple.cm/api/v1).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
