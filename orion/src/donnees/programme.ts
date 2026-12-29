import { norm } from '../noyau/catalogue';
import { depot, type Doc } from './depot';
/** Le programme de l'étudiant : ses cours, dans son ordre. Les questions d'annales y sont rattachées par mots-clés. */
export interface CoursProg extends Doc { module: string; titre: string; prof?: string | null; mots: string[]; ordre: number; fait: boolean; note?: string; docs?: string[]; annexe?: boolean }
export const programme = () => depot.tous<CoursProg>('programme').sort((a, b) => a.ordre - b.ordre);
const cle = (m: string) => { const n = norm(m); return n.length <= 4 ? ` ${n} ` : ` ${n}`; }; // sigle court : mot entier ; mot long : début de mot
export const motsDuTitre = (t: string) => [t, ...t.split(/[^\p{L}]+/u).filter(m => m.length > 5 && !/^(g[ée]n[ée]ralit|introduction|principes|m[ée]thodes|membre|partie|physique)/i.test(m))];
/** Cours du programme le plus proche d'une question. Aucun mot-clé trouvé : null, on ne devine pas. */
export function coursPour(enonce: string, props: string, P: CoursProg[]): CoursProg | null { const e = ` ${norm(enonce)} `, t = ` ${norm(props)} `; let b: CoursProg | null = null, m = 0; for (const c of P) { let s = 0; for (const w of c.mots) { const k = cle(w); if (k.trim().length < 2) continue; if (e.includes(k)) s += 8; s += Math.min(2, t.split(k).length - 1); } if (s > m) { m = s; b = c; } } return b; }
const VIDES = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'et', 'en', 'pr', 'pre', 'pdf', 'pptx', 'docx', 'cours', 'a', 'au', 'aux', 's1', 's2']);
const mots = (s: string) => new Set(norm(s).split(' ').filter(m => m && !VIDES.has(m)));
/** Rattache un fichier à un cours d'après son nom, si presque tous les mots du titre y sont. */
export function coursDuFichier(nom: string, P: CoursProg[]): CoursProg | null { const N = mots(nom); let b: CoursProg | null = null, m = .74; for (const c of P) { const T = mots(c.titre); if (!T.size) continue; const k = [...T].filter(x => N.has(x)).length, s = k / T.size + k / 1000; if (s > m) { m = s; b = c; } } return b; }
