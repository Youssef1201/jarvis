import type { Moteur } from '../moteur/moteur';
import type { Scene } from './outils';
import { sceneADN, sceneCellule, sceneMembrane, sceneMitose } from './biologie';
import { chargerMolecules, sceneMitochondrie, sceneMolecule, sceneVoie } from './molecules';
import { sceneDesintegration, scenePhotons } from './physique';
import { sceneCoeur, sceneNephron, scenePotentiel, sceneSarcomere } from './physiologie';
import { sceneDepistage, sceneGraphe, sceneSchema } from './stats';
type P = Record<string, unknown>;
export interface Fiche { titre: string; matiere: string; aide: string; creer: (m: Moteur, p: P) => Scene; mol?: boolean; mots: RegExp }
/** Bibliothèque de composants pédagogiques : l'IA choisit et paramètre, elle n'écrit jamais de code graphique. */
export const SCENES: Record<string, Fiche> = {
  molecule: { titre: 'Molécules 3D', matiere: 'Biochimie', mol: true, creer: (_, p) => sceneMolecule(p), aide: 'params {noms:["glucose","atp"]} (1 à 5 molécules)', mots: /mol[eé]cule|acide amin/ },
  voie: { titre: 'Voies métaboliques', matiere: 'Biochimie', mol: true, creer: (_, p) => sceneVoie(p), aide: 'params {nom:"glycolyse"|"krebs"} ou voie composée {titre,cycle,lieu,etapes:[{substrat,enzyme,gain:"ATP +1",note}]} ; etape = numéro', mots: /glycolyse|krebs|voie m[eé]tabolique/ },
  mitochondrie: { titre: 'Mitochondrie et ATP', matiere: 'Biochimie', mol: true, creer: (_, p) => sceneMitochondrie(p), aide: 'etape ensemble|membranes|electrons|gradient|synthase|bilan ; param cyanure 0/1, decouplant 0..1', mots: /mitochondr|cha[iî]ne respiratoire|atp synthase|phosphorylation oxydative/ },
  membrane: { titre: 'Transport membranaire', matiere: 'Biologie et génétique', creer: (_, p) => sceneMembrane(p), aide: 'params {type:"diffusion"|"canal"|"glut4"|"sglt1"|"na-k"} ; param insuline 0/1 ; etape = type', mots: /transport membranaire|glut ?4|sglt|pompe na|membrane plasmique/ },
  cellule: { titre: 'Cellule eucaryote', matiere: 'Biologie et génétique', creer: (_, p) => sceneCellule(p), aide: 'etape ensemble|membrane|noyau|mitochondries|reticulum|golgi|lysosomes|centrosome|cytosquelette', mots: /cellule|organite|golgi|r[eé]ticulum|lysosome/ },
  adn: { titre: 'ADN : structure, réplication, transcription', matiere: 'Biologie et génétique', creer: (_, p) => sceneADN(p), aide: 'params {sequence:"ATGC..."} ; etape structure|replication|transcription', mots: /\badn\b|r[eé]plication|transcription/ },
  mitose: { titre: 'Mitose et méiose', matiere: 'Biologie et génétique', creer: (_, p) => sceneMitose(p), aide: 'params {mode:"mitose"|"meiose"} ; etape interphase|prophase|metaphase|anaphase|telophase, ou prophase-1|metaphase-1|anaphase-1|telophase-1|metaphase-2|anaphase-2|telophase-2', mots: /mitose|m[eé]iose|chromosome/ },
  photons: { titre: 'Interactions des photons', matiere: 'Biophysique', creer: (_, p) => scenePhotons(p), aide: 'params {mode:"photoelectrique"|"compton"|"comparer"|"paires",energie:keV,angle:°,element:"Carbone"|"Oxygène"|"Calcium"|"Iode"|"Plomb"} ; etape = mode', mots: /photo ?[eé]lectrique|compton|cr[eé]ation de paires|photons?\b/ },
  desintegration: { titre: 'Décroissance radioactive', matiere: 'Biophysique', creer: (_, p) => sceneDesintegration(p), aide: 'params {type:"alpha"|"beta-"|"beta+"|"gamma",demiVie:s} ; etape = type', mots: /d[eé]sint[eé]gration|radioacti|demi.?vie/ },
  coeur: { titre: 'Cycle cardiaque', matiere: 'Physiologie', creer: (m, p) => sceneCoeur(m, p), aide: 'cœur réel battant + courbes ; etape systole-auriculaire|contraction-iso|ejection|relaxation-iso|remplissage|boucle ; param vitesse 0.05..1', mots: /cycle cardiaque|systole|diastole/ },
  potentiel: { titre: 'Potentiel d’action', matiere: 'Physiologie', creer: (_, p) => scenePotentiel(p), aide: 'etape repos|depolarisation|repolarisation|hyperpolarisation|boucle ; param stimulus 0..40, ttx 0/1', mots: /potentiel d.action|influx nerveux|d[eé]polarisation/ },
  sarcomere: { titre: 'Contraction musculaire', matiere: 'Physiologie', creer: (_, p) => sceneSarcomere(p), aide: 'etape repos|calcium|contraction|rigidite|boucle ; param calcium 0..1', mots: /sarcom[eè]re|contraction musculaire|actine|myosine/ },
  nephron: { titre: 'Néphron', matiere: 'Physiologie', creer: (_, p) => sceneNephron(p), aide: 'etape ensemble|filtration|proximal|henle|distal|collecteur', mots: /n[eé]phron|filtration r[eé]nale|anse de henl/ },
  graphe: { titre: 'Graphes interactifs', matiere: 'Biostatistique', creer: (_, p) => sceneGraphe(p), aide: 'params {modele:"normale"|"michaelis"|"hemoglobine"|"attenuation"|"tests"} ou graphe libre {titre,f:["a*exp(-x)"],noms,x:[min,max],nx,ny,params:[{cle,nom,min,max,pas,v}],points:[[x,y]],barres:[{nom,valeur}]}', mots: /loi normale|michaelis|graphe|courbe de|att[eé]nuation|risque alpha|puissance d.un test/ },
  depistage: { titre: 'Sensibilité, spécificité, VPP', matiere: 'Biostatistique', creer: (_, p) => sceneDepistage(p), aide: 'params en % {sensibilite,specificite,prevalence}', mots: /sensibilit[eé]|sp[eé]cificit[eé]|d[eé]pistage|valeur pr[eé]dictive|\bvpp\b/ },
  schema: { titre: 'Schéma animé', matiere: 'Toutes', creer: (_, p) => sceneSchema(p), aide: 'à utiliser quand aucune scène ne convient : params {titre,cycle:bool,noeuds:[{id,nom,note,couleur}],liens:[{de,vers,nom,inhibe:bool}]} ; etape = id du nœud', mots: /(?!)/ },
};
export async function creerScene(m: Moteur, nom: string, p: P) { const f = SCENES[nom]; if (!f) return null; if (f.mol) await chargerMolecules(); return f.creer(m, p); }
