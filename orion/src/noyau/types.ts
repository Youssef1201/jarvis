export type Sys = 'os' | 'insertion' | 'articulation' | 'muscle' | 'vaisseau' | 'lymphe' | 'nerf' | 'viscere' | 'peau';
export const SYSTEMES: Record<Sys, string> = { peau: 'Peau', muscle: 'Muscles', os: 'Os', articulation: 'Articulations', insertion: 'Insertions', vaisseau: 'Vaisseaux et cœur', nerf: 'Système nerveux', viscere: 'Viscères', lymphe: 'Lymphatique' };
export type V3 = [number, number, number];
export interface Struct { id: string; fr: string; la: string; en: string; ta: number; s: Sys; k: number; c: V3; b: number[]; cote?: 'l' | 'r'; oe?: 'o' | 'e'; mus?: string; os?: string; brut?: 1; i: number }
export interface Groupe { id: string; fr: string; la: string; en: string; m: string[]; s: Sys }
export interface Relief { id: string; fr: string; la: string; en: string; de: string; c: V3 }

/**
 * Vocabulaire de commandes visuelles. C'est le SEUL moyen d'agir sur le moteur graphique,
 * que l'ordre vienne de l'IA, d'une leçon intégrée ou d'une commande vocale locale.
 * Chaque action est validée (cerveau/validation.ts) avant exécution.
 */
export type Action = { t?: number } & (
  | { a: 'scene'; nom: string; params?: Record<string, unknown> }
  | { a: 'etape'; nom: string | number }
  | { a: 'param'; cle: string; valeur: unknown }
  | { a: 'montrer'; cibles: string[]; garder?: boolean }
  | { a: 'ajouter'; cibles: string[]; opacite?: number }
  | { a: 'surligner'; cibles: string[]; couleur?: string }
  | { a: 'masquer'; cibles: string[] }
  | { a: 'transparence'; cibles: string[]; opacite: number }
  | { a: 'cadrer'; cibles?: string[]; angle?: Angle; zoom?: number }
  | { a: 'legende'; cibles: string[] }
  | { a: 'legendes'; visible: boolean }
  | { a: 'reliefs'; cible: string }
  | { a: 'insertions'; cible: string }
  | { a: 'trajet'; cible: string }
  | { a: 'lesion'; nerf: string; niveau?: string }
  | { a: 'mouvement'; nom: string }
  | { a: 'coupe'; plan: 'sagittal' | 'frontal' | 'transversal' | 'aucun'; position?: number }
  | { a: 'couche'; systeme: Sys; opacite: number }
  | { a: 'rotation'; actif: boolean }
  | { a: 'reinitialiser' }
);
export type Angle = 'avant' | 'arriere' | 'droite' | 'gauche' | 'lateral' | 'medial' | 'haut' | 'bas' | 'trois-quarts';
export interface Etape { dire: string; actions: Action[]; /** Intention de jeu, suivie par la voix (SPARK). */ ton?: string; /** Nuances d'interprétation, facultatives. */ jeu?: { rythme?: number; energie?: number; intensite?: number; ironie?: number; pause?: number }; source?: { doc: string; page: number }[] }
export interface Lecon { id: string; titre: string; matiere: string; etapes: Etape[]; suites?: string[]; duree?: string; simplifications?: string[] }
