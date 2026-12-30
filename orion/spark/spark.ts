import type { ActionProposee, EtatSpark, Evenement, Humeur, Intention, Profil, Registre, Reglages, Souvenir, Ton, Trace, Traits, TypeSouvenir } from './types';
import { REGLAGES, TYPES_SOUVENIR } from './types';
import { type Alea, borne, dateTexte, HEURE, heureDe, JOUR, mots, norm, parente } from './alea';
import { profil as lireProfil, traitsEffectifs } from './profils';
import { lireRegistre, type Situation, tonPermis } from './contexte';
import { appliquer, humeurA, neuve, pousser } from './humeur';
import { Memoire } from './memoire';
import { apprendre, echange, interesser, lireReaction, type Reaction, relationNeuve, retour } from './relation';
import { choisirHumour, type Trait_ } from './humour';
import { cultiver, depuisModele, engendrer, type Monde, poidsGraine, REPOS } from './curiosite';
import { aujourdhui, candidats, choisir, frein, programmer, saillance, type Frein } from './initiative';
import { Actionneur } from './actions';
import { diriger, type Jeu, type Segment, TONS } from './direction';
import { demandeSpontanee, identite, situation } from './consigne';
import { type Echange, mesure, tics } from './naturel';
/** Où vivent l'état et les souvenirs : fourni par l'application hôte (base locale, synchronisée, mémoire…). */
export interface Support { etat(): EtatSpark | null | undefined; enregistrer(e: EtatSpark): void; souvenirs(): Souvenir[]; poser(s: Souvenir): void; oter(id: string): void }
export interface Options { profil: string; support: Support; alea?: Alea; maintenant?: () => number; heure?: (t: number) => number; actions?: Actionneur }
export interface Ecoute_ { registre: Registre; reaction: Reaction; situation: string; humour: Trait_ | null; souvenirs: Souvenir[]; enReponseA: Trace | null }
type Activite = Situation['activite'];
/** Bus + état + décisions. Aucune minuterie interne : l'hôte programme `prochaine` et rappelle `echeance()`. */
export class Spark {
  profil: Profil; memoire: Memoire; actions: Actionneur; private s: Support; private r: Alea; private T: () => number; private H: (t: number) => number; private abo = new Set<(e: Evenement) => void>(); private e!: EtatSpark; activite: Activite = 'libre'; dernierRegistre: Registre | null = null;
  constructor(o: Options) { this.profil = lireProfil(o.profil); this.s = o.support; this.r = o.alea ?? Math.random; this.T = o.maintenant ?? Date.now; this.H = o.heure ?? heureDe; this.memoire = new Memoire(() => this.s.souvenirs(), s => this.s.poser(s), i => this.s.oter(i), this.r); this.actions = o.actions ?? new Actionneur(this.T); this.recharger(); }
  /** Relit l'état (après une synchronisation avec un autre appareil, par exemple). */
  recharger() { const x = this.s.etat(), T = this.T(); this.e = x && x.v === 1 ? { ...x, closes: x.closes ?? {}, reglages: { ...REGLAGES, ...x.reglages }, relation: { ...relationNeuve(T), ...x.relation } } : this.neuf(T); }
  private neuf(T: number): EtatSpark { const R = { ...REGLAGES }, rel = relationNeuve(T); rel.interets = { ...this.profil.interets }; return { v: 1, profil: this.profil.id, reglages: R, humeur: neuve(traitsEffectifs(this.profil, R, rel, T), new Date(T)), relation: rel, graines: [], traces: [], journal: [], mecanismes: [], closes: {}, prochaine: 0, interrompu: null, maj: T }; }
  get etat() { return this.e; } get reglages(): Reglages { return this.e.reglages; } get traits(): Traits { return traitsEffectifs(this.profil, this.e.reglages, this.e.relation, this.T()); } get humeur(): Humeur { const T = this.T(); return humeurA(this.e.humeur, this.traits, T, this.H(T)); }
  private ecrire(p: Partial<EtatSpark>) { this.e = { ...this.e, ...p, maj: this.T() }; this.s.enregistrer(this.e); }
  regler(p: Partial<Reglages>) { this.ecrire({ reglages: { ...this.e.reglages, ...p, traits: { ...this.e.reglages.traits, ...(p.traits ?? {}) } } }); }
  reinitialiser(quoi: 'personnalite' | 'relation' | 'tout' = 'tout') { const T = this.T(), n = this.neuf(T); if (quoi === 'personnalite') return this.ecrire({ reglages: { ...this.e.reglages, traits: {} }, humeur: n.humeur, mecanismes: [] }); if (quoi === 'relation') return this.ecrire({ relation: n.relation, traces: [], graines: [], closes: {} }); for (const s of this.s.souvenirs()) this.s.oter(s.id); this.e = n; this.s.enregistrer(n); }
  sur(f: (e: Evenement) => void) { this.abo.add(f); return () => { this.abo.delete(f); }; }

