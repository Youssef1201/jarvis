import * as THREE from 'three';
import type { Etiquette, SceneSci } from '../moteur/moteur';
export interface Controle { cle: string; nom: string; min: number; max: number; pas: number; unite?: string; v: number; choix?: string[] }
export interface Lecture { nom: string; valeur: string; alerte?: boolean }
export type Dessin = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
/** Une scène scientifique : géométrie + étapes nommées + paramètres réels + mesures affichées. */
export interface Scene extends SceneSci { nom: string; etapes?: { cle: string; nom: string }[]; courante?: string; controles?: Controle[]; lectures?: () => Lecture[]; graphe?: { titre: string; dessin: Dessin; large?: boolean }; note?: string; aller?: (k: string) => void }
export const C = { cyan: 0x38d6ff, bleu: 0x2f7dff, blanc: 0xeaf7ff, or: 0xffc857, rouge: 0xff5a5f, vert: 0x5ee6a0, violet: 0xb48cff, rose: 0xff8fc7, orange: 0xff9a4d, gris: 0x7d93a8, nuit: 0x0d2a4a };
export const css = (n: number) => '#' + n.toString(16).padStart(6, '0');
const V = /* glsl */`varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; attribute vec3 teinte;
void main(){ vec4 p = vec4(position,1.); vec3 n = normal; vC = vec3(1.);
#ifdef USE_INSTANCING
 p = instanceMatrix*p; n = mat3(instanceMatrix)*n;
#endif
#ifdef USE_INSTANCING_COLOR
 vC = instanceColor;
#endif
 vL = position; vec4 m = modelViewMatrix*p; vN = normalMatrix*n; vV = -m.xyz; gl_Position = projectionMatrix*m; }`;
const FP = /* glsl */`varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; uniform vec3 c; uniform float eclat; uniform float op;
void main(){ vec3 N = normalize(vN), V = normalize(vV); if(!gl_FrontFacing) N=-N; vec3 b = c*vC; float k = max(dot(N,normalize(vec3(-.45,.7,.75))),0.), f = pow(1.-max(dot(N,V),0.),2.6), s = pow(max(dot(N,normalize(V+normalize(vec3(-.45,.7,.75)))),0.),42.);
 gl_FragColor = vec4(b*(.26+.76*k) + s*.3 + mix(vec3(.12,.6,1.),b,.4)*f*.65 + b*eclat*.7, op); }`;
const FF = /* glsl */`varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; uniform vec3 c; uniform float eclat; uniform float op;
void main(){ float f = pow(1.-abs(dot(normalize(vN),normalize(vV))),2.); gl_FragColor = vec4(c*vC*(.07+f+eclat*.35)*op, 1.); }`;
export function plein(couleur: number, op = 1) { return new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: FP, uniforms: { c: { value: new THREE.Color(couleur) }, eclat: { value: 0 }, op: { value: op } }, side: THREE.DoubleSide, transparent: op < 1 }); }
export function fantome(couleur: number, op = 1, cote: THREE.Side = THREE.DoubleSide) { return new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: FF, uniforms: { c: { value: new THREE.Color(couleur) }, eclat: { value: 0 }, op: { value: op } }, side: cote, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); }
export const maille = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number] = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); return o; };
export const sphere = (r: number, m: THREE.Material, p?: [number, number, number], s = 24) => maille(new THREE.SphereGeometry(r, s, s * 0.7 | 0), m, p);
export function ligne(pts: THREE.Vector3[], couleur: number, op = 0.8) { return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: couleur, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); }
export function tube(pts: THREE.Vector3[], r: number, m: THREE.Material, ferme = false, n = 0) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, ferme), n || pts.length * 8, r, 10, ferme), m); }
export class Grains { m: THREE.InstancedMesh; n: number; private M = new THREE.Matrix4(); constructor(n: number, r: number, couleur: number, mat?: THREE.Material, seg = 10) { this.n = n; this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, seg, seg - 3), mat ?? plein(couleur), n); this.m.frustumCulled = false; for (let i = 0; i < n; i++) this.pose(i, 0, 0, 0, 0); } pose(i: number, x: number, y: number, z: number, s = 1) { this.M.makeScale(s, s, s).setPosition(x, y, z); this.m.setMatrixAt(i, this.M); } teinte(i: number, c: number) { this.m.setColorAt(i, new THREE.Color(c)); if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; } fin() { this.m.instanceMatrix.needsUpdate = true; } }
export const etiq = (cle: string, texte: string, pos: THREE.Vector3 | THREE.Object3D | (() => THREE.Vector3 | null), couleur?: number, sous?: string, libre = false): Etiquette => ({ cle, texte, sous, libre, couleur: couleur === undefined ? undefined : css(couleur), pos: typeof pos === 'function' ? pos : () => { if (pos instanceof THREE.Vector3) return pos.clone(); for (let o: THREE.Object3D | null = pos; o; o = o.parent) if (!o.visible) return null; return pos.getWorldPosition(new THREE.Vector3()); } });
export const doux = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const vers = (a: number, b: number, dt: number, v = 4) => a + (b - a) * (1 - Math.exp(-dt * v));
export const nf = (x: number, d = 2) => Number.isFinite(x) ? x.toLocaleString('fr-FR', { maximumFractionDigits: d }) : '—';
export const eclat = (o: THREE.Object3D, v: number) => o.traverse(x => { const m = (x as THREE.Mesh).material as THREE.ShaderMaterial; if (m?.uniforms?.eclat) m.uniforms.eclat.value = v; });
export const opac = (o: THREE.Object3D, v: number) => o.traverse(x => { const m = (x as THREE.Mesh).material as THREE.ShaderMaterial; if (m?.uniforms?.op) { m.uniforms.op.value = v; } });

