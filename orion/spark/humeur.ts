import type { Evenement, Humeur, Traits } from './types';
import { borne, HEURE, heureDe, melange, reste } from './alea';
/**
 * Dynamic Mood Engine. État simulé, calculé à la demande : aucune boucle, aucun minuteur.
 * Chaque événement pousse des variables ; elles reviennent seules vers le tempérament.
 */
const DEMI_VIE: Record<keyof Omit<Humeur, 'date'>, number> = { entrain: 3 * HEURE, curiosite: 5 * HEURE, malice: 2 * HEURE, gravite: 1.5 * HEURE, complicite: 20 * HEURE };
type Poussee = Partial<Omit<Humeur, 'date'>>;
export function temperament(t: Traits, heure: number): Omit<Humeur, 'date'> { const jour = .5 + .5 * Math.cos((heure - 15) / 24 * 2 * Math.PI); return { entrain: borne(.35 + .35 * t.spontaneite * (.6 + .4 * jour)), curiosite: borne(.25 + .6 * t.curiosite), malice: borne(.15 + .45 * (t.humour + t.sarcasme) / 2 + .1 * t.excentricite), gravite: .15, complicite: borne(.2 + .4 * t.familiarite) }; }
export const neuve = (t: Traits, d: Date): Humeur => ({ ...temperament(t, heureDe(d.getTime())), date: d.getTime() });
export function humeurA(h: Humeur, t: Traits, maintenant: number, heure: number): Humeur { const B = temperament(t, heure), dt = maintenant - h.date; const f = (k: keyof typeof B) => melange(B[k], h[k], reste(dt, DEMI_VIE[k])); return { entrain: f('entrain'), curiosite: f('curiosite'), malice: f('malice'), gravite: f('gravite'), complicite: f('complicite'), date: maintenant }; }
/** Effet d'un événement réel. La valeur (résultat, réaction) module le sens de la poussée. */
export function pousser(e: Evenement): Poussee {
  const v = e.valeur ?? 0; switch (e.type) {
    case 'serie': return v >= .8 ? { entrain: .22, malice: .1, complicite: .06 } : v < .5 ? { gravite: .12, curiosite: .1, entrain: -.05 } : { entrain: .05 };
    case 'maitrise': return { entrain: .2, complicite: .08 }; case 'repousse': return { malice: Math.min(.3, .08 * (e.n ?? 1)) }; case 'decouverte': return { curiosite: .28, entrain: .1 };
    case 'reaction': return v > 0 ? { malice: .14, complicite: .1, entrain: .08 } : v < 0 ? { malice: -.4, gravite: .12, complicite: -.04 } : {}; case 'initiative': return v > 0 ? { entrain: .08, complicite: .04 } : { entrain: -.08, malice: -.05 };
    case 'ouverture': return { entrain: .08 }; case 'message': return { complicite: .012, curiosite: .02 }; case 'coupe': return { entrain: -.03 }; case 'import': return { curiosite: .15 }; case 'examen': return { gravite: .2, entrain: .08 }; case 'echec-technique': return { malice: .05, entrain: -.1 }; default: return {};
  }
}
export function appliquer(h: Humeur, p: Poussee): Humeur { const o = { ...h }; for (const [k, v] of Object.entries(p) as [keyof Poussee, number][]) { const x = o[k]; o[k] = borne(v > 0 ? x + v * (1 - x) : x + v * x); } return o; }
export function decrire(h: Humeur): string[] { const L: [string, number][] = [['curieux', h.curiosite - .72], ['malicieux', h.malice - .6], ['plein d’entrain', h.entrain - .62], ['grave', (h.gravite - .3) * 1.4], ['très complice', h.complicite - .65], ['un peu éteint', .38 - h.entrain], ['peu enclin à plaisanter', .3 - h.malice]]; const r = L.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]); return r.length ? r : ['égal à lui-même']; }
