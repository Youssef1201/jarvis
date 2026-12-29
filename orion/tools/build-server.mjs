import { build } from 'esbuild';
await build({ entryPoints: ['server/orion.ts'], outfile: 'dist-server/orion.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['sherpa-onnx-node'], legalComments: 'none', banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);" } });
console.log('dist-server/orion.mjs prêt');
