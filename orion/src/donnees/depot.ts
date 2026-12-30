import { SupportNuage } from './nuage'; import { attendreAcces } from './session';
// Stockage : même interface pour les trois éditions. Tout est en mémoire, l'écriture part aussitôt vers le support.
export type Doc = Record<string, any> & { id: string };
export interface Support { nom: string; charger(): Promise<Record<string, Doc[]>>; mettre(col: string, d: Doc): Promise<void>; oter(col: string, id: string): Promise<void>; lot?(L: Record<string, Doc[]>): Promise<void> }
export const COLLECTIONS = ['reglages', 'documents', 'pages', 'questions', 'cartes', 'preuves', 'conversations', 'objectifs', 'erreurs', 'conso', 'mindmaps', 'programme', 'images', 'souvenirs', 'spark', 'rappels', 'carnet'] as const;
export type Col = typeof COLLECTIONS[number];
class SupportIDB implements Support {
  nom = 'ce navigateur (IndexedDB)'; private db!: IDBDatabase;
  async charger() { this.db = await new Promise((ok, ko) => { const r = indexedDB.open('orion', 3); r.onupgradeneeded = () => COLLECTIONS.forEach(c => { if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: 'id' }); }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); const o: Record<string, Doc[]> = {}; await Promise.all(COLLECTIONS.map(c => new Promise<void>((ok, ko) => { const r = this.db.transaction(c).objectStore(c).getAll(); r.onsuccess = () => { o[c] = r.result; ok(); }; r.onerror = () => ko(r.error); }))); return o; }
  private tx(c: string, f: (s: IDBObjectStore) => void) { return new Promise<void>((ok, ko) => { const t = this.db.transaction(c, 'readwrite'); f(t.objectStore(c)); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); }); }
  mettre(c: string, d: Doc) { return this.tx(c, s => s.put(d)); } oter(c: string, id: string) { return this.tx(c, s => s.delete(id)); }
  async lot(L: Record<string, Doc[]>) { for (const [c, D] of Object.entries(L)) await this.tx(c, s => D.forEach(d => s.put(d))); }
}
class SupportServeur implements Support {
  nom = 'ton ordinateur (SQLite)'; private async j(m: string, u: string, b?: unknown) { const r = await fetch('/api' + u, { method: m, headers: { 'content-type': 'application/json', 'x-orion': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (!r.ok) throw new Error('Serveur local : ' + r.status); return r.json(); }
  charger() { return this.j('GET', '/docs'); } async mettre(c: string, d: Doc) { await this.j('PUT', `/docs/${c}/${encodeURIComponent(d.id)}`, d); } async oter(c: string, id: string) { await this.j('DELETE', `/docs/${c}/${encodeURIComponent(id)}`); }
  async lot(L: Record<string, Doc[]>) { let o: Record<string, Doc[]> = {}, n = 0; const partir = async () => { if (n) await this.j('POST', '/docs/lot', o); o = {}; n = 0; }; for (const [c, D] of Object.entries(L)) for (const d of D) { const t = JSON.stringify(d).length; if (n + t > 6e6) await partir(); (o[c] ??= []).push(d); n += t; } await partir(); }
}
class SupportClaude implements Support {
  nom = 'ton espace privé claude.ai'; constructor(private db: any, private uid: string) {} private col(c: string) { return `data/users/${this.uid}/lists/${c}`; }
  async charger() { const o: Record<string, Doc[]> = {}; await Promise.all(COLLECTIONS.map(async c => { const s = await this.db.collection(this.col(c)).get(); if (s.metadata?.fromCache && !s.docs.length) throw new Error('hors ligne'); o[c] = s.docs.map((d: any) => JSON.parse(d.data().json)); })); return o; }
  async mettre(c: string, d: Doc) { await this.db.doc(`${this.col(c)}/${d.id}`).set({ json: JSON.stringify(d) }); } async oter(c: string, id: string) { await this.db.doc(`${this.col(c)}/${id}`).delete(); }
}
class SupportMemoire implements Support { nom = 'cette session seulement'; async charger() { return {}; } async mettre() {} async oter() {} }

export class Depot {
  private m = new Map<string, Map<string, Doc>>(); support: Support = new SupportMemoire(); private abo = new Set<(c: string) => void>(); erreur = ''; private file = new Map<string, Promise<unknown>>();
  constructor() { COLLECTIONS.forEach(c => this.m.set(c, new Map())); }
  async ouvrir(s: Support, delai = 12000) { const d = await Promise.race([s.charger(), new Promise<never>((_, ko) => setTimeout(() => ko(new Error('délai dépassé')), delai))]); for (const c of COLLECTIONS) { const M = this.m.get(c)!, avant = [...M.values()]; M.clear(); for (const x of d[c] ?? []) M.set(x.id, x); this.support = s; for (const x of avant) if (!M.has(x.id)) this.ecrire(c, x); } COLLECTIONS.forEach(c => this.prevenir(c)); }
  /** Changements venus d'un autre appareil : déjà enregistrés, il reste à les montrer. */
  integrer(c: string, docs: Doc[], sup: string[]) { const M = this.m.get(c); if (!M) return; for (const d of docs) M.set(d.id, d); for (const i of sup) M.delete(i); this.prevenir(c); this.surIntegre?.(c); } surIntegre?: (c: string) => void; vider() { for (const M of this.m.values()) M.clear(); COLLECTIONS.forEach(c => { this.prevenir(c); this.surIntegre?.(c); }); }
  tous<T extends Doc = Doc>(c: Col): T[] { return [...this.m.get(c)!.values()] as T[]; }
  lire<T extends Doc = Doc>(c: Col, id: string) { return this.m.get(c)!.get(id) as T | undefined; }
  private suite(cle: string, f: () => Promise<void>) { const p = (this.file.get(cle) ?? Promise.resolve()).then(f).catch(e => { this.erreur = `Enregistrement impossible : ${e?.message ?? e}`; this.prevenir('*'); }); this.file.set(cle, p); return p; }
  ecrire(c: Col, d: Doc) { if (!/^[\w.\-@~]{1,180}$/.test(d.id)) d = { ...d, id: d.id.replace(/[^\w.\-@~]+/g, '-').slice(0, 180) }; this.m.get(c)!.set(d.id, d); this.prevenir(c); const cle = c + '/' + d.id; void this.suite(cle, async () => { const v = this.m.get(c)!.get(d.id); if (v) await this.support.mettre(c, v); }); return d; }
  /** Écriture groupée : une seule notification par collection, un seul envoi quand le support le permet. */
  lot(L: Partial<Record<Col, Doc[]>>) { const P: Record<string, Doc[]> = {}, cles: string[] = []; let n = 0; for (const c of COLLECTIONS) { const D = (L[c] ?? []).filter(d => d && typeof d.id === 'string' && d.id).map(d => /^[\w.\-@~]{1,180}$/.test(d.id) ? d : { ...d, id: d.id.replace(/[^\w.\-@~]+/g, '-').slice(0, 180) }); if (!D.length) continue; P[c] = D; for (const d of D) { this.m.get(c)!.set(d.id, d); cles.push(c + '/' + d.id); } n += D.length; this.prevenir(c); } if (!n) return 0; const p = Promise.all(cles.map(k => this.file.get(k))).then(async () => { if (this.support.lot) return this.support.lot(P); const T = Object.entries(P).flatMap(([c, D]) => D.map(d => [c, d] as const)); let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < T.length) { const [c, d] = T[i++]; await this.support.mettre(c, d); } })); }).catch(e => { this.erreur = `Enregistrement impossible : ${e?.message ?? e}`; this.prevenir('*'); }); cles.forEach(k => this.file.set(k, p)); return n; }
  supprimer(c: Col, id: string) { this.m.get(c)!.delete(id); this.prevenir(c); void this.suite(c + '/' + id, () => this.support.oter(c, id)); }
  attendre() { return Promise.all(this.file.values()); }
  sur(f: (c: string) => void) { this.abo.add(f); return () => { this.abo.delete(f); }; } version: Record<string, number> = {}; private prevenir(c: string) { this.version[c] = (this.version[c] ?? 0) + 1; this.abo.forEach(f => f(c)); }
  exporter() { const o: Record<string, Doc[]> = {}; COLLECTIONS.forEach(c => { o[c] = this.tous(c); }); return { format: 'orion', version: 1, date: new Date().toISOString(), donnees: o }; }
  importer(x: any) { if (x?.format !== 'orion' || typeof x.donnees !== 'object') throw new Error('Ce fichier n’est pas une sauvegarde Orion.'); const L: Partial<Record<Col, Doc[]>> = {}; for (const c of COLLECTIONS) if (Array.isArray(x.donnees[c])) L[c] = x.donnees[c]; const n = this.lot(L); for (const c of Object.keys(L)) this.surIntegre?.(c); return n; }
  effacer(cols: readonly Col[] = COLLECTIONS) { for (const c of cols) for (const d of this.tous(c)) this.supprimer(c, d.id); }
  reglage<T>(k: string, def: T): T { const d = this.lire('reglages', k); return d ? d.v as T : def; } regler(k: string, v: unknown) { this.ecrire('reglages', { id: k, v }); }
}
export const depot = new Depot();
export type Edition = 'claude' | 'local' | 'nuage' | 'navigateur';
export const nuage = { v: null as SupportNuage | null }; const souvenir = { lire: () => { try { return localStorage.getItem('orion-edition'); } catch { return null; } }, poser: (v: string) => { try { localStorage.setItem('orion-edition', v); } catch { /* mode privé */ } } };
async function ouvrirNuage(dire: (t: string) => void) { const s = new SupportNuage(COLLECTIONS); s.surRecu = (c, d, x) => depot.integrer(c, d, x); s.surVide = () => depot.vider(); await depot.ouvrir(s); nuage.v = s; s.vivre(); const p = s.synchroniser(); if (s.vierge && navigator.onLine) { dire('Récupération de ta mémoire'); await Promise.race([p, new Promise(r => setTimeout(r, 20000))]); } }
export const edition = { v: 'navigateur' as Edition, sante: null as any };
export async function ouvrirDepot(dire: (t: string) => void = () => {}) {
  const cl = (window as any).claude; if (cl?.use) { edition.v = 'claude'; try { const [u, db] = await Promise.all([cl.use('user'), cl.use('db')]); const id = u && await u.id(); if (db && id) { await depot.ouvrir(new SupportClaude(db, id)); return; } depot.erreur = 'Mémoire claude.ai indisponible : rien ne sera conservé après fermeture.'; } catch (e) { depot.erreur = `Mémoire claude.ai indisponible (${(e as Error).message}) : rien ne sera conservé après fermeture.`; } return; }
  let sante: any = null; try { const r = await fetch(`/api/sante?fuseau=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '')}`, { signal: AbortSignal.timeout(souvenir.lire() === 'nuage' ? 2800 : 6000) }); if (r.ok && r.headers.get('content-type')?.includes('json')) sante = await r.json(); } catch { /* pas de serveur, ou pas de réseau */ }
  if (sante?.nuage || !sante && souvenir.lire() === 'nuage') { edition.v = 'nuage'; edition.sante = sante; if (sante) { souvenir.poser('nuage'); if (!sante.connecte) { await attendreAcces({ config: !sante.pret, passes: sante.passes, codeMin: sante.codeMin }); try { edition.sante = await (await fetch('/api/sante')).json(); } catch { /* relu plus tard */ } } } try { await ouvrirNuage(dire); } catch { depot.erreur = 'La copie locale n’a pas pu s’ouvrir : navigation privée ou stockage plein.'; } return; }
  if (sante?.orion) { edition.v = 'local'; edition.sante = sante; await depot.ouvrir(new SupportServeur()); return; }
  try { await depot.ouvrir(new SupportIDB()); } catch { depot.erreur = 'Stockage du navigateur indisponible.'; }
}
export const nouvelId = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
