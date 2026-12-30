/**
 * SPARK : moteur de personnalité et de comportement, réutilisable par n'importe quel assistant.
 *
 * Règle de conception : ce module ne contient AUCUNE réplique. Il observe des événements réels,
 * tient un état simulé, puis produit des intentions (quoi, à propos de quoi, avec quelle matière,
 * sur quel ton). Les mots sont écrits par le modèle de langage au moment de parler.
 * Les « humeurs » sont des variables logicielles, pas des émotions : rien ici ne prétend le contraire.
 */
export type Trait = 'humour' | 'sarcasme' | 'spontaneite' | 'excentricite' | 'initiative' | 'curiosite' | 'familiarite' | 'elegance';
export type Traits = Record<Trait, number>;
export const TRAITS: Record<Trait, string> = { humour: 'Humour', sarcasme: 'Sarcasme', spontaneite: 'Spontanéité', excentricite: 'Excentricité', initiative: 'Initiative', curiosite: 'Curiosité', familiarite: 'Familiarité', elegance: 'Élégance' };

export type Mecanisme = 'autoderision' | 'ironie' | 'exageration' | 'litote' | 'absurde' | 'analogie' | 'rappel' | 'fausse-solennite' | 'contre-pied';
export type Genre = 'suite' | 'motif' | 'pourquoi' | 'tension' | 'pont' | 'derive' | 'decouverte' | 'interet' | 'hypothese' | 'oubli';
export type Ton = 'neutre' | 'pose' | 'complice' | 'ironique' | 'amuse' | 'enthousiaste' | 'curieux' | 'intrigue' | 'grave' | 'solennel' | 'presse' | 'doux' | 'exigeant';

/** Identité d'un assistant. Tout ce qui le distingue des autres est ici, et seulement ici. */
export interface Profil {
  id: string; nom: string; role: string; traits: Traits;
  /** Vocabulaire, tournures à privilégier ou à fuir : décrits, jamais cités comme répliques. */
  parler: string; tics: string; evite: string;
  mecanismes: Partial<Record<Mecanisme, number>>;
  /** Centres d'intérêt simulés de départ ; ils évoluent ensuite avec les échanges. */
  interets: Record<string, number>;
  voix: { debit: number; hauteur: number; amplitude: number; pauses: number };
  /** Ce qu'il défend quand il débat avec un autre assistant. */
  parti: string;
}

export type TypeEvenement =
  | 'ouverture' | 'fermeture' | 'message' | 'reponse' | 'coupe' | 'silence'
  | 'lecon' | 'serie' | 'question' | 'maitrise' | 'import' | 'objectif' | 'programme'
  | 'repousse' | 'rappel' | 'decouverte' | 'initiative' | 'reaction' | 'examen' | 'echec-technique';
/** Fait observé. `sujet` et `faits` ne contiennent que du réel : c'est la seule matière dont SPARK dispose. */
export interface Evenement { type: TypeEvenement; date: number; sujet?: string; faits?: string[]; valeur?: number; n?: number; ref?: string }

export type TypeSouvenir = 'fait' | 'projet' | 'ambition' | 'preference' | 'moment' | 'reference' | 'idee' | 'question' | 'position' | 'habitude';
export const TYPES_SOUVENIR: Record<TypeSouvenir, string> = { fait: 'Fait', projet: 'Projet', ambition: 'Ambition', preference: 'Préférence', moment: 'Moment', reference: 'Référence commune', idee: 'Idée', question: 'Question ouverte', position: 'Avis de l’assistant', habitude: 'Habitude' };
export interface Souvenir {
  id: string; type: TypeSouvenir; texte: string; sujets: string[]; cree: number; vu: number; rappels: number;
  importance: number; valence: number; source: 'dit' | 'observe' | 'assistant'; confiance: number;
  epingle?: boolean; inactif?: boolean; raison?: string; clos?: boolean; de?: string;
}

export type NomRegistre = 'quotidien' | 'revision' | 'recherche' | 'critique' | 'detresse' | 'occupe' | 'nuit';
/** Situation comprise localement, sans appel à un modèle. Les plafonds s'imposent à toute la personnalité. */
export interface Registre { nom: NomRegistre; humour: number; initiative: number; familiarite: number; tons: Ton[]; consigne: string; indices: string[] }

export interface Humeur { entrain: number; curiosite: number; malice: number; gravite: number; complicite: number; date: number }

export interface Graine { id: string; genre: Genre; sujet: string; matiere: string[]; refs: string[]; intensite: number; nee: number; essais: number; dernier?: number; angle?: string }

export type Forme = 'question' | 'observation' | 'proposition' | 'decouverte' | 'rappel' | 'surprise' | 'debat' | 'aparte' | 'reprise';
/** Ce que l'assistant veut faire. Transformé en paroles par le modèle, puis montré ou dit. */
export interface Intention { id: string; forme: Forme; sujet: string; matiere: string[]; graine?: string; genre?: Genre; ton: Ton; trait: Trait; mecanisme?: Mecanisme; action?: ActionProposee; refs: string[]; date: number; pourquoi: string; score: number }

export interface ActionProposee { nom: string; params: Record<string, unknown> }
export type Risque = 'libre' | 'annulable' | 'accord' | 'interdit';

export interface Reglages {
  actif: boolean; silencieux: boolean; memoire: boolean; adresse: 'vous' | 'tu'; appellation: string;
  /** Interventions spontanées par jour, plafond. */
  parJour: number; calme: [number, number]; traits: Partial<Traits>; notifications: boolean; bavardages: boolean; occupeJusqua: number;
}
export const REGLAGES: Reglages = { actif: true, silencieux: false, memoire: true, adresse: 'vous', appellation: 'monsieur', parJour: 6, calme: [23, 7], traits: {}, notifications: false, bavardages: true, occupeJusqua: 0 };

/** Ce que l'assistant a appris de la relation : consultable, modifiable, effaçable. */
export interface Relation {
  echanges: number; depuis: number; derniere: number;
  /** Réceptivité par heure (0..1), apprise des réactions réelles. */
  heures: number[]; accueil: number; ignorees: number;
  mecanismes: Partial<Record<Mecanisme, number>>; genres: Partial<Record<Genre, number>>;
  humourPlafond: number; humourJusqua: number; concision: number; familiarite: number;
  interets: Record<string, number>;
}
export interface Trace { id: string; date: number; forme: Forme; sujet: string; genre?: Genre; mecanisme?: Mecanisme; texte?: string; issue: 'attente' | 'accueillie' | 'ignoree' | 'refusee'; graine?: string }
export interface EtatSpark {
  v: 1; profil: string; reglages: Reglages; humeur: Humeur; relation: Relation; graines: Graine[]; traces: Trace[]; journal: Evenement[];
  mecanismes: { m: Mecanisme; date: number; f?: string }[]; /** Graines mises au repos jusqu'à une date : ce qui a été abordé ne revient pas aussitôt. */ closes: Record<string, number>; prochaine: number; interrompu?: { sujet: string; reste: string; date: number } | null; maj: number;
}
