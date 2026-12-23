import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import netlify from '@netlify/vite-plugin';

// On your computer the settings come from .env, so trying things out never touches the live site's settings or AI credits. On Netlify they come from the site's settings.
if (!process.env.NETLIFY && existsSync('.env')) process.loadEnvFile('.env');

// The Mail page hands out this script. Your own address is taken out here and filled in after signing in.
const script = readFileSync('gmail/trip-mail.gs', 'utf8').replace(/(MY_TRIP_ADDRESS = ')[^']*/, '$1');

export default defineConfig(({ mode }) => ({
  // The phone app only carries the screens. The server part stays on the web.
  plugins: mode === 'test' ? [] : mode === 'app' ? [react()] : [react(), netlify({ edgeFunctions: { enabled: false }, aiGateway: { enabled: false }, environmentVariables: { enabled: false } })],
  define: { __GMAIL_SCRIPT__: JSON.stringify(script) },
  // Lets the app on a simulated phone talk to the server on this computer.
  server: { cors: { origin: /^(capacitor:\/\/localhost|https?:\/\/localhost(:\d+)?)$/ }, watch: { ignored: ['**/dist-app/**', '**/ios/**', '**/android/**'] } },
  worker: { format: 'es' as const },
  build: { chunkSizeWarningLimit: 1200, outDir: mode === 'app' ? 'dist-app' : 'dist' },
}));
