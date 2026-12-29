import type { Groupe, Relief, Struct, Sys, V3 } from './types';
import { MUSCLES, muscleDe, TERRITOIRES } from '../donnees/myologie';

export interface Cible { cle: string; nom: string; la?: string; type: 'structure' | 'groupe' | 'relief' | 'muscle'; ids: string[]; relief?: Relief; s: Sys }
interface Brut { min: V3; span: number; packs: Record<Sys, { v: number; t: number; n: number; o: number }>; structs: Struct[]; groupes: Groupe[]; reliefs: Relief[]; artic: Record<string, { c: V3; r?: number; axe?: [V3, V3] }> }

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/['’]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const VIDES = new Set('le la les l un une des du de d au aux a et ou en sur sous dans par pour avec mon ma mes ce cette ces se sa son qui que quoi est sont moi montre explique muscle muscles os nerf artere veine droit droite gauche cote deux nerveux'.split(' '));
// Les mots « génériques » pèsent peu, mais départagent (nerf radial ≠ artère radiale).
const GENRE: Record<string, RegExp> = { muscle: /muscle/, muscles: /muscle/, os: /os/, nerf: /nerf/, artere: /vaisseau/, veine: /vaisseau/ };
const SYN: [RegExp, string][] = [
  [/\bcubitus\b/, 'ulna'], [/\bnerf cubital\b/, 'nerf ulnaire'], [/\bartere cubitale\b/, 'artere ulnaire'], [/\bperone\b/, 'fibula'], [/\bperonier/g, 'fibulaire'], [/\brotule\b/, 'patella'], [/\bomoplate\b/, 'scapula'],
  [/\btrochiter\b|\bgrosse tuberosite( de l humerus)?\b|\bgrand tubercule\b/, 'tubercule majeur'], [/\btrochin\b|\bpetite tuberosite( de l humerus)?\b|\bpetit tubercule\b/, 'tubercule mineur'],
  [/\b(gouttiere|sillon|coulisse) (bicipitale)\b/, 'sillon intertuberculaire'], [/\bgouttiere (radiale|de torsion)\b|\bsillon du nerf radial\b|\bgouttiere du nerf radial\b/, 'sillon radial'], [/\bv deltoidien\b/, 'tuberosite deltoidienne'],
  [/\bsus epineux\b/, 'supra epineux'], [/\bsous epineux\b/, 'infra epineux'], [/\bsous scapulaire\b/, 'subscapulaire'], [/\bsterno cleido mastoidien\b|\bscm\b/, 'muscle sterno cleido mastoidien'],
  [/\bcrural\b/, 'femoral'], [/\bnerf circonflexe\b/, 'nerf axillaire'], [/\bnerf sciatique poplite externe\b|\bspe\b/, 'nerf fibulaire commun'], [/\btendon d achille\b/, 'tendon calcaneen'],
  [/\boreillette droite\b/, 'atrium droit'], [/\boreillette gauche\b/, 'atrium gauche'], [/\boreillettes\b/, 'atrium'], [/\b(valve )?mitrale\b/, 'valve mitrale'], [/\btricuspide\b|\bvalve tricuspide\b/, 'valve atrioventriculaire droite'],
  [/\bverticule/g, 'ventricule'], [/\bgros intestin\b/, 'gros intestin'], [/\bintestin grele\b/, 'intestin grele'], [/\boesophage\b/, 'oesophage'], [/\bepitrochlee\b/, 'epicondyle medial humerus'], [/\bepicondyle\b(?! (medial|lateral))/, 'epicondyle lateral'],
  [/\btrochlee\b/, 'trochlee humerale'], [/\bvci\b/, 'veine cave inferieure'], [/\bvcs\b/, 'veine cave superieure'], [/\biva\b/, 'artere interventriculaire anterieure'],
  [/\bsquelette\b/, 'squelette'], [/\bcerveau\b/, 'encephale'], [/\bpomme d adam\b/, 'cartilage thyroide'], [/\bvesicule\b/, 'vesicule biliaire'], [/\bsurrenale\b/, 'glande surrenale'], [/\bepiploon\b/, 'omentum'],
];
/** Ensembles usuels absents du modèle source, composés explicitement à partir de ses pièces. */
const ENSEMBLES: [string, string, RegExp, Sys][] = [
  ['Valve mitrale (atrioventriculaire gauche)', 'valve mitrale', /leaflet-of-left-atrioventricular-valve/, 'vaisseau'],
  ['Os du carpe', 'os du carpe', /^(scaphoid-bone|lunate-bone|triquetr\w+(-bone)?|pisiform(-bone)?|trapezium(-bone)?|trapezoid(-bone)?|capitate(-bone)?|hamate(-bone)?)\./, 'os'],
  ['Cœur (cavités)', 'cavites cardiaques', /^(left|right)-(ventricle|atrium)$/, 'vaisseau'],
  ['Glande thyroïde', 'thyroide', /^thyroid-gland$/, 'viscere'],
  ['Squelette', 'squelette', /^(?!x)/, 'os'],
  ['Artères coronaires', 'arteres coronaires', /coronary-artery|interventricular-artery|circumflex-artery-of-heart/, 'vaisseau'],
];
const MEMBRE = /limb|\barm\b|forearm|hand|thigh|\bleg\b|foot|deltoid|biceps|triceps|rotator|brachi|scapul|elbow|knee|ankle|hip joint|wrist|carp|gluteal|tarsa|fing|digit|glenohum|radio|ilio|pectoralis|trapez|cubital/i;

export class Catalogue {
  structs: Struct[]; groupes: Groupe[]; reliefs: Relief[]; packs: Brut['packs']; min: V3; span: number; artic: Brut['artic'];
  parId = new Map<string, Struct>(); groupeId = new Map<string, Groupe>(); reliefId = new Map<string, Relief>();
  base = {} as Record<Sys, number>;
  private index: { c: Cible; mots: string[]; n: string; poids: number }[] = [];
  private idf = new Map<string, number>();

  constructor(b: Brut) {
    Object.assign(this, { structs: b.structs, groupes: b.groupes, reliefs: b.reliefs, packs: b.packs, min: b.min, span: b.span, artic: b.artic });
    this.structs = b.structs; this.groupes = b.groupes; this.reliefs = b.reliefs; this.packs = b.packs; this.min = b.min; this.span = b.span; this.artic = b.artic;
    this.structs.forEach((s, i) => { s.i = i; this.parId.set(s.id, s); if (s.k === 0) this.base[s.s] = i; });
    this.groupes.forEach(g => this.groupeId.set(g.id, g)); this.reliefs.forEach(r => this.reliefId.set(r.id, r));
    const ajoute = (c: Cible, noms: string[], poids: number) => { for (const n of new Set(noms.map(norm))) if (n) this.index.push({ c, n, mots: n.split(' '), poids }); };
    // Muscles de la table de référence : une entrée composite (tous les chefs) par côté.
    for (const m of MUSCLES) for (const c of ['d', 'g']) {
      const ids = m.ids.map(i => this.parId.has(`${i}.${c}`) ? `${i}.${c}` : i).filter(i => this.parId.has(i));
      if (ids.length) ajoute({ cle: `m:${m.ids[0]}.${c}`, nom: m.nom, type: 'muscle', ids, s: 'muscle' }, [m.nom, 'muscle ' + m.nom, ...(m.nom.includes('(') ? [m.nom.replace(/.*\((.*)\).*/, '$1'), m.nom.replace(/\(.*\)/, '')] : [])], 1.12);
    }
    for (const s of this.structs) if (s.s !== 'insertion' && s.s !== 'peau') ajoute({ cle: s.id, nom: s.fr, la: s.la, type: 'structure', ids: [s.id], s: s.s }, [s.fr], s.s === 'lymphe' ? 0.9 : 1.05);
    for (const g of this.groupes) if (g.s !== 'peau') ajoute({ cle: g.id, nom: g.fr, la: g.la, type: 'groupe', ids: g.m, s: g.s }, [g.fr], 1);
    for (const r of this.reliefs) { const s = this.parId.get(r.de)!; ajoute({ cle: r.id, nom: r.fr, la: r.la, type: 'relief', ids: [r.de], relief: r, s: s.s }, [r.fr, `${r.fr} ${s.fr}`], r.id.startsWith('rib@') ? 0.6 : 1.02); }
    for (const [nom, cle, re, sys] of ENSEMBLES) { const ids = this.structs.filter(x => x.s === sys && re.test(x.id)).map(x => x.id); if (!ids.length) continue; const id = 'g:x-' + cle.replace(/ /g, '-'); const g: Groupe = { id, fr: nom, la: '', en: cle === 'os du carpe' ? 'carpal bones hand' : cle, m: ids, s: sys }; this.groupes.push(g); this.groupeId.set(id, g); ajoute({ cle: id, nom, type: 'groupe', ids, s: sys }, [cle, nom], 1.3); }
    const df = new Map<string, number>(); for (const e of this.index) for (const m of new Set(e.mots)) df.set(m, (df.get(m) || 0) + 1);
    for (const [m, n] of df) this.idf.set(m, Math.log(1 + this.index.length / n));
  }

  static async charger(url: string) { const r = await fetch(url); if (!r.ok) throw new Error('Catalogue anatomique introuvable'); return new Catalogue(await r.json()); }
  nomDe(id: string) { return this.parId.get(id)?.fr ?? this.groupeId.get(id)?.fr ?? this.reliefId.get(id)?.fr ?? id; }

  /** Recherche classée. `cote` : 'd' par défaut, comme dans les atlas. */
  chercher(texte: string, n = 8): (Cible & { score: number })[] {
    let q = norm(texte); const gauche = /\bgauche\b/.test(q) , droite = /\bdroite?\b/.test(q);
    for (const [a, b] of SYN) q = q.replace(a, b);
    const mots = q.split(' ').filter(Boolean), utiles = mots.filter(m => !VIDES.has(m));
    if (!mots.length) return [];
    const cible = utiles.length ? utiles : mots; const tot = cible.reduce((s, m) => s + (this.idf.get(m) ?? 5), 0);
    const genre = mots.map(m => GENRE[m]).find(Boolean);
    const out: (Cible & { score: number })[] = [];
    for (const e of this.index) {
      let s = 0;
      for (const m of cible) {
        const w = this.idf.get(m) ?? 5;
        if (e.mots.includes(m)) s += w;
        else if (m.length > 3 && e.mots.some(x => x.length > 3 && (x.startsWith(m.slice(0, Math.max(4, m.length - 2))) && Math.abs(x.length - m.length) < 4))) s += w * 0.72;
        else if (m.length > 4 && e.mots.some(x => Math.abs(x.length - m.length) < 2 && x[0] === m[0] && dist1(x, m))) s += w * 0.7;
      }
      if (!s) continue;
      const lue = e.mots.reduce((a, m) => a + (VIDES.has(m) ? 0.3 : (this.idf.get(m) ?? 5) * (cible.some(c => c === m || (c.length > 3 && m.startsWith(c.slice(0, -1)))) ? 1 : 0.42)), 0);
      let score = (s / tot) * 0.72 + Math.min(1, s / lue) * 0.28; score *= e.poids;
      if (e.n === q || e.n === cible.join(' ')) score += 0.25;
      if (genre) { if (genre.test(e.c.s)) score += 0.08; else score -= 0.12; }
      const id = e.c.type === 'relief' ? e.c.relief!.de : e.c.type === 'muscle' ? e.c.cle : e.c.ids[0];
      if (e.c.type !== 'groupe') { if (id.endsWith('.g')) score += gauche ? 0.06 : -0.06; else if (id.endsWith('.d') && gauche && !droite) score -= 0.06; }
      if (score > 0.3) out.push({ ...e.c, score });
    }
    out.sort((a, b) => b.score - a.score);
    const vus = new Set<string>(); const res: typeof out = [];
    for (const c of out) {
      const k = norm(c.nom) + (c.type === 'relief' ? c.relief!.de.replace(/\.[dg]$/, '') : ''); if (vus.has(k)) continue; vus.add(k);
      if (c.type === 'groupe') c.ids = this.unCote(c, gauche ? 'g' : 'd', /\bdeux\b|bilateral/.test(q));
      res.push(c); if (res.length >= n) break;
    }
    return res;
  }
  unCote(c: Cible, cote: string, deux = false) {
    const g = this.groupeId.get(c.cle); if (!g || deux || !MEMBRE.test(g.en)) return c.ids;
    const f = c.ids.filter(i => i.endsWith('.' + cote)); return f.length ? f : c.ids;
  }
  /** Résout un identifiant exact ou un nom français. Renvoie null si rien d'assez fiable : on n'affiche jamais « au hasard ». */
  resoudre(t: string, seuil = 0.6): Cible | null {
    const k = t.trim();
    const s = this.parId.get(k) ?? this.parId.get(k + '.d'); if (s) return { cle: s.id, nom: muscleDe(s.id)?.ids.length === 1 ? muscleDe(s.id)!.nom : s.fr, la: s.la, type: 'structure', ids: [s.id], s: s.s };
    const g = this.groupeId.get(k) ?? this.groupeId.get('g:' + k); if (g) { const c: Cible = { cle: g.id, nom: g.fr, la: g.la, type: 'groupe', ids: g.m, s: g.s }; c.ids = this.unCote(c, 'd'); return c; }
    const r = this.reliefId.get(k) ?? this.reliefId.get(k + '.d'); if (r) return { cle: r.id, nom: r.fr, la: r.la, type: 'relief', ids: [r.de], relief: r, s: this.parId.get(r.de)!.s };
    if (k.startsWith('m:')) { const e = this.index.find(x => x.c.cle === k || x.c.cle === k + '.d'); if (e) return e.c; }
    const c = this.chercher(k, 1)[0]; return c && c.score >= seuil ? c : null;
  }
  muscleRef(c: Cible) { return c.s === 'muscle' ? muscleDe(c.ids[0]) : undefined; }
  cote(id: string) { const m = id.match(/\.([dg])$/); return m ? m[1] as 'd' | 'g' : null; }
  /** Zones d'insertion dessinées dans le modèle : pour un os (toutes) ou pour un muscle (les siennes). */
  insertions(c: Cible): { patch: Struct; muscle: Cible | null; os: Struct | null }[] {
    const os = new Set(c.s === 'os' ? c.ids : []); const res: { patch: Struct; muscle: Cible | null; os: Struct | null }[] = [];
    const TEND: Record<string, string> = { 'Common extensor tendon': 'Tendon commun des extenseurs', 'Common flexor tendon': 'Tendon commun des fléchisseurs' };
    for (const s of this.structs) {
      if (s.s !== 'insertion') continue;
      if (os.size ? !(s.os && os.has(s.os)) : !this.memeMuscle(s, c)) continue;
      let mus: Cible | null = null;
      if (s.mus) { const ct = this.cote(s.id) ?? 'd'; const g = this.groupeId.get(s.mus); const ref = muscleDe(g ? g.m[0] : s.mus);
        if (ref && g) mus = { cle: `m:${ref.ids[0]}.${ct}`, nom: ref.nom, type: 'muscle', ids: ref.ids.map(i => `${i}.${ct}`).filter(i => this.parId.has(i)), s: 'muscle' };
        else mus = this.resoudre(s.mus); }
      else { const nm = TEND[s.en]; if (nm) mus = { cle: s.id, nom: nm, type: 'structure', ids: [], s: 'muscle' }; else mus = this.resoudre(s.fr, 0.75); }
      res.push({ patch: s, muscle: mus, os: s.os ? this.parId.get(s.os) ?? null : null });
    }
    return res;
  }
  private memeMuscle(s: Struct, c: Cible) {
    const ct = this.cote(c.ids[0]); if (ct && this.cote(s.id) && this.cote(s.id) !== ct) return false;
    if (s.mus && c.ids.includes(s.mus)) return true;
    const g = s.mus && this.groupeId.get(s.mus); if (g && c.ids.every(i => g.m.includes(i))) return true;
    const ref = muscleDe(c.ids[0]); if (!ref || s.mus) return false;
    return ref.ids.some(i => i.includes(norm(s.en).replace(/ /g, '-')));
  }
  reliefsDe(id: string) { return this.reliefs.filter(r => r.de === id); }
  musclesDuNerf(re: RegExp) { return MUSCLES.filter(m => re.test(m.n)); }
  territoire(nom: string) { const q = norm(nom); const k = Object.keys(TERRITOIRES).sort((a, b) => b.length - a.length).find(k => q.includes(norm(k).replace(/s$/, ''))); return k ? { cle: k, ...TERRITOIRES[k] } : null; }
}
function dist1(a: string, b: string) { // une seule faute de frappe
  if (a.length < b.length) [a, b] = [b, a]; let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) { if (a[i] !== b[j]) { if (++e > 1) return false; if (a.length > b.length) { i++; continue; } } i++; j++; } return true;
}
