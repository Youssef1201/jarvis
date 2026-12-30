import type { Genre, Mecanisme, Relation, Trace } from './types';
import { borne, HEURE, JOUR, melange, norm } from './alea';
/**
 * Relationship Engine. Apprend des réactions réelles : quand parler, quoi éviter, ce qui amuse.
 * Tout est numérique et lisible ; l'utilisateur peut consulter, corriger ou remettre à zéro.
 */
export const relationNeuve = (d: number): Relation => ({ echanges: 0, depuis: d, derniere: 0, heures: Array.from({ length: 24 }, (_, h) => h < 7 || h > 22 ? .25 : .6), accueil: .6, ignorees: 0, mecanismes: {}, genres: {}, humourPlafond: 1, humourJusqua: 0, concision: .4, familiarite: .35, interets: {} });
export interface Reaction { valeur: number; effet: 'rire' | 'agrement' | 'refus-humour' | 'trop-long' | 'plus-tard' | 'silence' | 'stop-initiative' | null }
/** Lit une réaction dans les mots de la personne. Local, prudent : dans le doute, rien. */
export function lireReaction(brut: string): Reaction {
  const t = norm(brut), n = t.split(' ').length; if (/(😂|🤣|😅|😄)/.test(brut) || /\b(haha+|hahaha|mdr+|ptdr|lol)\b/.test(t) || (n < 9 && /(tres drole|c est drole|bien vu|touche|tu m as fait rire|vous m avez fait rire|excellent celle la)/.test(t))) return { valeur: 1, effet: 'rire' };
  if (/(arrete|arretez|stop|assez|pas) (avec )?(tes|vos|les|de|d) ?(blagues?|vannes?|humour|sarcasmes?|plaisanteries)|sois serieux|soyez serieux|pas le moment de (rire|plaisanter)|c est pas drole|ce n est pas drole/.test(t)) return { valeur: -1, effet: 'refus-humour' };
  if (/(tu parles|vous parlez) trop|(plus|trop) (court|long)$|abrege|abregez|va droit au but|allez droit au but/.test(t)) return { valeur: -.4, effet: 'trop-long' };
  if (/(arrete|arretez) de (me )?(deranger|interrompre|parler tout seul)|ne me (derange|derangez|parle|parlez) (plus|pas)|mode silencieux/.test(t)) return { valeur: -1, effet: 'stop-initiative' };
  if (n < 9 && /(plus tard|pas maintenant|pas le temps|je suis occupe|je bosse|laisse moi|laissez moi|une autre fois)/.test(t)) return { valeur: -.3, effet: 'plus-tard' };
  if (n < 6 && /(merci|parfait|genial|j adore|top|super|excellente? (idee|question)|bonne question)/.test(t)) return { valeur: .5, effet: 'agrement' }; return { valeur: 0, effet: null };
}
export function apprendre(r: Relation, x: Reaction, derniere: { mecanisme?: Mecanisme } | null, maintenant: number): Relation {
  const o = { ...r, mecanismes: { ...r.mecanismes } }; if (x.effet === 'rire' && derniere?.mecanisme) o.mecanismes[derniere.mecanisme] = borne((o.mecanismes[derniere.mecanisme] ?? 1) + .25, .2, 2.2); if (x.effet === 'rire' || x.effet === 'agrement') o.familiarite = borne(o.familiarite + .03);
  if (x.effet === 'refus-humour') { o.humourPlafond = Math.max(.1, Math.min(o.humourPlafond, .6) * .5); o.humourJusqua = maintenant + 5 * HEURE; if (derniere?.mecanisme) o.mecanismes[derniere.mecanisme] = borne((o.mecanismes[derniere.mecanisme] ?? 1) - .35, .2, 2.2); }
  if (x.effet === 'trop-long') o.concision = borne(o.concision + .2); if (x.effet === 'stop-initiative') o.accueil = .15; if (x.effet === 'plus-tard') o.accueil = borne(o.accueil * .85, .1); return o;
}
/** Chaque initiative accueillie ou ignorée déplace la réceptivité de l'heure, du genre et l'accueil global. */
export function retour(r: Relation, t: Trace, bon: boolean, heure: number): Relation {
  const o = { ...r, heures: [...r.heures], genres: { ...r.genres } }; const cible = bon ? 1 : 0, k = bon ? .22 : .16; for (const [d, p] of [[0, 1], [1, .4], [23, .4]] as const) { const h = (heure + d) % 24; o.heures[h] = borne(melange(o.heures[h], cible, k * p), .04, 1); }
  o.accueil = borne(melange(o.accueil, cible, bon ? .2 : .14), .08, 1); o.ignorees = bon ? 0 : o.ignorees + 1; if (t.genre) o.genres[t.genre] = borne((o.genres[t.genre as Genre] ?? 1) + (bon ? .2 : -.15), .25, 2); if (bon && t.mecanisme) o.mecanismes[t.mecanisme] = borne((o.mecanismes[t.mecanisme] ?? 1) + .08, .2, 2.2); return o;
}
/** La familiarité se gagne lentement et retombe un peu après une longue absence. */
export function echange(r: Relation, maintenant: number): Relation { const abs = r.derniere ? maintenant - r.derniere : 0; return { ...r, echanges: r.echanges + 1, derniere: maintenant, familiarite: borne((abs > 21 * JOUR ? r.familiarite * .9 : r.familiarite) + .006 * (1 - r.familiarite)) }; }
/** Intérêts simulés : ils grandissent avec ce qui se discute et s'estompent sinon. */
export function interesser(I: Record<string, number>, sujets: string[], p = .08): Record<string, number> { const o: Record<string, number> = {}; for (const [k, v] of Object.entries(I)) { const x = v * .995; if (x > .06) o[k] = x; } for (const s of sujets) { const k = s.trim().toLowerCase().slice(0, 60); if (k.length > 2) o[k] = borne((o[k] ?? .1) + p * (1 - (o[k] ?? .1))); } return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 40)); }
