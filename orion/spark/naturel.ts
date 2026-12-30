import { mots, norm } from './alea';
/**
 * Anti-tics. Relit ses dernières réponses et repère ce qui commence à se répéter : mêmes entames,
 * question finale à chaque fois, prénom ou titre glissé partout, longueur toujours égale.
 * Ne rend que des constats : aucune réplique, aucun quota, rien quand tout va bien.
 */
export interface Echange { q: string; r: string }
const phrases = (t: string) => t.split(/(?<=[.!?…])\s+/).filter(x => x.trim());
export function tics(H: Echange[], appellation = ''): string[] {
  const R = H.slice(-4).map(h => h.r.trim()).filter(Boolean), o: string[] = []; if (R.length < 2) return o; const d2 = R.slice(-2);
  if (d2.every(r => /\?["»)]*$/.test(r))) o.push('tes deux dernières réponses finissaient par une question');
  const e = R.map(r => norm(r).split(' ').slice(0, 2).join(' ')); if (e.filter(x => x === e[e.length - 1]).length > 1) o.push(`tu as déjà commencé par « ${R[R.length - 1].split(/\s+/).slice(0, 2).join(' ')} »`);
  const nom = [appellation, 'monsieur', 'madame', 'jeune homme'].filter(Boolean).map(norm); if (R.slice(-3).some(r => nom.some(n => ` ${norm(r)} `.includes(` ${n} `)))) o.push('tu l’as déjà interpellé récemment : pas de nom ni de titre ici');
  const L = R.slice(-3).map(r => r.length); if (L.length === 3 && Math.max(...L) < 1.35 * Math.min(...L) && L[0] > 90) o.push('tes trois dernières réponses avaient la même longueur');
  if (d2.every(r => phrases(r).some(p => /^(attends|attendez|ah|oh|tiens|bon|alors|eh bien|voyons)\b/i.test(p)))) o.push('tu ouvres trop souvent par une interjection'); return o;
}
/** Mesure à prendre selon ce qui vient d'être dit, et comment. */
export function mesure(texte: string, oral = false): string | null {
  const n = texte.trim().split(/\s+/).length, cours = /\b(explique|cours|d[ée]taille|pourquoi|comment|m[ée]canisme|r[ée]vis|interroge|montre)/i.test(texte); if (cours) return oral ? 'Il écoute sans lire : une idée par phrase, et une respiration entre deux étapes.' : null; if (n <= 3 && mots(texte).length <= 2) return 'Il a dit trois mots. Deux ou trois peuvent suffire.'; if (n > 60) return 'Il s’est livré longuement : réponds au point qui compte, pas à tout.'; return oral ? 'Vous parlez à voix haute : une ou deux phrases, puis tu lui laisses la parole.' : null;
}
