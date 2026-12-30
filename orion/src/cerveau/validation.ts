import type { Action, Angle, Etape, Sys } from '../noyau/types';
import { SYSTEMES } from '../noyau/types';
import { MOUVEMENTS } from '../moteur/membres';
import { SCENES } from '../scenes/registre';
import { lireJeu } from '../../spark';
const ANGLES: Angle[] = ['avant', 'arriere', 'droite', 'gauche', 'lateral', 'medial', 'haut', 'bas', 'trois-quarts']; const A = (x: unknown) => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]).filter(s => typeof s === 'string' && s.length < 160).slice(0, 24) as string[]; const n01 = (x: unknown, d: number) => Number.isFinite(+(x as number)) && x !== null && x !== '' ? Math.min(1, Math.max(0, +(x as number))) : d; const ang = (x: unknown) => ANGLES.find(a => a === String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
/** Filtre strict : toute action hors vocabulaire est rejetée, jamais exécutée. */
export function validerAction(x: any): Action | null {
  if (!x || typeof x !== 'object') return null; const t = n01(x.t, 0); const c = A(x.cibles ?? x.cible); const o = (r: any): Action => ({ ...r, t });
  switch (x.a) {
    case 'scene': return typeof x.nom === 'string' && (Object.hasOwn(SCENES, x.nom) || x.nom === 'corps') ? o({ a: 'scene', nom: x.nom, params: x.params && typeof x.params === 'object' && JSON.stringify(x.params).length < 12000 ? x.params : {} }) : null;
    case 'etape': return typeof x.nom === 'string' || typeof x.nom === 'number' ? o({ a: 'etape', nom: x.nom }) : null; case 'param': return typeof x.cle === 'string' ? o({ a: 'param', cle: x.cle, valeur: x.valeur }) : null;
    case 'montrer': return c.length ? o({ a: 'montrer', cibles: c, garder: !!x.garder }) : null; case 'isoler': return c.length ? o({ a: 'montrer', cibles: c }) : null; case 'ajouter': return c.length ? o({ a: 'ajouter', cibles: c, opacite: n01(x.opacite, 1) }) : null;
    case 'surligner': return c.length ? o({ a: 'surligner', cibles: c, couleur: /^#[0-9a-f]{6}$/i.test(x.couleur) ? x.couleur : undefined }) : null; case 'masquer': return c.length ? o({ a: 'masquer', cibles: c }) : null; case 'transparence': return c.length ? o({ a: 'transparence', cibles: c, opacite: n01(x.opacite, .25) }) : null;
    case 'cadrer': return o({ a: 'cadrer', cibles: c.length ? c : undefined, angle: ang(x.angle), zoom: Number.isFinite(+x.zoom) && +x.zoom > 0 ? Math.min(6, Math.max(.3, +x.zoom)) : 1 }); case 'legende': return c.length ? o({ a: 'legende', cibles: c }) : null; case 'legendes': return o({ a: 'legendes', visible: x.visible !== false });
    case 'reliefs': case 'insertions': case 'trajet': return c.length ? o({ a: x.a, cible: c[0] }) : null; case 'lesion': return typeof x.nerf === 'string' ? o({ a: 'lesion', nerf: x.nerf, niveau: typeof x.niveau === 'string' ? x.niveau : undefined }) : null;
    case 'mouvement': return Object.hasOwn(MOUVEMENTS, x.nom) || x.nom === 'repos' ? o({ a: 'mouvement', nom: x.nom }) : null; case 'coupe': return ['sagittal', 'frontal', 'transversal', 'aucun'].includes(x.plan) ? o({ a: 'coupe', plan: x.plan, position: n01(x.position, .5) }) : null;
    case 'couche': return Object.hasOwn(SYSTEMES, x.systeme) ? o({ a: 'couche', systeme: x.systeme as Sys, opacite: n01(x.opacite, 1) }) : null; case 'rotation': return o({ a: 'rotation', actif: !!x.actif }); case 'reinitialiser': return o({ a: 'reinitialiser' });
  } return null;
}
export function validerEtape(x: any): Etape | null { if (!x || typeof x.dire !== 'string' || !x.dire.trim()) return null; return { dire: x.dire.trim().slice(0, 1200), ...(typeof x.ton === 'string' ? { ton: x.ton.slice(0, 20) } : {}), ...(lireJeu(x.jeu) ? { jeu: lireJeu(x.jeu) } : {}), actions: (Array.isArray(x.actions) ? x.actions : []).map(validerAction).filter((a: Action | null): a is Action => !!a).slice(0, 10), source: Array.isArray(x.source) ? x.source.filter((s: any) => typeof s?.doc === 'string').map((s: any) => ({ doc: s.doc, page: +s.page || 0 })).slice(0, 4) : undefined }; }
/** Lecture au fil de l'eau : une ligne JSON complète = une étape prête à jouer. */
export class LecteurJSONL { private pos = 0; constructor(private sur: (o: any) => void) {} lire(tout: string, fin = false) { for (;;) { const i = tout.indexOf('\n', this.pos); if (i < 0) break; this.ligne(tout.slice(this.pos, i)); this.pos = i + 1; } if (fin && this.pos < tout.length) { this.ligne(tout.slice(this.pos)); this.pos = tout.length; } } private ligne(l: string) { l = l.trim().replace(/^```\w*|```$/g, '').replace(/,$/, ''); if (!l.startsWith('{')) return; try { this.sur(JSON.parse(l)); } catch { /* ligne tronquée : ignorée */ } } }
