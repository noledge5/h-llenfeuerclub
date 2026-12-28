import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import Icons from 'unplugin-icons/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

/** Dev server only: a module that is half written (imports a file that does not exist yet) must not take the whole app down. */
const halfBuilt = {
  name: 'half-built-modules', apply: 'serve' as const, enforce: 'pre' as const,
  resolveId(id: string, from?: string) {
    if (process.env.VITEST || !from?.includes('/src/modules/') || !id.startsWith('./')) return;
    const f = resolve(dirname(from), id);
    if (!['', '.ts', '.tsx', '.js', '.json', '/index.ts', '/index.tsx'].some((x) => existsSync(f + x))) return `\0fehlt:${f}`;
  },
  load(id: string) { if (id.startsWith('\0fehlt:')) return `export default () => null; console.warn('Noch nicht gebaut: ${id.slice(7)}');`; },
};

// `vite build`              -> dist/        (web app, lazy modules, audio as files)
// `vite build --mode datei` -> dist-datei/  (one HTML file, opens by double-click without a server)
export default defineConfig(({ mode }) => {
  const single = mode === 'datei';
  return {
    base: './',
    publicDir: single ? false : 'public',
    plugins: [halfBuilt, react(), Icons({ compiler: 'jsx', jsx: 'react', scale: 1 }), ...(single ? [viteSingleFile({ removeViteModuleLoader: true })] : [])],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    define: { __SINGLE_FILE__: JSON.stringify(single) },
    build: { outDir: single ? 'dist-datei' : 'dist', target: 'es2022', chunkSizeWarningLimit: 2000, assetsInlineLimit: single ? 100_000_000 : 4096 },
    server: { watch: { ignored: [`${import.meta.dirname}/eulenbach/**`, '**/dist/**', '**/dist-datei/**', '**/tests/**', '**/docs/**'] } },
    test: { include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'server/**/*.test.mjs'], setupFiles: ['tests/setup.ts'], environment: 'node' },
  };
});
