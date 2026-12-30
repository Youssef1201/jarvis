import { signal } from '@preact/signals';
import { type ActionProposee, Actionneur, choisirAparte, consigneAparte, type EtatSpark, type Fait, fusionner, HEURE, type Intention, type Jeu, lireAparte, lireSpontane, profil, profils, diriger, type Reglages, type Replique, sansMarques, type Souvenir, Spark, type TypeEvenement } from '../../spark';
import { type Decouverte, faitsDe } from '../../nuage/decouvertes';
import { depot, edition, nouvelId, type Doc } from '../donnees/depot';
import { creerCarte } from '../donnees/maitrise';
import { surFait } from '../noyau/faits';
import { accordDonne, demander, ErreurIA, etatIA } from './ia';
/**
 * Branche SPARK sur l'application : état et souvenirs dans le dépôt, événements réels des écrans,
 * actions exécutables, prises de parole. Une seule minuterie, éteinte dès que la page est cachée.
 * Aucune réplique n'est écrite ici : sans modèle de langage, Orion ne prend pas la parole.
 */
export const ID_ETAT = 'etat-orion';
export interface Rappel extends Doc { texte: string; quand: number; etat: 'attente' | 'envoye' | 'fait'; n?: number }
export interface Page extends Doc { date: number; genre: 'aparte' | 'decouverte'; sujet: string; repliques?: Replique[]; article?: Decouverte; lu?: boolean }
export interface Prise { i: Intention; texte: string; ton: string }
export interface Offre { a: ActionProposee; texte: string; oui: string; spontanee: boolean }
export const revEsprit = signal(0), prise = signal<Prise | null>(null), offre = signal<Offre | null>(null), faite = signal<Fait | null>(null), rappelDu = signal<Rappel | null>(null), retenu = signal<Souvenir[]>([]), pense = signal(false), bloc = signal(false), nouvellePage = signal<string | null>(null);
interface Hote { occupe(): boolean; activite(): NonNullable<Spark['activite']>; jouer(texte: string, ton: string): void; noter(texte: string): void; panneau(p: string): void; interroger(sujet: string): void; demander(q: string): void; vitesse(v?: number): number; dire(t: string): void }
let sp: Spark | null = null, h: Hote, courant: EtatSpark | null = null, sale = 0, minuterie = 0, minRappel = 0, abandon: AbortController | null = null;
export const esprit = () => sp; const ici = () => document.visibilityState === 'visible';

// ───────── État : gardé en mémoire vive, écrit au plus une fois par seconde
const poserEtat = () => { clearTimeout(sale); sale = 0; if (courant) depot.ecrire('spark', { ...courant, id: ID_ETAT }); };
const support = { etat: () => courant ?? depot.lire<EtatSpark & Doc>('spark', ID_ETAT), enregistrer: (e: EtatSpark) => { courant = e; if (!sale) sale = window.setTimeout(poserEtat, 900); revEsprit.value++; }, souvenirs: () => depot.tous<Souvenir & Doc>('souvenirs') as Souvenir[], poser: (s: Souvenir) => { depot.ecrire('souvenirs', s as Souvenir & Doc); }, oter: (id: string) => { depot.supprimer('souvenirs', id); } };

