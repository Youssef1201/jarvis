/** Atelier vocal du navigateur : charge le modèle une fois, puis fabrique les phrases hors du fil de l'interface. */
import * as ort from 'onnxruntime-web/wasm';
import { analyser } from '../signature/analyse';
import { fondre, Supertonic } from './supertonic';
interface Manifeste { version: string; octets: number; fichiers: Record<string, { parts: string[]; octets: number }> }
interface Tache { id: number; texte: string; timbre: Record<number, number>; pas: number; graine: number; souffle?: boolean }
let S: Supertonic | null = null, file: Tache[] = [], occupe = false, encours = 0, tue = false; const dit = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);
async function charger(base: string) {
  const M = await (await fetch(base + 'modele.json')).json() as Manifeste; let cache: Cache | null = null, recu = 0, vu = 0; try { cache = await caches.open('orion-voix-' + M.version); for (const k of await caches.keys()) if (/^orion-voix-/.test(k) && k !== 'orion-voix-' + M.version) await caches.delete(k); } catch { /* cadre isolé : le cache du navigateur suffit */ }
  const part = async (p: string): Promise<Uint8Array> => { const u = base + p, d = await cache?.match(u).catch(() => undefined); const r = d ?? await fetch(u); if (!r.ok) throw new Error(`${p} : ${r.status}`); const L: Uint8Array[] = []; let n = 0; const lecteur = r.body!.getReader(); for (;;) { const { done, value } = await lecteur.read(); if (done) break; L.push(value); n += value.length; recu += value.length; if (recu - vu > 1.5e6) { vu = recu; dit({ k: 'progres', f: recu / M.octets, cache: !!d }); } } const o = new Uint8Array(n); let i = 0; for (const x of L) { o.set(x, i); i += x.length; } if (!d) await cache?.put(u, new Response(o)).catch(() => {}); return o; };
  const lire = async (nom: string) => { const f = M.fichiers[nom], P: Uint8Array[] = []; for (const p of f.parts) P.push(await part(p)); if (P.length === 1) return P[0]; const o = new Uint8Array(f.octets); let i = 0; for (const x of P) { o.set(x, i); i += x.length; } return o; };
  const w = await lire('ort.wasm'); ort.env.wasm.wasmBinary = w.buffer as ArrayBuffer; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) >> 1)) : 1; ort.env.wasm.proxy = false; ort.env.logLevel = 'error'; S = await Supertonic.charger(ort, lire); dit({ k: 'pret', fils: ort.env.wasm.numThreads });
}
async function suite() {
  if (occupe || !S) return; const t = file.shift(); if (!t) return; occupe = true; encours = t.id; tue = false; const t0 = performance.now(); try { const r = await S.dire(t.texte, { style: fondre(S.styles, t.timbre), pas: t.pas, graine: t.graine, annule: () => tue }); const p = analyser(r.pcm, r.taux); dit({ k: 'phrase', id: t.id, ...p, ms: performance.now() - t0, sec: r.pcm.length / r.taux }, [p.pcm.buffer, p.reperes.buffer, p.genre.buffer] as Transferable[]); } catch (e) { dit({ k: 'echec', id: t.id, m: String((e as Error)?.message ?? e) }); } occupe = false; void suite();
}
self.onmessage = e => { const m = e.data; if (m.k === 'charger') charger(m.base).then(suite, x => dit({ k: 'panne', m: String(x?.message ?? x) })); else if (m.k === 'dire') { file.push(m); void suite(); } else if (m.k === 'annuler') { const s = new Set<number>(m.ids); file = file.filter(t => !s.has(t.id)); if (s.has(encours)) tue = true; } };
