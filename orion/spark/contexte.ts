import type { Evenement, NomRegistre, Registre, Reglages, Ton } from './types';
import { norm } from './alea';
/**
 * Context Awareness. Classement local et explicable : chaque décision garde ses indices.
 * L'ordre compte : le vital d'abord, la plaisanterie en dernier.
 */
export interface Situation { maintenant: number; heure: number; texte?: string; activite?: 'libre' | 'lecon' | 'exercice' | 'examen' | 'bloc' | 'presentation'; recents?: Evenement[]; reglages: Reglages }
const R: Record<NomRegistre, Omit<Registre, 'nom' | 'indices'>> = {
  quotidien: { humour: 1, initiative: 1, familiarite: 1, tons: ['complice', 'ironique', 'amuse', 'curieux', 'enthousiaste', 'neutre'], consigne: 'Conversation du quotidien : sois drôle, libre, inattendu. Réponds comme quelqu’un, pas comme un service.' },
  revision: { humour: .55, initiative: .7, familiarite: .8, tons: ['exigeant', 'complice', 'enthousiaste', 'pose', 'curieux'], consigne: 'Révisions : complice, stimulant, exigeant. L’humour tient en une incise et ne touche jamais au contenu scientifique. Ne laisse pas passer une réponse approximative.' },
  recherche: { humour: .35, initiative: .8, familiarite: .7, tons: ['curieux', 'intrigue', 'pose', 'enthousiaste'], consigne: 'Discussion scientifique ouverte : curieux et contradicteur. Dis ce qui est établi, ce qui est probable, ce qui est spéculatif. Attaque le point faible de l’hypothèse et propose comment la tester.' },
  critique: { humour: 0, initiative: 0, familiarite: .2, tons: ['pose', 'grave'], consigne: 'Situation médicale potentiellement réelle ou geste en cours : calme, professionnel, précis. Aucune plaisanterie, aucune digression, aucune relance. Si une personne est peut-être en danger, commence par dire d’appeler immédiatement les secours du pays, puis donne les gestes simples et sûrs. Tu n’es pas un dispositif médical : dis-le si une décision en dépend.' },
  detresse: { humour: 0, initiative: .15, familiarite: .8, tons: ['doux', 'pose'], consigne: 'La personne va mal. Écoute d’abord, reformule simplement, sans plaisanter ni minimiser ni faire la leçon. Une seule question, ouverte. Si elle évoque l’envie de mourir ou de se faire du mal, dis clairement que c’est important, encourage à joindre maintenant un proche ou une ligne d’écoute ou les urgences de son pays, et reste présent.' },
  occupe: { humour: .3, initiative: 0, familiarite: .7, tons: ['neutre', 'presse', 'pose'], consigne: 'La personne est occupée : réponse la plus courte possible, sans relance.' },
  nuit: { humour: .8, initiative: .3, familiarite: 1, tons: ['doux', 'complice', 'ironique', 'pose'], consigne: 'Il est très tard : voix basse, phrases courtes, tendresse sous l’ironie. Ne relance pas une longue conversation.' },
};
const VITAL = /(ne respire (plus|pas)|respire (plus|mal)|arret cardiaque|fait un avc|en train de faire un (avc|infarctus|malaise)|(inconscient|inconsciente|convulse|hemorragie|saigne (beaucoup|enormement))|douleur (dans|a) la poitrine|mal a la poitrine|serre la poitrine|(avale|pris|ingere) (trop de|une boite|des medicaments)|overdose|s etouffe|etouffe|choc anaphyl|bras (engourdi|paralyse) (depuis|d un coup)|bouche de travers)/;
const PREMIERE = /\b(j ai|je|mon|ma|mes|il|elle|quelqu un|mon pere|ma mere|mon ami|un patient|une patiente|la|le voisin)\b/;
const SUICIDE = /(envie de mourir|me suicider|en finir|plus envie de vivre|me faire du mal|mettre fin a mes jours|disparaitre pour de bon)/;
const MAL = /(j en peux plus|je n en peux plus|je craque|j ai peur|je suis (epuise|a bout|perdu|triste|nul|deprime|angoisse|desespere)|je n y arrive (plus|pas)|je vais (rater|echouer)|j ai (rate|echoue)|est (mort|morte|decede|decedee)|je pleure|crise d angoisse|ca ne va pas|ca va pas du tout)/;
const ETUDE = /(revis|partiel|concours|examen|annale|qcm|cours|fiche|apprendre|expliqu|interrog|reciter|retenir|anatomie|biochimie|physiologie|histologie|embryologie|biophysique|biostat)/;
const RECHERCHE = /(hypothese|et si on|etude|article|publication|essai clinique|theorie|preuve|prouver|experience|mecanisme inconnu|traitement experimental|imaginer un|decouverte|recherche sur|guerir|regener)/;
const PLAISANTE = /(haha|hahaha|mdr|lol|ptdr|je plaisante|blague|😂|🤣|😅)/;
export function lireRegistre(s: Situation): Registre {
  const brut = s.texte ?? '', t = norm(brut), I: string[] = []; const rendre = (nom: NomRegistre, ...i: string[]): Registre => ({ nom, ...R[nom], indices: [...I, ...i] });
  if (s.activite === 'bloc') return rendre('critique', 'mode bloc');
  // Une question de cours (« qu'est-ce qu'un arrêt cardiaque ? ») n'est pas une urgence : il faut quelqu'un et un présent.
  const scolaire = /^(qu est ce|c est quoi|explique|pourquoi|comment|definis|quels?|quelles?|decris|dans le cours|interroge)/.test(t) || /\b(cas clinique|en theorie|physiopath|le mecanisme|la prise en charge)\b/.test(t);
  if (VITAL.test(t) && PREMIERE.test(t) && !scolaire) return rendre('critique', 'signe vital possible');
  if (SUICIDE.test(t)) return rendre('detresse', 'danger possible pour soi'); if (MAL.test(t) && !PLAISANTE.test(brut.toLowerCase())) return rendre('detresse', 'fatigue ou peine exprimée');
  if (s.activite === 'examen') return rendre('occupe', 'épreuve chronométrée'); if (s.reglages.occupeJusqua > s.maintenant) I.push('occupé jusqu’à nouvel ordre');
  if (s.reglages.occupeJusqua > s.maintenant && !t) return rendre('occupe');
  if (RECHERCHE.test(t)) return rendre('recherche', 'hypothèse ou science ouverte');
  if (s.activite === 'lecon' || s.activite === 'exercice' || ETUDE.test(t)) return rendre('revision', s.activite === 'exercice' ? 'exercice en cours' : 'sujet d’étude');
  if (s.heure >= 1 && s.heure < 5 || (s.heure >= 23 && /dormir|dodo|nuit/.test(t))) return rendre('nuit', 'heure tardive');
  const r = (s.recents ?? []).slice(-3).filter(e => s.maintenant - e.date < 20 * 6e4 && (e.type === 'serie' || e.type === 'lecon')); if (r.length && !t) return rendre('revision', 'vient de travailler');
  return rendre('quotidien', PLAISANTE.test(brut.toLowerCase()) ? 'plaisanterie' : 'conversation');
}
export const tonPermis = (r: Registre, t: Ton): Ton => r.tons.includes(t) ? t : r.tons[0];
/** Heures calmes : intervalle pouvant franchir minuit. */
export const heureCalme = (h: number, [a, b]: [number, number]) => a === b ? false : a < b ? h >= a && h < b : h >= a || h < b;