  // ───────── Observer
  private monde(): Monde { const T = this.T(); return { maintenant: T, heure: this.H(T), souvenirs: this.e.reglages.memoire ? this.s.souvenirs() : [], etat: this.e, profil: this.profil, r: this.r }; }
  registre(texte?: string): Registre { const T = this.T(); return lireRegistre({ maintenant: T, heure: this.H(T), texte, activite: this.activite, recents: this.e.journal, reglages: this.e.reglages }); }
  /** Enregistre un fait réel. Rend une intention si l'événement mérite une réaction immédiate. */
  emettre(ev: Omit<Evenement, 'date'> & { date?: number }): Intention | null {
    const T = this.T(), e: Evenement = { ...ev, date: ev.date ?? T }; const h = appliquer(this.humeur, pousser(e)); const sujets = e.sujet && ['lecon', 'serie', 'maitrise', 'decouverte', 'import'].includes(e.type) ? [e.sujet] : [];
    const p = saillance(e, { ...this.e, journal: [...this.e.journal, e] }); this.ecrire({ humeur: h, journal: [...this.e.journal.filter(x => T - x.date < 45 * JOUR), e].slice(-260), relation: sujets.length ? { ...this.e.relation, interets: interesser(this.e.relation.interets, sujets, .05) } : this.e.relation }); this.abo.forEach(f => f(e));
    if (!p || !this.e.reglages.actif) return null; const g = this.registre(), t = this.traits; if (frein(this.e, this.e.reglages, t, { maintenant: T, heure: this.H(T), registre: g }, true)) return null; if (this.r() > p * (.45 + .6 * t.spontaneite) * (.4 + .8 * this.e.relation.accueil)) return null; this.cultiver(); return this.proposer(g, e);
  }
  /** Quelqu'un parle. Lecture locale de la situation, puis bloc de contexte pour le modèle. */
  entendre(texte: string, o: { sujet?: string; date?: string; prealable?: string; historique?: Echange[]; oral?: boolean } = {}): Ecoute_ {
    const T = this.T(), E = this.e, d = E.traces.at(-1); const enReponseA = d && d.issue === 'attente' && T - d.date < 45 * 6e4 ? d : null; const reaction = lireReaction(texte), g = this.registre(texte); this.dernierRegistre = g; let rel = echange(apprendre(E.relation, reaction, E.mecanismes.at(-1) ? { mecanisme: E.mecanismes.at(-1)!.m } : null, T), T), traces = E.traces;
    if (enReponseA) { const bon = reaction.effet !== 'plus-tard' && reaction.effet !== 'stop-initiative'; rel = retour(rel, enReponseA, bon, this.H(enReponseA.date)); traces = traces.map(x => x === d ? { ...x, issue: bon ? 'accueillie' as const : 'refusee' as const } : x); }
    const sujet = o.sujet ?? sujetDe(texte); const reglages = reaction.effet === 'plus-tard' ? { ...E.reglages, occupeJusqua: T + 1.5 * HEURE } : reaction.effet === 'stop-initiative' ? { ...E.reglages, silencieux: true } : E.reglages.occupeJusqua > T ? { ...E.reglages, occupeJusqua: 0 } : E.reglages; const ev: Evenement[] = [{ type: 'message', date: T, ...(sujet ? { sujet } : {}) }, ...(reaction.valeur ? [{ type: 'reaction' as const, date: T, valeur: reaction.valeur }] : [])];
    let h = this.humeur; for (const x of ev) h = appliquer(h, pousser(x)); this.ecrire({ closes: enReponseA && traces.at(-1)?.issue === 'accueillie' ? this.reposer(enReponseA, true) : E.closes, relation: rel, traces, reglages, humeur: h, journal: [...E.journal, ...ev].slice(-260) }); ev.forEach(x => this.abo.forEach(f => f(x)));
    const souvenirs = this.e.reglages.memoire && g.nom !== 'critique' ? this.memoire.rappeler([texte, enReponseA?.texte ?? ''].join(' '), T, 6) : []; this.memoire.toucher(souvenirs, T); const humour = this.e.reglages.actif ? choisirHumour({ profil: this.profil, traits: this.traits, humeur: h, registre: g, etat: this.e, souvenirs: this.s.souvenirs(), texte, maintenant: T, heure: this.H(T), r: this.r }) : null;
    if (humour) this.ecrire({ mecanismes: [...this.e.mecanismes, { m: humour.mecanisme, date: T, f: humour.matiere.at(-1) }].slice(-24) }); const bloc = situation({ registre: g, humeur: h, souvenirs, humour, etat: this.e, maintenant: T, date: o.date ?? dateTexte(T), tics: tics(o.historique ?? [], this.e.reglages.appellation), mesure: g.nom === 'critique' || g.nom === 'detresse' ? null : mesure(texte, o.oral), prealable: [enReponseA?.texte ? `Tu venais de lui dire de toi-même : « ${enReponseA.texte} ». Il te répond peut-être.` : '', o.prealable ?? ''].filter(Boolean).join('\n') || undefined }); return { registre: g, reaction, situation: bloc, humour, souvenirs, enReponseA };
  }
  identite() { return identite(this.profil, this.traits, this.e.reglages, this.actions.noms()); }
  /** Ligne « interieur » écrite par le modèle : filtrée avant d'entrer en mémoire. */
  retenir(x: any): Souvenir[] { if (!this.e.reglages.memoire || !x || typeof x !== 'object') return []; const T = this.T(), o: Souvenir[] = []; for (const s of (Array.isArray(x.souvenirs) ? x.souvenirs : []).slice(0, 4)) if (s && typeof s.texte === 'string' && Object.hasOwn(TYPES_SOUVENIR, s.type)) { const n = this.memoire.noter({ type: s.type as TypeSouvenir, texte: s.texte, sujets: (Array.isArray(s.sujets) ? s.sujets : []).filter((y: unknown) => typeof y === 'string').slice(0, 5), importance: +s.importance || .5, valence: +s.valence || 0, source: s.type === 'position' ? 'assistant' : 'dit', confiance: .85, raison: typeof s.raison === 'string' && s.raison.trim() ? s.raison.trim().slice(0, 200) : undefined }, T); if (n) o.push(n); } const G = (Array.isArray(x.curiosites) ? x.curiosites : []).slice(0, 2).map((c: any) => depuisModele(c, T)).filter((g: any) => !!g); const suj = [...o.flatMap(s => s.sujets), ...G.map((g: any) => g.sujet)].slice(0, 6); this.ecrire({ graines: G.length ? cultiver(this.e.graines, G, T, this.e.closes) : this.e.graines, relation: suj.length ? { ...this.e.relation, interets: interesser(this.e.relation.interets, suj, .07) } : this.e.relation }); return o; }
  coupe(sujet: string, reste: string) { this.ecrire({ interrompu: reste.trim().length > 20 ? { sujet: sujet.slice(0, 120), reste: reste.trim().slice(0, 900), date: this.T() } : this.e.interrompu ?? null }); this.emettre({ type: 'coupe', sujet: sujet.slice(0, 120) }); } repris() { if (this.e.interrompu) this.ecrire({ interrompu: null }); }

