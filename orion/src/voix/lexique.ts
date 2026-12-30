/**
 * Ce que le modèle vocal lit de travers en français médical, réécrit comme on le prononce (l'écran ne change pas).
 * Chaque règle répond à une faute entendue par une transcription automatique ; les sigles épelés avec des tirets
 * sont la forme la mieux reconnue des six essayées. S'applique après `prononcer`.
 */
const LETTRES: Record<string, string> = { A: 'a', B: 'bé', C: 'cé', D: 'dé', E: 'e', F: 'effe', G: 'gé', H: 'ache', I: 'i', J: 'ji', K: 'ka', L: 'elle', M: 'emme', N: 'enne', O: 'o', P: 'pé', Q: 'ku', R: 'erre', S: 'esse', T: 'té', U: 'u', V: 'vé', W: 'doublevé', X: 'ixe', Y: 'igrec', Z: 'zède' };
const epeler = (s: string) => [...s.replace(/[\s.]/g, '')].map(c => LETTRES[c] ?? c).join('-');
/** Sigles qui se lisent comme des mots. */
const MOTS = new Set('SIDA SAMU PACES PASS LAS CROUS OTAN BIP LASER COVID SRAS CREST DRESS ORION JARVIS TESS STARK'.split(' '));
const ORD = ['', 'premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième', 'dixième', 'onzième', 'douzième', 'treizième', 'quatorzième', 'quinzième', 'seizième', 'dix-septième', 'dix-huitième', 'dix-neuvième', 'vingtième'];
const romain = (r: string) => { const V: Record<string, number> = { I: 1, V: 5, X: 10 }; return [...r].reduce((a, c, i) => a + (V[c] < (V[r[i + 1]] ?? 0) ? -V[c] : V[c]), 0); };
const PAR: Record<string, string> = { L: 'litre', l: 'litre', min: 'minute', h: 'heure', j: 'jour', kg: 'kilo', s: 'seconde', millilitres: 'millilitre', jour: 'jour' };
const M: [RegExp, string | ((...a: any[]) => string)][] = [
  [/\bNa\+/g, 'sodium'], [/\bK\+/g, 'potassium'], [/\bCa(2\+|\+\+)/g, 'calcium'], [/\bMg2\+/g, 'magnésium'], [/\bH\+/g, 'protons'], [/\bCl-(?![a-z])/g, 'chlorure'], [/\bNAD\+/g, 'NAD plus'],
  [/\bARNm\b/g, 'ARN messager'], [/\bARNt\b/g, 'ARN de transfert'], [/\bARNr\b/g, 'ARN ribosomique'], [/\bHbA1c\b/gi, 'hémoglobine glyquée'], [/\bIg([GAMED])\b/g, 'IG$1'], [/\bPa(CO|O)\s?2/g, 'PA$1 2'], [/\bS([ap])O\s?2/g, 'SAO 2'], [/\bpH\b/g, 'PH'], [/\bTEP\b/g, 'tèpe'],
  [/\b(nerfs?|type|stade|grade|facteurs?|phase|classe|complexe|angiotensine|paire|cycline|groupe)\s([IVX]{1,5})\b/gi, (m, a, r) => r === r.toUpperCase() ? `${a} ${romain(r)}` : m], [/\b([IVX]{1,5})e\b/g, (m, r) => ORD[romain(r)] ?? m], [/\b(\d{1,2})e\b/g, (m, n) => ORD[+n] ?? m], [/\b1re\b/g, 'première'], [/\b1er\b/g, 'premier'],
  [/-(\d),(\d)-/g, ' $1 $2 '], [/(\d),(\d)/g, '$1 virgule $2'], [/(\d)\s*\^\s*(\d+)/g, '$1 puissance $2'], [/\s*°\s?C\b/g, ' degrés'], [/\b(\d+)\s*h\s*(\d\d)\b/g, '$1 heures $2'],
  [/\bmmol\b/g, 'millimoles'], [/\b(?:mu|µ)mol\b/g, 'micromoles'], [/\bmol\b/g, 'moles'], [/\bmg\b/g, 'milligrammes'], [/\b(?:mu|µ)g\b/g, 'microgrammes'], [/(\d) g\b/g, '$1 grammes'], [/\bkg\b/g, 'kilos'], [/\bcm\b/g, 'centimètres'], [/\bmm\b/g, 'millimètres'], [/(\d) L\b/g, '$1 litres'], [/\s*\/\s*(L|l|min|h|j|kg|s|millilitres|jour)\b/g, (_, u) => ' par ' + PAR[u]],
  [/\bDr\b\.?/g, 'docteur'], [/\bPr\b\.?/g, 'professeur'], [/\bMr\b\.?/g, 'monsieur'], [/\bex\.\s/g, 'exemple '],
  [/(f|F)(?:œ|oe)tus/g, '$1étusse'], [/(?:œ|Œ|oe)(?=sophag|d[èé]m)/g, 'é'], [/(?:œ|Œ|oe)(?=str[oa])/g, 'e'], [/c(?:œ|oe)(?=li)/gi, 'cé'], [/c(?:æ|ae|œ)cum/gi, 'sécome'], [/ischi(?=on|o|a)/gi, 'iski'], [/\bde His\b/g, 'de Hisse'],
  [/d[ée]shy(?=dr)/gi, 'dézi'], [/phospho(?=[a-z]{4})/gi, 'phospho-'], [/fructo(?=kinase|se-)/gi, 'fructo-'], [/\b([Oo])xyh[ée]moglobine/g, '$1xi-émoglobine'],
];
export function pourSignature(t: string): string {
  let s = t; for (const [r, x] of M) s = s.replace(r, x as string);
  return s.replace(/\b[A-Z](?:\s[A-Z])+\b/g, epeler).replace(/\b([A-Z]{2,6})(\d{0,3})\b/g, (m, a: string, d: string) => (MOTS.has(a) ? a[0] + a.slice(1).toLowerCase() : epeler(a)) + (d ? ' ' + d : '')).replace(/\b([BCDFGHJKLMNPQRSTVWXZO])\s?(\d{1,3})\b/g, (_, l, d) => LETTRES[l] + ' ' + d).replace(/\s+/g, ' ');
}
