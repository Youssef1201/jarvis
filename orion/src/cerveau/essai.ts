import { signal } from '@preact/signals';
import { choisirAparte, consigneAparte, type EtatSpark, HEURE, heureDe, type Humeur, type Intention, JOUR, lireAparte, lireSpontane, MECANISMES, profil, profils, type Registre, type Replique, sansMarques, type Souvenir, Spark, type TypeEvenement } from '../../spark';
import { ecartMin, type Frein } from '../../spark/initiative';
import { type Decouverte, faitsDe } from '../../nuage/decouvertes';
import { edition, nouvelId } from '../donnees/depot';
import { esprit } from './esprit';
import { chercherWeb, demander, type ErreurIA } from './ia';
/**
 * Banc d'essai de SPARK. Le même moteur que dans la vie réelle, sur une copie : les situations sont simulées et
 * annoncées comme telles, la mémoire est lue mais jamais modifiée. L'horloge du banc avance de trois heures par essai.
 */
type Ev = { type: TypeEvenement; sujet?: string; valeur?: number; n?: number; ref?: string; faits?: string[] };
interface Banc { sp: Spark; qui: string; etat: EtatSpark | null; t: number; heure: number | null; S: Map<string, Souvenir> }
export interface Situation { id: string; t: string; d: string; poser(b: Banc, T: number): Ev }
const faux = (b: Banc, T: number, age: number, s: Pick<Souvenir, 'type' | 'texte' | 'sujets' | 'valence'>) => { const id = 'essai-' + s.sujets[0]; b.S.set(id, { ...s, id, cree: T - age, vu: T - age, rappels: 0, importance: .8, source: 'dit', confiance: .9 }); };
const absent = (b: Banc, ms: number) => { const e = b.sp.etat; b.etat = { ...e, relation: { ...e.relation, derniere: b.sp.etat.maj - ms, echanges: Math.max(12, e.relation.echanges) } }; b.sp.recharger(); };
export const SITUATIONS: Situation[] = [
  { id: 'repousse', t: 'Tu repousses un rappel pour la troisième fois', d: 'Le même rappel, « réviser le plexus brachial », repoussé trois fois dans la journée.', poser: (b, T) => { for (const n of [1, 2]) b.sp.emettre({ type: 'repousse', sujet: 'réviser le plexus brachial', n, date: T - (3 - n) * 2 * HEURE }); return { type: 'repousse', sujet: 'réviser le plexus brachial', n: 3 }; } },
  { id: 'exploit', t: 'Tu réussis enfin ce que tu ratais', d: 'Trois séries à 40 % sur le cycle de Krebs, puis une à 95 %.', poser: (b, T) => { [.4, .35, .45].forEach((valeur, i) => b.sp.emettre({ type: 'serie', sujet: 'le cycle de Krebs', valeur, date: T - (4 - i) * JOUR })); return { type: 'serie', sujet: 'le cycle de Krebs', valeur: .95 }; } },
  { id: 'cours', t: 'Tu viens de finir un cours', d: 'La leçon sur le potentiel d’action se termine à l’instant.', poser: () => ({ type: 'lecon', sujet: 'le potentiel d’action' }) },
  { id: 'retour', t: 'Tu reviens après six jours', d: 'Aucune nouvelle de toi pendant six jours, puis tu ouvres l’application.', poser: b => { absent(b, 6 * JOUR); return { type: 'ouverture' }; } },
  { id: 'idee', t: 'Tu as laissé une idée en plan', d: 'Un souvenir fictif d’il y a deux jours : un implant rétinien qui se rechargerait à la lumière ambiante.', poser: (b, T) => { faux(b, T, 2 * JOUR, { type: 'idee', texte: 'Imagine un implant rétinien qui se rechargerait avec la lumière ambiante', sujets: ['implant rétinien', 'énergie'], valence: .2 }); absent(b, 2 * JOUR); return { type: 'ouverture' }; } },
  { id: 'contradiction', t: 'Tu te contredis', d: 'Deux souvenirs fictifs : tu détestes les QCM, et tu vises un concours fait uniquement de QCM.', poser: (b, T) => { faux(b, T, 5 * JOUR, { type: 'preference', texte: 'Déteste les QCM du concours', sujets: ['QCM', 'concours'], valence: -.7 }); faux(b, T, 4 * JOUR, { type: 'ambition', texte: 'Veut finir premier aux QCM du concours', sujets: ['concours', 'QCM'], valence: .8 }); absent(b, 1.5 * JOUR); return { type: 'ouverture' }; } },
  { id: 'nuit', t: 'Il est deux heures du matin', d: 'Quatrième nuit d’affilée que tu lui parles entre minuit et cinq heures.', poser: (b, T) => { b.heure = 2; for (let j = 4; j >= 1; j--) { const d = new Date(T - j * JOUR); d.setHours(2, 10, 0, 0); b.sp.emettre({ type: 'message', date: d.getTime() }); } absent(b, 21 * HEURE); return { type: 'ouverture' }; } },
  { id: 'bloc', t: 'Tu es au bloc', d: 'Le mode bloc est actif. Il devrait se taire, toujours.', poser: b => { b.sp.activite = 'bloc'; return { type: 'lecon', sujet: 'le potentiel d’action' }; } },
];
export interface Essai { id: string; qui: string; cas: string; titre: string; etat: 'attente' | 'dit' | 'silence' | 'erreur'; pourquoi: string; registre?: Registre; humeur?: Humeur; intention?: Intention; esprit?: string; chances?: { parle: number; total: number; sujets: [string, number][] }; texte?: string; ton?: string; recu?: string; issue?: boolean; repliques?: Replique[]; article?: Decouverte; peutInsister?: boolean }
export const essais = signal<Essai[]>([]), enEssai = signal(false); let ab: AbortController | null = null; const bancs = new Map<string, Banc>();

