import type { ActionProposee, Registre, Risque } from './types';
/**
 * Action Engine. La liberté de parler n'est pas la liberté d'agir.
 * - libre : aucun effet durable (ouvrir un panneau, changer l'ambiance)
 * - annulable : effet local, exécuté puis réversible d'un geste
 * - accord : coûte, notifie, publie ou modifie durablement → demande explicite
 * - interdit : jamais, même demandé par le modèle
 */
export interface DefAction { nom: string; risque: Exclude<Risque, 'interdit'>; aide: string; valider(p: Record<string, unknown>): Record<string, unknown> | null; decrire(p: Record<string, unknown>): string; faire(p: Record<string, unknown>): Promise<(() => void) | void> | (() => void) | void }
export interface Fait { id: string; nom: string; texte: string; date: number; annulable: boolean; annule?: boolean }
export type Verdict = { verdict: 'faire' | 'demander'; def: DefAction; params: Record<string, unknown>; texte: string } | { verdict: 'refuser'; raison: string };
const INTERDIT = /(pay|achet|command|abonn|vir(er|ement)|transf[eé]r|supprim|effac|d[eé]trui|partag|publi|envoy|divulg|mot.?de.?passe|cl[eé].?api|secret|laser|prescri|dose|autoris)/i;
export class Actionneur {
  private defs = new Map<string, DefAction>(); private defaire = new Map<string, () => void>(); journal: Fait[] = []; surFait?: (f: Fait) => void; private n = 0;
  constructor(private maintenant: () => number = Date.now) {}
  enregistrer(d: DefAction) { if (INTERDIT.test(d.nom) && d.risque !== 'accord') throw new Error(`« ${d.nom} » doit exiger un accord.`); this.defs.set(d.nom, d); return this; }
  noms() { return [...this.defs.values()]; }
  /** Une action inconnue, mal formée ou proposée en situation critique n'est jamais exécutée. */
  juger(a: ActionProposee, o: { spontanee: boolean; registre?: Registre }): Verdict { const def = this.defs.get(a?.nom); if (!def) return { verdict: 'refuser', raison: INTERDIT.test(String(a?.nom)) ? 'action interdite' : 'action inconnue' }; const params = def.valider(a.params && typeof a.params === 'object' ? a.params : {}); if (!params) return { verdict: 'refuser', raison: 'paramètres invalides' }; if (o.spontanee && o.registre && (o.registre.nom === 'critique' || o.registre.nom === 'detresse')) return { verdict: 'refuser', raison: 'situation sérieuse' }; return { verdict: def.risque === 'accord' ? 'demander' : 'faire', def, params, texte: def.decrire(params) }; }
  async executer(a: ActionProposee, o: { spontanee: boolean; consenti?: boolean; registre?: Registre }): Promise<Fait | { demande: string } | { refus: string }> { const v = this.juger(a, o); if (v.verdict === 'refuser') return { refus: v.raison }; if (v.verdict === 'demander' && !o.consenti) return { demande: v.texte }; const u = await v.def.faire(v.params); const f: Fait = { id: 'a' + ++this.n, nom: a.nom, texte: v.texte, date: this.maintenant(), annulable: typeof u === 'function' }; if (typeof u === 'function') this.defaire.set(f.id, u); this.journal = [...this.journal, f].slice(-60); this.surFait?.(f); return f; }
  annuler(idf: string) { const u = this.defaire.get(idf), f = this.journal.find(x => x.id === idf); if (!u || !f || f.annule) return false; u(); f.annule = true; this.defaire.delete(idf); return true; }
}
