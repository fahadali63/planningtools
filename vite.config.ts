/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // Optional settings from .env (see .env.example). No secrets are used.
  const env = loadEnv(mode, process.cwd(), '');
  return {
  plugins: [react(), tailwindcss()],
  // The local AI model files are large and static; do not watch them (Windows locks them while copying).
  server: { port: Number(env.PORT) || 5173, open: env.OPEN_BROWSER === 'true', watch: { ignored: ['**/public/models/**', '**/public/ort/**'] } },
  build: { chunkSizeWarningLimit: 2500 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  };
});
