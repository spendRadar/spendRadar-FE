import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';

export default defineConfig({
  plugins: [tailwindcss(), svgr(), reactRouter()],
  server: { proxy: { '/api': 'http://127.0.0.1:18080' } },
  resolve: {
    tsconfigPaths: true,
  },
});
