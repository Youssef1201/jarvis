import type { Souvenir, TypeSouvenir } from './types';
import { TYPES_SOUVENIR } from './types';
import { type Alea, borne, id, JOUR, mots, norm, parente, reste } from './alea';
/**
 * Episodic Memory. Rappel par parenté de sujet, importance et fraîcheur ; oubli progressif.
 * Les souvenirs épinglés ne s'effacent jamais seuls. Rien n'est gardé qui ressemble à un secret.
 */
const VIE: Record<TypeSouvenir, number> = { fait: 240, projet: 365, ambition: 3650, preference: 720, moment: 90, reference: 200, idee: 240, question: 60, position: 300, habitude: 120 };
const SECRET = /(sk-[a-z]|mot de passe|password|code (secret|pin|bancaire)|carte bancaire|\b(?:\d[ -]?){13,19}\b|\biban\b|num[ée]ro de s[ée]curit[ée] sociale)/i;
/** Un dossier de patient identifiable n'a rien à faire dans la mémoire d'un assistant personnel. */
const PATIENT = /\b(patient|patiente)\b.{0,40}\b(nomm[ée]e?|s.appelle|n[ée]e? le|dossier n)/i;
export const memorisable = (t: string) => t.trim().length >= 6 && !SECRET.test(t) && !PATIENT.test(t);
export class Memoire {
  constructor(private lire: () => Souvenir[], private poser: (s: Souvenir) => void, private oter: (id: string) => void, private r: Alea) {}
  tous() { return this.lire(); } actifs() { return this.lire().filter(s => !s.inactif); }
  /** Ajoute ou renforce : une redite consolide le souvenir existant au lieu de le doubler. */
  noter(x: Partial<Souvenir> & { type: TypeSouvenir; texte: string }, maintenant: number): Souvenir | null {
    const texte = x.texte.trim().replace(/\s+/g, ' ').slice(0, 320); if (!memorisable(texte)) return null; const S = [...new Set([...(x.sujets ?? []).map(s => norm(s)).filter(Boolean), ...(x.sujets?.length ? [] : mots(texte).slice(0, 5))])].slice(0, 6); const M = mots(texte);
    const d = this.lire().find(s => s.type === x.type && (norm(s.texte) === norm(texte) || parente(mots(s.texte), M) > .74)); if (d) { const n = { ...d, texte: d.epingle ? d.texte : texte, vu: maintenant, rappels: d.rappels + 1, importance: borne(d.importance + .08), confiance: borne(Math.max(d.confiance, x.confiance ?? .7) + .05), sujets: [...new Set([...d.sujets, ...S])].slice(0, 8), clos: false, ...(x.raison ? { raison: x.raison } : {}) }; this.poser(n); return n; }
    const s: Souvenir = { id: id('m', maintenant, this.r), type: x.type, texte, sujets: S, cree: maintenant, vu: maintenant, rappels: 0, importance: borne(x.importance ?? .5), valence: borne(x.valence ?? 0, -1, 1), source: x.source ?? 'observe', confiance: borne(x.confiance ?? .7), ...(x.raison ? { raison: x.raison } : {}), ...(x.de ? { de: x.de } : {}) }; this.poser(s); return s;
  }
  force(s: Souvenir, maintenant: number) { if (s.epingle) return 1; return borne(s.importance * (.35 + .65 * reste(maintenant - s.vu, VIE[s.type] * JOUR * (1 + .3 * s.rappels) / 2)) * s.confiance * 1.3); }
  /** Rappel utile à une demande : parenté avec le texte d'abord, force ensuite. */
  rappeler(texte: string, maintenant: number, n = 6): Souvenir[] { const M = mots(texte); return this.actifs().map(s => ({ s, p: parente(M, [...mots(s.texte), ...s.sujets.flatMap(x => mots(x))]) * 1.6 + .35 * this.force(s, maintenant) + (s.type === 'ambition' || s.type === 'projet' ? .08 : 0) })).filter(x => x.p > .3).sort((a, b) => b.p - a.p).slice(0, n).map(x => x.s); }
  toucher(L: Souvenir[], maintenant: number) { for (const s of L) if (maintenant - s.vu > JOUR / 2) this.poser({ ...s, vu: maintenant, rappels: s.rappels + 1 }); }
  /** Oubli : seuls les souvenirs observés, faibles et anciens disparaissent. Ce que la personne a dit reste plus longtemps. */
  oublier(maintenant: number, max = 400) { const L = this.lire(); for (const s of L) if (!s.epingle && this.force(s, maintenant) < (s.source === 'dit' ? .05 : .11) && maintenant - s.vu > 30 * JOUR) this.oter(s.id); const R = this.lire().filter(s => !s.epingle).sort((a, b) => this.force(a, maintenant) - this.force(b, maintenant)); for (const s of R.slice(0, Math.max(0, this.lire().length - max))) this.oter(s.id); }
}
const quand = (d: number, m: number) => { const j = Math.floor((m - d) / JOUR); return j < 1 ? 'aujourd’hui' : j < 2 ? 'hier' : j < 14 ? `il y a ${j} jours` : j < 60 ? `il y a ${Math.round(j / 7)} semaines` : `il y a ${Math.round(j / 30)} mois`; };
export const enLigne = (s: Souvenir, maintenant: number) => `${TYPES_SOUVENIR[s.type]} (${quand(s.cree, maintenant)}${s.source === 'observe' ? ', observé' : s.source === 'assistant' ? ', de toi' : ''}) : ${s.texte}`;
export { quand };
