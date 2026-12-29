import type { Struct } from '../noyau/types';
export type RVB = [number, number, number];
const h = (x: string): RVB => { const n = parseInt(x.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const hex = h;
const ORGANES: [RegExp, string][] = [
  [/liver/, '#b0644a'], [/stomach/, '#e39a7e'], [/duoden|jejun|ileum|colon|taenia|appendix|rectum/, '#dd9d86'], [/pancrea/, '#e8c07a'], [/kidney|renal/, '#a8504e'], [/suprarenal/, '#e6b35a'], [/bladder|ureter|urethra/, '#e2c98a'], [/gallbladder|bile/, '#6fae6a'],
  [/lung|lobe/, '#e2a5a8'], [/bronch|trachea|epiglott|pharynx/, '#a8dbe6'], [/pleura|omentum|mesocolon/, '#f1ddb0'], [/thyroid|parathyroid|physis|pineal|gland/, '#d9a066'], [/spleen/, '#8f4a63'],
];
const COEUR: [RegExp, string][] = [[/^left-(ventricle|atrium)|papillary-muscle-of-left|left-atrioventricular/, '#e0554f'], [/^right-(ventricle|atrium)|papillary-muscle-of-right|right-atrioventricular/, '#5f86e8'], [/leaflet/, '#ffe2c4'], [/pulmonary-(trunk|artery)|(left|right)-pulmonary-artery|branch.*pulmonary-artery/, '#5f86e8'], [/pulmonary-vein|vein-of-(left|right)-lung/, '#e0554f']];
export function couleurDe(s: Struct): RVB {
  switch (s.s) {
    case 'os': return h('#d5e8f2');
    case 'articulation': return h('#7fc7dd');
    case 'insertion': return s.oe === 'o' ? h('#ff5a5f') : h('#4d9dff');
    case 'muscle': return /tendon|fascia|bursa|sheath|retinac|aponeur/.test(s.id) ? h('#cfd9dc') : h('#c25a55');
    case 'nerf': return /cortex|gyrus|lobe|hemisphere|cerebell|nucleus|thalam|pons|medulla|midbrain|sulcus/.test(s.id) ? h('#e9b9a6') : /ventricle/.test(s.id) ? h('#5fd0ff') : h('#ffd257');
    case 'lymphe': return /spleen/.test(s.id) ? h('#9a4d68') : h('#86dd9c');
    case 'peau': return h('#4fc3ff');
    case 'viscere': return h(ORGANES.find(([r]) => r.test(s.id))?.[1] ?? '#d99a88');
    case 'vaisseau': { const c = COEUR.find(([r]) => r.test(s.id)); if (c) return h(c[1]); return /vein|vena|venous|sinus|plexus/.test(s.id) && !/arter/.test(s.id) ? h('#4f86ff') : h('#ff4b4b'); }
  }
}
