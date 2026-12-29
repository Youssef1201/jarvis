// Cinématique pédagogique simplifiée : chaîne articulaire + poids calculés par sommet.
// SIMPLIFICATION ASSUMÉE : la scapula et la clavicule restent fixes, les tissus mous suivent par interpolation.
import type { Catalogue } from '../noyau/catalogue';
import type { Struct, V3 } from '../noyau/types';

export const ARTIC = ['epaule', 'coude', 'poignet', 'doigts', 'prono'] as const; // jambe : hanche, genou, cheville, orteils(—), —
export type Rot = { pivot: V3; axe: V3; angle: number };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3) => Math.hypot(...a), nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dseg = (p: V3, a: V3, b: V3) => { const ab = sub(b, a), t = Math.min(1, Math.max(0, dot(sub(p, a), ab) / dot(ab, ab))); return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t); };

const TRONC = /serratus|intercost|(external|internal)-(abdominal-)?oblique|oblique-muscle-of|rectus-abdom|transversus-(abdom|thorac)|rib|thorac|diaphragm|erector|spinalis|longissimus|iliocost|multifid|rotatores|levator|quadratus-lumb|psoas|breast|mammary|subclavius|pectoralis-minor|rhomboid|trapez|gluteal-region|abdom|lumbar|hypochond|inguin|scapula|clavic|acromio|supraspinous|subscapular|vertebr|parietal|sternum|costo/;
const OS_BRAS: [RegExp, number][] = [[/^humerus/, 1], [/^(radius|ulna)\./, 2], [/^(scaphoid-bone|lunate|triquetr|pisiform|trapezi|trapezoid|capitate|hamate|\w+-metacarpal)/, 3], [/phalanx.*(hand|thumb)/, 4], [/sesamoid.*hand/, 3]];
const OS_JAMBE: [RegExp, number][] = [[/^femur/, 1], [/^(tibia|fibula)\./, 2], [/^patella/, 1.6], [/^(talus|calcaneus|navicular|cuboid|\w+-cuneiform|\w+-metatarsal)|sesamoid.*foot/, 3], [/phalan.*(foot|toe|hallux)/, 3]];

