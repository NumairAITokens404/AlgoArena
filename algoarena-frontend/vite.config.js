import react from '@vitejs/plugin-react';
import { problems, publicProblem } from '../algoarena-backend/server/data/problems.js';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), wgslVitePlugin(), {
    name: 'public-problem-catalog',
    configureServer(server) {
      server.middlewares.use('/problem-catalog.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(JSON.stringify(problems.map(publicProblem)));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'problem-catalog.json', source: JSON.stringify(problems.map(publicProblem)) });
    },
  }],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:8080' } },
  },
});
