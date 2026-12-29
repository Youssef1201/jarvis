import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Catalogue } from '../noyau/catalogue';
import type { Angle, Relief, Sys, V3 } from '../noyau/types';
import { couleurDe, hex, type RVB } from './palette';
import { Membres, type Rot } from './membres';
import { FRAG_FANTOME, FRAG_ID, FRAG_PLEIN, VERT } from './nuanceurs';

export type Qualite = 'eco' | 'normale' | 'haute';
export interface Etiquette { cle: string; texte: string; sous?: string; couleur?: string; pos: () => THREE.Vector3 | null; clic?: () => void; libre?: boolean }
export interface SceneSci { group: THREE.Group; titre: string; schema?: string; rayon: number; centre?: THREE.Vector3; angle?: [number, number]; maj(dt: number, t: number): void; etape?(nom: string | number): void; param?(cle: string, v: unknown): void; etiquettes?(): Etiquette[]; dispose?(): void; corps?: string[]; panneau?: () => unknown }
interface Pack { geo: THREE.BufferGeometry; plein: THREE.Mesh; fant: THREE.Mesh; idM: THREE.Mesh; index: Uint32Array; deb: Uint32Array; nb: Uint32Array; base: number; n: number; pos: Float32Array; vdeb: Uint32Array; vnb: Uint32Array; w: Uint8Array; w2: Uint8Array }
const N = 4096, ORDRE: Sys[] = ['os', 'articulation', 'insertion', 'muscle', 'vaisseau', 'nerf', 'viscere', 'lymphe', 'peau'];
/** Fascias, gaines, bourses et retinacula masqueraient les muscles : affichés seulement sur demande explicite. */
const ENVELOPPE = /fascia(?!e-latae)|bursa|sheath|retinac|pleura|omentum|epidermis|hair|septum/;
export const versMonde = (p: V3) => new THREE.Vector3(p[0], p[2], -p[1]);
const ANG: Record<Angle, [number, number] | null> = { avant: [0, 1.5], arriere: [Math.PI, 1.5], droite: [-Math.PI / 2, 1.5], gauche: [Math.PI / 2, 1.5], lateral: null, medial: null, haut: [0, 0.25], bas: [0, 2.85], 'trois-quarts': [-0.6, 1.38] };

