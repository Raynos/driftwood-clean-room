import { defineConfig } from 'vite';

// Many agents run dev servers on this machine, so this project owns one port and never drifts onto another's.
// Override with DW_PORT when two checkouts of this game run side by side.
const port = Number(process.env.DW_PORT) || 5391;

export default defineConfig({
  server: { port, strictPort: true },
  preview: { port: port + 1, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 60000 },
} as any);
