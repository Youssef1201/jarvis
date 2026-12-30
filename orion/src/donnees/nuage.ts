import { signal } from '@preact/signals';
import { type EtatSpark, fusionner } from '../../spark';
import type { Doc, Support } from './depot';
/**
 * Mémoire en ligne, pensée hors ligne : chaque appareil garde une copie complète et une file d'envoi.
 * Rien n'attend le réseau pour s'afficher ; la synchronisation se fait derrière.
 */
export type EtatSync = 'a-jour' | 'en-cours' | 'hors-ligne' | 'session';
export const sync = signal<{ etat: EtatSync; reste: number; date: number; erreur: string }>({ etat: 'hors-ligne', reste: 0, date: 0, erreur: '' });
interface Envoi { k: string; c: string; i: string; m: number; s: 0 | 1 } interface Recu { c: string; i: string; j: string; m: number; s: number }
const OCT = new TextEncoder(), LOT = 1.1e6, DOC = 1.8e6;
/** Conversations : les tours des deux appareils sont réunis. Esprit : voir spark/fusion. Le reste : la version la plus récente. */
export function fondre(c: string, a: Doc, b: Doc): Doc | null { if (c === 'conversations') { const M = new Map<string, any>(); for (const t of [...a.tours, ...b.tours]) M.set(t.date + '|' + t.q, t); return { ...(a.date > b.date ? a : b), tours: [...M.values()].sort((x, y) => x.date - y.date).slice(-40) }; } if (c === 'spark') return { ...fusionner(a as unknown as EtatSpark, b as unknown as EtatSpark), id: a.id } as unknown as Doc; return null; }
export class SupportNuage implements Support {
  nom = 'ton Orion en ligne, avec une copie sur cet appareil'; private db!: IDBDatabase; private sortie = new Map<string, Envoi>(); private curseur = '0'; private epoque = ''; private ecart = 0; private h = 0; private enCours: Promise<void> | null = null; private encore = false; private rate = 0; surRecu?: (c: string, docs: Doc[], sup: string[]) => void; surVide?: () => void;
  constructor(private cols: readonly string[], private base = 'orion-nuage') {}
  async charger() {
    this.db = await new Promise((ok, ko) => { const r = indexedDB.open(this.base, 1); r.onupgradeneeded = () => { for (const c of [...this.cols, '~sortie', '~meta']) if (!r.result.objectStoreNames.contains(c)) r.result.createObjectStore(c, { keyPath: c === '~sortie' ? 'k' : 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const o: Record<string, Doc[]> = {}; await Promise.all([...this.cols, '~sortie', '~meta'].map(async c => { o[c] = await this.dem(this.db.transaction(c).objectStore(c).getAll()); })); for (const x of o['~sortie'] as unknown as Envoi[]) this.sortie.set(x.k, x); for (const m of o['~meta']) if (m.id === 'curseur') { this.curseur = m.v; this.epoque = m.e; } delete o['~sortie']; delete o['~meta']; this.dire({ reste: this.sortie.size }); return o;
  }
  get vierge() { return this.curseur === '0'; } get enAttente() { return this.sortie.size; }
  private dem<T>(r: IDBRequest<T>) { return new Promise<T>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); }
  private tx(cols: string[], f: (s: (c: string) => IDBObjectStore) => void) { return new Promise<void>((ok, ko) => { const t = this.db.transaction([...new Set(cols)], 'readwrite'); f(c => t.objectStore(c)); t.oncomplete = () => ok(); t.onerror = t.onabort = () => ko(t.error); }); }
  private dire(p: Partial<typeof sync.value>) { sync.value = { ...sync.value, ...p }; } private T() { return Date.now() + this.ecart; }
  private note(c: string, i: string, s: 0 | 1): Envoi { const e = { k: c + '/' + i, c, i, m: this.T(), s }; this.sortie.set(e.k, e); return e; }
  mettre(c: string, d: Doc) { const e = this.note(c, d.id, 0); this.bientot(); return this.tx([c, '~sortie'], s => { s(c).put(d); s('~sortie').put(e); }); }
  oter(c: string, id: string) { const e = this.note(c, id, 1); this.bientot(); return this.tx([c, '~sortie'], s => { s(c).delete(id); s('~sortie').put(e); }); }
  lot(L: Record<string, Doc[]>) { this.bientot(); const C = Object.keys(L); return this.tx([...C, '~sortie'], s => { for (const c of C) for (const d of L[c]) { s(c).put(d); s('~sortie').put(this.note(c, d.id, 0)); } }); }
  private bientot(ms = 1300) { clearTimeout(this.h); this.h = window.setTimeout(() => void this.synchroniser(), ms); this.dire({ reste: this.sortie.size }); }
  /** Un seul passage à la fois ; une demande pendant un passage en déclenche un autre ensuite. */
  synchroniser(): Promise<void> { if (this.enCours) { this.encore = true; return this.enCours; } this.dire({ etat: 'en-cours' }); this.enCours = (async () => { try { let n = 0; do { this.encore = false; await this.recevoir(); await this.envoyer(); } while (this.encore && ++n < 5); this.rate = 0; this.dire({ etat: 'a-jour', reste: this.sortie.size, date: Date.now(), erreur: '' }); } catch (e: any) { this.dire({ etat: e?.statut === 401 ? 'session' : 'hors-ligne', reste: this.sortie.size, erreur: e?.statut ? e.message : '' }); if (e?.statut !== 401 && document.visibilityState === 'visible') this.bientot(Math.min(6e4, 3000 * 2 ** this.rate++)); } finally { this.enCours = null; } })(); return this.enCours; }
  private async appel(u: string, b?: string) { const r = await fetch('/api/sync' + u, { method: b === undefined ? 'GET' : 'POST', headers: { 'x-orion': '1' }, body: b }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erreur ?? 'Synchronisation refusée.'), { statut: r.status }); return j; }
  private async recevoir() {
    for (;;) {
      const p = await this.appel(`?c=${encodeURIComponent(this.curseur)}${document.visibilityState === 'visible' ? '&vu=1' : ''}`) as { docs: Recu[]; curseur: string; reste: boolean; epoque: string; t: number }; this.ecart = Math.abs(p.t - Date.now()) > 2000 ? p.t - Date.now() : 0;
      if (this.epoque && p.epoque !== this.epoque) { await this.vider(); this.epoque = p.epoque; this.surVide?.(); continue; } this.epoque = p.epoque;
      const R = p.docs.filter(d => this.cols.includes(d.c)), poses: Record<string, Doc[]> = {}, otes: Record<string, string[]> = {}, envois: Envoi[] = [], annules: string[] = [];
      for (const d of R) { const k = d.c + '/' + d.i, at = this.sortie.get(k), doc = d.s ? null : JSON.parse(d.j) as Doc; if (at) { const ici = at.s ? null : await this.dem(this.db.transaction(d.c).objectStore(d.c).get(d.i)) as Doc | undefined, f = ici && doc ? fondre(d.c, ici, doc) : null; if (f) { envois.push(this.note(d.c, d.i, 0)); (poses[d.c] ??= []).push(f); continue; } if (at.m >= d.m) continue; this.sortie.delete(k); annules.push(k); } if (doc) (poses[d.c] ??= []).push(doc); else (otes[d.c] ??= []).push(d.i); }
      this.curseur = p.curseur; const C = [...new Set([...Object.keys(poses), ...Object.keys(otes)])]; await this.tx([...C, '~sortie', '~meta'], s => { for (const c of C) { for (const x of poses[c] ?? []) s(c).put(x); for (const i of otes[c] ?? []) s(c).delete(i); } for (const e of envois) s('~sortie').put(e); for (const k of annules) s('~sortie').delete(k); s('~meta').put({ id: 'curseur', v: this.curseur, e: this.epoque }); });
      for (const c of C) this.surRecu?.(c, poses[c] ?? [], otes[c] ?? []); if (!p.reste) return;
    }
  }
  private async envoyer() {
    const F = [...this.sortie.values()]; let L: { c: string; i: string; j: string; m: number; s: number }[] = [], E: Envoi[] = [], n = 0; const partir = async () => { if (!E.length) return; const vu = +this.curseur.split('|')[0]; const r = await this.appel('?vu=' + vu, JSON.stringify(L)) as { seq: number; conflits: { c: string; i: string }[] }; const refus = new Set(r.conflits.map(x => x.c + '/' + x.i)); if (refus.size) this.encore = true; const faits = E.filter(e => !refus.has(e.k) && this.sortie.get(e.k)?.m === e.m); for (const e of faits) this.sortie.delete(e.k); if (vu === r.seq - 1 && !refus.size) this.curseur = r.seq + '|~|'; await this.tx(['~sortie', '~meta'], s => { for (const e of faits) s('~sortie').delete(e.k); s('~meta').put({ id: 'curseur', v: this.curseur, e: this.epoque }); }); L = []; E = []; n = 0; this.dire({ reste: this.sortie.size }); };
    for (let k = 0; k < F.length; k += 150) { const P = F.slice(k, k + 150), t0 = this.db.transaction([...new Set(P.map(e => e.c))]), V = await Promise.all(P.map(e => e.s ? null : this.dem(t0.objectStore(e.c).get(e.i)))); // lus ensemble : un aller-retour par paquet, pas par élément
    for (const [n0, e] of P.entries()) { const d = V[n0]; if (!e.s && !d) { this.sortie.delete(e.k); await this.tx(['~sortie'], s => s('~sortie').delete(e.k)); continue; } const x = { c: e.c, i: e.i, j: d ? JSON.stringify(d) : '', m: e.m, s: e.s }, t = OCT.encode(JSON.stringify(x)).length; if (t > DOC) { this.sortie.delete(e.k); await this.tx(['~sortie'], s => s('~sortie').delete(e.k)); this.dire({ erreur: 'Un élément trop volumineux reste sur cet appareil seulement.' }); continue; } if (n + t > LOT) await partir(); L.push(x); E.push(e); n += t; } } await partir();
  }
  async vider() { this.sortie.clear(); this.curseur = '0'; this.epoque = ''; await this.tx([...this.cols, '~sortie', '~meta'], s => { for (const c of [...this.cols, '~sortie', '~meta']) s(c).clear(); }); }
  /** Vit avec la page : au retour, à la reconnexion, puis chaque minute tant qu'elle est visible. « En ligne » selon le navigateur ne prouve rien : un échec se réessaie de lui-même, de plus en plus lentement. */
  vivre() { const f = () => { if (document.visibilityState === 'visible') void this.synchroniser(); }; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && this.sortie.size) void this.synchroniser(); else f(); }); addEventListener('online', () => { this.rate = 0; f(); }); addEventListener('offline', () => this.dire({ etat: 'hors-ligne' })); setInterval(f, 6e4); }
}
