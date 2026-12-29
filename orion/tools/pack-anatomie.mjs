// Transforme l'export Blender brut (tools/export-anatomie.py) en paquets compressés par système.
// Usage : node tools/pack-anatomie.mjs <dossier raw> <TA2.csv>
import fs from 'node:fs';
import { MeshoptSimplifier as S, MeshoptEncoder as E } from 'meshoptimizer';
await S.ready; await E.ready;
const [raw, ta2] = process.argv.slice(2);
const out = 'public/anatomie';
const man = JSON.parse(fs.readFileSync(raw + '/man.json'));
const vb = fs.readFileSync(raw + '/v.bin'), ib = fs.readFileSync(raw + '/i.bin');
const V = new Float32Array(vb.buffer, vb.byteOffset, vb.length / 4), I = new Uint32Array(ib.buffer, ib.byteOffset, ib.length / 4);

// ---------- Terminologie : Terminologia Anatomica 2 (anglais → français, latin) ----------
const TA = new Map();
for (const l of fs.readFileSync(ta2, 'utf8').split('\n')) {
  const p = l.trim().replace(/^"|"$/g, '').split(';');
  if (/^\d+$/.test(p[0]) && p[1]) TA.set(p[1].trim().toLowerCase(), { ta: +p[0], la: (p[2] || '').trim(), fr: (p[3] || '').trim().replace(/^\./, '') });
}
const ORD = { first: ['premier', 'première', 1], second: ['deuxième', 'deuxième', 2], third: ['troisième', 'troisième', 3], fourth: ['quatrième', 'quatrième', 4], fifth: ['cinquième', 'cinquième', 5], sixth: ['sixième', 'sixième', 6], seventh: ['septième', 'septième', 7], eighth: ['huitième', 'huitième', 8], ninth: ['neuvième', 'neuvième', 9], tenth: ['dixième', 'dixième', 10], eleventh: ['onzième', 'onzième', 11], twelfth: ['douzième', 'douzième', 12] };
const DOIGT = { first: 'pouce', second: 'index', third: 'majeur', fourth: 'annulaire', fifth: 'petit doigt' };
const ORTEIL = { first: 'hallux', second: 'deuxième orteil', third: 'troisième orteil', fourth: 'quatrième orteil', fifth: 'petit orteil' };
const PH = { proximal: 'proximale', middle: 'moyenne', distal: 'distale' };
const DIVERS = {
  'artery of central sulcus': 'Artère du sillon central', 'artery of precentral sulcus': 'Artère du sillon précentral', 'anterior temporal branch': 'Branche temporale antérieure', 'posterior temporal branch': 'Branche temporale postérieure',
  'branch to angular gyrus': 'Branche du gyrus angulaire', 'temporo-occipital branch': 'Branche temporo-occipitale', 'lateral frontobasal artery': 'Artère frontobasale latérale', 'prefrontal artery': 'Artère préfrontale', 'posterior parietal artery': 'Artère pariétale postérieure',
  'middle genicular artery': 'Artère moyenne du genou', 'articular capsule of elbow joint': 'Capsule articulaire du coude', 'articular capsule of knee joint': 'Capsule articulaire du genou', 'articular capsule of radiocarpal joint': 'Capsule articulaire radio-carpienne',
  'articular capsules of metacarpophalangeal joints': 'Capsules articulaires métacarpo-phalangiennes', 'coracobrachial bursa': 'Bourse du coraco-brachial', 'subcutaneous acromial bursa': 'Bourse subcutanée acromiale', 'lunate sulcus': 'Sillon semi-lunaire',
  'node of arch of azygos vein': "Nœud de l'arc de la veine azygos", 'node of ligamentum arteriosum': 'Nœud du ligament artériel', 'tendon sheath of extensors carpi radialis': 'Gaine des tendons des extenseurs radiaux du carpe',
  'middle cerebral artery (m1-segment)': 'Artère cérébrale moyenne (segment M1)', 'middle cerebral artery (m3-segment)': 'Artère cérébrale moyenne (segment M3)', 'middle cerebral artery (m3 segment)': 'Artère cérébrale moyenne (segment M3)',
  'insular branches of middle cerebral artery (m2-segment)': "Branches insulaires de l'artère cérébrale moyenne (segment M2)", 'proximal lateral striate branches': 'Branches striées latérales proximales', 'distal lateral striate branches': 'Branches striées latérales distales',
  atlas: 'Atlas (C1)', 'heart': 'Cœur',
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function regle(b) {
  let m;
  if (DIVERS[b]) return DIVERS[b];
  if ((m = b.match(/^vertebra ([ctl])(\d+)$/))) return `Vertèbre ${m[1].toUpperCase()}${m[2]}`;
  if ((m = b.match(/^(\w+) rib$/)) && ORD[m[1]]) return `${cap(ORD[m[1]][1])} côte`;
  if ((m = b.match(/^costal cartilage of (\w+) rib$/))) return `Cartilage de la ${ORD[m[1]][1]} côte`;
  if ((m = b.match(/^(\w+) metacarpal bone$/))) return `${cap(ORD[m[1]][0])} métacarpien`;
  if ((m = b.match(/^(\w+) metatarsal bone$/))) return `${cap(ORD[m[1]][0])} métatarsien`;
  if ((m = b.match(/^(\w+) phalanx of (\w+) finger of (hand|foot)$/))) {
    const d = (m[3] === 'hand' ? DOIGT : ORTEIL)[m[2]];
    return `Phalange ${PH[m[1]]} ${/^[aeiouh]/.test(d) && d !== 'hallux' ? "de l'" : d === 'hallux' ? "de l'" : 'du '}${d}`;
  }
  if ((m = b.match(/^(upper|lower) (.+?)( tooth)?$/))) {
    const h = m[1] === 'upper' ? 'supérieure' : 'inférieure', hm = m[1] === 'upper' ? 'supérieur' : 'inférieur';
    const t = { canine: `Canine ${h}`, 'first molar': `Première molaire ${h}`, 'second molar': `Deuxième molaire ${h}`, 'first premolar': `Première prémolaire ${h}`, 'second premolar': `Deuxième prémolaire ${h}`, 'lateral incisor': `Incisive latérale ${h}`, 'medial incisor': `Incisive centrale ${h}` }[m[2]];
    if (t) return t;
  }
  return null;
}
const baseOf = n => n.replace(/\.(o|e)?\d*(l|r)$|\.(o|e)\d*$|\.[gstij]$/, '').trim();
// Coquilles présentes dans la source TA2, corrigées ici.
const COQ = [[/Throchl/g, 'Trochl'], [/porotid/g, 'parotid'], [/fasceau/g, 'faisceau'], [/mo[ëe]lle/g, 'moelle'], [/^Facia/, 'Fascia'], [/Musclé/g, 'Muscle'], [/hipaxi/g, 'hypaxi'], [/épiaxi/g, 'épaxi'], [/pevien/g, 'pelvien'], [/phrayng/g, 'pharyng'], [/tète/g, 'tête'], [/Artcul/g, 'Articul'], [/\bOe/g, 'Œ'], [/\boe/g, 'œ'], [/coeur/g, 'cœur'], [/^Epi/, 'Épi'], [/ouïe/g, 'ouïe'], [/Bassinet\/ pelvis rénal/, 'Pelvis rénal (bassinet)'], [/^Cerveau\/ /, 'Cerveau / '], [/lombaux/g, 'lombaires'], [/avant bras/g, 'avant-bras'], [/\binf\.$/, 'inférieur'], [/\bsup\.$/, 'supérieur']];
const corrige = f => { for (const [a, b] of COQ) f = f.replace(a, b); return f.replace(/^\(([^()]*)\)$/, '$1'); };
const cleanFr = f => cap(corrige(f.replace(/\s*\(\*?[^)]*\*\)/g, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim()));
const inconnus = new Set();
function nom(b) {
  const k = b.toLowerCase().replace(/\s+/g, ' ').trim();
  const t = TA.get(k) || TA.get(k + ' muscle') || TA.get(k.replace(/ muscle$/, '')) || TA.get(k.replace(/'$/, '')) || TA.get(k.replace(/\s*\(.*\)|\*/g, '').trim());
  const r = regle(k);
  if (r) return { fr: r, la: t?.la || '', ta: t?.ta || 0 };
  if (t && t.fr) return { fr: cleanFr(t.fr), la: t.la, ta: t.ta };
  inconnus.add(b); return { fr: b, la: t?.la || '', ta: t?.ta || 0, brut: 1 };
}
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- Géométrie ----------
const ERR = { os: 3e-4, insertion: 4e-4, articulation: 5e-4, muscle: 6e-4, vaisseau: 5e-4, lymphe: 1e-3, nerf: 6e-4, viscere: 5e-4, peau: 6e-4 };
const MAXT = { os: 9000, muscle: 2600, nerf: 2200, viscere: 5000, vaisseau: 3000, peau: 3000, articulation: 1500, insertion: 800, lymphe: 250 };
const JUNK = /\?\?|^\?x|Meridians|Equator|External axis|Internal axis/;
const MIN = [-1.2, -0.6, -0.1], SPAN = 2.4; // mètres ; pas de quantification = 0,037 mm
const bySys = {};
for (const s of man.structs) if (!JUNK.test(s.n)) (bySys[s.sys] ??= []).push(s);
const structs = [], idOf = new Map(), packs = {};
const used = new Set();
let total = 0;
for (const [sys, list] of Object.entries(bySys)) {
  const vs = [], is = []; let vn = 0; const n0 = structs.length;
  for (const s of list) {
    // Soudure des sommets par position, puis simplification à erreur bornée.
    const map = new Map(), pos = [], rem = new Uint32Array(s.vc);
    for (let i = 0; i < s.vc; i++) {
      const x = V[(s.vo + i) * 3], y = V[(s.vo + i) * 3 + 1], z = V[(s.vo + i) * 3 + 2];
      const k = Math.round(x * 2e4) + ',' + Math.round(y * 2e4) + ',' + Math.round(z * 2e4);
      let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(x, y, z); } rem[i] = j;
    }
    let idx = []; for (let i = 0; i < s.ic; i += 3) { const a = rem[I[s.io + i]], b = rem[I[s.io + i + 1]], c = rem[I[s.io + i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
    if (!idx.length) continue;
    const P = new Float32Array(pos); let ind = new Uint32Array(idx);
    let big = /^(Humerus|Scapula|Radius|Ulna|Femur|Hip bone|Heart|.*ventricle|.*atrium|Tibia)/.test(s.n);
    let err = ERR[sys] * (big ? 0.4 : 1);
    [ind] = S.simplify(ind, P, 3, 0, err, ['ErrorAbsolute']);
    const cible = MAXT[sys] * (big ? 1.6 : 1) * 3;
    if (ind.length > cible) [ind] = S.simplify(ind, P, 3, cible, err * 6, ['ErrorAbsolute']);
    if (!ind.length) continue;
    const m2 = new Map(), si = structs.length - n0; let area = 0; const c = [0, 0, 0], mn = [9, 9, 9], mx = [-9, -9, -9];
    const at = (i, k) => P[i * 3 + k];
    for (let t = 0; t < ind.length; t += 3) {
      const [a, b, d] = [ind[t], ind[t + 1], ind[t + 2]];
      const u = [0, 1, 2].map(k => at(b, k) - at(a, k)), w = [0, 1, 2].map(k => at(d, k) - at(a, k));
      const ar = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; area += ar;
      for (let k = 0; k < 3; k++) c[k] += ar * (at(a, k) + at(b, k) + at(d, k)) / 3;
    }
    for (const i of ind) {
      let j = m2.get(i);
      if (j === undefined) { j = vn++; m2.set(i, j); for (let k = 0; k < 3; k++) { const v = at(i, k); mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); vs.push(Math.max(0, Math.min(65535, Math.round((v - MIN[k]) / SPAN * 65535)))); } vs.push(si); }
      is.push(j);
    }
    total += ind.length / 3;
    const b = baseOf(s.n), m = s.n.match(/\.(o|e)?(\d*)(l|r)?$/), cote = m?.[3] || '';
    let id = slug(b) + (sys === 'insertion' ? (m?.[1] === 'o' ? '-origine' : '-terminaison') + (m?.[2] || '') : '') + (cote ? '.' + (cote === 'r' ? 'd' : 'g') : '');
    while (used.has(id)) id += "'"; used.add(id);
    idOf.set(s.n, id);
    structs.push({ id, ...nom(b), en: b, s: sys, k: si, c: c.map(v => +(v / area).toFixed(4)), b: [...mn, ...mx].map(v => +v.toFixed(4)), p: s.p, col: s.c, cote, oe: sys === 'insertion' ? m?.[1] : undefined, src: s });
  }
  // Optimisation du cache de sommets puis encodage meshopt.
  let ind = new Uint32Array(is); const vtx = new Uint16Array(vs);
  const [remap, unique] = E.reorderMesh(ind, true, true);
  const v2 = new Uint16Array(unique * 4);
  for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) v2.set(vtx.subarray(i * 4, i * 4 + 4), remap[i] * 4);
  const ev = E.encodeVertexBuffer(new Uint8Array(v2.buffer), unique, 8), ei = E.encodeIndexBuffer(new Uint8Array(ind.buffer), ind.length, 4);
  const head = new Uint32Array([0x4e4f524f, unique, ind.length, ev.length, ei.length]);
  fs.writeFileSync(`${out}/${sys}.bin`, Buffer.concat([Buffer.from(head.buffer), ev, ei]));
  packs[sys] = { v: unique, t: ind.length / 3, n: structs.length - n0, o: 20 + ev.length + ei.length };
  console.log(sys, packs[sys]);
}
console.log('triangles', total);

// ---------- Groupes (hiérarchie .g) ----------
const G = new Map(man.groups.filter(g => g.n.endsWith('.g')).map(g => [g.n, g]));
const pere = new Map(); for (const g of man.groups) pere.set(g.n, g.p); for (const s of man.structs) pere.set(s.n, s.p);
const membres = new Map();
for (const s of structs) {
  if (s.s === 'insertion') continue;
  let p = s.p, d = 0;
  while (p && d++ < 14) { if (G.has(p)) { if (!membres.has(p)) membres.set(p, []); membres.get(p).push(s.id); } p = pere.get(p); }
}
const byId = new Map(structs.map(s => [s.id, s]));
const groupes = [];
for (const [n, m] of membres) { const b = baseOf(n); if (m.length > 600) continue; groupes.push({ id: 'g:' + slug(b), ...nom(b), en: b, m, s: byId.get(m[0]).s }); }

// ---------- Relations : insertions, innervation ----------
const liens = [];
for (const s of structs) if (s.s === 'insertion') {
  const os = idOf.get(s.p); const b = slug(s.en), sfx = s.cote ? '.' + (s.cote === 'r' ? 'd' : 'g') : '';
  s.mus = [b + sfx, b, 'g:' + b].find(x => byId.has(x) || groupes.some(g => g.id === x)) || null; s.os = os && byId.get(os)?.s === 'os' ? os : null;
}
// L'innervation n'est volontairement PAS dérivée des collections Z-Anatomy : on y a relevé des erreurs.

// ---------- Reliefs (points anatomiques) ----------
const reliefs = [];
let far = 0;
for (const l of man.landmarks) {
  if (!l.pts?.length) continue;
  let p = l.p, anc = null, d = 0; while (p && d++ < 6) { if (idOf.has(p)) { anc = p; break; } p = pere.get(p); }
  if (!anc) continue; const s = byId.get(idOf.get(anc)); if (!s || s.s === 'insertion') continue;
  const b = baseOf(l.n); if (b === s.en) continue;
  let best = null;
  for (const q of l.pts) { let dm = 1e9; for (let i = 0; i < s.src.vc; i++) { const o = (s.src.vo + i) * 3, dd = (V[o] - q[0]) ** 2 + (V[o + 1] - q[1]) ** 2 + (V[o + 2] - q[2]) ** 2; if (dd < dm) dm = dd; } if (!best || dm < best[1]) best = [q, dm]; }
  const dist = Math.sqrt(best[1]); if (dist > 0.012) { far++; continue; }
  let id = slug(b) + '@' + s.id; if (used.has(id)) continue; used.add(id);
  reliefs.push({ id, ...nom(b), en: b, de: s.id, c: best[0].map(v => +v.toFixed(4)) });
}
// ---------- Centres articulaires (géométrie mesurée sur le modèle) ----------
const R = id => reliefs.find(r => r.id === id)?.c;
const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
function sphere(id, pres, r) { // moindres carrés sur les sommets proches du relief
  const s = byId.get(id).src, A = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]); let n = 0;
  for (let i = 0; i < s.vc; i++) { const o = (s.vo + i) * 3, p = [V[o], V[o + 1], V[o + 2]]; if (Math.hypot(p[0] - pres[0], p[1] - pres[1], p[2] - pres[2]) > r) continue; n++; const row = [2 * p[0], 2 * p[1], 2 * p[2], 1, p[0] ** 2 + p[1] ** 2 + p[2] ** 2]; for (let a = 0; a < 4; a++) for (let b = 0; b < 5; b++) A[a][b] += row[a] * row[b]; }
  for (let c = 0; c < 4; c++) { let p = c; for (let r2 = c; r2 < 4; r2++) if (Math.abs(A[r2][c]) > Math.abs(A[p][c])) p = r2;[A[c], A[p]] = [A[p], A[c]]; for (let r2 = 0; r2 < 4; r2++) if (r2 !== c) { const f = A[r2][c] / A[c][c]; for (let k = c; k < 5; k++) A[r2][k] -= f * A[c][k]; } }
  const c = [0, 1, 2].map(k => A[k][4] / A[k][k]); return { c, r: Math.sqrt(A[3][4] / A[3][3] + c[0] ** 2 + c[1] ** 2 + c[2] ** 2), n };
}
const artic = {};
const ext = (id, k, sens) => { const s = byId.get(id).src; let b = null; for (let i = 0; i < s.vc; i++) { const o = (s.vo + i) * 3; if (!b || sens * V[o + k] > sens * b[k]) b = [V[o], V[o + 1], V[o + 2]]; } return b; };
for (const c of ['d', 'g']) {
  const S1 = sphere('humerus.' + c, R('head-of-humerus@humerus.' + c), 0.03), H1 = sphere('femur.' + c, R('head-of-femur@femur.' + c), 0.028);
  const el = R('lateral-epicondyle-of-humerus@humerus.' + c), em = R('medial-epicondyle-of-humerus@humerus.' + c);
  const carp = ['capitate-bone.' + c, 'lunate-bone.' + c].map(i => byId.get(i)?.c).filter(Boolean);
  const mcp = ['second', 'third', 'fourth', 'fifth'].map(o => ext(`${o}-metacarpal-bone.${c}`, 2, -1));
  const kl = R('lateral-epicondyle-of-femur@femur.' + c) || ext('femur.' + c, 2, -1), km = R('medial-epicondyle-of-femur@femur.' + c) || kl;
  artic['epaule.' + c] = { c: S1.c, r: S1.r }; artic['coude.' + c] = { c: mid(el, em), axe: [el, em] };
  artic['radio.' + c] = { c: ext('radius.' + c, 2, 1), axe: [ext('radius.' + c, 2, 1), ext('ulna.' + c, 2, -1)] };
  artic['poignet.' + c] = { c: carp.length === 2 ? mid(carp[0], carp[1]) : ext('radius.' + c, 2, -1) }; artic['doigts.' + c] = { c: mcp[1], axe: [mcp[0], mcp[3]] };
  artic['hanche.' + c] = { c: H1.c, r: H1.r }; artic['genou.' + c] = { c: mid(kl, km), axe: [kl, km] }; artic['cheville.' + c] = { c: byId.get('talus.' + c).c };
}
for (const k in artic) { artic[k].c = artic[k].c.map(v => +v.toFixed(4)); if (artic[k].axe) artic[k].axe = artic[k].axe.map(p => p.map(v => +v.toFixed(4))); }
console.log(artic);
console.log('reliefs', reliefs.length, 'écartés (point trop loin de la structure)', far, '| groupes', groupes.length, '| noms sans traduction', inconnus.size, [...inconnus].slice(0, 80));
for (const s of structs) { delete s.src; delete s.p; delete s.col; if (!s.cote) delete s.cote; if (!s.oe) delete s.oe; if (s.mus === null) delete s.mus; }
fs.writeFileSync(out + '/catalogue.json', JSON.stringify({ version: 1, min: MIN, span: SPAN, packs, structs, groupes, reliefs, artic }));
