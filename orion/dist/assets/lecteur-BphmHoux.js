/**
 * Lecteur d'Orion (AudioWorklet) : joue une file de phrases en les recomposant période par période
 * (TD-PSOLA). Hauteur, timbre, débit, relief et silences changent pendant la lecture ; l'arrêt tient en 12 ms.
 */
const TAMPON = 16384, M = TAMPON - 1, RETARD = 1500;
class Lecteur extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.oa = new Float32Array(TAMPON); this.t = 0; this.file = []; this.s = null; this.in = 0; this.k = 0; this.so = 0; this.pause = false; this.gain = 1; this.cible = 1; this.lisse = 0; this.vu = 0; this.vide = true;
    this.p = { hauteur: 1, formants: 1, vitesse: 1, relief: 1, purete: 0, pauses: 1, liant: 0 };
    const d = o?.processorOptions ?? {}; if (d.lecture) Object.assign(this.p, d.lecture); if (d.file) { this.file.push(...d.file); this.vide = false; }
    this.port.onmessage = e => { const m = e.data; if (m.k === 'ajouter') { this.file.push(m); this.vide = false; } else if (m.k === 'avant') { const s = this.file.find(x => x.id === m.id); if (s) s.avant = m.ms / 1000; } else if (m.k === 'params') Object.assign(this.p, m.p); else if (m.k === 'stop') { this.file = []; this.s = null; this.cible = 0; this.vider = true; this.pause = false; } else if (m.k === 'pause') { this.pause = true; this.cible = 0; } else if (m.k === 'reprendre') { this.pause = false; this.cible = 1; } };
  }
  lire(x, p) { const i = Math.floor(p), f = p - i, a = x[i - 1] || 0, b = x[i] || 0, c = x[i + 1] || 0, d = x[i + 2] || 0; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
  suivante() { const s = this.file.shift(); if (!s) { this.s = null; return; } const attente = (s.avant ?? 0) * this.p.pauses / this.p.vitesse * sampleRate; const libre = this.t; this.so = Math.max(this.so, libre) + Math.round(attente); this.s = s; this.in = s.reperes[0] ?? 0; this.k = 0; this.lisse = 0; s.dit = false; }
  grain() {
    const s = this.s, R = s.reperes, G = s.genre, P = this.p; while (this.k + 1 < R.length && Math.abs(R[this.k + 1] - this.in) <= Math.abs(R[this.k] - this.in)) this.k++;
    const k = this.k, m = R[k], g = G[k], droite = (R[k + 1] ?? Math.min(s.pcm.length, m + (k ? m - R[k - 1] : 220))) - m, gauche = k ? m - R[k - 1] : Math.min(m || droite, droite), ech = s.taux / sampleRate, av = this.in / s.pcm.length; const v = P.vitesse * (s.debit ?? 1); let S, form = P.formants, per = Math.max(24, droite);
    if (g === 1) { const lf = Math.log(s.taux / per / s.f0), a = 1 - .82 * P.purete; this.lisse = k && G[k - 1] === 1 ? this.lisse + a * (lf - this.lisse) : lf; const pente = 1 + (s.pente ?? 0) * Math.max(0, av - .62) / .38; const f = Math.min(420, Math.max(48, s.f0 * Math.exp(this.lisse * P.relief * (s.relief ?? 1)) * P.hauteur * (s.hauteur ?? 1) * pente)); S = sampleRate / f; } else S = per / ech;
    const pas = form * ech, Ld = Math.max(12, Math.min(1400, per / pas)), Lg = Math.max(12, Math.min(1400, Math.max(24, gauche) / pas)), c = this.so + RETARD, q = Math.min(1.12, S / ((Ld + Lg) / 2)) * (s.volume ?? 1) * (g === 1 ? 1 : Math.min(1, 1));
    for (let i = -Math.floor(Lg); i < 0; i++) this.oa[(c + i) & M] += (.5 + .5 * Math.cos(Math.PI * i / Lg)) * this.lire(s.pcm, m + i * pas) * q; for (let i = 0; i < Ld; i++) this.oa[(c + i) & M] += (.5 + .5 * Math.cos(Math.PI * i / Ld)) * this.lire(s.pcm, m + i * pas) * q;
    const reste = S % 1; this.frac = (this.frac ?? 0) + reste; let n = Math.floor(S); if (this.frac >= 1) { n++; this.frac--; } this.so += n; const silence = g === 2 ? 1 / Math.max(.25, P.pauses * (1 - .55 * P.liant)) : 1; this.in += S * ech * v * silence; if (!s.dit) { s.dit = true; this.port.postMessage({ k: 'debut', id: s.id, dans: Math.max(0, (this.so + RETARD - this.t) / sampleRate) }); }
    if (this.in >= (R[R.length - 1] ?? 0) || k >= R.length - 1) { this.port.postMessage({ k: 'fin', id: s.id, reste: this.file.length }); this.suivante(); }
  }
  process(_, sorties) {
    const o = sorties[0][0], n = o.length; if (this.pause && this.gain < .001) { o.fill(0); return true; } if (!this.vider) { if (!this.s && this.file.length) this.suivante(); while (this.s && this.so < this.t + n + 64) this.grain(); }
    const a = 1 - Math.exp(-1 / (sampleRate * .0035)); for (let i = 0; i < n; i++) { const j = (this.t + i) & M; this.gain += a * (this.cible - this.gain); o[i] = this.oa[j] * this.gain; this.oa[j] = 0; } this.t += n;
    if (this.vider && this.gain < .002) { this.oa.fill(0); this.vider = false; this.so = this.t; this.gain = this.cible = 1; this.port.postMessage({ k: 'coupe' }); } if (!this.vide && !this.s && !this.file.length && this.so + RETARD < this.t) { this.vide = true; this.port.postMessage({ k: 'sec' }); }
    if (this.s && this.t - this.vu > sampleRate / 20) { this.vu = this.t; this.port.postMessage({ k: 'position', id: this.s.id, f: Math.min(1, Math.max(0, (this.in - (this.so + RETARD - this.t) * this.s.taux / sampleRate * this.p.vitesse) / this.s.pcm.length)) }); } return true;
  }
}
registerProcessor('orion-lecteur', Lecteur);