// ───────── Actions que l'esprit peut accomplir ; tout ce qui modifie se défait d'un geste
const T = (x: unknown, n = 200) => typeof x === 'string' && x.trim().length > 1 ? x.trim().slice(0, n) : null;
const PANS: Record<string, string> = { matieres: 'les matières', explorer: 'l’atlas', cours: 'les cours', annales: 'les annales', reviser: 'les révisions', progression: 'la progression', esprit: 'l’esprit d’Orion' };
export const quandRappel = (p: Record<string, unknown>, m = Date.now()) => { const d = +(p.dans as number); if (d >= 1 && d <= 60 * 24 * 60) return m + d * 6e4; const l = T(p.le, 40); if (!l || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(l)) return null; const t = new Date(l.slice(0, 16)).getTime(); return t > m && t < m + 400 * 864e5 ? t : null; };
const heure = (t: number) => { const d = new Date(t), j = new Date(); const hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === j.toDateString() ? `à ${hm}` : `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${hm}`; };
export function actions() {
  const A = new Actionneur(); const cree = (c: 'rappels' | 'objectifs' | 'souvenirs', d: Doc) => { depot.ecrire(c, d); return () => depot.supprimer(c, d.id); };
  A.enregistrer({ nom: 'ouvrir', risque: 'libre', aide: `{"panneau":"${Object.keys(PANS).join('|')}"}`, valider: p => typeof p.panneau === 'string' && Object.hasOwn(PANS, p.panneau) ? { panneau: p.panneau } : null, decrire: p => `Ouvrir ${PANS[String(p.panneau)]}`, faire: p => { h.panneau(String(p.panneau)); } })
    .enregistrer({ nom: 'interroger', risque: 'libre', aide: '{"sujet":"notion"} prépare une interrogation', valider: p => { const sujet = T(p.sujet, 90); return sujet ? { sujet } : null; }, decrire: p => `S’interroger sur : ${p.sujet}`, faire: p => { h.interroger(String(p.sujet)); } })
    .enregistrer({ nom: 'lecon', risque: 'libre', aide: '{"sujet":"notion"} propose un cours complet illustré', valider: p => { const sujet = T(p.sujet, 90); return sujet ? { sujet } : null; }, decrire: p => `Lancer le cours : ${p.sujet}`, faire: p => { h.demander(`Fais-moi un cours complet sur : ${p.sujet}`); } })
    .enregistrer({ nom: 'rappel', risque: 'annulable', aide: '{"texte":"...","dans":minutes} ou {"texte":"...","le":"AAAA-MM-JJTHH:MM"}', valider: p => { const texte = T(p.texte, 160), q = quandRappel(p); return texte && q ? { texte, quand: q } : null; }, decrire: p => `Rappel ${heure(+(p.quand as number))} : ${p.texte}`, faire: p => { const u = cree('rappels', { id: nouvelId('r'), texte: String(p.texte), quand: +(p.quand as number), etat: 'attente' }); armerRappels(); return u; } })
    .enregistrer({ nom: 'carte', risque: 'annulable', aide: '{"question":"...","reponse":"...","notion":"..."} ajoute une carte de révision', valider: p => { const q = T(p.question, 300), r = T(p.reponse, 600), notion = T(p.notion, 90); return q && r && notion ? { q, r, notion } : null; }, decrire: p => `Carte ajoutée : ${p.q}`, faire: p => { const c = creerCarte({ q: String(p.q), r: String(p.r), notion: String(p.notion), origine: 'ia' }); return () => depot.supprimer('cartes', c.id); } })
    .enregistrer({ nom: 'objectif', risque: 'annulable', aide: '{"titre":"...","echeance":"AAAA-MM-JJ ou null"}', valider: p => { const titre = T(p.titre, 140); return titre ? { titre, echeance: typeof p.echeance === 'string' && /^\d{4}-\d\d-\d\d$/.test(p.echeance) ? p.echeance : null } : null; }, decrire: p => `Objectif ajouté : ${p.titre}`, faire: p => cree('objectifs', { id: nouvelId('o'), titre: String(p.titre), echeance: p.echeance as string | null, fait: false, date: Date.now() }) })
    .enregistrer({ nom: 'debit', risque: 'annulable', aide: '{"vitesse":0.7 à 1.5} règle ta vitesse de parole', valider: p => { const v = +(p.vitesse as number); return v >= .6 && v <= 1.6 ? { v } : null; }, decrire: p => `Vitesse de parole : ${(+(p.v as number)).toLocaleString('fr-FR')}×`, faire: p => { const a = h.vitesse(); h.vitesse(+(p.v as number)); return () => { h.vitesse(a); }; } })
    .enregistrer({ nom: 'discretion', risque: 'annulable', aide: '{"minutes":n} ne plus prendre la parole de toi-même pendant n minutes', valider: p => { const m = +(p.minutes as number); return m >= 5 && m <= 1440 ? { m: Math.round(m) } : null; }, decrire: p => `Silence pendant ${p.m} min`, faire: p => { const a = sp!.reglages.occupeJusqua; sp!.regler({ occupeJusqua: Date.now() + +(p.m as number) * 6e4 }); return () => sp!.regler({ occupeJusqua: a }); } });
  A.surFait = f => { if (f.annulable) { faite.value = f; setTimeout(() => { if (faite.value === f) faite.value = null; }, 12000); } revEsprit.value++; }; return A;
}
const NAV = new Set(['ouvrir', 'interroger', 'lecon']);
/** Naviguer ou engager l'attention se propose ; ce qui se défait se fait ; le reste est refusé. */
export async function traiter(a: ActionProposee, spontanee: boolean) { if (!sp) return; const v = sp.actions.juger(a, { spontanee, registre: sp.dernierRegistre ?? undefined }); if (v.verdict === 'refuser') return; if (v.verdict === 'demander' || NAV.has(a.nom) || spontanee) { offre.value = { a, texte: v.texte, oui: v.verdict === 'demander' ? 'Autoriser' : v.texte, spontanee }; return; } await sp.proposerAction(a, spontanee); }
export async function accepter() { const o = offre.value; if (!o || !sp) return; offre.value = null; if (prise.value) repondu(true); await sp.proposerAction(o.a, false, true); }
export const annuler = (id: string) => { const ok = sp?.actions.annuler(id); if (faite.value?.id === id) faite.value = null; revEsprit.value++; if (!ok) h.dire('Cette action ne peut plus être annulée.'); };

