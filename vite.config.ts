import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'path';

const root = resolve(import.meta.dirname!);

export default defineConfig({
  root,
  plugins: [viteSingleFile()],
  build: {
    outDir: resolve(root, 'dist'),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: resolve(root, 'index.html'),
    },
  },
});
