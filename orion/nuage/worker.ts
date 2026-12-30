import type { Ctx, Env } from './base'; import { traiter } from './app'; import { veiller } from './veille';
/** Entrée Cloudflare Workers. Les fichiers de l'interface sont servis directement ; seul /api passe ici. */
export default {
  fetch(q: Request, env: Env, ctx: Ctx): Promise<Response> { return new URL(q.url).pathname.startsWith('/api/') ? traiter(q, env, ctx) : env.ASSETS!.fetch(q); },
  scheduled(_: unknown, env: Env, ctx: Ctx) { ctx.waitUntil(veiller(env).catch(e => console.error('veille', (e as Error)?.message))); },
};