/** Cadre de graphe commun : axes, graduations, titre des axes. Renvoie les fonctions de projection. */
export function axes(c: CanvasRenderingContext2D, w: number, h: number, o: { x: [number, number]; y: [number, number]; nx: string; ny: string; gx?: number; gy?: number; fx?: (v: number) => string; fy?: (v: number) => string }) {
  const g = 46, d = 12, ht = 12, b = 34, X = (v: number) => g + (v - o.x[0]) / (o.x[1] - o.x[0]) * (w - g - d), Y = (v: number) => h - b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (h - b - ht); c.font = '11px Saira, system-ui, sans-serif'; c.lineWidth = 1;
  const nx = o.gx ?? 5, ny = o.gy ?? 4; for (let i = 0; i <= nx; i++) { const v = o.x[0] + (o.x[1] - o.x[0]) * i / nx; c.strokeStyle = 'rgba(90,170,230,.13)'; c.beginPath(); c.moveTo(X(v), ht); c.lineTo(X(v), h - b); c.stroke(); c.fillStyle = 'rgba(190,220,240,.75)'; c.textAlign = 'center'; c.fillText((o.fx ?? (z => nf(z, 2)))(v), X(v), h - b + 14); }
  for (let i = 0; i <= ny; i++) { const v = o.y[0] + (o.y[1] - o.y[0]) * i / ny; c.strokeStyle = 'rgba(90,170,230,.13)'; c.beginPath(); c.moveTo(g, Y(v)); c.lineTo(w - d, Y(v)); c.stroke(); c.fillStyle = 'rgba(190,220,240,.75)'; c.textAlign = 'right'; c.fillText((o.fy ?? (z => nf(z, 2)))(v), g - 5, Y(v) + 4); }
  c.strokeStyle = 'rgba(120,200,255,.5)'; c.beginPath(); c.moveTo(g, ht); c.lineTo(g, h - b); c.lineTo(w - d, h - b); c.stroke(); c.fillStyle = 'rgba(150,205,240,.95)'; c.textAlign = 'right'; c.fillText(o.nx, w - d, h - 5); c.save(); c.translate(11, ht); c.rotate(-Math.PI / 2); c.fillText(o.ny, 0, 0); c.restore(); return { X, Y, g, d, ht, b };
}
export function courbe(c: CanvasRenderingContext2D, pts: [number, number][], A: { X: (v: number) => number; Y: (v: number) => number }, couleur: string, ep = 2) { c.strokeStyle = couleur; c.lineWidth = ep; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(A.X(x), A.Y(y)) : c.moveTo(A.X(x), A.Y(y))); c.stroke(); }