interface Ch { id: number; p: V3[]; axe: V3[]; t: V3 }
export class Membres {
  ch: Record<string, { bras: Ch; jambe: Ch }> = {};
  axes: Record<string, V3> = {};
  constructor(private cat: Catalogue) {
    for (const [i, c] of (['d', 'g'] as const).entries()) {
      const a = cat.artic, sx = c === 'd' ? -1 : 1; const S = a['epaule.' + c].c, E = a['coude.' + c].c, W = a['poignet.' + c].c, F = a['doigts.' + c].c; const u = nrm(sub(F, W)); const tip: V3 = [F[0] + u[0] * 0.11, F[1] + u[1] * 0.11, F[2] + u[2] * 0.11];
      const H = a['hanche.' + c].c, G = a['genou.' + c].c, K = a['cheville.' + c].c;
      this.ch[c] = { bras: { id: i * 2 + 1, p: [S, E, W, F, tip], axe: [], t: tip }, jambe: { id: i * 2 + 2, p: [H, G, K, [K[0], K[1] - 0.17, 0]], axe: [], t: K } };
      const lat = (x: [V3, V3]): V3 => { const v = nrm(sub(x[0], x[1])); return v[0] * sx < 0 ? [-v[0], -v[1], -v[2]] : v; }; // orienté latéralement
      this.axes['coude.' + c] = lat(a['coude.' + c].axe!); this.axes['genou.' + c] = lat(a['genou.' + c].axe!); this.axes['doigts.' + c] = lat(a['doigts.' + c].axe!);
      const pr = a['radio.' + c].axe!; this.axes['prono.' + c] = nrm(sub(pr[1], pr[0]));
    }
  }
  /** Remplit w (4×uint8) et w2 (pronation, identifiant de membre) pour les sommets d'une structure. */
  poids(s: Struct, pos: Float32Array, i0: number, i1: number, w: Uint8Array, w2: Uint8Array) {
    const c = this.cat.cote(s.id); if (!c) return;
    const os = s.s === 'insertion' && s.os ? s.os : s.s === 'os' ? s.id : null;
    const { bras, jambe } = this.ch[c]; const ctr = s.c;
    if (os) {
      for (const [T, ch, jb] of [[OS_BRAS, bras, 0], [OS_JAMBE, jambe, 1]] as const) for (const [r, n] of T) if (r.test(os)) {
        const v = [n >= 1 ? 255 : 0, n >= 2 ? 255 : n === 1.6 ? 150 : 0, n >= 3 ? 255 : 0, n >= 4 ? 255 : 0]; const pr = jb ? 0 : /^radius/.test(os) || n >= 3 ? 255 : 0;
        for (let i = i0; i < i1; i++) { w.set(v, i * 4); w2[i * 2] = pr; w2[i * 2 + 1] = ch.id; }
        return;
      }
      return;
    }
    if (TRONC.test(s.id) && !/deltoid|pectoralis-major/.test(s.id)) return;
    const dl = (p: V3, ch: Ch) => { let d = 9; for (let i = 0; i + 1 < ch.p.length; i++) d = Math.min(d, dseg(p, ch.p[i], ch.p[i + 1])); return d; };
    const dA = dl(ctr, bras), dL = dl(ctr, jambe); const estBras = dA < dL; if (Math.min(dA, dL) > 0.2) return;
    const ch = estBras ? bras : jambe, P = ch.p, ax = P.slice(1).map((q, i) => nrm(sub(q, P[i]))), LA = len(sub(P[2], P[1]));
    const large = /latissimus|pectoralis-major|teres-major/.test(s.id); const [rin, rout] = large ? [0.015, 0.045] : estBras ? [0.05, 0.11] : [0.1, 0.19];
    for (let i = i0; i < i1; i++) {
      const p: V3 = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; const d = dl(p, ch);
      const t0 = dot(sub(p, P[0]), ax[0]), t1 = dot(sub(p, P[1]), ax[1]), t2 = dot(sub(p, P[2]), ax[2]);
      const a0 = (1 - ss(rin, rout, d)) * (estBras ? ss(-0.045, 0.05, t0) : ss(-0.06, 0.09, t0));
      const a1 = large ? 0 : Math.min(a0 > 0 ? 1 : 0, ss(-0.03, 0.03, t1)), a2 = estBras ? Math.min(a1, ss(-0.015, 0.015, t2)) : ss(0.095, 0.05, p[2]), a3 = estBras ? Math.min(a2, ss(-0.012, 0.012, dot(sub(p, P[3]), ax[3]))) : 0;
      w[i * 4] = a0 * 255; w[i * 4 + 1] = a1 * 255; w[i * 4 + 2] = a2 * 255; w[i * 4 + 3] = a3 * 255; w2[i * 2] = estBras && !large ? ss(0, 1, t1 / LA) * 255 * (t1 > -0.02 ? 1 : 0) : 0; w2[i * 2 + 1] = ch.id;
    }
  }
  /** Mouvements nommés → rotations (repère anatomique : x gauche, −y avant, z haut). */
  mouvement(nom: string, k: number, cote: 'd' | 'g' = 'd'): Record<string, Rot> | null {
    const sx = cote === 'd' ? -1 : 1, D = Math.PI / 180 * k, A = this.cat.artic; const r = (j: string, axe: V3, deg: number): Record<string, Rot> => ({ [j]: { pivot: A[(j === 'prono' ? 'radio' : j) + '.' + cote].c, axe: nrm(axe), angle: deg * D } });
    const S = this.ch[cote].bras.p, hum = nrm(sub(S[1], S[0])), J = this.ch[cote].jambe.p, fem = nrm(sub(J[1], J[0]));
    const ae = this.axes['coude.' + cote], ag = this.axes['genou.' + cote], ad = this.axes['doigts.' + cote]; const lat: V3 = [sx, 0, 0];
    // Flexion (distal vers l'avant −y) : rotation autour de l'axe latéral, signe déterminé par le produit vectoriel.
    const flex = (axe: V3, dir: V3): number => dot(cross(axe, dir), [0, -1, 0]) > 0 ? 1 : -1;
    const abd = (dir: V3): number => dot(cross([0, 1, 0], dir), lat) > 0 ? 1 : -1;
    const ax1 = nrm(sub(S[2], S[1])), ax2 = nrm(sub(S[3], S[2])), leg = nrm(sub(J[2], J[1]));
    const medial = (dir: V3) => dot(cross(dir, [0, -1, 0]), lat) < 0 ? 1 : -1; // rotation qui amène l'avant vers le dedans
    const pal: V3 = [0, -1, 0], pied: V3 = [0, -1, 0];
    switch (nom) {
      case 'abduction-epaule': return r('epaule', [0, 1, 0], 85 * abd(hum));
      case 'adduction-epaule': return r('epaule', [0, 1, 0], -18 * abd(hum));
      case 'flexion-epaule': return r('epaule', lat, 80 * flex(lat, hum));
      case 'extension-epaule': return r('epaule', lat, -40 * flex(lat, hum));
      case 'rotation-mediale-epaule': return r('epaule', hum, 60 * medial(hum));
      case 'rotation-laterale-epaule': return r('epaule', hum, -50 * medial(hum));
      case 'flexion-coude': return r('coude', ae, 115 * flex(ae, ax1));
      case 'extension-coude': return r('coude', ae, 90 * (1 - k) / (k || 1e-6) * flex(ae, ax1));
      case 'pronation': return r('prono', this.axes['prono.' + cote], 150 * medial(this.axes['prono.' + cote]));
      case 'supination': return r('prono', this.axes['prono.' + cote], 150 * (1 - k) / (k || 1e-6) * medial(this.axes['prono.' + cote]));
      case 'flexion-poignet': return r('poignet', ad, 65 * flex(ad, ax2));
      case 'extension-poignet': return r('poignet', ad, -55 * flex(ad, ax2));
      case 'flexion-doigts': return r('doigts', ad, 75 * flex(ad, ax2));
      case 'extension-doigts': return r('doigts', ad, -20 * flex(ad, ax2));
      case 'main-tombante': return { ...r('coude', ae, 85 * flex(ae, ax1)), ...r('prono', this.axes['prono.' + cote], 150 * medial(this.axes['prono.' + cote])), ...r('poignet', ad, 70 * flex(ad, ax2)), ...r('doigts', ad, 25 * flex(ad, ax2)) };
      case 'flexion-hanche': return r('hanche', lat, 80 * flex(lat, fem));
      case 'extension-hanche': return r('hanche', lat, -18 * flex(lat, fem));
      case 'abduction-hanche': return r('hanche', [0, 1, 0], 38 * abd(fem));
      case 'adduction-hanche': return r('hanche', [0, 1, 0], -18 * abd(fem));
      case 'flexion-genou': return r('genou', ag, -110 * flex(ag, leg));
      case 'extension-genou': return r('genou', ag, -90 * (1 - k) / (k || 1e-6) * flex(ag, leg));
      case 'dorsiflexion': return r('cheville', lat, 22 * (dot(cross(lat, pied), [0, 0, 1]) > 0 ? 1 : -1));
      case 'flexion-plantaire': case 'pied-tombant': return r('cheville', lat, -40 * (dot(cross(lat, pied), [0, 0, 1]) > 0 ? 1 : -1));
    }
    void pal; return null;
  }
  deforme(p: V3, w: number[], membre: number, rots: Record<string, Rot>): V3 {
    const js = membre % 2 ? ['doigts', 'poignet', 'prono', 'coude', 'epaule'] : ['cheville', 'genou', 'hanche']; const iw: Record<string, number> = { epaule: 0, coude: 1, poignet: 2, doigts: 3, prono: 4, hanche: 0, genou: 1, cheville: 2 };
    for (const j of js) { const r = rots[j]; if (r && w[iw[j]]) p = rot(p, r, r.angle * w[iw[j]]); } return p;
  }
}
export const MOUVEMENTS: Record<string, string> = { 'abduction-epaule': "abduction de l'épaule", 'adduction-epaule': "adduction de l'épaule", 'flexion-epaule': "flexion de l'épaule", 'extension-epaule': "extension de l'épaule", 'rotation-mediale-epaule': "rotation médiale de l'épaule", 'rotation-laterale-epaule': "rotation latérale de l'épaule", 'flexion-coude': 'flexion du coude', 'extension-coude': 'extension du coude', pronation: 'pronation', supination: 'supination', 'flexion-poignet': 'flexion du poignet', 'extension-poignet': 'extension du poignet', 'flexion-doigts': 'flexion des doigts', 'extension-doigts': 'extension des doigts', 'main-tombante': 'main tombante', 'flexion-hanche': 'flexion de la hanche', 'extension-hanche': 'extension de la hanche', 'abduction-hanche': 'abduction de la hanche', 'adduction-hanche': 'adduction de la hanche', 'flexion-genou': 'flexion du genou', 'extension-genou': 'extension du genou', dorsiflexion: 'dorsiflexion de la cheville', 'flexion-plantaire': 'flexion plantaire', 'pied-tombant': 'pied tombant' };
function rot(p: V3, r: Rot, a: number): V3 { const v = sub(p, r.pivot), k = r.axe, c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(i => r.pivot[i] + v[i] * c + x[i] * s + k[i] * d) as V3; }
