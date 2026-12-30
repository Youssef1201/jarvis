import { build } from 'esbuild';
await build({ entryPoints: ['server/orion.ts'], outfile: 'dist-server/orion.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['sherpa-onnx-node'], legalComments: 'none', banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);" } });
const P = { bundle: true, format: 'esm', legalComments: 'none', minify: true };
// Même application pour Cloudflare et pour un serveur Node personnel.
await build({ ...P, entryPoints: ['nuage/worker.ts'], outfile: 'dist-server/nuage.mjs', platform: 'browser', conditions: ['workerd', 'worker', 'browser'], target: 'es2023' });
await build({ ...P, entryPoints: ['nuage/serveur.ts'], outfile: 'dist-server/nuage-node.mjs', platform: 'node', target: 'node22', banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);" } });
console.log('dist-server : orion.mjs (Mac), nuage.mjs (Cloudflare), nuage-node.mjs (serveur personnel)');
