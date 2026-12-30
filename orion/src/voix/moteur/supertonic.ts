/**
 * Pilote du modèle vocal Supertonic 3 (code MIT, poids OpenRAIL-M) : texte → onde à 44,1 kHz, sans serveur.
 * Le même fichier tourne dans la page (WebAssembly) et sous Node ; l'exécuteur ONNX est fourni par l'hôte.
 */
export interface Style { ttl: Float32Array; dp: Float32Array }
export interface Demande { style: Style; vitesse?: number; pas?: number; graine?: number; langue?: string; /** Consulté entre deux passes : vrai = on abandonne la phrase. */ annule?: () => boolean }
export interface Rendu { pcm: Float32Array; taux: number; ms: { duree: number; texte: number; forme: number; onde: number } }
export const FICHIERS = ['duration_predictor.int8.onnx', 'text_encoder.int8.onnx', 'vector_estimator.int8.onnx', 'vocoder.int8.onnx', 'unicode_indexer.bin', 'voice.bin'] as const;
const TTL = 50 * 256, DP = 8 * 16, LAT = 144, BLOC = 512 * 6; export const TAUX = 44100;
const RETOURS: Record<string, string> = { '–': '-', '‑': '-', '—': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '«': '"', '»': '"', '´': "'", '`': "'", '[': ' ', ']': ' ', '|': ' ', '/': ' ', '#': ' ', '_': ' ', '→': ' ', '←': ' ' };
/** Mise en forme attendue par le modèle. Les balises <laugh>, <breath>, <sigh> passent telles quelles. */
export function preparer(t: string, langue = 'fr'): string { let x = t.normalize('NFKD').replace(/\p{Extended_Pictographic}/gu, '').replace(/[–‑—“”‘’«»´`[\]|/#_→←]/g, c => RETOURS[c]).replace(/\s+([,.!?;:'])/g, '$1').replace(/(["'])\1+/g, '$1').replace(/"\s+/g, '"').replace(/\s+/g, ' ').trim(); if (!/[.!?;:,'")…]$/.test(x)) x += '.'; return `<${langue}>${x}</${langue}>`; }
/** Générateur reproductible (mulberry32) : même graine, même prise. */
function alea(g: number) { return () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Dix timbres d'origine : F1 à F5 puis M1 à M5. */
export function lireStyles(b: ArrayBuffer): Style[] { const n = new BigInt64Array(b.slice(0, 8))[0], f = new Float32Array(b.slice(48)); return Array.from({ length: Number(n) }, (_, i) => ({ ttl: f.slice(i * TTL, (i + 1) * TTL), dp: f.slice(Number(n) * TTL + i * DP, Number(n) * TTL + (i + 1) * DP) })); }
/** Timbre original : moyenne pondérée de timbres libres, sans imiter personne. */
export function fondre(S: Style[], poids: Record<number, number>): Style { const T = Object.values(poids).reduce((a, b) => a + b, 0) || 1, o: Style = { ttl: new Float32Array(TTL), dp: new Float32Array(DP) }; for (const [i, p] of Object.entries(poids)) { const s = S[+i]; if (!s) continue; for (let k = 0; k < TTL; k++) o.ttl[k] += s.ttl[k] * p / T; for (let k = 0; k < DP; k++) o.dp[k] += s.dp[k] * p / T; } return o; }
export class Supertonic {
  private constructor(private ort: any, private s: any[], private idx: Int32Array, public styles: Style[]) {}
  static async charger(ort: any, lire: (nom: string) => Promise<Uint8Array>, options: any = {}): Promise<Supertonic> { const [idx, voix] = await Promise.all([lire(FICHIERS[4]), lire(FICHIERS[5])]); const s: any[] = []; for (let i = 0; i < 4; i++) s.push(await ort.InferenceSession.create(await lire(FICHIERS[i]), { graphOptimizationLevel: 'all', ...options })); const ab = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer; return new Supertonic(ort, s, new Int32Array(ab(idx)), lireStyles(ab(voix))); }
  async dire(texte: string, d: Demande): Promise<Rendu> {
    const T = this.ort.Tensor, [duree, encodeur, forme, onde] = this.s, h = () => performance.now(); let t0 = h(); const ms = { duree: 0, texte: 0, forme: 0, onde: 0 }, top = (k: keyof typeof ms) => { const t = h(); ms[k] = t - t0; t0 = t; };
    const c = [...preparer(texte, d.langue)].map(x => this.idx[x.codePointAt(0)! & 0xffff]).filter(x => x >= 0), n = c.length; const ids = new T('int64', BigInt64Array.from(c, BigInt), [1, n]), mt = new T('float32', new Float32Array(n).fill(1), [1, 1, n]), ttl = new T('float32', d.style.ttl, [1, 50, 256]), dp = new T('float32', d.style.dp, [1, 8, 16]);
    const sec = Number((await duree.run({ text_ids: ids, style_dp: dp, text_mask: mt })).duration.data[0]) / (d.vitesse ?? 1.05); top('duree'); const emb = (await encodeur.run({ text_ids: ids, style_ttl: ttl, text_mask: mt })).text_emb; top('texte');
    const N = Math.max(1, Math.floor(sec * TAUX)), L = Math.ceil(N / BLOC), r = alea(d.graine ?? Math.random() * 2 ** 32 | 0); let x = new Float32Array(LAT * L); for (let i = 0; i < x.length; i += 2) { const m = Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))), a = 2 * Math.PI * r(); x[i] = m * Math.cos(a); if (i + 1 < x.length) x[i + 1] = m * Math.sin(a); }
    const ml = new T('float32', new Float32Array(L).fill(1), [1, 1, L]), pas = d.pas ?? 6, tot = new T('float32', new Float32Array([pas]), [1]); const souffler = () => new Promise<void>(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); }); for (let k = 0; k < pas; k++) { if (d.annule) { await souffler(); if (d.annule()) throw new Error('annulé'); } x = (await forme.run({ noisy_latent: new T('float32', x, [1, LAT, L]), text_emb: emb, style_ttl: ttl, latent_mask: ml, text_mask: mt, current_step: new T('float32', new Float32Array([k]), [1]), total_step: tot })).denoised_latent.data as Float32Array<ArrayBuffer>; } top('forme');
    const w = (await onde.run({ latent: new T('float32', x, [1, LAT, L]) })).wav_tts.data as Float32Array; top('onde'); return { pcm: w.slice(0, N), taux: TAUX, ms };
  }
}
