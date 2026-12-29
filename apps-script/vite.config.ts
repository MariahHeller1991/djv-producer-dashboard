import { defineConfig } from 'vite';

// Bundles everything into one file to paste (or push) into Apps Script.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist-apps-script',
    minify: false,
    lib: { entry: 'apps-script/main.ts', formats: ['iife'], name: 'Roadmap', fileName: () => 'Code.js' },
    rolldownOptions: {
      output: {
        footer:
          'function previewRoadmapEmail() { Roadmap.preview(); }\nfunction sendRoadmapEmail() { Roadmap.send(); }\nfunction scheduleRoadmapEmail() { Roadmap.schedule(); }',
      },
    },
  },
});
