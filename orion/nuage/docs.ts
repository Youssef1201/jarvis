import type { Env } from './base'; import { lireConf, Refus } from './base';
/**
 * Synchronisation. Chaque lot reçu prend un numéro croissant ; un appareil demande « tout ce qui est
 * après mon dernier numéro ». Un envoi porte ce numéro : si le document a changé depuis sans que l'appareil
 * l'ait vu, il est refusé et rendu en conflit ; l'appareil relit, réunit, renvoie. Une suppression laisse une marque.
 */
const LOT = 9e5, DOC = 1.8e6;
export async function recevoir(env: Env, brut: string, vu = Number.MAX_SAFE_INTEGER) {
  if (brut.length > 1.95e6) throw new Refus(413, 'Envoi trop volumineux.'); if (!/^\s*\[/.test(brut)) throw new Refus(400, 'Format de synchronisation inattendu.');
  // SQLite lit lui-même le JSON : le serveur ne déballe pas les documents.
  const sel = `FROM json_each(?1) WHERE typeof(value->>'c')='text' AND value->>'c' GLOB '[a-z]*' AND length(value->>'c')<=20 AND typeof(value->>'i')='text' AND length(value->>'i') BETWEEN 1 AND 180 AND (value->>'s'=1 OR json_valid(value->>'j'))`;
  try { await env.DB.batch([env.DB.prepare("UPDATE config SET v=CAST(v AS INTEGER)+1 WHERE k='compteur'"), env.DB.prepare(`INSERT INTO docs(col, id, json, seq, maj, sup, taille) SELECT value->>'c', value->>'i', CASE WHEN value->>'s'=1 THEN '' ELSE value->>'j' END, (SELECT CAST(v AS INTEGER) FROM config WHERE k='compteur'), MIN(CAST(value->>'m' AS INTEGER), ?2), COALESCE(value->>'s', 0), length(COALESCE(value->>'j', '')) ${sel} ON CONFLICT(col, id) DO UPDATE SET json=excluded.json, seq=excluded.seq, maj=excluded.maj, sup=excluded.sup, taille=excluded.taille WHERE excluded.maj>=docs.maj AND docs.seq<=?3`).bind(brut, Date.now() + 6e4, vu)]); } catch (e) { if (/malformed JSON/i.test(String(e))) throw new Refus(400, 'JSON illisible.'); throw e; }
  const seq = +(await lireConf(env.DB, 'compteur'))!; if (vu === Number.MAX_SAFE_INTEGER) return { seq, conflits: [] }; return { seq, conflits: (await env.DB.prepare("SELECT d.col c, d.id i FROM json_each(?1) JOIN docs d ON d.col=value->>'c' AND d.id=value->>'i' WHERE d.seq<?2 OR d.maj<>MIN(CAST(value->>'m' AS INTEGER), ?3)").bind(brut, seq, Date.now() + 6e4).all<{ c: string; i: string }>()).results };
}
/** Page de documents après le curseur « seq|col|id ». `reste` dit s'il faut redemander. */
export async function envoyer(env: Env, curseur: string) {
  const [s, c = '', ...r] = curseur.split('|'), seq = +s || 0, id = r.join('|'); const T = (await env.DB.prepare('SELECT seq, col, id, taille FROM docs WHERE (seq, col, id) > (?, ?, ?) ORDER BY seq, col, id LIMIT 400').bind(seq, c, id).all<{ seq: number; col: string; id: string; taille: number }>()).results; const ep = await lireConf(env.DB, 'epoque');
  if (!T.length) return { docs: [], curseur, reste: false, epoque: ep, t: Date.now() }; let n = 0, k = 0; while (k < T.length && (k === 0 || n + T[k].taille < LOT)) n += T[k++].taille; const f = T[k - 1]; const D = (await env.DB.prepare('SELECT col c, id i, json j, maj m, sup s FROM docs WHERE (seq, col, id) > (?, ?, ?) AND (seq, col, id) <= (?, ?, ?) ORDER BY seq, col, id').bind(seq, c, id, f.seq, f.col, f.id).all()).results; return { docs: D, curseur: `${f.seq}|${f.col}|${f.id}`, reste: k < T.length || T.length === 400, epoque: ep, t: Date.now() };
}
/** Efface tout le contenu personnel. L'époque change : les autres appareils vident leur copie à leur prochaine visite. */
export async function effacerTout(env: Env) { await env.DB.batch([env.DB.prepare('DELETE FROM docs'), env.DB.prepare('DELETE FROM cache'), env.DB.prepare("UPDATE config SET v=CAST(v AS INTEGER)+1 WHERE k='epoque'")]); return { epoque: await lireConf(env.DB, 'epoque') }; }
export const lireDoc = async <T = any>(env: Env, col: string, id: string): Promise<T | null> => { const x = await env.DB.prepare('SELECT json FROM docs WHERE col=? AND id=? AND sup=0').bind(col, id).first<{ json: string }>(); return x ? JSON.parse(x.json) : null; };
export const lireCol = async <T = any>(env: Env, col: string, max = 500): Promise<T[]> => (await env.DB.prepare('SELECT json FROM docs WHERE col=? AND sup=0 LIMIT ?').bind(col, max).all<{ json: string }>()).results.map(x => JSON.parse(x.json));
export const poserDocs = (env: Env, L: { col: string; doc: { id: string } }[]) => recevoir(env, JSON.stringify(L.map(({ col, doc }) => ({ c: col, i: doc.id, j: JSON.stringify(doc), m: Date.now(), s: 0 }))));
export { DOC };
