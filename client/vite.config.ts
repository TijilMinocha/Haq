/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function geminiTerminalLogger(): Plugin {
  return {
    name: 'gemini-terminal-logger',
    configureServer(server) {
      server.middlewares.use('/__dev/gemini-log', (req, res, next) => {
        if (req.method !== 'POST') return next();
        let body = '';
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString('utf8');
        });
        req.on('end', () => {
          try {
            const log = JSON.parse(body) as {
              model?: string;
              status?: number | string;
              durationMs?: number;
              turns?: number;
              calls?: string[];
              text?: string;
              error?: string;
            };
            const calls = log.calls?.length ? ` | tools=[${log.calls.join(', ')}]` : '';
            const preview = log.text ? ` | reply="${log.text.slice(0, 90)}"` : '';
            const err = log.error ? ` | error="${log.error}"` : '';
            console.log(
              `\x1b[36m[Gemini]\x1b[0m model=${log.model ?? '?'} status=${log.status ?? '?'} (${log.durationMs ?? 0}ms, turns=${log.turns ?? 0})${calls}${preview}${err}`,
            );
          } catch {
            // Ignore malformed dev log payloads
          }
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}

const apiProxy = { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8000' };
const tunnelHosts = ['.trycloudflare.com'];

export default defineConfig({
  plugins: [
    geminiTerminalLogger(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'favicon.png', 'logo.jpg'],
      manifest: {
        name: 'Haq',
        short_name: 'Haq',
        description: 'Find the insurance your family is owed',
        lang: 'hi',
        theme_color: '#0f766e',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: 'favicon.png', sizes: '192x192', type: 'image/png' },
          { src: 'logo.jpg', sizes: '512x512', type: 'image/jpeg' },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // With VITE_API_BASE_URL=/api/v1 the app calls its own origin and these proxies forward to
  // the server, so one Cloudflare tunnel URL serves both on demo day.
  server: { proxy: apiProxy, allowedHosts: tunnelHosts },
  preview: { proxy: apiProxy, allowedHosts: tunnelHosts },
  test: {
    environment: 'jsdom',
  },
});