// ───────── Conversation
export interface Tour { situation: string; identite: string }
/** L'utilisateur parle : SPARK lit la situation ici même, sans appel, et prépare le contexte du modèle. */
export function entendre(q: string, o: { historique?: { q: string; r: string }[]; oral?: boolean } = {}): Tour | null { if (!sp) return null; abandon?.abort(); offre.value = null; situer(); const r = sp.entendre(q, o); prise.value = null; programmer(); return { situation: r.situation, identite: sp.identite() }; }
export const interieur = (x: unknown) => { if (!sp) return; const S = sp.retenir(x); if (S.length) { retenu.value = S; setTimeout(() => { if (retenu.value === S) retenu.value = []; }, 9000); } };
export const coupe = (sujet: string, reste: string) => { if (sp && reste.length > 20) sp.coupe(sujet, reste); }; export const repris = () => sp?.repris();
/** Le geste vaut réponse : « Répondre » encourage ce genre d'initiative, « Plus tard » l'espace. */
export function repondu(bon: boolean) { const p = prise.value; if (!p || !sp) return; prise.value = null; offre.value = null; sp.accueil(p.i.id, bon); if (!bon) sp.regler({ occupeJusqua: Date.now() + 1.5 * HEURE }); programmer(); }

// ───────── Prendre la parole
async function parler(i: Intention, voulu = false) {
  if (!sp || pense.value) return; if (!etatIA.value.dispo || h.occupe() || !ici()) { sp.tue(i); return programmer(); } pense.value = true; const ab = abandon = new AbortController(); let x: ReturnType<typeof lireSpontane> = null;
  try { x = lireSpontane(await demander({ systeme: sp.identite(), tours: [{ role: 'user', content: sp.demande(i) }], maxJetons: 1200, spontane: true, signal: ab.signal })); } catch (e) { if ((e as ErreurIA).code === 'plafond') sp.regler({ occupeJusqua: Date.now() + 12 * HEURE }); if (voulu && !ab.signal.aborted) h.dire((e as Error).message); sp.tue(i); return programmer(); } finally { pense.value = false; }
  if (!x || ab.signal.aborted || h.occupe() || !ici()) { if (voulu && !x) h.dire('Il n’a rien trouvé de naturel à dire. Redemande-lui.'); sp.tue(i); return programmer(); } const t = sansMarques(x.dire); sp.dite(i, t); montrer({ i, texte: x.dire, ton: x.ton }); h.noter(t); programmer();
}
function montrer(p: Prise) { prise.value = p; h.jouer(p.texte, p.ton); if (p.i.action) void traiter(p.i.action, true); }
/** Sur claude.ai, la première rencontre attend un geste : c'est lui qui déclenche la demande d'accord. */
export const aRencontrer = () => !!sp && etatIA.value.dispo && !accordDonne() && !sp.etat.relation.echanges && !sp.etat.traces.length;
export async function faireConnaissance() { const i = sp?.rencontre(['il vient de t’ouvrir pour la première fois et t’a demandé de commencer']) ?? sp?.impulsion(); if (i) await parler(i, true); }
/** On lui demande à quoi il pense : même moteur, sans attendre l'échéance. */
export async function provoquer() { if (!sp || pense.value) return; if (innerWidth < 900) h.panneau(''); const i = sp.impulsion(); if (i) await parler(i, true); else h.dire('Rien ne lui vient pour l’instant.'); }
/** L'unique minuterie. Page cachée : elle s'éteint, et c'est le serveur en ligne qui veille, s'il existe. */
export function programmer() { clearTimeout(minuterie); if (!sp || !ici() || !sp.reglages.actif) return; const n = sp.planifier(); minuterie = window.setTimeout(echoir, Math.max(2e4, n - Date.now())); }
async function echoir() {
  if (!sp || !ici()) return; situer(); if (h.occupe() || !etatIA.value.dispo || !accordDonne() || sp.frein()) return programmer(); const d = await decouvrir(); const i = d ?? sp.echeance(); if (i) return parler(i); await bavarder(); programmer();
}
/** Une publication réelle, au plus une fois toutes les vingt heures, choisie dans ses centres d'intérêt. */
async function decouvrir(force?: string): Promise<Intention | null> { if (!sp || edition.v !== 'nuage' && edition.v !== 'local') return null; const J = sp.etat.journal.filter(e => e.type === 'decouverte'), der = J.at(-1); if (!force && (der && Date.now() - der.date < 20 * HEURE || Math.random() > .4)) return null; const I = Object.entries(sp.etat.relation.interets).sort((a, b) => b[1] - a[1]).slice(0, 5), k = force ?? I[Math.floor(Math.random() * I.length)]?.[0]; if (!k) return null; const r = await fetch('/api/decouvertes?q=' + encodeURIComponent(k), { headers: { 'x-orion': '1' } }).then(r => r.ok ? r.json() : null, () => null) as { liste: Decouverte[] } | null; const vus = new Set(J.map(e => e.ref)), d = r?.liste.find(x => !vus.has(x.ref)); if (!d) return null; depot.ecrire('carnet', { id: 'd-' + d.ref, date: Date.now(), genre: 'decouverte', sujet: k, article: d } as Page); return sp.emettre({ type: 'decouverte', sujet: k, ref: d.ref, faits: faitsDe(d) }); }
/** Deux assistants se parlent : un seul appel écrit tout l'échange, qui attend dans le carnet. */
async function bavarder() { if (!sp || !sp.reglages.bavardages || Math.random() > .5) return; const L = depot.tous<Page>('carnet').filter(p => p.genre === 'aparte').sort((a, b) => a.date - b.date); const x = choisirAparte({ profils: profils(), souvenirs: sp.reglages.memoire ? support.souvenirs() : [], journal: sp.etat.journal, dernier: L.at(-1)?.date ?? 0, maintenant: Date.now(), heure: new Date().getHours(), r: Math.random, hote: 'orion' }); if (!x) return; const c = consigneAparte(x, sp.reglages.appellation); const ab = abandon = new AbortController(); const R = lireAparte(await demander({ systeme: c.systeme, tours: [{ role: 'user', content: c.demande }], maxJetons: 1200, spontane: true, signal: ab.signal }).catch(() => ''), x); if (R.length < 3) return; const p: Page = { id: nouvelId('a'), date: Date.now(), genre: 'aparte', sujet: x.sujet, repliques: R }; depot.ecrire('carnet', p); for (const v of L.slice(0, -40)) depot.supprimer('carnet', v.id); nouvellePage.value = p.id; }
export const segments = (texte: string, ton?: string, qui?: string, jeu?: Jeu) => qui && qui !== 'orion' ? diriger(texte, { profil: profil(qui), jeu, r: Math.random }) : sp ? sp.voix(texte, ton, jeu) : diriger(texte, { profil: profil('orion'), jeu, r: Math.random });

