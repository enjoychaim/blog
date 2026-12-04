import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { buildCollection } from './scripts/content';

function collectionData(): Plugin {
  const virtualId = '\0virtual:collection';
  return {
    name: 'collection-data',
    resolveId(id) { if (id === 'virtual:collection') return virtualId; },
    async load(id) {
      if (id === virtualId) return 'export default ' + JSON.stringify(await buildCollection());
    },
    configureServer(server) {
      const roots = ['data', 'content'].map(dir => resolve(dir) + '/');
      server.watcher.add(roots);
      const reload = (file: string) => {
        if (!roots.some(root => resolve(file).startsWith(root))) return;
        const module = server.moduleGraph.getModuleById(virtualId);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload);
    },
  };
}
const prefix = (process.env.VITE_BASE_PATH ?? '').replace(/^\/+|\/+$/g, '');
export default defineConfig({
  base: prefix ? '/' + prefix + '/' : '/',
  plugins: [vue(), collectionData()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4174, strictPort: true },
});
