import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// O build sai num único index.html (fontes e código embutidos), então dá para
// abrir com dois cliques, sem servidor.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
  server: { port: 5190, strictPort: true },
});
