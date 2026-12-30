import type { EtatSpark } from './types';
/** Deux appareils ont vécu séparément : leurs histoires se réunissent, le réglage le plus récent gagne. */
export function fusionner(a: EtatSpark, b: EtatSpark): EtatSpark {
  const [v, n] = a.maj > b.maj ? [b, a] : [a, b]; const unir = <T,>(x: T[], y: T[], cle: (t: T) => string, mieux?: (p: T, q: T) => T) => { const M = new Map<string, T>(); for (const t of [...x, ...y]) { const k = cle(t), d = M.get(k); M.set(k, d && mieux ? mieux(d, t) : t); } return [...M.values()]; };
  const closes = { ...v.closes }; for (const [k, d] of Object.entries(n.closes)) closes[k] = Math.max(closes[k] ?? 0, d); const rel = v.relation.echanges > n.relation.echanges ? v.relation : n.relation;
  return { ...n, closes, relation: { ...rel, derniere: Math.max(v.relation.derniere, n.relation.derniere) }, journal: unir(v.journal, n.journal, e => `${e.type}|${e.date}|${e.sujet ?? ''}`).sort((x, y) => x.date - y.date).slice(-260), traces: unir(v.traces, n.traces, t => t.id, (p, q) => q.issue === 'attente' ? p : q).sort((x, y) => x.date - y.date).slice(-120), graines: unir(v.graines, n.graines, g => g.id, (p, q) => ({ ...q, essais: Math.max(p.essais, q.essais) })).slice(-60), mecanismes: unir(v.mecanismes, n.mecanismes, m => m.m + m.date).sort((x, y) => x.date - y.date).slice(-24) };
}
