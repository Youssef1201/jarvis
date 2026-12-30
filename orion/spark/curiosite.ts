import type { EtatSpark, Evenement, Genre, Graine, Profil, Souvenir, Trait } from './types';
import { type Alea, borne, HEURE, heureDe, JOUR, jourDe, mots, norm, parente } from './alea';
import { enLigne, quand } from './memoire';
/**
 * Curiosity Engine. Fabrique des interrogations à partir de ce qui a réellement eu lieu :
 * trous, contradictions, répétitions, ponts entre deux sujets, projets sans nouvelles.
 * Une graine dit SUR QUOI s'interroger et pourquoi, jamais avec quels mots.
 */
export const GENRES: Record<Genre, { but: string; trait: Trait; poids: number }> = {
  suite: { but: 'prendre des nouvelles d’un projet ou d’une ambition, en montrant que tu t’en souviens', trait: 'curiosite', poids: 1 },
  pourquoi: { but: 'comprendre la raison profonde derrière quelque chose qu’il t’a dit sans l’expliquer', trait: 'curiosite', poids: .95 },
  motif: { but: 'faire remarquer une répétition que tu as observée et t’interroger sur ce qu’elle signifie', trait: 'sarcasme', poids: 1 },
  tension: { but: 'relever un écart entre ce qu’il dit et ce qui se passe, ou un désaccord de fond, et en débattre avec des arguments', trait: 'sarcasme', poids: .9 },
  pont: { but: 'chercher un lien réel et inattendu entre deux sujets qui n’ont rien à voir ; si le lien est spéculatif, le dire', trait: 'excentricite', poids: .85 },
  derive: { but: 'pousser ce qu’il vient d’étudier au-delà du programme : un cas limite, une conséquence étrange, une question que la science n’a pas réglée', trait: 'curiosite', poids: .9 },
  decouverte: { but: 'raconter en une ou deux phrases la publication citée, sans dépasser ce qu’elle affirme, et demander son avis', trait: 'curiosite', poids: 1 },
  interet: { but: 'partager une question personnelle née de tes propres centres d’intérêt simulés, et la rattacher à lui', trait: 'excentricite', poids: .7 },
  hypothese: { but: 'reprendre une idée ou une question qu’il a laissée ouverte, l’attaquer honnêtement puis proposer le test qui trancherait', trait: 'curiosite', poids: 1 },
  oubli: { but: 'ressortir une idée oubliée qui mérite mieux', trait: 'initiative', poids: .8 },
};
/** Mots d'un souvenir, calculés une seule fois : les comparaisons deux à deux restent légères. */
const MEMO = new WeakMap<Souvenir, string[]>(); export const motsDe = (s: Souvenir) => { let m = MEMO.get(s); if (!m) MEMO.set(s, m = [...new Set([...mots(s.texte), ...s.sujets.flatMap(x => mots(x))])]); return m; };
const cle = (g: Genre, ...x: string[]) => { let h = 5381; for (const c of g + '|' + x.sort().join('|')) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return g + '-' + h.toString(36); };
const monter = (dt: number, d: number) => 1 - Math.exp(-Math.max(0, dt) / d);
export interface Monde { maintenant: number; heure: number; souvenirs: Souvenir[]; etat: EtatSpark; profil: Profil; r: Alea }
export function engendrer(m: Monde): Graine[] {
  const { maintenant: T, etat: E } = m, S = m.souvenirs.filter(s => !s.inactif), J = E.journal, G: Graine[] = []; const g = (genre: Genre, sujet: string, matiere: string[], refs: string[], intensite: number, angle?: string) => { G.push({ id: cle(genre, sujet, ...refs), genre, sujet: sujet.slice(0, 120), matiere: matiere.slice(0, 4), refs, intensite: borne(intensite), nee: T, essais: 0, ...(angle ? { angle } : {}) }); }; const suj = (s: Souvenir) => s.sujets[0] ?? s.texte.slice(0, 60);
  for (const s of S) {
    const age = T - s.vu; if ((s.type === 'projet' || s.type === 'ambition') && !s.clos && age > 1.2 * JOUR) g('suite', suj(s), [enLigne(s, T), `aucune nouvelle ${quand(s.vu, T) === 'hier' ? 'depuis hier' : quand(s.vu, T)}`], [s.id], (.45 + .5 * s.importance) * monter(age, 3 * JOUR));
    if (['ambition', 'projet', 'preference', 'idee'].includes(s.type) && !s.raison && s.source === 'dit' && T - s.cree > 3 * HEURE) g('pourquoi', suj(s), [enLigne(s, T), 'il ne t’a jamais dit pourquoi'], [s.id], .4 + .5 * s.importance);
    if (s.type === 'idee' && !s.clos) { if (age > 9 * JOUR) g('oubli', suj(s), [enLigne(s, T)], [s.id], .35 + .4 * s.importance); g('hypothese', suj(s), [enLigne(s, T)], [s.id], (.4 + .45 * s.importance) * monter(age, .8 * JOUR)); }
    if (s.type === 'question' && !s.clos && age > .5 * JOUR) g('hypothese', suj(s), [enLigne(s, T)], [s.id], .5 + .3 * s.importance);
  }
  // Répétitions observées
  const rec = (d: number) => J.filter(e => T - e.date < d); const rep = rec(16 * HEURE).filter(e => e.type === 'repousse'), nr = Math.max(0, rep.length, ...rep.map(e => e.n ?? 0)); if (nr >= 3) g('motif', rep[rep.length - 1].sujet ?? 'le rappel', [`${rep[rep.length - 1].sujet ?? 'le même rappel'} repoussé ${nr} fois depuis ${heureDe(rep[0].date)} h`], ['repousse' + jourDe(T)], .5 + .08 * nr);
  const nuits = new Set(rec(10 * JOUR).filter(e => e.type === 'message' && heureDe(e.date) < 5).map(e => jourDe(e.date))); if (nuits.size >= 3) g('motif', 'travailler la nuit', [`il t’a parlé entre minuit et 5 h ${nuits.size} nuits sur les dix dernières`], ['nuits'], .55 + .05 * nuits.size);
  const parSujet = new Map<string, Evenement[]>(); for (const e of rec(14 * JOUR)) if (e.sujet && (e.type === 'message' || e.type === 'serie')) parSujet.set(norm(e.sujet), [...(parSujet.get(norm(e.sujet)) ?? []), e]);
  for (const [, L] of parSujet) { const s = L[0].sujet!, q = L.filter(e => e.type === 'message').length, ra = L.filter(e => e.type === 'serie' && (e.valeur ?? 1) < .5).length, der = L.filter(e => e.type === 'serie').at(-1); if (q >= 3) g('motif', s, [`${q} questions sur « ${s} » en deux semaines`], ['q:' + norm(s)], .4 + .07 * q); if (ra >= 2 && (der?.valeur ?? 1) < .7) g('motif', s, [`${ra} séries sous la moyenne sur « ${s} »`], ['e:' + norm(s)], .5 + .1 * ra, 'cherche ce qui bloque exactement, au lieu de proposer de refaire la même série'); }
  // Écarts entre l'intention et les actes
  const travail = rec(4 * JOUR).filter(e => ['lecon', 'serie', 'carte'].includes(e.type)).length, amb = S.filter(s => s.type === 'ambition').sort((a, b) => b.importance - a.importance)[0], premier = J[0]?.date ?? T; if (amb && !travail && T - premier > 4 * JOUR) g('tension', suj(amb), [enLigne(amb, T), 'aucun travail enregistré dans Orion depuis quatre jours (il a pu travailler ailleurs)'], [amb.id, 'inactif'], .75, 'ne présume pas : il a peut-être travaillé sans toi');
  const C = S.filter(s => s.type === 'position' || Math.abs(s.valence) > .25).slice(-60); for (const a of C) for (const b of S) { if (a === b || !(a.valence * b.valence < -.08 || a.type === 'position' && b.type !== 'position')) continue; const p = parente(motsDe(a), motsDe(b)); if (p > .34) g('tension', suj(a), [enLigne(a, T), enLigne(b, T)], [a.id, b.id], .45 + .35 * p, a.type === 'position' || b.type === 'position' ? 'tu as déjà pris position : défends-la ou change d’avis, mais dis pourquoi' : undefined); }
  // Pont entre deux sujets éloignés mais vivants
  const V = S.filter(s => s.importance > .45 && ['projet', 'ambition', 'idee', 'question', 'fait', 'position'].includes(s.type)); const etudes = [...new Set(rec(5 * JOUR).filter(e => ['lecon', 'serie', 'maitrise'].includes(e.type) && e.sujet).map(e => e.sujet!))]; if (V.length && etudes.length) for (let n = 0; n < 3; n++) { const a = V[Math.floor(m.r() * V.length)], b = etudes[Math.floor(m.r() * etudes.length)]; if (parente(motsDe(a), mots(b)) < .2) g('pont', `${suj(a)} et ${b}`, [enLigne(a, T), `il vient d’étudier : ${b}`], [a.id, 'e:' + norm(b)], .4 + .35 * a.importance); }
  const L = rec(8 * HEURE).filter(e => (e.type === 'lecon' || e.type === 'maitrise' || e.type === 'serie' && (e.valeur ?? 0) >= .7) && e.sujet).at(-1); if (L) g('derive', L.sujet!, [`${L.type === 'lecon' ? 'cours terminé' : L.type === 'maitrise' ? 'notion acquise' : 'série réussie'} : ${L.sujet}, ${quand(L.date, T)}`], ['d:' + norm(L.sujet!) + jourDe(L.date)], .62);
  for (const d of rec(4 * JOUR).filter(e => e.type === 'decouverte')) g('decouverte', d.sujet ?? 'une publication', d.faits ?? [], [d.ref ?? d.sujet ?? ''], .8);
  const I = Object.entries(E.relation.interets).concat(Object.entries(m.profil.interets)).sort((a, b) => b[1] - a[1]).slice(0, 8); if (I.length) { const [k, v] = I[Math.floor(m.r() * I.length)]; const mk = mots(k), lien = S.map(s => ({ s, p: parente(motsDe(s), mk) })).filter(x => x.p > .12).sort((a, b) => b.p - a.p)[0]?.s; g('interet', k, [`sujet qui t’occupe en ce moment : ${k}`, ...(lien ? [enLigne(lien, T)] : [])], ['i:' + k], .3 + .35 * v); }
  return G;
}
/** Fusionne les graines fraîches avec celles qui attendaient ; les usées et les vieilles disparaissent. */
export function cultiver(avant: Graine[], neuves: Graine[], maintenant: number, closes: Record<string, number> = {}): Graine[] { const libre = (g: Graine) => !(closes[g.id] > maintenant); neuves = neuves.filter(libre); const M = new Map(avant.filter(g => libre(g) && maintenant - g.nee < 21 * JOUR).map(g => [g.id, g])); for (const g of neuves) { const a = M.get(g.id); M.set(g.id, a ? { ...g, nee: a.nee, essais: a.essais, dernier: a.dernier } : g); } return [...M.values()].sort((a, b) => b.intensite - a.intensite).slice(0, 40); }
/** Combien de jours un sujet se repose après avoir été abordé (et bien accueilli). */
export const REPOS: Record<Genre, number> = { suite: 4, pourquoi: 400, motif: 6, tension: 12, pont: 60, derive: 30, decouverte: 400, interet: 5, hypothese: 8, oubli: 40 };
/** Une graine soumise par le modèle dans sa ligne « interieur » : gardée seulement si elle s'appuie sur un sujet. */
export function depuisModele(x: any, maintenant: number): Graine | null { const genre = (Object.keys(GENRES) as Genre[]).find(g => g === x?.genre) ?? 'hypothese'; const sujet = typeof x?.sujet === 'string' ? x.sujet.trim().slice(0, 120) : ''; if (sujet.length < 4) return null; const pq = typeof x.pourquoi === 'string' ? x.pourquoi.trim().slice(0, 240) : ''; return { id: cle(genre, norm(sujet)), genre, sujet, matiere: pq ? [`tu t’étais demandé : ${pq}`] : [], refs: ['ia'], intensite: borne(typeof x.force === 'number' ? x.force : .6, .2, .9), nee: maintenant, essais: 0 }; }
const MM = new Map<string, string[]>(); const memo = (t: string) => { let x = MM.get(t); if (!x) { if (MM.size > 400) MM.clear(); MM.set(t, x = mots(t)); } return x; };
export function poidsGraine(g: Graine, m: Monde): number {
  const E = m.etat, d = m.maintenant - (g.dernier ?? 0); const ms = memo(g.sujet), deja = E.traces.slice(-14).reduce((a, t) => a + (m.maintenant - t.date < 7 * JOUR ? parente(memo(t.sujet), ms) + (t.genre === g.genre ? .22 : 0) : 0), 0); const aff = Math.max(0, ...Object.entries({ ...m.profil.interets, ...E.relation.interets }).map(([k, v]) => v * parente(memo(k), [...ms, ...memo(g.matiere.join(' '))])));
  return g.intensite * GENRES[g.genre].poids * (E.relation.genres[g.genre] ?? 1) * (1 + .6 * aff) * (g.dernier ? borne(d / (3 * JOUR)) : 1) / (1 + g.essais) / (1 + 2.2 * deja);
}