  // ───────── Prendre l'initiative
  private cultiver() { const m = this.monde(); this.ecrire({ graines: cultiver(this.e.graines, engendrer(m), m.maintenant, this.e.closes) }); }
  private envie() { const m = this.monde(); return borne(Math.max(0, ...this.e.graines.map(g => poidsGraine(g, m)))); }
  /** À appeler à l'ouverture et après chaque échange : fixe la seule prochaine échéance. */
  planifier(): number { this.expirer(); this.cultiver(); const T = this.T(), H = this.H(T), g = this.registre(); const n = programmer(this.e, this.e.reglages, this.traits, this.humeur, { maintenant: T, heure: H, registre: g }, this.envie(), this.r); this.ecrire({ prochaine: n }); return n; }
  frein(enCours = false): Frein | null { const T = this.T(); return frein(this.e, this.e.reglages, this.traits, { maintenant: T, heure: this.H(T), registre: this.registre(), enCours }); }
  /** L'échéance est arrivée : peut-être parler, peut-être se taire. Aucun modèle n'est appelé ici. */
  echeance(o: { enCours?: boolean } = {}): Intention | null { this.expirer(); if (this.frein(o.enCours)) return null; this.cultiver(); return this.proposer(this.registre()); }
  /** Sur demande explicite : les freins ne s'appliquent pas, le choix du sujet reste libre. */
  impulsion(): Intention | null { this.cultiver(); const g = this.registre(); if (g.nom === 'critique') return null; for (let n = 0; n < 8; n++) { const i = this.proposer(g); if (i) return i; } return null; }
  private proposer(g: Registre, ev?: Evenement): Intention | null { const m = this.monde(), t = this.traits, h = this.humeur; const i = choisir(candidats(m, t, h, g, ev), t, this.r, ev ? .2 : .32); if (!i) return null; const x = choisirHumour({ profil: this.profil, traits: t, humeur: h, registre: g, etat: this.e, souvenirs: m.souvenirs, texte: i.sujet, maintenant: m.maintenant, heure: m.heure, r: this.r }); return x && i.forme !== 'decouverte' ? { ...i, mecanisme: x.mecanisme, matiere: [...i.matiere, ...x.matiere.filter(y => !i.matiere.includes(y) && parente(mots(y), mots(i.sujet)) > .1).slice(0, 1)] } : i; }
  /** Toute première rencontre : rien à se rappeler, tout à apprendre. Une seule fois dans la vie de l'état. */
  rencontre(matiere: string[] = []): Intention | null { if (this.e.relation.echanges || this.e.traces.length ) return null; const T = this.T(), g = this.registre(); if (frein(this.e, this.e.reglages, this.traits, { maintenant: T, heure: this.H(T), registre: g }, true)) return null; return { id: 'r' + T.toString(36), forme: 'question', sujet: 'faire connaissance', matiere: ['première ouverture : tu ne sais encore rien de cette personne', ...matiere], ton: tonPermis(g, 'curieux'), trait: 'curiosite', refs: [], date: T, pourquoi: 'découvrir à qui tu as affaire : ce qu’il construit, ce qu’il vise, ou ce qui l’obsède. Une seule question, précise, à laquelle on a envie de répondre', score: 1 }; }
  demande(i: Intention) { const T = this.T(); return `${situation({ registre: this.registre(), humeur: this.humeur, souvenirs: this.e.reglages.memoire ? this.memoire.rappeler(i.sujet + ' ' + i.matiere.join(' '), T, 4).filter(s => !i.refs.includes(s.id)) : [], humour: null, etat: this.e, maintenant: T, date: dateTexte(T) })}\n\n${demandeSpontanee(i, this.e, T)}`; }
  private reposer(t: { graine?: string; genre?: keyof typeof REPOS }, plein: boolean) { if (!t.graine || !t.genre) return this.e.closes; const T = this.T(), j = plein ? REPOS[t.genre] : Math.min(3, REPOS[t.genre]); return { ...Object.fromEntries(Object.entries(this.e.closes).filter(([, d]) => d > T).slice(-150)), [t.graine]: Math.max(this.e.closes[t.graine] ?? 0, T + j * JOUR) }; }
  /** L'intervention a eu lieu : elle entre dans l'historique et use la graine. */
  dite(i: Intention, texte: string) { const T = this.T(), t: Trace = { id: i.id, date: T, forme: i.forme, sujet: i.sujet, genre: i.genre, mecanisme: i.mecanisme, texte: texte.slice(0, 400), issue: 'attente', graine: i.graine }; this.ecrire({ closes: this.reposer(i, false), traces: [...this.e.traces, t].slice(-120), graines: this.e.graines.map(g => g.id === i.graine ? { ...g, essais: g.essais + 1, dernier: T } : g), mecanismes: i.mecanisme ? [...this.e.mecanismes, { m: i.mecanisme, date: T, f: i.matiere.at(-1) }].slice(-24) : this.e.mecanismes, ...(i.forme === 'reprise' ? { interrompu: null } : {}) }); return t; }
  /** Le modèle n'a rien trouvé de naturel : la graine s'use sans que rien ne soit dit. */
  tue(i: Intention) { this.ecrire({ graines: this.e.graines.map(g => g.id === i.graine ? { ...g, essais: g.essais + .5, dernier: this.T() } : g) }); }
  /** Accueil explicite. Vaut aussi pour une notification ouverte bien plus tard. */
  accueil(idt: string, bon: boolean) { const t = this.e.traces.find(x => x.id === idt); if (!t || t.issue === 'accueillie' || t.issue === 'refusee') return; const issue: Trace['issue'] = bon ? 'accueillie' : 'refusee'; this.ecrire({ closes: this.reposer(t, true), relation: retour(this.e.relation, t, bon, this.H(t.date)), traces: this.e.traces.map(x => x === t ? { ...x, issue } : x), humeur: appliquer(this.humeur, pousser({ type: 'initiative', date: this.T(), valeur: bon ? 1 : -1 })) }); }
  /** Une intervention sans réponse au bout de 45 minutes compte comme ignorée : l'assistant s'espace. */
  private expirer() { const T = this.T(); for (const t of this.e.traces.filter(x => x.issue === 'attente' && T - x.date > 45 * 6e4)) this.ecrire({ relation: retour(this.e.relation, t, false, this.H(t.date)), traces: this.e.traces.map(x => x.id === t.id ? { ...x, issue: 'ignoree' as const } : x), humeur: appliquer(this.humeur, pousser({ type: 'initiative', date: T, valeur: -1 })) }); }
  resteAujourdhui() { return Math.max(0, this.e.reglages.parJour - aujourdhui(this.e, this.T()).length); }
  proposerAction(a: ActionProposee, spontanee: boolean, consenti = false) { return this.actions.executer(a, { spontanee, consenti, registre: this.dernierRegistre ?? undefined }); }

  // ───────── Voix
  voix(texte: string, ton?: string, jeu?: Jeu): Segment[] { const g = this.dernierRegistre ?? undefined, x = TONS.includes(ton as Ton) ? ton as Ton : undefined; return diriger(texte, { ton: g && x ? tonPermis(g, x) : x, jeu, profil: this.profil, registre: g, humeur: this.humeur, r: this.r }); }
  entretenir() { this.memoire.oublier(this.T()); }
}
/** Sujet d'une phrase, sans modèle : les mots porteurs, dans l'ordre. Sert seulement à compter les répétitions. */
export function sujetDe(t: string): string | undefined { const M = mots(t), demande = /\?\s*$/.test(t) || /^(explique|montre|c.est quoi|parle|interroge|pourquoi|comment|qu.est)/i.test(t.trim()); if (!M.length || (M.length < 2 && !demande)) return undefined; const o = norm(t).split(' ').filter(m => m.length > 4 && M.some(x => m.startsWith(x))).slice(0, 3); return o.length ? o.join(' ') : undefined; }
