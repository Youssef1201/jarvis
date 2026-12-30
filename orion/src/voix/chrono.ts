import { signal } from '@preact/signals';
/** Chronomètre de la conversation : chaque maillon est mesuré pour de vrai, en millisecondes, sur cet appareil. */
export interface Mesure { fin?: number; texte?: number; demande?: number; ia?: number; son?: number; synthese?: number; oral: boolean }
export interface Bilan { attente?: number; ecoute?: number; pensee?: number; voix?: number; synthese?: number; total?: number; oral: boolean }
export const mesures = signal<Bilan[]>([]), coupures = signal<number[]>([]); let m: Mesure | null = null; const T = () => performance.now();
export const chrono = {
  /** Dernier instant où la personne parlait. */ parole(t: number) { m = { fin: t, oral: true }; }, texte() { if (m) m.texte = T(); },
  demande() { if (m?.fin && !m.demande && T() - (m.texte ?? 0) < 4000) m.demande = T(); else m = { demande: T(), oral: false }; }, ia() { if (m && !m.ia) m.ia = T(); }, synthese(ms: number) { if (m && !m.synthese) m.synthese = ms; },
  son() { if (!m?.demande || m.son) return; m.son = T(); const { fin, texte, demande, ia, son, synthese, oral } = m; mesures.value = [...mesures.value, { oral, synthese, ecoute: fin && texte ? texte - fin : undefined, pensee: ia ? ia - demande : undefined, voix: son - (ia ?? demande), total: son - (fin ?? demande) }].slice(-20); m = null; },
  coupure(ms: number) { coupures.value = [...coupures.value, ms].slice(-20); }, abandon() { m = null; },
};
export const mediane = (L: (number | undefined)[]) => { const V = L.filter((x): x is number => x !== undefined && Number.isFinite(x)).sort((a, b) => a - b); return V.length ? V[V.length >> 1] : undefined; };
