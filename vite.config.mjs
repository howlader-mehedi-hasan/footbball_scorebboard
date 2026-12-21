import { defineConfig } from 'vite';

export default defineConfig({
    publicDir: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
        outDir: 'js/ui',
        emptyOutDir: false,
        lib: { entry: 'studio/main.tsx', formats: ['iife'], name: 'Studio', fileName: () => 'studio.js' }
    }
});
