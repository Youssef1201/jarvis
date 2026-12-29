import { signal } from '@preact/signals';
import { Directeur } from './cerveau/directeur';
import { interpreter, type Ordre } from './cerveau/interprete';
import { ErreurIA, etatIA, expliquer, initIA } from './cerveau/ia';
import { depot, edition, nouvelId, ouvrirDepot, type Doc } from './donnees/depot';
import { LECONS } from './donnees/lecons';
import { prouver } from './donnees/maitrise';
import { Catalogue, type Cible } from './noyau/catalogue';
import type { Action, Etape, Lecon } from './noyau/types';
import { Moteur, type Qualite } from './moteur/moteur';
import { Ecoute, type EtatMicro } from './voix/ecoute';
import { Parole } from './voix/parole';
export type Panneau = 'matieres' | 'explorer' | 'cours' | 'annales' | 'reviser' | 'progression' | 'conversations' | 'reglages' | null;
export interface Conversation extends Doc { titre: string; date: number; tours: { q: string; r: string; ia: boolean; date: number }[] }
interface Suspendu { etapes: Etape[]; i: number; titre: string; lecon: string | null }
export let cat: Catalogue, moteur: Moteur, dir: Directeur; export const parole = new Parole(), ecoute = new Ecoute();
export const pret = signal(false), chargement = signal('Ouverture'), panneau = signal<Panneau>(null), nu = signal(false), avis = signal<{ t: string; n: number } | null>(null), micro = signal<EtatMicro>('repos'), partiel = signal(''), suspendu = signal<Suspendu | null>(null), rev = signal(0), conv = signal<Conversation | null>(null), sujetRevision = signal(''), etiquettes = signal<any[]>([]), occupeIA = signal(false), vitesse = signal(1), veille = signal(false), mindmap = signal<any>(null), imageSujet = signal<string | null>(null), derniereDemande = signal('');
let nAvis = 0; export function dire(t: string) { const n = ++nAvis; avis.value = { t, n }; setTimeout(() => { if (avis.value?.n === n) avis.value = null; }, 7000); }
let abIA: AbortController | null = null, derniereQ = '', cles: { k: string; q: string }[] = []; void cles;
export async function demarrer(toile: HTMLCanvasElement) {
  chargement.value = 'Chargement du corps'; const base = new URL('./anatomie/', document.baseURI).href; cat = await Catalogue.charger(base + 'catalogue.json'); moteur = new Moteur(toile, cat, base); dir = new Directeur(moteur, cat, parole); (window as any).orion = { cat, moteur, dir, parole, ecoute, envoyer, depot, edition, etatIA, panneau };
  moteur.surEtiquettes = l => { etiquettes.value = l; }; moteur.erreurChargement = s => dire(`Une partie du modèle (${s}) n’a pas pu être chargée. Vérifie la connexion puis recommence.`); moteur.surSelection = id => { if (moteur.sci && !moteur.sci.corps) return; if (!id) { dir.fiche.value = null; moteur.eclat([], 0); return; } const c = cat.resoudre(id); if (c) { dir.fiche.value = c; dir.dernier = [c]; moteur.eclat([id], 1); } };
  dir.avis.subscribe(t => { if (t) dire(t); }); parole.surErreur = dire; ecoute.surErreur = dire; ecoute.surEtat = e => { micro.value = e; if (e === 'repos') partiel.value = ''; }; ecoute.surPartiel = t => { partiel.value = t; }; ecoute.surFinal = t => { partiel.value = ''; void surVoix(t); };
  dir.surFin = id => { if (id) { const l = LECONS.find(x => x.id === id); if (l) prouver(l.titre, 'consulte', 0, l.matiere); } }; moteur.demarrer(); const vue = dir.accueil(); chargement.value = 'Ouverture de ta mémoire'; await ouvrirDepot(); if (depot.erreur) dire(depot.erreur);
  depot.sur(c => { rev.value++; if (c === '*' && depot.erreur) dire(depot.erreur); }); moteur.definirQualite(depot.reglage<Qualite>('qualite', matchMedia('(max-width:700px)').matches ? 'eco' : 'normale')); parole.regler(depot.reglage('vitesse', 1)); vitesse.value = parole.vitesse; rev.value++;
  if (edition.v === 'claude') { const u = (window as any).claude.use; void u('tts').then((t: any) => { parole.tts = t; rev.value++; }, () => {}); void u('dictation').then((d: any) => { ecoute.dictee = d; rev.value++; }, () => {}); } void initIA(); await Promise.race([vue, new Promise(r => setTimeout(r, 9000))]); pret.value = true; if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener?.('voiceschanged', () => rev.value++); if (depot.reglage('reveil', false) && ecoute.moteur !== 'claude') armerReveil(true);
}
export function armerReveil(on: boolean) { veille.value = on; ecoute.veiller(on, () => parole.parle || micro.value !== 'repos'); }
let intercepte: ((t: string) => void) | null = null; /** Un exercice (oral) peut recevoir la prochaine réponse vocale. */ export function capterVoix(f: ((t: string) => void) | null) { intercepte = f; } async function surVoix(t: string) { if (veille.value) setTimeout(() => ecoute.etat === 'repos' && armerReveil(true), 300); if (intercepte) return intercepte(t); return envoyer(t); }
export function micBascule() { if (micro.value === 'ecoute') void ecoute.arreter(); else if (micro.value === 'repos') { if (dir.statut.value === 'parle') dir.pause(); ecoute.demarrer(); } }
function suspendre() { if (dir.etapes.value.length > 1 && dir.i.value >= 0 && dir.i.value < dir.etapes.value.length && dir.statut.value !== 'repos') suspendu.value = { etapes: dir.etapes.value, i: dir.i.value, titre: dir.titre.value, lecon: dir.leconId.value }; }
export function reprendreSuspendu() { const s = suspendu.value; if (!s) return; suspendu.value = null; dir.jouer(s.etapes.slice(s.i), { titre: s.titre, lecon: s.lecon ?? undefined }); }
export function jouerLecon(l: Lecon) { abIA?.abort(); suspendu.value = null; if (innerWidth < 900) panneau.value = null; dir.jouer(l.etapes, { titre: l.titre, lecon: l.id, suites: l.suites }); noterTour(l.titre, l.etapes.map(e => e.dire).join(' '), false); }
export async function agir(...A: Action[]) { for (const a of A) await dir.executer(a).catch(() => dire('Cette vue n’a pas pu être affichée.')); }
export function montrer(c: Cible) { if (innerWidth < 900) panneau.value = null; if (dir.statut.value === 'parle') { suspendre(); dir.pause(); } return dir.montrer([c]); }
function noterTour(q: string, r: string, ia: boolean) { if (!depot.reglage('historique', true)) return; let c = conv.value; if (!c || Date.now() - c.date > 3 * 36e5) c = { id: nouvelId('v'), titre: q.slice(0, 70), date: Date.now(), tours: [] }; c = { ...c, date: Date.now(), tours: [...c.tours, { q, r: r.slice(0, 6000), ia, date: Date.now() }].slice(-40) }; conv.value = c; depot.ecrire('conversations', c); }
export function arreterTout() { abIA?.abort(); suspendre(); dir.arreter(true); }
export function ordre(o: Ordre, sujet = '') {
  switch (o) { case 'stop': arreterTout(); return; case 'pause': dir.pause(); return; case 'reprendre': if (suspendu.value && dir.statut.value !== 'pause') reprendreSuspendu(); else if (dir.suspendu) dir.reprendre(); else dire('Il n’y a rien à reprendre.'); return; case 'repeter': if (dir.etapes.value.length) void dir.repeter(); else dire('Je n’ai encore rien dit.'); return; case 'precedent': if (dir.etapes.value.length) void dir.precedent(); return; case 'suivant': void dir.suivant(); return;
    case 'lent': case 'vite': { const v = Math.round((parole.vitesse + (o === 'lent' ? -.15 : .15)) * 100) / 100; changerVitesse(v); dire(`Vitesse ${parole.vitesse.toLocaleString('fr-FR')}×`); if (dir.suspendu) dir.reprendre(); return; }
    case 'interroger': sujetRevision.value = sujet; panneau.value = 'reviser'; dir.pause(); return;
    case 'simple': { const e = dir.etapes.value; if (!e.length) { dire('Dis-moi d’abord ce que tu veux comprendre.'); return; } if (!etatIA.value.dispo) { dire('Reformuler demande l’IA, indisponible ici. Je répète plus lentement.'); changerVitesse(parole.vitesse - .15); void dir.repeter(); return; } void parIA('Reformule beaucoup plus simplement ce passage, avec une analogie concrète et sans jargon non défini.', e.slice(Math.max(0, dir.i.value - 1), dir.i.value + 1).map(x => x.dire).join(' ')); } }
}
export function changerVitesse(v: number) { parole.regler(v); vitesse.value = parole.vitesse; depot.regler('vitesse', parole.vitesse); }
export async function envoyer(brut: string): Promise<void> {
  const q = brut.trim(); if (!q || !pret.value) return; derniereDemande.value = q; const r = interpreter(q, cat, { dernier: dir.dernier, muscles: dir.dernierMuscles, scene: dir.scene.value?.nom });
  if (r?.ordre) { ordre(r.ordre, r.sujet); return; } if (r?.actions) { await agir(...r.actions); return; } if (innerWidth < 900) panneau.value = null; abIA?.abort(); if (r?.lecon) { suspendre(); const l = LECONS.find(l => l.id === r.lecon)!; const s = suspendu.value; jouerLecon(l); if (s && s.lecon !== l.id) suspendu.value = s; return; }
  if (r?.etapes) { suspendre(); dir.jouer(r.etapes, { titre: r.titre ?? q }); noterTour(q, r.etapes.map(e => e.dire).join(' '), false); return; } await parIA(q);
}
export async function parIA(q: string, dejaDit?: string) {
  if (!etatIA.value.dispo) { const c = cat.resoudre(q, .72); dire(etatIA.value.raison); if (c) void dir.montrer([c]); return; } suspendre(); if (dejaDit && suspendu.value) suspendu.value = { ...suspendu.value }; abIA?.abort(); const ab = abIA = new AbortController(); derniereQ = q; occupeIA.value = true; const focus = dir.dernier; const scene = dir.scene.value?.nom; dir.jouer([], { titre: dejaDit ? 'Plus simplement' : q, flux: true });
  try { const t = await expliquer(q, { cat, focus, scene, historique: (conv.value?.tours ?? []).filter(t => t.ia).slice(-3).map(({ q, r }) => ({ q, r })), dejaDit, mode: depot.reglage('major', false) ? 'major' : undefined }, { etape: e => { if (abIA === ab) dir.ajouterEtape(e); }, suites: s => { if (abIA === ab) dir.suites.value = s; } }, ab.signal); if (abIA === ab) noterTour(q, t, true); }
  catch (e) { if (abIA === ab && (e as ErreurIA).code !== 'annule') dire((e as Error).message); } finally { if (abIA === ab) { occupeIA.value = false; dir.terminerFlux(); } }
}
export const relancer = () => derniereQ && parIA(derniereQ);
export async function enregistrer(nom: string, contenu: string | Blob, type = 'application/json') { const b = typeof contenu === 'string' ? new Blob([contenu], { type }) : contenu; if (edition.v === 'claude') { try { const d = await (window as any).claude.use('downloads'); if (!d) throw 0; await d.save({ filename: nom, data: b }); dire('Fichier enregistré.'); } catch { dire('Le téléchargement n’a pas eu lieu.'); } return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
