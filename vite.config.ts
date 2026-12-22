/// <reference types="vitest" />
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// @ts-ignore plain JavaScript
import { onRequest } from './server/mcp.js';
// @ts-ignore plain JavaScript
import { onLand } from './server/land.js';

// The same functions that run on Netlify or Vercel, so /mcp and /api/land also work with `npm run dev`.
function functions(): Plugin {
  const use = (server: { middlewares: Connect.Server }) => {
    server.middlewares.use(async (req, res, next) => {
      const path = (req.url ?? '').split('?')[0];
      if (path !== '/mcp' && path !== '/api/land') return next();
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, body: chunks.length ? Buffer.concat(chunks) : undefined });
      try {
        const out = path === '/mcp' ? await onRequest({ request, env: { ASSETS: { fetch } } }) : await onLand(request);
        res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(Buffer.from(await out.arrayBuffer()));
      } catch (e) { res.writeHead(502); res.end((e as Error).message); }
    });
  };
  return { name: 'fpro-functions', configureServer: use, configurePreviewServer: use };
}

export default defineConfig(({ mode }) => {
  // Optional settings from .env (see .env.example). No secrets are used.
  const env = loadEnv(mode, process.cwd(), '');
  return {
  plugins: [react(), tailwindcss(), functions()],
  // The local AI model files are large and static; do not watch them (Windows locks them while copying).
  server: { port: Number(env.PORT) || 5173, open: env.OPEN_BROWSER === 'true', watch: { ignored: ['**/public/models/**', '**/public/ort/**'] } },
  build: {
    chunkSizeWarningLimit: 2500,
    // The app, plus the two full-screen map pages.
    rollupOptions: { input: { app: 'index.html', mapMaker: 'map-maker/index.html', housingMap: 'housing-map/index.html' } },
  },
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'housing-map/**/*.test.js', 'server/**/*.test.js'],
  },
  };
});
