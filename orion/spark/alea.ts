/** Hasard reproductible : injecté partout, donc testable. */
export type Alea = () => number;
export function graine(n: number): Alea { let a = n >>> 0 || 1; return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const melange = (a: number, b: number, k: number) => a + (b - a) * k;
/** Décroissance exponentielle : part restante après `dt` pour une demi-vie donnée. */
export const reste = (dt: number, demiVie: number) => Math.pow(.5, Math.max(0, dt) / demiVie);
/** Tirage pondéré. Rend null si tous les poids sont nuls. */
export function tirer<T>(L: { v: T; p: number }[], r: Alea): T | null { const s = L.reduce((a, x) => a + Math.max(0, x.p), 0); if (s <= 0) return null; let k = r() * s; for (const x of L) { k -= Math.max(0, x.p); if (k < 0) return x.v; } return L[L.length - 1].v; }
/** Délai avant le prochain événement d'un processus de Poisson : imprévisible, jamais périodique. */
export const attente = (tauxParHeure: number, r: Alea) => -Math.log(1 - Math.min(.999999, r())) / Math.max(1e-6, tauxParHeure) * 36e5;
export const HEURE = 36e5, JOUR = 864e5;
/** Heure de la personne, pas celle de la machine : un serveur éloigné raisonne dans son fuseau à elle. */
let FZ: string | undefined, FH: Intl.DateTimeFormat | null = null, FJ: Intl.DateTimeFormat | null = null; export function definirFuseau(z?: string) { if (z === FZ) return; try { FH = z ? new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', hourCycle: 'h23' }) : null; FJ = z ? new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }) : null; FZ = z; } catch { FZ = undefined; FH = FJ = null; } }
export const heureDe = (t: number) => FH ? +FH.format(t) : new Date(t).getHours(); export const jourDe = (t: number) => FJ ? FJ.format(t) : new Date(t).toDateString();
export const dateTexte = (t: number) => new Date(t).toLocaleString('fr-FR', { ...(FZ ? { timeZone: FZ } : {}), weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const VIDES = new Set('interessant interessante explique expliquer raconte raconter montre montrer continue continuer question questions reponse vraie effectivement exactement evidemment maintenant toujours quelqu chaque savoir comprendre compris merci parfait super genial bonjour bonsoir salut daccord accord pense penser crois sais dites dites parle parler penses pensez regarde alors apres aussi autre autres avant avec avoir beaucoup bien cela celle celui cependant ces cest cette ceux chaque chose comme comment dans depuis des deux dire dois donc dont elle elles encore entre est etait etre faire fait faut fois font ici ils jai jamais jour juste leur leurs mais meme memes mes moi moins mon monsieur nous notre orion oui par parce parle pas pendant peu peut peux plus pour pourquoi pouvez premiere quand que quel quelle quelles quels quelque qui quoi rien sans sera ses seul seulement sont sous suis sur tout toute toutes tous tres trop une unes vais vas vers veut veux voir votre vous vraiment'.split(' '));
/** Mots porteurs de sens, pour rapprocher deux textes sans modèle. */
export const mots = (t: string) => [...new Set(norm(t).split(' ').filter(m => m.length > 3 && !VIDES.has(m)).map(racine))];
export const racine = (m: string) => m.length > 6 ? m.replace(/(issements?|ements?|ations?|iques?|ites?|euses?|eurs?|ales?|aux|ees?|es|s)$/, '') : m.replace(/s$/, '');
export const parente = (a: string[], b: string[]) => { if (!a.length || !b.length) return 0; const B = new Set(b); const c = a.filter(x => B.has(x)).length; return c / Math.sqrt(a.length * b.length); };
let n = 0; export const id = (p: string, date: number, r: Alea) => p + date.toString(36) + (++n % 1296).toString(36) + Math.floor(r() * 46656).toString(36);
