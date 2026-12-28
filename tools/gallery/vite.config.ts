import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Se despliega bajo /tools/gallery/ (scripts/assemble-site.mjs).
export default defineConfig({
  base: '/tools/gallery/',
  plugins: [react()],
  build: { target: 'es2023' },
});
