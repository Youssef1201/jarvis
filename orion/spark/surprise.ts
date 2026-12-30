import type { ActionProposee, EtatSpark, Evenement, Souvenir } from './types';
import { borne, HEURE, JOUR, norm } from './alea';
import { enLigne } from './memoire';
/**
 * Surprise Engine. Deux sources : un écart à ce qui était attendu (calculé), et des attentions
 * préparées à partir de l'historique. Chaque surprise propose au plus une action réelle.
 */
export interface Surprise { sujet: string; matiere: string[]; force: number; action?: ActionProposee; refs: string[] }
/** Écart entre un résultat et l'attente formée par les précédents, de 0 (banal) à 1 (stupéfiant). */
export function ecart(e: Evenement, J: Evenement[]): number { if (e.type !== 'serie' || e.valeur === undefined) return 0; const P = J.filter(x => x.type === 'serie' && x !== e && x.date < e.date && x.valeur !== undefined && norm(x.sujet ?? '') === norm(e.sujet ?? '')).slice(-6); if (!P.length) return e.valeur >= .95 ? .45 : 0; const m = P.reduce((a, x) => a + x.valeur!, 0) / P.length, v = P.reduce((a, x) => a + (x.valeur! - m) ** 2, 0) / P.length; return borne(Math.abs(e.valeur - m) / (.2 + Math.sqrt(v)) / 2.2); }
export function chercher(E: EtatSpark, S: Souvenir[], maintenant: number): Surprise[] {
  const J = E.journal, o: Surprise[] = []; const der = J.filter(e => e.type === 'serie').at(-1); if (der && maintenant - der.date < 40 * 6e4) { const x = ecart(der, J), P = J.filter(e => e.type === 'serie' && e !== der && norm(e.sujet ?? '') === norm(der.sujet ?? '')); if (x > .5) o.push({ sujet: der.sujet ?? 'cette série', matiere: [`résultat : ${Math.round(der.valeur! * 100)} %`, P.length ? `ses ${P.length} résultats précédents sur ce sujet : ${P.slice(-4).map(p => Math.round(p.valeur! * 100) + ' %').join(', ')}` : 'première série sur ce sujet'], force: x, refs: ['serie:' + der.date] }); }
  const n = J.filter(e => e.type === 'maitrise').length; if (n && [5, 10, 25, 50, 100].includes(n)) { const l = J.filter(e => e.type === 'maitrise').at(-1)!; if (maintenant - l.date < 3 * HEURE) o.push({ sujet: `${n} notions acquises`, matiere: [`${n}e notion acquise : ${l.sujet}`], force: .7, refs: ['palier:' + n] }); }
  const abs = E.relation.derniere ? maintenant - E.relation.derniere : 0; if (abs > 5 * JOUR) o.push({ sujet: 'son retour', matiere: [`absent depuis ${Math.round(abs / JOUR)} jours`], force: borne(abs / (20 * JOUR), .45, .9), refs: ['retour:' + Math.floor(E.relation.derniere / JOUR)] });
  for (const s of S) if (!s.inactif && ['moment', 'reference', 'projet', 'ambition'].includes(s.type)) { const j = Math.round((maintenant - s.cree) / JOUR); if ([30, 100, 365].includes(j)) o.push({ sujet: s.sujets[0] ?? s.texte.slice(0, 60), matiere: [enLigne(s, maintenant), `exactement ${j} jours`], force: .6 * s.importance + .2, refs: [s.id, 'j' + j] }); }
  // Attention préparée : la notion la plus fragile, transformée en exercice prêt à lancer.
  const F = new Map<string, { s: string; r: number; d: number }>(); for (const e of J) if (e.type === 'serie' && e.sujet && maintenant - e.date < 30 * JOUR) { const k = norm(e.sujet), a = F.get(k); F.set(k, { s: e.sujet, r: (a?.r ?? 0) + ((e.valeur ?? 1) < .55 ? 1 : (e.valeur ?? 0) > .8 ? -1.5 : 0), d: e.date }); } const p = [...F.values()].filter(x => x.r >= 1 && maintenant - x.d > 14 * HEURE).sort((a, b) => b.r - a.r)[0]; if (p) o.push({ sujet: p.s, matiere: [`notion fragile : ${p.s}`, 'tu as préparé une courte interrogation dessus, il peut la lancer d’un geste'], force: .5 + .08 * p.r, action: { nom: 'interroger', params: { sujet: p.s } }, refs: ['prep:' + norm(p.s) + Math.floor(maintenant / JOUR)] });
  return o;
}
