import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // مسار نسبي: الموقع يشتغل من أي دومين أو مجلد فرعي
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'es2020',
  },
});
