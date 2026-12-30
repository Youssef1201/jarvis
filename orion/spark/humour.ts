import type { EtatSpark, Evenement, Humeur, Mecanisme, Profil, Registre, Souvenir, Traits } from './types';
import { type Alea, borne, HEURE, JOUR, parente, mots, tirer } from './alea';
import { quand } from './memoire';
/**
 * Humor Engine. Ne contient aucune blague : choisit un mécanisme et de la matière RÉELLE
 * (faits observés, références partagées). Sans matière et sans envie, il ne propose rien.
 */
export const MECANISMES: Record<Mecanisme, string> = {
  autoderision: 'moque-toi de ta propre condition de logiciel, à propos de ce qui vient de se passer', ironie: 'dis le contraire de ce que tu penses, avec un aplomb parfait', exageration: 'grossis un détail vrai jusqu’à l’absurde, en gardant ton sérieux',
  litote: 'dis beaucoup moins que ce que les faits méritent', absurde: 'pars d’une prémisse exacte et déduis-en une conclusion impeccable et ridicule', analogie: 'compare avec un domaine totalement inattendu, mais juste sur le fond',
  rappel: 'fais revenir un épisode ou une référence commune, au moment où on ne l’attend plus', 'fausse-solennite': 'traite un détail trivial comme un événement historique', 'contre-pied': 'laisse croire à une réponse, puis retourne-la sur le dernier mot',
};
/** Faits saillants des dernières heures, formulés comme des constats, pas comme des répliques. */
export function matiereRecente(J: Evenement[], maintenant: number, heure: number): string[] {
  const R = J.filter(e => maintenant - e.date < 20 * HEURE), o: string[] = []; const rep = R.filter(e => e.type === 'repousse'); if (rep.length) { const n = Math.max(rep.length, ...rep.map(e => e.n ?? 0)); if (n >= 2) o.push(`${rep[rep.length - 1].sujet ?? 'le rappel'} repoussé ${n} fois`); }
  for (const e of R.filter(e => e.type === 'serie').slice(-3)) o.push(`série sur « ${e.sujet ?? 'un sujet'} » : ${Math.round((e.valeur ?? 0) * (e.n ?? 10))} sur ${e.n ?? 10}, ${quand(e.date, maintenant)}`);
  const m = new Map<string, number>(); for (const e of J.filter(e => maintenant - e.date < 9 * JOUR && e.type === 'message' && e.sujet)) m.set(e.sujet!, (m.get(e.sujet!) ?? 0) + 1); for (const [s, n] of m) if (n >= 3) o.push(`${n}e question sur « ${s} » en quelques jours`);
  if (heure < 5) o.push(`il est ${heure} heure${heure > 1 ? 's' : ''} du matin`); const c = R.filter(e => e.type === 'coupe').length; if (c >= 2) o.push(`tu as été interrompu ${c} fois aujourd’hui`); const t = R.filter(e => e.type === 'echec-technique'); if (t.length) o.push(`incident technique de ton côté : ${t[t.length - 1].sujet ?? 'une panne'}`);
  for (const e of R.filter(e => (e.type === 'maitrise' || e.type === 'examen' || e.type === 'objectif') && e.sujet).slice(-2)) o.push(`${e.type === 'maitrise' ? 'notion acquise' : e.type === 'examen' ? 'épreuve terminée' : 'objectif'} : ${e.sujet}${e.type === 'examen' && e.valeur !== undefined ? `, ${Math.round(e.valeur * 20)}/20` : ''}`); return o;
}
export interface Trait_ { mecanisme: Mecanisme; matiere: string[] }
export function choisirHumour(o: { profil: Profil; traits: Traits; humeur: Humeur; registre: Registre; etat: EtatSpark; souvenirs: Souvenir[]; texte?: string; maintenant: number; heure: number; r: Alea }): Trait_ | null {
  const { profil: p, traits: t, humeur: h, registre: g, etat: e, r } = o; const envie = borne((.45 * t.humour + .3 * t.sarcasme + .25 * h.malice) * g.humour * (1 - .7 * h.gravite)); /* juste après un trait d'esprit, l'envie retombe : elle revient avec le temps et les faits */ const der = e.mecanismes.at(-1), recul = der ? borne((o.maintenant - der.date) / (12 * 6e4), .12, 1) : 1; if (r() > envie * .7 * recul) return null;
  const M = mots(o.texte ?? ''), faits = matiereRecente(e.journal, o.maintenant, o.heure); const refs = o.souvenirs.filter(s => !s.inactif && (s.type === 'reference' || s.type === 'moment') && o.maintenant - s.cree > .3 * JOUR).map(s => ({ v: s, p: .25 + parente(M, mots(s.texte)) * 2 + .3 * s.importance })); const ref = tirer(refs, r);
  const recents = new Map<Mecanisme, number>(); for (const x of e.mecanismes.slice(-8)) recents.set(x.m, (recents.get(x.m) ?? 0) + 1); const mec = tirer((Object.keys(MECANISMES) as Mecanisme[]).map(m => ({ v: m, p: (p.mecanismes[m] ?? .15) * (e.relation.mecanismes[m] ?? 1) / (1 + 1.6 * (recents.get(m) ?? 0)) * (m === 'rappel' ? ref ? 1.3 : 0 : 1) * (m === 'exageration' || m === 'litote' || m === 'fausse-solennite' ? faits.length ? 1.2 : .25 : 1) * (['ironie', 'litote', 'contre-pied'].includes(m) ? .5 + t.sarcasme : 1) * (['absurde', 'exageration'].includes(m) ? .4 + t.excentricite : 1) })), r); if (!mec) return null;
  const us = (x: string) => e.mecanismes.filter(y => y.f === x).length; const lie = (x: string) => parente(M, mots(x)); const besoin = mec === 'exageration' || mec === 'litote' || mec === 'fausse-solennite'; const f = tirer<string | null>([...faits.map(v => ({ v, p: (besoin ? 1 : .35) * (1 + 3 * lie(v)) / (1 + 5 * us(v)) })), { v: null, p: besoin ? .15 : .5 }], r); return { mecanisme: mec, matiere: [...(mec === 'rappel' && ref ? [ref.texte] : []), ...(f ? [f] : [])] };
}