export class Moteur {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.01, 60); rendu: THREE.WebGLRenderer; corps = new THREE.Group(); decor = new THREE.Group();
  packs = new Map<Sys, Pack>(); private attente = new Map<Sys, Promise<void>>(); membres: Membres;
  private etat = new Float32Array(N * 4); private plus = new Float32Array(N * 4); private boite = new Float32Array(N * 4); private centre = new Float32Array(N * 4);
  private tx: THREE.DataTexture[]; private opC = new Float32Array(N); opT = new Float32Array(N); private colT = new Float32Array(N * 3); private hlT = new Float32Array(N); private revT = new Float32Array(N).fill(1);
  private uni: Record<string, THREE.IUniform>; private sale = true; private actif = true;
  // caméra orbitale amortie
  cible = new THREE.Vector3(0, 0.88, 0); rayon = 4.2; theta = 0; phi = 1.48; private b = { c: new THREE.Vector3(0, 0.88, 0), r: 4.2, th: 0, ph: 1.48 }; vit = { th: 0, ph: 0 };
  rotationAuto = true; vitesseRot = 0.12; private dernierGeste = 0;
  qualite: Qualite = 'normale'; private compo?: EffectComposer; private bloom?: UnrealBloomPass; fps = 60; private ratio = 1; private mg = [0, 0, 60, 150]; private mgV = [0, 0, 60, 150];
  /** Zones occupées par l'interface (gauche, droite, haut, bas, en px) : la scène se recentre dans l'espace libre. */
  marges(g: number, d: number, h: number, b: number) { this.mgV = [g, d, h, b]; }
  private vueLibre() { const w = this.toile.clientWidth, h = this.toile.clientHeight, [g, d, t, b] = this.mg; const k = Math.max(.45, Math.min(1, (w - g - d) / w * 1.3, (h - t - b) / h * 1.22)); return { w: w * k, h: h * k, x: w * k / 2 - (g + (w - g - d) / 2), y: h * k / 2 - (t + (h - t - b) / 2) }; }
  etiquettes: Etiquette[] = []; montrerEtiquettes = true; surEtiquettes?: (l: { e: Etiquette; x: number; y: number; lx: number; ly: number; c: 'g' | 'd' }[]) => void;
  rots: Record<string, Record<string, Rot>> = { d: {}, g: {} }; private mvt: { nom: string; cote: 'd' | 'g'; t: number; boucle: boolean } | null = null;
  sci: SceneSci | null = null; private corpsVis = 1; private corpsVisT = 1; coeur: { actif: boolean; phase: number; fc: number; maj?: (p: number) => { og: number; od: number; vg: number; vd: number } } = { actif: false, phase: 0, fc: 60 };
  surSelection?: (id: string | null, p: { x: number; y: number }) => void; surChargement?: (n: number, tot: number) => void; surImage?: (dt: number) => void; focus: string[] = [];
  niveauVoix = 0; private anneaux: THREE.Mesh[] = []; private rt = new THREE.WebGLRenderTarget(1, 1); erreurChargement?: (s: Sys, e: unknown) => void;

  constructor(private toile: HTMLCanvasElement, public cat: Catalogue, private url = './anatomie/') {
    this.rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance', alpha: false }); this.rendu.outputColorSpace = THREE.SRGBColorSpace; this.rendu.setClearColor(0x02060d, 1);
    THREE.ColorManagement.enabled = false; this.rendu.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.membres = new Membres(cat); const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g2 = cv.getContext('2d')!, gr = g2.createRadialGradient(128, 118, 10, 128, 128, 178); gr.addColorStop(0, '#0a2036'); gr.addColorStop(.45, '#051120'); gr.addColorStop(1, '#010409'); g2.fillStyle = gr; g2.fillRect(0, 0, 256, 256); this.scene.background = new THREE.CanvasTexture(cv); this.scene.add(this.corps, this.decor); this.creerDecor();
    const T = (a: Float32Array) => { const t = new THREE.DataTexture(a as any, 64, 64, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.tx = [T(this.etat), T(this.plus), T(this.boite), T(this.centre)];
    cat.structs.forEach((s, i) => { const c = couleurDe(s); this.etat.set([...c, 0], i * 4); this.colT.set(c, i * 3); this.plus.set([0, 0, 1, 1], i * 4); this.boite.set([s.b[2], s.b[5], -9, 0], i * 4); this.centre.set([...s.c, 0], i * 4); });
    const z = () => new THREE.Vector4(0, 0, 0, 0);
    this.uni = { uMin: { value: new THREE.Vector3(...cat.min) }, uSpan: { value: cat.span }, uTemps: { value: 0 }, uCoupe: { value: new THREE.Vector4(0, 0, 0, 10) }, uGlow: { value: 1 }, uScan: { value: 0 }, uBouge: { value: false },
      tEtat: { value: this.tx[0] }, tPlus: { value: this.tx[1] }, tBoite: { value: this.tx[2] }, tCentre: { value: this.tx[3] }, uPiv: { value: Array.from({ length: 20 }, z) }, uAxe: { value: Array.from({ length: 20 }, () => new THREE.Vector3(1, 0, 0)) } };
    this.gestes(); this.redim(); new ResizeObserver(() => this.redim()).observe(toile.parentElement!);
    document.addEventListener('visibilitychange', () => { this.actif = !document.hidden; if (this.actif) { this.t0 = performance.now(); this.boucle(); } });
  }

  // ───────────────────────── chargement
  exige(systemes: Iterable<Sys>) { return Promise.all([...new Set(systemes)].map(s => this.charger(s))).then(() => { this.sale = true; }); }
  private charger(sys: Sys) {
    let p = this.attente.get(sys); if (p) return p;
    p = this.chargerVrai(sys).catch(e => { this.attente.delete(sys); this.erreurChargement?.(sys, e); throw e; }); this.attente.set(sys, p); this.surChargement?.(this.packs.size, this.attente.size); return p;
  }
  private async chargerVrai(sys: Sys) {
    const r = await fetch(`${this.url}${sys}.bin`); if (!r.ok) throw new Error(`Modèle « ${sys} » introuvable`); const buf = await r.arrayBuffer(); await MeshoptDecoder.ready;
    const [mag, nv, ni, bv, bi] = new Uint32Array(buf, 0, 5); if (mag !== 0x4e4f524f) throw new Error('Format de modèle inattendu');
    const V = new Uint8Array(nv * 8), I = new Uint32Array(ni); MeshoptDecoder.decodeVertexBuffer(V, nv, 8, new Uint8Array(buf, 20, bv)); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(I.buffer), ni, 4, new Uint8Array(buf, 20 + bv, bi));
    const v = new Uint16Array(V.buffer), n = this.cat.packs[sys].n, base = this.cat.base[sys], pos = new Float32Array(nv * 3), q = new Uint16Array(nv * 3), sid = new Uint16Array(nv), { min, span } = this.cat;
    for (let i = 0; i < nv; i++) { for (let a = 0; a < 3; a++) { q[i * 3 + a] = v[i * 4 + a]; pos[i * 3 + a] = min[a] + v[i * 4 + a] / 65535 * span; } sid[i] = v[i * 4 + 3]; }
    // normales lissées + tri des triangles par structure
    const nor = new Float32Array(nv * 3), nb = new Uint32Array(n), deb = new Uint32Array(n);
    for (let i = 0; i < ni; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; nb[sid[I[i]]] += 3; const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2]; const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const k of [a, b, c]) { nor[k] += x; nor[k + 1] += y; nor[k + 2] += z; } }
    const n8 = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let a = 0; a < 3; a++) n8[i * 4 + a] = nor[i * 3 + a] / l * 127; }
    let ac = 0; for (let k = 0; k < n; k++) { deb[k] = ac; ac += nb[k]; } const cur = deb.slice(), tri = new Uint32Array(ni); for (let i = 0; i < ni; i += 3) { const k = sid[I[i]]; tri[cur[k]] = I[i]; tri[cur[k] + 1] = I[i + 1]; tri[cur[k] + 2] = I[i + 2]; cur[k] += 3; }
    // poids articulaires
    const w = new Uint8Array(nv * 4), w2 = new Uint8Array(nv * 2), vdeb = new Uint32Array(n).fill(0xffffffff), vnb = new Uint32Array(n); let trie = true;
    for (let i = 0; i < nv; i++) { const k = sid[i]; if (vdeb[k] === 0xffffffff) vdeb[k] = i; vnb[k]++; if (i && sid[i] < sid[i - 1]) trie = false; }
    if (trie) for (let k = 0; k < n; k++) if (vnb[k]) this.membres.poids(this.cat.structs[base + k], pos, vdeb[k], vdeb[k] + vnb[k], w, w2);
    const mk = () => { const g = new THREE.BufferGeometry(); return g; }; const at = { position: new THREE.Uint16BufferAttribute(q, 3), normal: new THREE.Int8BufferAttribute(n8 as any, 4, true), sid: new THREE.Uint16BufferAttribute(sid, 1), w: new THREE.Uint8BufferAttribute(w, 4, true), w2: new THREE.Uint8BufferAttribute(w2, 2, true) }; (at.sid as any).gpuType = THREE.IntType; (at.position as any).gpuType = THREE.IntType;
    const ix = new THREE.BufferAttribute(new Uint32Array(ni), 1); ix.setUsage(THREE.DynamicDrawUsage);
    const geoA = mk(), geoB = mk(); for (const g of [geoA, geoB]) { for (const [k, a] of Object.entries(at)) g.setAttribute(k, a); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 3); g.setDrawRange(0, 0); }
    const U = (passe: number) => ({ ...this.uni, uBase: { value: base }, uPasse: { value: passe }, uSys: { value: sys === 'peau' ? 8 : ORDRE.indexOf(sys) } });
    const M = (frag: string, x: Partial<THREE.ShaderMaterialParameters>, passe: number) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms: U(passe), side: THREE.DoubleSide, ...x });
    const plein = new THREE.Mesh(geoA, M(FRAG_PLEIN, sys === 'insertion' ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}, 0)); const fant = new THREE.Mesh(geoB, M(FRAG_FANTOME, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, 1)); const idM = new THREE.Mesh(geoA, M(FRAG_ID, {}, 0));
    fant.renderOrder = 5; idM.visible = false; for (const m of [plein, fant, idM]) { m.frustumCulled = false; this.corps.add(m); }
    this.packs.set(sys, { geo: geoA, plein, fant, idM, index: tri, deb, nb, base, n, pos, vdeb, vnb, w, w2 }); this.sale = true; this.surChargement?.(this.packs.size, this.attente.size);
  }
  /** Reconstruit les plages d'index : seules les structures visibles sont envoyées au GPU. */
  private indexer() {
    for (const p of this.packs.values()) {
      const ix = p.plein.geometry.index!, a = ix.array as Uint32Array; let o = 0;
      for (let k = 0; k < p.n; k++) { const i = p.base + k; if (Math.max(this.opC[i], this.opT[i]) > 0.5) { a.set(p.index.subarray(p.deb[k], p.deb[k] + p.nb[k]), o); o += p.nb[k]; } }
      const np = o; for (let k = 0; k < p.n; k++) { const i = p.base + k; const mx = Math.max(this.opC[i], this.opT[i]), mn = Math.min(this.opC[i], this.opT[i]); if (mx > 0.004 && mn <= 0.5 && o + p.nb[k] <= a.length) { a.set(p.index.subarray(p.deb[k], p.deb[k] + p.nb[k]), o); o += p.nb[k]; } }
      p.plein.geometry.setDrawRange(0, np); p.fant.geometry.setDrawRange(np, o - np); p.plein.visible = np > 0; p.fant.visible = o > np; ix.clearUpdateRanges(); ix.addUpdateRange(0, o); ix.needsUpdate = true;
    }
  }

  // ───────────────────────── état des structures
  idx(id: string) { return this.cat.parId.get(id)?.i ?? -1; }
  opacite(ids: Iterable<string>, op: number) { const S = new Set<Sys>(); for (const id of ids) { const i = this.idx(id); if (i >= 0) { this.opT[i] = op; if (op > 0) S.add(this.cat.structs[i].s); } } this.sale = true; return this.exige(S); }
  systeme(s: Sys, op: number) { for (const x of this.cat.structs) if (x.s === s && !(op && ENVELOPPE.test(x.id))) this.opT[x.i] = op; this.sale = true; return op > 0 ? this.exige([s]) : Promise.resolve(); }
  toutCacher() { this.opT.fill(0); this.hlT.fill(0); this.revT.fill(1); for (const s of this.cat.structs) { this.colT.set(couleurDe(s), s.i * 3); this.plus[s.i * 4 + 1] = 0; this.boite[s.i * 4 + 2] = -9; } this.sale = true; }
  couleur(id: string, c: string | RVB | null) { const i = this.idx(id); if (i >= 0) this.colT.set(c === null ? couleurDe(this.cat.structs[i]) : typeof c === 'string' ? hex(c) : c, i * 3); }
  eclat(ids: Iterable<string>, v = 1, seul = true) { if (seul) this.hlT.fill(0); for (const id of ids) { const i = this.idx(id); if (i >= 0) this.hlT[i] = v; } }
  flux(ids: Iterable<string>, v = 1) { for (const id of ids) { const i = this.idx(id); if (i >= 0) this.plus[i * 4 + 1] = v; } }
  reveler(ids: Iterable<string>) { for (const id of ids) { const i = this.idx(id); if (i >= 0) { this.plus[i * 4 + 3] = 0; this.revT[i] = 1; } } }
  lesion(ids: Iterable<string>, z: number | null) { for (const id of ids) { const i = this.idx(id); if (i >= 0) this.boite[i * 4 + 2] = z ?? -9; } }
  visible(id: string) { const i = this.idx(id); return i >= 0 && this.opT[i] > 0.5; }
  opaciteDe(id: string) { const i = this.idx(id); return i < 0 ? 0 : this.opT[i]; }
  coupe(plan: string, position = 0.5) {
    const v = this.uni.uCoupe.value as THREE.Vector4; if (plan === 'aucun') { v.set(0, 0, 0, 10); return; }
    const bb = this.boiteDe(this.focus.length ? this.focus : [...this.cat.structs.filter(s => this.opT[s.i] > 0.5).map(s => s.id)]); const L = (a: number) => bb.min[a] + (bb.max[a] - bb.min[a]) * position;
    if (plan === 'sagittal') v.set(-1, 0, 0, -L(0)); else if (plan === 'frontal') v.set(0, -1, 0, -L(1)); else v.set(0, 0, 1, L(2)); if (plan === 'sagittal' && L(0) > 0.02) v.set(1, 0, 0, L(0));
  }
  boiteDe(ids: string[]) { const min: V3 = [9, 9, 9], max: V3 = [-9, -9, -9]; for (const id of ids) { const s = this.cat.parId.get(id); if (s) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], s.b[a]); max[a] = Math.max(max[a], s.b[a + 3]); } } if (min[0] > 8) return { min: [-.3, -.15, 0] as V3, max: [.3, .15, 1.75] as V3 }; return { min, max }; }

  /** Instantané complet de l'image, pour revenir en arrière dans une explication. */
  photo() { const f = this.plus, b = this.boite; return { op: this.opT.slice(), col: this.colT.slice(), hl: this.hlT.slice(), flux: Float32Array.from({ length: N }, (_, i) => f[i * 4 + 1]), les: Float32Array.from({ length: N }, (_, i) => b[i * 4 + 2]), coupe: (this.uni.uCoupe.value as THREE.Vector4).clone(), cam: { c: this.b.c.clone(), r: this.b.r, th: this.b.th, ph: this.b.ph }, mvt: this.mvt ? { ...this.mvt } : null, etiq: this.etiquettes, focus: this.focus, rot: this.rotationAuto }; }
  async restaurer(p: ReturnType<Moteur['photo']>) { this.opT.set(p.op); this.colT.set(p.col); this.hlT.set(p.hl); this.revT.fill(1); for (let i = 0; i < N; i++) { this.plus[i * 4 + 1] = p.flux[i]; this.boite[i * 4 + 2] = p.les[i]; } (this.uni.uCoupe.value as THREE.Vector4).copy(p.coupe); this.b.c.copy(p.cam.c); this.b.r = p.cam.r; this.b.th = p.cam.th; this.b.ph = p.cam.ph; if (p.mvt) this.mvt = { ...p.mvt, t: 0 }; else this.mouvement(null); this.etiquettes = p.etiq; this.focus = p.focus; this.rotationAuto = p.rot; this.sale = true; const S = new Set<Sys>(); this.cat.structs.forEach(s => { if (this.opT[s.i] > 0) S.add(s.s); }); await this.exige(S); }

  // ───────────────────────── caméra
  cadrer(ids: string[], angle?: Angle, zoom = 1, relief?: Relief) {
    const { min, max } = this.boiteDe(ids); let c: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]; let h = max[2] - min[2], l = Math.hypot(max[0] - min[0], max[1] - min[1]);
    if (relief) { c = [...relief.c]; const s = Math.max(0.09, Math.min(0.16, Math.max(h, l) * 0.45)); h = s; l = s; }
    const f = Math.tan(this.cam.fov * Math.PI / 360), ap = this.cam.aspect * 0.62; const r = Math.max(h / 2 / f, l / 2 / f / ap, 0.05) * 1.28 / zoom + l * 0.4; const w = this.membreDeforme(c, ids[0]);
    this.dest(versMonde(w), r); if (angle) this.orienter(angle, c[0]);
  }
  private membreDeforme(c: V3, id?: string): V3 { if (!id) return c; const cote = this.cat.cote(id); if (!cote || !Object.keys(this.rots[cote]).length) return c; return this.bouger(c, id); }
  dest(c: THREE.Vector3, r: number) { this.b.c.copy(c); this.b.r = THREE.MathUtils.clamp(r, 0.06, 14); this.dernierGeste = performance.now(); }
  orienter(a: Angle, x = -0.1) { let v = ANG[a]; if (a === 'lateral') v = x <= 0 ? [-Math.PI / 2, 1.5] : [Math.PI / 2, 1.5]; if (a === 'medial') v = x <= 0 ? [Math.PI / 2, 1.5] : [-Math.PI / 2, 1.5]; if (a === 'trois-quarts' && x > 0.02) v = [0.6, 1.38]; if (v) this.angle(v[0], v[1]); }
  angle(th: number, ph: number) { const k = Math.round((this.theta - th) / (2 * Math.PI)); this.b.th = th + k * 2 * Math.PI; this.b.ph = ph; this.vit.th = this.vit.ph = 0; this.dernierGeste = performance.now(); }
  zoomer(f: number) { this.b.r = THREE.MathUtils.clamp(this.b.r / f, 0.06, 14); }
  tourner(d: number, p = 0) { this.b.th += d; this.b.ph = THREE.MathUtils.clamp(this.b.ph + p, 0.08, 3.05); }
  private gestes() {
    const pt = new Map<number, { x: number; y: number }>(); let dep = 0, pinch = 0; const el = this.toile; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); dep = 0; pinch = 0; });
    el.addEventListener('pointermove', e => { const p = pt.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; dep += Math.abs(dx) + Math.abs(dy); this.dernierGeste = performance.now();
      if (pt.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pt.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.zoomer(d / pinch); pinch = d; this.pan(dx / 2, dy / 2); return; }
      p.x = e.clientX; p.y = e.clientY; if (e.buttons & 2 || e.shiftKey) this.pan(dx, dy); else { this.b.th -= dx * 0.0062; this.b.ph = THREE.MathUtils.clamp(this.b.ph - dy * 0.0055, 0.08, 3.05); this.vit.th = -dx * 0.0062; } });
    const fin = (e: PointerEvent) => { if (pt.delete(e.pointerId) && dep < 6 && e.type === 'pointerup' && !pt.size) { const r = el.getBoundingClientRect(); this.surSelection?.(this.viser(e.clientX - r.left, e.clientY - r.top), { x: e.clientX, y: e.clientY }); } };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); this.dernierGeste = performance.now(); this.zoomer(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0014))); }, { passive: false });
  }
  private pan(dx: number, dy: number) { const k = this.rayon * Math.tan(this.cam.fov * Math.PI / 360) * 2 / this.toile.clientHeight; const R = new THREE.Vector3().setFromMatrixColumn(this.cam.matrix, 0), U = new THREE.Vector3().setFromMatrixColumn(this.cam.matrix, 1); this.b.c.addScaledVector(R, -dx * k).addScaledVector(U, dy * k); }
  viser(x: number, y: number): string | null {
    if (this.sci && !this.corpsVisT) return null; const w = this.toile.clientWidth, h = this.toile.clientHeight, V = this.vueLibre();
    this.cam.setViewOffset(V.w, V.h, x + V.x, y + V.y, 1, 1); this.decor.visible = false; for (const p of this.packs.values()) { p.idM.visible = p.plein.visible; p.plein.userData.v = p.plein.visible; p.fant.userData.v = p.fant.visible; p.plein.visible = p.fant.visible = false; }
    this.rendu.setRenderTarget(this.rt); this.rendu.setClearColor(0, 0); const fond = this.scene.background; this.scene.background = null; this.rendu.clear(); this.rendu.render(this.scene, this.cam); this.scene.background = fond; const px = new Uint8Array(4); this.rendu.readRenderTargetPixels(this.rt, 0, 0, 1, 1, px); this.rendu.setRenderTarget(null); this.rendu.setClearColor(0x02060d, 1);
    for (const p of this.packs.values()) { p.idM.visible = false; p.plein.visible = p.plein.userData.v; p.fant.visible = p.fant.userData.v; } this.decor.visible = true; this.appliquerDecalage(); const i = px[0] + px[1] * 256 - 1; return i >= 0 ? this.cat.structs[i]?.id ?? null : null;
  }

  // ───────────────────────── mouvements articulaires
  mouvement(nom: string | null, cote: 'd' | 'g' = 'd', boucle = true) { if (!nom) { this.mvt = null; this.rots = { d: {}, g: {} }; this.pousserRots(); return true; } const ok = !!this.membres.mouvement(nom, 1, cote); if (ok) this.mvt = { nom, cote, t: 0, boucle }; return ok; }
  get mouvementEnCours() { return this.mvt?.nom ?? null; }
  private pousserRots() { const P = this.uni.uPiv.value as THREE.Vector4[], A = this.uni.uAxe.value as THREE.Vector3[]; let any = false; const J = [['epaule', 'coude', 'poignet', 'doigts', 'prono'], ['hanche', 'genou', 'cheville', '', '']];
    ['d', 'g'].forEach((c, ci) => J.forEach((js, m) => js.forEach((j, k) => { const i = (ci * 2 + m) * 5 + k, r = this.rots[c][j]; if (r && Math.abs(r.angle) > 1e-4) { P[i].set(...r.pivot, r.angle); A[i].set(...r.axe); any = true; } else P[i].w = 0; }))); this.uni.uBouge.value = any; }
  /** Position courante (repère du modèle) d'un point attaché à une structure, mouvement compris. */
  bouger(p: V3, id: string): V3 {
    const s = this.cat.parId.get(id), c = this.cat.cote(id); if (!s || !c || !this.uni.uBouge.value) return p; const pk = this.packs.get(s.s); if (!pk || !pk.vnb[s.k]) return p;
    let best = 1e9, bi = -1; const d0 = pk.vdeb[s.k], n = pk.vnb[s.k], pas = Math.max(1, n >> 8); for (let i = d0; i < d0 + n; i += pas) { const d = (pk.pos[i * 3] - p[0]) ** 2 + (pk.pos[i * 3 + 1] - p[1]) ** 2 + (pk.pos[i * 3 + 2] - p[2]) ** 2; if (d < best) { best = d; bi = i; } }
    const m = pk.w2[bi * 2 + 1]; if (!m) return p; return this.membres.deforme(p, [0, 1, 2, 3].map(k => pk.w[bi * 4 + k] / 255).concat(pk.w2[bi * 2] / 255), m, this.rots[c]);
  }
  /** Point de la surface le plus proche du centre : évite les étiquettes flottant dans le vide. */
  ancre(id: string): V3 { const s = this.cat.parId.get(id)!; const c = this.centre; const a = (s as any)._a as V3 | undefined; if (a) return a; const pk = this.packs.get(s.s); if (!pk || !pk.vnb[s.k]) return s.c; let best = 1e9, r: V3 = s.c; for (let i = pk.vdeb[s.k]; i < pk.vdeb[s.k] + pk.vnb[s.k]; i++) { const x = pk.pos[i * 3], y = pk.pos[i * 3 + 1], z = pk.pos[i * 3 + 2], d = (x - s.c[0]) ** 2 + (y - s.c[1]) ** 2 + (z - s.c[2]) ** 2; if (d < best) { best = d; r = [x, y, z]; } } void c; (s as any)._a = r; return r; }

  // ───────────────────────── scènes scientifiques
  poserScene(s: SceneSci | null) { if (this.sci) { this.scene.remove(this.sci.group); this.sci.dispose?.(); this.sci.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); }); } this.sci = s; this.corpsVisT = !s || s.corps ? 1 : 0; this.montrerEtiquettes = true; if (s) { this.scene.add(s.group); this.dest(s.centre ?? new THREE.Vector3(), s.rayon / Math.sin(this.cam.fov * Math.PI / 360) / Math.min(1, this.cam.aspect * 0.8)); this.angle(s.angle?.[0] ?? 0.35, s.angle?.[1] ?? 1.35); } }

  // ───────────────────────── décor discret
  private creerDecor() {
    const ligne = (pts: number[], op: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1d9bf0, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); };
    for (const [r, n, L, op] of [[0.42, 180, 0.012, 0.34], [0.5, 72, 0.03, 0.4], [0.66, 240, 0.01, 0.2]] as const) { const p: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, l = i % 6 ? L : L * 2.2; p.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(a) * (r + l), 0, Math.sin(a) * (r + l)); } const m = ligne(p, op); m.userData.v = (r - 0.55) * 0.5; this.decor.add(m); this.anneaux.push(m as any); }
    for (const r of [0.4, 0.62, 0.8]) { const p: number[] = []; for (let i = 0; i < 128; i++) { const a = i / 128 * 6.2832, b = (i + 1) / 128 * 6.2832; p.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(b) * r, 0, Math.sin(b) * r); } this.decor.add(ligne(p, r === 0.62 ? 0.42 : 0.15)); }
    const pp = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) { const a = Math.random() * 6.28, r = 0.5 + Math.random() * 2.2; pp.set([Math.cos(a) * r, Math.random() * 2.1, Math.sin(a) * r], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pp, 3)); this.decor.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x3db4ff, size: 0.006, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })));
  }

  // ───────────────────────── rendu
  definirQualite(q: Qualite) { this.qualite = q; this.ratio = 1; this.redim(); if (q === 'haute' && !this.compo) { this.compo = new EffectComposer(this.rendu, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType })); this.compo.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 0.72); this.compo.addPass(this.bloom); this.compo.addPass(new OutputPass()); this.redim(); } }
  private appliquerDecalage() { const V = this.vueLibre(); this.cam.setViewOffset(V.w, V.h, V.x, V.y, this.toile.clientWidth, this.toile.clientHeight); }
  redim() { const p = this.toile.parentElement!; const w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight); const max = this.qualite === 'eco' ? 1 : this.qualite === 'normale' ? 1.5 : 2; const r = Math.min(devicePixelRatio || 1, max) * this.ratio; this.rendu.setPixelRatio(r); this.rendu.setSize(w, h, false); this.compo?.setPixelRatio(r); this.compo?.setSize(w, h); this.cam.aspect = w / h; this.appliquerDecalage(); this.cam.updateProjectionMatrix(); }
  private t0 = performance.now(); private moy = 16; private nImg = 0; private tEtiq = 0; private enCours = false;
  demarrer() { this.boucle(); }
  private boucle = () => { if (!this.actif || this.enCours) return; this.enCours = true; requestAnimationFrame(t => { this.enCours = false; const dt = t - this.t0; if (this.qualite === 'eco' && dt < 30) { this.boucle(); return; } this.t0 = t; this.image(Math.min(0.1, Math.max(0, dt / 1000)), t / 1000); this.moy += (dt - this.moy) * 0.05; this.fps = 1000 / this.moy; if (++this.nImg % 90 === 0 && this.qualite !== 'eco') { if (this.moy > 24 && this.ratio > 0.55) { this.ratio *= 0.85; this.redim(); } else if (this.moy < 17.5 && this.ratio < 1) { this.ratio = Math.min(1, this.ratio * 1.1); this.redim(); } } this.boucle(); }); };
  image(dt: number, t: number) {
    const k = 1 - Math.exp(-dt * 5.5), n = this.cat.structs.length; this.uni.uTemps.value = t; this.uni.uScan.value = (t * 0.22 % 1.5) * 1.4 - 0.15; let bouge = false;
    for (let i = 0; i < n; i++) { const d = this.opT[i] - this.opC[i]; if (d) { bouge = true; this.opC[i] = Math.abs(d) < 0.004 ? this.opT[i] : this.opC[i] + d * k; if (this.opC[i] === this.opT[i]) this.sale = true; } const j = i * 4; this.etat[j + 3] = this.opC[i] * this.corpsVis; for (let a = 0; a < 3; a++) this.etat[j + a] += (this.colT[i * 3 + a] - this.etat[j + a]) * k; this.plus[j] += (this.hlT[i] - this.plus[j]) * k; if (this.plus[j + 3] < this.revT[i]) this.plus[j + 3] = Math.min(1, this.plus[j + 3] + dt / 2.6); }
    void bouge; if (this.sale) { this.indexer(); this.sale = false; }
    const cv = this.corpsVisT - this.corpsVis; if (cv) this.corpsVis = Math.abs(cv) < 0.01 ? this.corpsVisT : this.corpsVis + cv * k * 1.3; this.corps.visible = this.corpsVis > 0.01; this.decor.visible = this.corps.visible;
    if (this.mvt) { this.mvt.t += dt; const ph = this.mvt.t / 1.8, f = this.mvt.boucle ? 0.5 - 0.5 * Math.cos(Math.PI * ph) : Math.min(1, ph) ** 2 * (3 - 2 * Math.min(1, ph)); this.rots[this.mvt.cote] = this.membres.mouvement(this.mvt.nom, Math.max(1e-4, f), this.mvt.cote) ?? {}; this.pousserRots(); }
    if (this.coeur.actif) { this.coeur.phase = (this.coeur.phase + dt * this.coeur.fc / 60) % 1; const e = this.coeur.maj?.(this.coeur.phase); if (e) for (const s of this.idCoeur()) this.plus[s.i * 4 + 2] = /^left-atr/.test(s.id) ? e.og : /^right-atr/.test(s.id) ? e.od : /^left-vent|of-left-ventricle$/.test(s.id) ? e.vg : /^right-vent|of-right-ventricle$/.test(s.id) ? e.vd : 1; }
    for (const x of this.tx.slice(0, 3)) x.needsUpdate = true;
    if (this.rotationAuto && performance.now() - this.dernierGeste > 1800) this.b.th += dt * this.vitesseRot; else if (Math.abs(this.vit.th) > 1e-4) { this.vit.th *= Math.exp(-dt * 5); }
    const kc = 1 - Math.exp(-dt * 4.2); this.cible.lerp(this.b.c, kc); this.rayon += (this.b.r - this.rayon) * kc; this.theta += (this.b.th - this.theta) * (1 - Math.exp(-dt * 7)); this.phi += (this.b.ph - this.phi) * (1 - Math.exp(-dt * 7));
    this.cam.position.set(this.cible.x + this.rayon * Math.sin(this.phi) * Math.sin(this.theta), this.cible.y + this.rayon * Math.cos(this.phi), this.cible.z + this.rayon * Math.sin(this.phi) * Math.cos(this.theta)); this.cam.near = Math.max(0.004, this.rayon * 0.02); this.cam.far = this.rayon * 6 + 12; this.cam.lookAt(this.cible); this.cam.updateProjectionMatrix();
    this.anneaux.forEach((a, i) => { a.rotation.y += dt * a.userData.v; a.scale.setScalar(1 + this.niveauVoix * 0.06 * (i + 1)); }); this.sci?.maj(dt, t); for (let q = 0; q < 4; q++) this.mg[q] += (this.mgV[q] - this.mg[q]) * Math.min(1, dt * 5); this.appliquerDecalage(); this.surImage?.(dt);
    if (this.compo && this.qualite === 'haute') this.compo.render(); else this.rendu.render(this.scene, this.cam);
    this.tEtiq += dt; if (this.tEtiq > (this.qualite === 'eco' ? 0.06 : 0.016)) { this.tEtiq = 0; this.placer(); }
  }
  private _co?: { i: number; id: string }[]; private idCoeur() { return this._co ??= this.cat.structs.filter(s => /^(left|right)-(atrium|ventricle)$|papillary-muscle-of|leaflet-of-(left|right)-atrio/.test(s.id)); }
  remettreCoeur() { this.coeur.actif = false; for (const s of this.idCoeur()) this.plus[s.i * 4 + 2] = 1; }

  // ───────────────────────── étiquettes : colonnes latérales + lignes de rappel, sans chevauchement
  private placer() {
    if (!this.surEtiquettes) return; const L = this.montrerEtiquettes ? [...(this.sci?.etiquettes?.() ?? []), ...this.etiquettes] : []; const w = this.toile.clientWidth, h = this.toile.clientHeight, v = new THREE.Vector3();
    const P: { e: Etiquette; x: number; y: number; lx: number; ly: number; c: 'g' | 'd' }[] = []; for (const e of L) { const p = e.pos(); if (!p) continue; v.copy(p).project(this.cam); if (v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02) continue; P.push({ e, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, lx: 0, ly: 0, c: 'd' }); }
    if (!P.length) { this.surEtiquettes(P); return; }
    const mx = P.map(p => p.x).sort((a, b) => a - b)[P.length >> 1]; const xmin = Math.min(...P.map(p => p.x)), xmax = Math.max(...P.map(p => p.x)); const [mG, mD, mH, mB] = this.mg; const haut = mH + 14, bas = h - mB - 6, pas = w < 700 ? 24 : 30;
    for (const c of ['g', 'd'] as const) {
      const col = P.filter(p => !p.e.libre && (p.x < mx || (p.x === mx && P.indexOf(p) % 2 === 0)) === (c === 'g')).sort((a, b) => a.y - b.y); const ecart = Math.min(w * 0.17, 210); const x = c === 'g' ? Math.max(mG + (w < 700 ? 110 : 165), xmin - ecart) : Math.min(w - mD - (w < 700 ? 110 : 165), xmax + ecart); let y = haut;
      col.forEach((p, i) => { p.c = c; p.lx = x; p.ly = Math.max(y, Math.min(p.y, bas - (col.length - i) * pas)); y = p.ly + pas; });
    }
    for (const p of P) if (p.e.libre) { p.lx = p.x; p.ly = p.y; } this.surEtiquettes(P);
  }
}
