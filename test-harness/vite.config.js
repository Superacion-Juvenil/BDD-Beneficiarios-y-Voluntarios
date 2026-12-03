import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');

export default defineConfig({
  root: raiz,
  plugins: [react()],
  server: { port: 4321, host: '127.0.0.1' },
  resolve: {
    alias: [
      { find: /^.*\/lib\/supabase$/, replacement: path.join(raiz, 'test-harness/stub-supabase.js') },
      // migrations.js lo importa como './supabase', que no cae en el patrón anterior.
      { find: /^\.\/supabase$/, replacement: path.join(raiz, 'test-harness/stub-supabase.js') },
    ],
  },
});
