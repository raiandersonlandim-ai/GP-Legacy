import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'path';
import {defineConfig} from 'vite';

function pruneUnusedPublicArtifacts() {
  return {
    name: 'prune-unused-public-artifacts',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const unusedPaths = [
        path.join(distDir, 'assets', 'aistudio'),
        path.join(distDir, 'jogo-corrida-3d.html'),
      ];
      for (const target of unusedPaths) {
        try {
          if (fs.existsSync(target)) {
            fs.rmSync(target, { recursive: true, force: true });
          }
        } catch {
          // Ignore cleanup errors
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), pruneUnusedPublicArtifacts()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
