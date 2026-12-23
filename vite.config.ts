/// <reference types="vitest" />
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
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

// The CAD engine is private. Vite copies everything in public/ into the build, so this takes the engine out again.
// It works with `npm run dev`, and in the owner's private desktop app (`npm run build:private`, mode "cad"). It is never part of the website or the public installer.
function keepCadPrivate(): Plugin {
  let out = '';
  return { name: 'fpro-cad-private', apply: 'build', configResolved(c) { out = resolve(c.root, c.build.outDir, 'cad'); }, closeBundle: { order: 'post', handler() { rmSync(out, { recursive: true, force: true }); } } };
}

export default defineConfig(({ mode }) => {
  // Optional settings from .env (see .env.example). No secrets are used.
  const env = loadEnv(mode, process.cwd(), '');
  const cad = mode === 'cad'; // the owner's private desktop app, never for the web
  if (cad && ['CI', 'GITHUB_ACTIONS', 'NETLIFY', 'VERCEL'].some((k) => process.env[k])) throw new Error('The private CAD build runs only on the owner\'s computer.');
  if (cad && !existsSync('public/cad/engine.zip')) throw new Error('Run "npm run setup:cad" first.');
  return {
  plugins: [react(), tailwindcss(), functions(), ...(cad ? [] : [keepCadPrivate()])],
  // The local AI model files are large and static; do not watch them (Windows locks them while copying).
  server: { port: Number(env.PORT) || 5173, open: env.OPEN_BROWSER === 'true', watch: { ignored: ['**/public/models/**', '**/public/ort/**'] } },
  build: {
    outDir: cad ? 'dist-private' : 'dist',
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