// ───────── Rappels
export function armerRappels() { clearTimeout(minRappel); if (!ici()) return; const L = depot.tous<Rappel>('rappels').filter(r => r.etat === 'attente').sort((a, b) => a.quand - b.quand)[0]; if (!L) return; const d = L.quand - Date.now(); if (d > 0) { minRappel = window.setTimeout(armerRappels, Math.min(d + 50, 36e5)); return; } depot.ecrire('rappels', { ...L, etat: 'envoye' }); sonner(L.id); minRappel = window.setTimeout(armerRappels, 4000); }
export function sonner(id: string) { const r = depot.lire<Rappel>('rappels', id); if (r && r.etat !== 'fait') rappelDu.value = r; }
export function reglerRappel(r: Rappel, minutes: number | null) { rappelDu.value = null; if (minutes === null) { depot.ecrire('rappels', { ...r, etat: 'fait' }); return; } const n = (r.n ?? 0) + 1; depot.ecrire('rappels', { ...r, etat: 'attente', quand: Date.now() + minutes * 6e4, n }); armerRappels(); const i = sp?.emettre({ type: 'repousse', sujet: r.texte, n }); if (i && accordDonne()) setTimeout(() => void parler(i), 1200); }

// ───────── Mise en route
export function naitre(hote: Hote, ia: Promise<unknown>) {
  h = hote; sp = new Spark({ profil: 'orion', support, actions: actions() }); if (!depot.lire('spark', ID_ETAT)) { const a = depot.reglage<Partial<Reglages> | null>('spark', null); if (a) sp.regler(a); }
  const voir = (c: string) => { if (c === 'rappels') armerRappels(); if (c === 'souvenirs' || c === 'carnet') revEsprit.value++; if (c !== 'spark' || !sp) return; const x = depot.lire<EtatSpark & Doc>('spark', ID_ETAT); if (x) { courant = sale && courant ? fusionner(courant, x) : x; sp.recharger(); revEsprit.value++; const d = prise.value && sp.etat.traces.find(t => t.id === prise.value!.i.id); if (d && d.issue !== 'attente') prise.value = null; } else { courant = null; sp.recharger(); } }; const av = depot.surIntegre; depot.surIntegre = c => { av?.(c); voir(c); };
  surFait(f => { if (!sp) return; situer(); const i = sp.emettre(f); if (i && accordDonne()) { const d = Date.now(); const essai = () => { if (Date.now() - d > 9e4) return sp!.tue(i); if (h.occupe()) setTimeout(essai, 2500); else void parler(i); }; setTimeout(essai, 1800); } });
  document.addEventListener('visibilitychange', () => { if (ici()) { armerRappels(); setTimeout(programmer, 1500); } else { clearTimeout(minuterie); clearTimeout(minRappel); if (sale) poserEtat(); } }); addEventListener('pagehide', () => { if (sale) poserEtat(); });
  armerRappels(); sp.entretenir(); ouvrirLien(location.search); void ia.catch(() => {}).then(() => { if (!prise.value) saluer(); programmer(); }); return sp;
}
/** À l'ouverture, Orion peut réagir au temps écoulé ; à la toute première, il cherche à savoir à qui il parle. */
function saluer() { if (!sp || !accordDonne()) return; const n = depot.tous('programme').length; const i = sp.rencontre([n ? `son programme de ${n} cours est déjà importé` : 'aucun cours importé pour l’instant']) ?? sp.emettre({ type: 'ouverture' }); if (i) setTimeout(() => void parler(i), 2600); }
/** Une notification touchée ramène à la phrase exacte qui l'a motivée, ou au rappel. */
export function ouvrirLien(u: string) { const p = new URLSearchParams(u), s = p.get('spark'), r = p.get('rappel'), v = p.get('panneau'); if (r) sonner(r); if (v && Object.hasOwn(PANS, v)) h.panneau(v); if (s && sp) { const t = sp.etat.traces.find(x => x.id === s); if (t?.texte) { sp.accueil(s, true); const i: Intention = { id: t.id, forme: t.forme, sujet: t.sujet, matiere: [], ton: 'complice', trait: 'initiative', refs: [], date: t.date, pourquoi: '', score: 1 }; prise.value = { i, texte: t.texte, ton: 'complice' }; h.jouer(t.texte, 'complice'); } } if (u && location.search) history.replaceState(null, '', location.pathname); }
const situer = () => { if (sp) sp.activite = bloc.value ? 'bloc' : h.activite(); }; export function modeBloc(on: boolean) { bloc.value = on; situer(); if (on) { prise.value = offre.value = null; abandon?.abort(); } programmer(); }
export function oublierTout(quoi: 'personnalite' | 'relation' | 'tout') { sp?.reinitialiser(quoi); if (quoi === 'tout') for (const c of ['carnet', 'rappels'] as const) for (const d of depot.tous(c)) depot.supprimer(c, d.id); poserEtat(); programmer(); }
export type { TypeEvenement };
