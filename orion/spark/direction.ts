import type { Humeur, Profil, Registre, Ton } from './types';
import { type Alea, borne } from './alea';
import { tonPermis } from './contexte';
/**
 * Direction vocale. Transforme une phrase et une intention de jeu en segments à lire :
 * débit, hauteur, volume, silence avant, souffle. N'importe quelle synthèse peut les suivre.
 * Marques acceptées dans le texte : [pause] [silence] [soupir] [rire]. Elles ne s'affichent jamais.
 */
export interface Segment { t: string; debit: number; hauteur: number; volume: number; avant: number; souffle?: 'soupir' | 'rire' | 'inspiration'; /** Ampleur de l'intonation (1 = celle de la voix). */ relief?: number; /** Montée (+) ou descente (-) finale. */ pente?: number }
/** Indications de jeu données par le modèle de langage, en plus du ton. Des consignes d'interprétation, pas des émotions. */
export interface Jeu { rythme?: number; energie?: number; intensite?: number; ironie?: number; pause?: number }
export function lireJeu(x: unknown): Jeu | undefined { if (!x || typeof x !== 'object') return undefined; const o: Jeu = {}; for (const [k, a, b] of [['rythme', -1, 1], ['energie', 0, 1], ['intensite', 0, 1], ['ironie', 0, 1], ['pause', 0, 1]] as const) { const v = Number((x as any)[k]); if ((x as any)[k] !== undefined && Number.isFinite(v)) o[k] = borne(v, a, b); } return Object.keys(o).length ? o : undefined; }
const JEU: Record<Ton, { d: number; h: number; v: number; p: number }> = { neutre: { d: 1, h: 1, v: 1, p: 1 }, pose: { d: .94, h: .97, v: .97, p: 1.25 }, complice: { d: 1, h: 1.01, v: .94, p: 1.05 }, ironique: { d: .95, h: .97, v: .98, p: 1.45 }, amuse: { d: 1.05, h: 1.05, v: 1, p: 1 }, enthousiaste: { d: 1.12, h: 1.07, v: 1, p: .75 }, curieux: { d: 1.03, h: 1.05, v: .98, p: 1.05 }, intrigue: { d: .92, h: 1.02, v: .92, p: 1.5 }, grave: { d: .88, h: .92, v: .96, p: 1.5 }, solennel: { d: .84, h: .93, v: 1, p: 1.7 }, presse: { d: 1.18, h: 1.03, v: 1, p: .5 }, doux: { d: .9, h: .98, v: .8, p: 1.35 }, exigeant: { d: .98, h: .96, v: 1, p: 1.15 } };
const RELIEF: Record<Ton, number> = { neutre: 1, pose: .9, complice: 1.06, ironique: 1.12, amuse: 1.2, enthousiaste: 1.34, curieux: 1.16, intrigue: 1.02, grave: .74, solennel: .82, presse: 1.04, doux: .84, exigeant: .95 };
export const TONS = Object.keys(JEU) as Ton[]; const MARQUE = /\[(pause|silence|soupir|rire)\]/gi;
export const sansMarques = (t: string) => t.replace(MARQUE, ' ').replace(/\s+([.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();
export function diriger(texte: string, o: { ton?: Ton; jeu?: Jeu; profil: Profil; registre?: Registre; humeur?: Humeur; r: Alea }): Segment[] {
  const { profil: p, r } = o, serieux = o.registre?.nom === 'critique' || o.registre?.nom === 'detresse', ton = o.registre ? tonPermis(o.registre, o.ton ?? 'neutre') : o.ton ?? 'neutre', B = JEU[ton], j = serieux ? { pause: o.jeu?.pause } as Jeu : o.jeu ?? {}, en = (j.energie ?? .5) - .5, iro = j.ironie ?? 0, J = { d: B.d * (1 + .14 * (j.rythme ?? 0) + .08 * en - .05 * iro), h: B.h * (1 + .05 * en), v: B.v * (.9 + .2 * (j.intensite ?? .5)), p: B.p * (1 + .5 * iro - .3 * (j.rythme ?? 0)) }, rel = RELIEF[ton] * (1 + .5 * en + .15 * iro), A = p.voix.amplitude * (serieux ? .35 : 1), e = o.humeur ? .97 + .06 * o.humeur.entrain : 1;
  const S: Segment[] = []; let avant = (j.pause ?? 0) * 900, souffle: Segment['souffle']; const morceaux = texte.split(/(\[(?:pause|silence|soupir|rire)\])/i);
  for (const m of morceaux) {
    const q = m.match(/^\[(\w+)\]$/); if (q) { const k = q[1].toLowerCase(); if (k === 'pause') avant += 420; else if (k === 'silence') avant += 1100; else if (!serieux) { souffle = k as 'soupir' | 'rire'; avant += 120; } continue; }
    const L = m.match(/[^.!?…;:—]+(?:[.!?…;:—]+["»)]*|$)\s*/g) ?? []; const P: string[] = []; for (const x of L) { if (P.length && (P[P.length - 1].trim().length < 14 || x.trim().length < 5) && !/[?!…:]\s*$/.test(P[P.length - 1])) P[P.length - 1] += x; else P.push(x); }
    P.forEach((t, i) => { if (!t.trim()) return; const prec = P[i - 1]?.trim() ?? '', der = i === P.length - 1 && P.length > 1, question = /\?["»)]*\s*$/.test(t), chute = der && t.trim().length < 70 && (ton === 'ironique' || ton === 'amuse' || ton === 'intrigue' || iro > .5) && r() < .65, suspens = /[…:,;—]\s*$/.test(t), incise = /^\s*[(—]/.test(t) || /—\s*$/.test(prec);
      const apres = /…$/.test(prec) ? 620 : /[:—]$/.test(prec) ? 240 : /[.?!]$/.test(prec) ? 300 : prec ? 110 : 0; const v = (x: number) => 1 + (r() - .5) * x * A; const dense = (t.match(/\d/g)?.length ?? 0) > 3 || t.length > 150 ? .95 : 1;
      S.push({ t, debit: borne((1 + (J.d - 1) * A) * p.voix.debit * e * dense * (chute ? .9 : 1) * (incise ? 1.08 : 1) * v(.05), .7, 1.35), hauteur: borne((1 + (J.h - 1) * A) * p.voix.hauteur * (question ? 1.05 : 1) * (chute ? .96 : 1) * (incise ? .96 : 1) * v(.05), .55, 1.3), volume: borne(J.v * (incise ? .9 : 1), .5, 1), avant: Math.round((apres * J.p * p.voix.pauses * (chute ? 1.8 : 1) + avant) * v(.25)), relief: borne(1 + (rel - 1) * (serieux ? .6 : 1) * (.6 + .4 * p.voix.amplitude) + (r() - .5) * .14, .5, 1.7), pente: question ? .09 + .05 * r() : suspens ? .02 : -.03 - .03 * r(), ...(souffle ? { souffle } : {}) }); avant = 0; souffle = undefined; });
  }
  return S;
}
