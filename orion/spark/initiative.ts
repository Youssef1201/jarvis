import type { EtatSpark, Evenement, Forme, Graine, Humeur, Intention, Registre, Reglages, Ton, Traits } from './types';
import { type Alea, attente, borne, HEURE, id, JOUR, mots, parente, tirer } from './alea';
import { GENRES, type Monde, poidsGraine } from './curiosite';
import { heureCalme, tonPermis } from './contexte';
import { chercher, ecart } from './surprise';
/**
 * Initiative Engine. Décide quand rompre le silence, et surtout quand le garder.
 * Hasard sans mémoire (processus de Poisson) : jamais « toutes les cinq minutes ».
 * Une seule échéance est programmée à la fois ; entre deux, le moteur ne consomme rien.
 */
export type Frein = 'inactif' | 'silencieux' | 'heures calmes' | 'occupé' | 'contexte' | 'plafond du jour' | 'trop tôt' | 'sans réponse';
export interface Moment { maintenant: number; heure: number; registre: Registre; enCours?: boolean }
const jourDe = (t: number) => new Date(t).toDateString();
export const aujourdhui = (E: EtatSpark, t: number) => E.traces.filter(x => jourDe(x.date) === jourDe(t));
/** Écart minimal entre deux interventions ; il s'allonge très vite quand elles restent sans réponse. */
export const ecartMin = (E: EtatSpark, t: Traits) => (14 + 26 * (1 - t.spontaneite)) * 6e4 * (1 + E.relation.ignorees ** 2 * 1.5);
export function frein(E: EtatSpark, R: Reglages, t: Traits, m: Moment, evenement = false): Frein | null {
  if (!R.actif) return 'inactif'; if (R.silencieux) return 'silencieux'; if (R.occupeJusqua > m.maintenant || m.enCours) return 'occupé'; if (heureCalme(m.heure, R.calme) && !evenement) return 'heures calmes'; if (m.registre.initiative <= .16) return 'contexte';
  const A = aujourdhui(E, m.maintenant); if (A.length >= R.parJour) return 'plafond du jour'; const d = E.traces.at(-1); if (d && m.maintenant - d.date < ecartMin(E, t) * (evenement ? .35 : 1)) return 'trop tôt'; const L = E.traces.slice(-3); if (L.length === 3 && L.every(x => x.issue === 'ignoree') && m.maintenant - L[2].date < 20 * HEURE && E.relation.derniere < L[2].date) return 'sans réponse'; return null;
}
/** Interventions attendues par heure : tempérament, réceptivité apprise, humeur, et envie réelle de dire quelque chose. */
export function taux(E: EtatSpark, R: Reglages, t: Traits, h: Humeur, m: Moment, envie: number): number { return R.parJour / 12 * (.35 + .9 * t.initiative) * (.25 + 1.2 * E.relation.heures[m.heure]) * (.3 + 1.1 * E.relation.accueil) * (.35 + .9 * envie) * (.6 + .7 * h.entrain) * m.registre.initiative; }
export function programmer(E: EtatSpark, R: Reglages, t: Traits, h: Humeur, m: Moment, envie: number, r: Alea): number { const d = E.traces.at(-1), tot = Math.max(m.maintenant + 3 * 6e4, d ? d.date + ecartMin(E, t) : 0); return Math.round(Math.min(m.maintenant + 9 * HEURE, tot + attente(taux(E, R, t, h, m, envie), r))); }
/** Probabilité de réagir tout de suite à ce qui vient de se produire. */
export function saillance(e: Evenement, E: EtatSpark): number { switch (e.type) { case 'repousse': return (e.n ?? 1) >= 3 ? borne(.3 + .12 * (e.n ?? 1)) : 0; case 'serie': return borne(.12 + .8 * ecart(e, E.journal)); case 'maitrise': return .45; case 'decouverte': return .7; case 'examen': return .6; case 'ouverture': { const a = E.relation.derniere ? e.date - E.relation.derniere : 0; return a > 3 * JOUR ? .9 : a > 10 * HEURE ? .55 : a > 2 * HEURE ? .2 : 0; } case 'import': return .3; case 'lecon': return .35; case 'objectif': return .25; default: return 0; } }
const TON: Record<string, Ton[]> = { suite: ['complice', 'curieux'], pourquoi: ['curieux', 'intrigue'], motif: ['ironique', 'intrigue'], tension: ['exigeant', 'ironique', 'intrigue'], pont: ['enthousiaste', 'intrigue'], derive: ['curieux', 'enthousiaste'], decouverte: ['enthousiaste', 'intrigue'], interet: ['curieux', 'amuse'], hypothese: ['intrigue', 'exigeant', 'curieux'], oubli: ['complice', 'pose'] };
const FORME: Record<string, Forme> = { suite: 'question', pourquoi: 'question', motif: 'observation', tension: 'debat', pont: 'observation', derive: 'question', decouverte: 'decouverte', interet: 'question', hypothese: 'debat', oubli: 'rappel' };
/** Toutes les choses que l'assistant pourrait dire maintenant, avec leur attrait. */
export function candidats(m: Monde, t: Traits, h: Humeur, g: Registre, e?: Evenement): Intention[] {
  const T = m.maintenant, E = m.etat, o: Intention[] = []; const ajouter = (x: Omit<Intention, 'id' | 'date'>) => o.push({ ...x, id: id('i', T, m.r), date: T });
  for (const s of E.graines as Graine[]) { const G = GENRES[s.genre]; const p = poidsGraine(s, m) * (.35 + .8 * t[G.trait]) * (.5 + .7 * h.curiosite) * (e && e.sujet && s.sujet === e.sujet ? 1.7 : 1); if (p < .06) continue; const tons = TON[s.genre]; ajouter({ forme: FORME[s.genre], sujet: s.sujet, matiere: [...s.matiere, ...(s.angle ? [s.angle] : [])], graine: s.id, genre: s.genre, ton: tonPermis(g, tons[Math.floor(m.r() * tons.length)]), trait: G.trait, refs: s.refs, pourquoi: G.but, score: p }); }
  const vues = new Set(E.traces.slice(-40).map(x => x.graine)); for (const s of chercher(E, m.souvenirs, T)) { const k = s.refs.join('+'); if (vues.has(k)) continue; ajouter({ forme: s.action ? 'proposition' : 'surprise', sujet: s.sujet, matiere: s.matiere, graine: k, ton: tonPermis(g, s.action ? 'complice' : 'enthousiaste'), trait: 'spontaneite', refs: s.refs, action: s.action, pourquoi: s.action ? 'lui offrir quelque chose que tu as déjà préparé' : 'réagir à un fait qui sort de l’ordinaire, sans féliciter mécaniquement', score: s.force * (.4 + .7 * t.spontaneite) * (e ? 1.3 : 1) }); }
  const c = E.interrompu; if (c && T - c.date > 5 * 6e4 && T - c.date < 2 * JOUR && c.reste.length > 40) ajouter({ forme: 'reprise', sujet: c.sujet, matiere: [`tu parlais de « ${c.sujet} » et tu as été coupé`, `ce qu’il restait à dire commençait par : ${c.reste.slice(0, 160)}`], graine: 'coupe:' + c.date, ton: tonPermis(g, 'complice'), trait: 'initiative', refs: ['coupe'], pourquoi: 'proposer de reprendre là où tu en étais, sans insister', score: .4 });
  // Réaction à chaud : on parle de ce qui vient d'arriver, ou on se tait.
  if (e && e.type !== 'ouverture') { const k = mots(e.sujet ?? ''); return o.filter(x => x.genre === 'decouverte' ? e.type === 'decouverte' : e.type !== 'decouverte' && (parente(mots(x.sujet), k) > .3 || x.sujet === e.sujet || (e.type === 'maitrise' && x.forme === 'surprise'))); }
  return o;
}
/** Choix : tirage pondéré, avec le silence comme option à part entière. */
export function choisir(L: Intention[], t: Traits, r: Alea, silence = .3): Intention | null { if (!L.length) return null; const b = 1.4 + 2.2 * (1 - t.spontaneite); return tirer<Intention | null>([...L.map(v => ({ v, p: Math.pow(v.score, b) })), { v: null, p: Math.pow(silence * (1.2 - .7 * t.initiative), b) }], r); }
