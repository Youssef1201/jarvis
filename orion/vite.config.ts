import { createHash } from 'node:crypto'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path';
import { defineConfig } from 'vite';
/** Écrit dist/sw.js avec l'empreinte de chaque fichier : une mise à jour ne retélécharge que ce qui a changé. */
const horsLigne = () => ({ name: 'orion-hors-ligne', closeBundle() { const D = path.resolve('dist'), L: Record<string, string> = {}; const lire = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) lire(p); else { const r = path.relative(D, p).split(path.sep).join('/'); if (r !== 'sw.js' && r !== '_headers' && !/LICENSE/.test(r)) L[r] = createHash('sha256').update(readFileSync(p)).digest('base64url').slice(0, 12); } } }; lire(D); writeFileSync(path.join(D, 'sw.js'), readFileSync('tools/sw.js', 'utf8').replace('__FICHIERS__', JSON.stringify(Object.fromEntries(Object.entries(L).sort(([a], [b]) => a < b ? -1 : 1))))); } });
export default defineConfig({
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { outDir: 'dist', target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 },
  plugins: [horsLigne()],
  server: { proxy: { '/api': 'http://127.0.0.1:4173' } },
} as any);
