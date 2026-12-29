import { anneeDe, type Question } from './annales';
/** Lecture des sujets scannés (texte issu d'une lecture optique, donc imparfait).
 *  On suit la suite attendue des numéros et des lettres au lieu d'exiger une mise en forme parfaite. Rien n'est inventé : une question trop abîmée est signalée, pas réparée. */
const CONF: Record<string, string> = { A: 'AÀÂÁaà4', B: 'B8ßb', C: 'C€GcÇ', D: 'DdOo0', E: 'EeFËÉÈ£' };
const MARQUE = '@&©®œŒQ£€'; const SEP = '[-—–.:)_°,={}]';
const BRUIT = /^(?:\W*\d{0,3}\W*|page\s*\d+|.{0,3})$/i;
const TITRE = /^(?:\W*)(?:[IVX]+\s*[-–.)]\s*anatomie|pr\.?\s+[A-ZÉ]{3}|[ée]preuves?\s+d|[ée]l[ée]ment\s+de|biologie cellulaire|g[ée]n[ée]tique fondamentale|bio\s*statistiques?|partie\s*\d|sant[ée] publique\s*:?$|qc[mu]\s*:\s*de la question)/i;
export interface QScan { num: number; page: number; enonce: string; props: { l: string; t: string }[]; douteux: string[]; col?: boolean }
const net = (s: string) => s.replace(/[’‘`´]/g, '’').replace(/[“”]/g, '"').replace(/\s*[|_~\\]+\s*/g, ' ').replace(/\s+([,.])/g, '$1').replace(/\s{2,}/g, ' ').replace(/^[\s.\-–:,]+/, '').replace(/[\s.,;:\-–{(<«*"'’]+$/, '').trim();
function lettre(t: string, att: number, dec: number): { i: number; r: string } | null {
  for (let i = att; i < Math.min(5, att + 3); i++) {
    const L = 'ABCDE'[i], cl = (dec ? 'FGHIJ'[i] : CONF[L]).replace(/[\]\\^-]/g, '\\$&');
    let m = t.match(new RegExp(`^[^A-Za-zÀ-ÿ0-9@&©®€£(]{0,8}([${cl}])\\s{0,2}${SEP}{1,2}\\s*(\\S.*)$`)); if (m) return { i, r: m[2] };
    if (i !== att) continue;
    // lettre entourée ou cochée à la main sur le sujet
    m = t.match(new RegExp(`^\\W{0,3}[${MARQUE}]\\w?\\s*${SEP}?\\s+(\\S.{2,})$`)); if (m) return { i, r: m[1] };
    // bruit de marge avant la lettre
    m = t.match(new RegExp(`^(.{1,14}?)\\s([${L}])\\s?${SEP}\\s*(\\S.*)$`)); if (m && !/[A-Za-zÀ-ÿ]{4}/.test(m[1])) return { i, r: m[3] };
    // lettre sans séparateur : « B Nucléosome »
    m = t.match(new RegExp(`^[^A-Za-zÀ-ÿ0-9]{0,3}(${L}|${L === 'A' ? 'À' : L === 'C' ? '€' : L})\\s?([A-ZÀ-Ý0-9].*|\\s+\\S.*)$`)); if (m && !(L === 'A' && /^\s*(?:l['’]|la |quel|propos)/i.test(m[2])) && !(L === 'E' && /^[a-z]/.test(m[2]))) return { i, r: m[2] };
  } return null;
}
export function qcmScan(pages: { n: number; t: string }[], depart = 1): QScan[] {
  const res: QScan[] = []; let c: QScan | null = null, der: { t: string } | null = null, dec = 0, att = depart;
  const fin = () => { if (c && c.enonce && c.props.length) { c.enonce = net(c.enonce); c.props = c.props.map(p => ({ l: p.l, t: net(p.t) })).filter(p => p.t).sort((a, b) => a.l.localeCompare(b.l)); if (c.props.length < 4 && !/^vrai$/i.test(c.props[0]?.t)) c.douteux.push(`${c.props.length} propositions`); if (new Set(c.props.map(p => p.l)).size < c.props.length) c.douteux.push('lettre en double'); if (c.enonce.length < 8) c.douteux.push('énoncé court'); res.push(c); } c = null; der = null; };
  for (const p of pages.filter(p => !/remplie? avec un sty|l.int[ée]rieur des cases|table de (?:student|la variable)|cttt?itit/i.test(p.t))) for (const brut of p.t.split('\n')) {
    let t = brut.replace(/\s+/g, ' ').trim(); if (!t || BRUIT.test(t) && !/[A-Z]{1,2}\d?$|\d/.test(t) || /^\d{1,2}$/.test(t)) continue;
    const q = t.match(/^[^A-Za-zÀ-ÿ0-9]{0,4}(?:question\s*n?°?\s*)?(\d{1,3})\s*(?:°?\s*[-–—.):/,{}]+|°)\s*[_\-–"“]*\s*(\S.*)$/i); const n = q ? +q[1] : 0;
    if (q && n >= att && n <= att + 4 && !(c && (c as QScan).props.length > 0 && (c as QScan).props.length < 3 && n !== att) && /[A-Za-zÀ-ÿ]{2}/.test(q[2])) { fin(); c = { num: n, page: p.n, enonce: q[2], props: [], douteux: [] }; if (n > att) c.douteux.push(`numéro ${att} non lu`); att = n + 1; dec = 0; continue; }
    if (TITRE.test(t)) { fin(); continue; } if (!c) continue; const k = c as QScan;
    const vues = k.props.map(p => p.l).join(''); const deuxCol = /^AD(?:B(?:E(?:C)?)?)?$/.test(vues) || /^AD(?:BC?)$/.test(vues) || /^AC(?:B)?$/.test(vues) && k.col; // propositions sur deux colonnes : A … D / B … E / C
    const a = deuxCol ? 'ABCDE'.split('').findIndex(l => !vues.includes(l)) : k.props.length ? 'ABCDE'.indexOf(k.props[k.props.length - 1].l) + 1 : 0;
    if (!k.props.length && /^\W{0,3}F\s?[.\-)]/.test(t)) dec = 5;
    if (a < 5) {
      const x = lettre(t, a, dec); if (x) {
        let r = x.r, i = x.i; const ajoute = (i: number, s: string) => { const o = { l: 'ABCDE'[i], t: s }; k.props.push(o); der = o; };
        // plusieurs propositions sur la même ligne
        for (;;) { const m = r.match(/^(.*?\S)\s+([B-E])\s?[.\-)]\s+(\S.*)$/); const j = m ? 'ABCDE'.indexOf(m[2]) : -1; if (m && j > i) { if (j > i + 1) k.col = true; ajoute(i, m[1]); i = j; r = m[3]; } else break; } ajoute(i, r); continue;
      }
    }
    if (der) { if ((der as { t: string }).t.length < 220) (der as { t: string }).t += ' ' + t; } else k.enonce += ' ' + t;
  } fin(); return res;
}
export function versQuestions(doc: string, nom: string, qs: QScan[], corrige?: Record<string, string>): Question[] { const annee = anneeDe(nom); return qs.map(q => { const b = corrige?.[q.num]; return { id: `${doc}-q${q.num}`, doc, page: q.page, num: String(q.num), enonce: q.enonce, props: q.props, bonnes: b && /^[A-E]+$/.test(b) && [...b].every(l => q.props.some(p => p.l === l)) ? [...b] : null, annee, origine: 'annale' as const }; }); }
