/**
 * Profils vocaux. Un timbre original (mélange de voix libres, sans clone d'acteur) et dix réglages
 * de 0 à 100, tous modifiables pendant que la voix parle. HUMAN sert de référence : aucun effet.
 */
export interface Curseurs { profondeur: number; vitesse: number; timbre: number; chaleur: number; resonance: number; synthese: number; expressivite: number; espace: number; fluidite: number; pauses: number }
export type NomCurseur = keyof Curseurs;
export interface ProfilVocal { id: string; nom: string; resume: string; timbre: Record<number, number>; c: Curseurs; perso?: boolean }
export const CURSEURS: Record<NomCurseur, { nom: string; bas: string; haut: string }> = {
  profondeur: { nom: 'Profondeur', bas: 'claire', haut: 'grave' }, vitesse: { nom: 'Vitesse', bas: 'posée', haut: 'vive' }, timbre: { nom: 'Timbre', bas: 'fin', haut: 'large' }, chaleur: { nom: 'Chaleur', bas: 'neutre', haut: 'chaude' }, resonance: { nom: 'Résonance', bas: 'mate', haut: 'habitée' },
  synthese: { nom: 'Synthétique', bas: 'humaine', haut: 'machine' }, expressivite: { nom: 'Expressivité', bas: 'retenue', haut: 'vivante' }, espace: { nom: 'Espace', bas: 'proche', haut: 'ample' }, fluidite: { nom: 'Fluidité', bas: 'articulée', haut: 'liée' }, pauses: { nom: 'Pauses', bas: 'brèves', haut: 'longues' },
};
// Indices du modèle : 5 à 9 = voix masculines M1 à M5.
export const PROFILS: ProfilVocal[] = [
  { id: 'orion', nom: 'ORION', resume: 'Grave et posé, un soupçon de machine. Sa voix à lui.', timbre: { 6: .45, 9: .35, 5: .2 }, c: { profondeur: 58, vitesse: 50, timbre: 58, chaleur: 55, resonance: 28, synthese: 24, expressivite: 56, espace: 26, fluidite: 55, pauses: 48 } },
  { id: 'stark', nom: 'STARK', resume: 'Profond, élégant, calme. L’ironie tient dans les silences.', timbre: { 6: .65, 9: .35 }, c: { profondeur: 66, vitesse: 45, timbre: 62, chaleur: 62, resonance: 22, synthese: 12, expressivite: 50, espace: 22, fluidite: 50, pauses: 60 } },
  { id: 'tess', nom: 'TESS', resume: 'Fluide, vif, légèrement synthétique, très expressif.', timbre: { 7: .6, 9: .4 }, c: { profondeur: 48, vitesse: 56, timbre: 50, chaleur: 38, resonance: 40, synthese: 36, expressivite: 66, espace: 40, fluidite: 72, pauses: 38 } },
  { id: 'human', nom: 'HUMAN', resume: 'Aucun traitement. La référence, pour comparer.', timbre: { 6: .45, 9: .35, 5: .2 }, c: { profondeur: 50, vitesse: 50, timbre: 50, chaleur: 0, resonance: 0, synthese: 0, expressivite: 50, espace: 0, fluidite: 50, pauses: 50 } },
  { id: 'synthetic', nom: 'SYNTHETIC', resume: 'Franchement informatique, toujours intelligible.', timbre: { 9: .7, 6: .3 }, c: { profondeur: 54, vitesse: 52, timbre: 54, chaleur: 25, resonance: 55, synthese: 78, expressivite: 34, espace: 34, fluidite: 45, pauses: 45 } },
];
/** Les mêmes phrases pour tous : information, ironie, annonce grave, enthousiasme. */
export const PHRASES: { t: string; ton: string }[] = [
  { t: 'Le potentiel d’action naît au segment initial de l’axone, là où les canaux sodiques sont les plus denses.', ton: 'neutre' },
  { t: 'Vous comptiez vraiment réviser l’anatomie à deux heures du matin ? Je note l’ambition.', ton: 'ironique' },
  { t: 'Attendez. Ce résultat ne colle pas avec le précédent. On reprend.', ton: 'grave' },
  { t: 'Voilà, c’est exactement ça ! Et maintenant, tout le reste devient logique.', ton: 'enthousiaste' },
];
const m = (v: number, a: number, b: number, c: number) => v < 50 ? a + (b - a) * v / 50 : b + (c - b) * (v - 50) / 50;
export interface Lecture { hauteur: number; formants: number; vitesse: number; relief: number; purete: number; pauses: number; liant: number }
/** Curseurs → réglages du lecteur. 50 = la voix telle que le modèle la produit. */
export const versLecteur = (c: Curseurs, v = 1): Lecture => ({ hauteur: m(c.profondeur, 1.16, 1, .8), formants: m(c.timbre, 1.1, 1, .88) * m(c.profondeur, 1.02, 1, .97), vitesse: m(c.vitesse, .78, 1, 1.32) * v, relief: m(c.expressivite, .35, 1, 1.6), purete: Math.max(0, c.synthese - 20) / 80 * .8, pauses: m(c.pauses, .45, 1, 1.9), liant: c.fluidite / 100 });
export const borner = (c: Partial<Curseurs>): Curseurs => Object.fromEntries((Object.keys(CURSEURS) as NomCurseur[]).map(k => [k, Math.min(100, Math.max(0, Math.round(Number(c[k] ?? 50)) || 0))])) as unknown as Curseurs;