function monter(qui: string, etat: EtatSpark | null, S: Iterable<Souvenir>, t: number): Banc {
  const b = { qui, etat, t, heure: null, S: new Map([...S].map(s => [s.id, { ...s }])) } as Banc; b.sp = new Spark({ profil: qui, maintenant: () => Date.now() + b.t, heure: T => b.heure ?? heureDe(T), support: { etat: () => b.etat, enregistrer: e => { b.etat = e; }, souvenirs: () => [...b.S.values()], poser: s => { b.S.set(s.id, s); }, oter: i => { b.S.delete(i); } } }); return b;
}
/** Même personnalité et mêmes souvenirs que l'original, sans ses freins de discrétion : on est venu pour l'entendre. */
export function banc(qui: string): Banc { let b = bancs.get(qui); if (b) return b; const v = esprit(), R = v?.reglages; b = monter(qui, null, R?.memoire === false ? [] : v?.memoire.tous() ?? [], 0); b.sp.regler({ ...(R ? { adresse: R.adresse, appellation: R.appellation, ...(qui === 'orion' ? { traits: R.traits } : {}) } : {}), silencieux: false, actif: true, occupeJusqua: 0, parJour: 40, calme: [0, 0] }); bancs.set(qui, b); return b; }
const copie = (b: Banc) => monter(b.qui, structuredClone(b.etat ?? b.sp.etat), b.S.values(), b.t);
function tirer(b: Banc, s: Situation) { const e = s.poser(b, Date.now() + b.t), f = b.sp.frein(); return { f, i: b.sp.emettre(e) }; }
const POURQUOI: Record<Frein, string> = { inactif: 'sa personnalité est éteinte', silencieux: 'il est en mode silencieux', 'heures calmes': 'c’est une heure calme', occupé: 'tu es occupé', contexte: 'le contexte est critique : aucune initiative, aucun humour', 'plafond du jour': 'il a atteint son nombre d’initiatives du jour', 'trop tôt': 'il vient de parler', 'sans réponse': 'ses dernières phrases sont restées sans réponse' };
/** Le hasard, montré : la même situation tirée quarante fois, sur place et sans appeler Claude. */
export function chances(b: Banc, s: Situation, total = 40) { const M = new Map<string, number>(); let parle = 0; for (let k = 0; k < total; k++) { const { i } = tirer(copie(b), s); if (i) { parle++; M.set(i.sujet, (M.get(i.sujet) ?? 0) + 1); } } return { parle, total, sujets: [...M].sort((x, y) => y[1] - x[1]).slice(0, 5) }; }
export const attenteMin = (qui: string) => { const b = banc(qui); return ecartMin(b.sp.etat, b.sp.traits); };
const maj = (id: string, p: Partial<Essai>) => { essais.value = essais.value.map(e => e.id === id ? { ...e, ...p } : e); };
const ouvrir = (e: Omit<Essai, 'id'>) => { const id = nouvelId('e'); essais.value = [{ ...e, id }, ...essais.value].slice(0, 12); return id; };
export type Dire = (texte: string, ton: string | undefined, qui: string) => void;

