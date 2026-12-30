/**
 * La transcription entend « l'Umer russe » quand on dit « l'humérus ». On ne devine rien : un groupe de un à trois mots
 * n'est remplacé que s'il se prononce exactement comme un terme connu (anatomie de l'atlas, vocabulaire de base).
 */
const BASE = 'humérus fémur radius ulna scapula clavicule sternum tibia fibula péroné astragale calcanéum scaphoïde ischion psoas œsophage duodénum jéjunum iléon cæcum côlon pancréas hépatocyte néphron glomérule hypophyse hypothalamus thyroïde myéline axone synapse dendrite neurone mitochondrie ribosome cytosol glycolyse glycogène glucose insuline glucagon pyruvate hexokinase phosphofructokinase acétylcholine noradrénaline adrénaline dopamine sérotonine hémoglobine myoglobine actine myosine sarcomère diastole systole ventricule oreillette myocarde péricarde endocarde artère artériole capillaire lymphocyte macrophage neutrophile immunoglobuline anticorps antigène fœtus placenta chromosome mitose méiose transcription traduction réplication sodium potassium calcium natrémie kaliémie œdème ischémie nécrose apoptose sensibilité spécificité prévalence incidence'.split(' ');
export const cle = (t: string) => t.toLowerCase().replace(/ç/g, 'ss').replace(/œ|oe/g, 'e').replace(/æ|ae/g, 'e').normalize('NFD').replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/sch|sh/g, 'S').replace(/ch(?=[rlo])/g, 'k').replace(/ch/g, 'S').replace(/h/g, '').replace(/(?:qu|q|c(?![eiy])|k)/g, 'k').replace(/c/g, 's').replace(/g(?=[eiy])/g, 'j').replace(/y/g, 'i').replace(/z/g, 's').replace(/eau|au/g, 'o').replace(/ai|ei/g, 'e').replace(/(.)\1+/g, '$1').replace(/es?$/, '').replace(/(.)\1+/g, '$1');
let V = new Map<string, string>(), connus = new Set<string>();
/** « cellules » et « cellule » : un accord, pas une erreur d'écoute. */
const racine = (m: string) => m.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').replace(/(es|e|s|x)$/, '');
/** Mots de l'atlas, une fois celui-ci chargé. */
export function apprendre(noms: string[]) { V = new Map(); connus = new Set(); for (const m of [...BASE, ...noms.flatMap(n => n.split(/[^\p{L}-]+/u))]) { const x = m.toLowerCase(), k = cle(x); connus.add(x); if (k.length > 4 && !V.has(k)) V.set(k, x); } }
export function corriger(t: string): string {
  if (!V.size) apprendre([]); const P = t.split(/([^\p{L}-]+)/u), mot = (i: number) => P[i * 2], N = (P.length + 1) / 2; let s = '', i = 0;
  while (i < N) {
    let n = 0, v: string | undefined;
    for (const k of [3, 2, 1]) { if (i + k > N) continue; const M = Array.from({ length: k }, (_, j) => mot(i + j)); if (M.some(m => !m || k > 1 && m.length < 2 || /^-|-$/.test(m)) || k > 1 && connus.has(M[0].toLowerCase()) || Array.from({ length: k - 1 }, (_, j) => P[(i + j) * 2 + 1]).some(x => x !== ' ') || M.every(m => connus.has(m.toLowerCase()))) continue; const c = cle(M.join('')); if (k > 1 && c.length < 6) continue; v = V.get(c); if (v && k === 1 && racine(v) === racine(M[0])) v = undefined; if (v) { n = k; break; } }
    s += v ?? mot(i); i += n || 1; s += P[i * 2 - 1] ?? '';
  }
  return s;
}