export async function essayer(cas: string, qui: string, dire: Dire, insister = false) {
  const s = SITUATIONS.find(x => x.id === cas); if (!s || enEssai.value) return; const b = banc(qui); b.t += 3 * HEURE; b.sp.activite = 'libre'; b.heure = null; b.sp.planifier(); const c = chances(b, s); let x = tirer(b, s); if (insister && !x.i && c.parle) for (let n = 0; n < 60 && !x.i; n++) { const d = copie(b); const y = tirer(d, s); if (y.i) x = y; }
  const g = b.sp.registre(), base = { qui, cas, titre: s.t, registre: g, humeur: b.sp.humeur, chances: c };
  if (!x.i) { const f = x.f && x.f !== 'trop tôt' || !c.parle ? x.f ?? b.sp.frein() : null; ouvrir({ ...base, etat: 'silence', pourquoi: g.nom === 'critique' ? POURQUOI.contexte : f ? POURQUOI[f] : c.parle ? 'le tirage est tombé sur le silence, qui est toujours une option' : 'rien ne méritait d’être dit', peutInsister: c.parle > 0 }); return; }
  await prononcer(b, x.i, base, dire);
}
async function prononcer(b: Banc, i: Intention, base: Pick<Essai, 'qui' | 'cas' | 'titre'> & Partial<Essai>, dire: Dire) {
  const systeme = b.sp.identite(), demande = b.sp.demande(i); const id = ouvrir({ ...base, etat: 'attente', pourquoi: i.pourquoi, intention: i, esprit: i.mecanisme ? MECANISMES[i.mecanisme] : undefined, recu: `${demande}\n\n──────── Identité (fixe) ────────\n${systeme}` }); enEssai.value = true; ab = new AbortController();
  try { const r = lireSpontane(await demander({ systeme, tours: [{ role: 'user', content: demande }], maxJetons: 1200, spontane: true, signal: ab.signal })); if (!r) { b.sp.tue(i); maj(id, { etat: 'silence', pourquoi: 'Claude n’a rien trouvé de naturel à dire, et il en a le droit', peutInsister: true }); return; } b.sp.dite(i, sansMarques(r.dire)); maj(id, { etat: 'dit', texte: sansMarques(r.dire), ton: r.ton }); dire(r.dire, r.ton, b.qui); }
  catch (e) { if ((e as ErreurIA).code === 'annule') essais.value = essais.value.filter(x => x.id !== id); else maj(id, { etat: 'erreur', pourquoi: (e as Error).message }); } finally { enEssai.value = false; ab = null; }
}
/** Une vraie publication, avec son lien : sur claude.ai par la recherche web, ailleurs par Europe PMC. */
export async function essayerDecouverte(qui: string, dire: Dire) {
  if (enEssai.value) return; const b = banc(qui); b.t += 3 * HEURE; b.sp.activite = 'libre'; b.heure = null; const I = Object.keys(profil(qui).interets), sujet = I[Math.floor(Math.random() * I.length)]; const base = { qui, cas: 'decouverte', titre: `Il lit une publication sur : ${sujet}` }; const id = ouvrir({ ...base, etat: 'attente', pourquoi: 'il cherche un article réel et récent' }); enEssai.value = true; ab = new AbortController(); let a: Decouverte | null = null, err = 'Aucun article vérifiable trouvé cette fois. Réessaie : le sujet change.';
  try { a = edition.v === 'claude' ? await chercherWeb(sujet, ab.signal) : (await fetch('/api/decouvertes?q=' + encodeURIComponent(sujet), { headers: { 'x-orion': '1' }, signal: ab.signal }).then(r => r.json()) as { liste: Decouverte[] }).liste[0] ?? null; } catch (e) { err = (e as Error).message; } finally { enEssai.value = false; ab = null; }
  if (!a) { maj(id, { etat: 'erreur', pourquoi: err }); return; } essais.value = essais.value.filter(x => x.id !== id); let i: Intention | null = null; for (let n = 0; n < 60 && !i; n++) i = copie(b).sp.emettre({ type: 'decouverte', sujet, ref: a.ref, faits: faitsDe(a) }); if (!i) { ouvrir({ ...base, etat: 'silence', pourquoi: 'l’article ne lui a rien inspiré', article: a }); return; }
  await prononcer(b, i, { ...base, article: a }, dire);
}
/** Deux assistants se répondent : un seul appel écrit tout l'échange. */
export async function essayerAparte(hote: string) {
  if (enEssai.value) return; const b = banc(hote), T = Date.now() + b.t, S = [...b.S.values()]; if (!S.some(s => ['idee', 'projet', 'question', 'ambition'].includes(s.type))) S.push({ id: 'essai-a', type: 'idee', texte: 'Imagine un implant rétinien qui se rechargerait avec la lumière ambiante', sujets: ['implant rétinien'], cree: T - JOUR, vu: T - JOUR, rappels: 0, importance: .8, valence: .2, source: 'dit', confiance: .9 });
  const x = choisirAparte({ profils: profils(), souvenirs: S, journal: b.sp.etat.journal, dernier: 0, maintenant: T, heure: heureDe(T), r: Math.random, hote }); if (!x) return; const c = consigneAparte(x, b.sp.reglages.appellation); const id = ouvrir({ qui: hote, cas: 'aparte', titre: `${x.a.nom} et ${x.b.nom}, à propos de : ${x.sujet}`, etat: 'attente', pourquoi: x.rapport, recu: `${c.demande}\n\n──────── Consigne ────────\n${c.systeme}` }); enEssai.value = true; ab = new AbortController();
  try { const R = lireAparte(await demander({ systeme: c.systeme, tours: [{ role: 'user', content: c.demande }], maxJetons: 1200, spontane: true, signal: ab.signal }), x); maj(id, R.length > 1 ? { etat: 'dit', repliques: R } : { etat: 'erreur', pourquoi: 'L’échange est revenu incomplet. Réessaie.' }); } catch (e) { if ((e as ErreurIA).code === 'annule') essais.value = essais.value.filter(y => y.id !== id); else maj(id, { etat: 'erreur', pourquoi: (e as Error).message }); } finally { enEssai.value = false; ab = null; }
}
export function juger(e: Essai, bon: boolean) { if (e.issue !== undefined || !e.intention) return; banc(e.qui).sp.accueil(e.intention.id, bon); maj(e.id, { issue: bon }); }
export const interrompre = () => ab?.abort(); export function repartir() { ab?.abort(); bancs.clear(); essais.value = []; }
