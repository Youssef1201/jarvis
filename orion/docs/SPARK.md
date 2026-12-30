# SPARK

Moteur de personnalité et d'initiative. Dossier `spark/`, sans dépendance, sans accès réseau, utilisable par n'importe quel assistant : Orion s'en sert, les profils JARVIS et PROXIMUS sont prêts.

**Ce que ce n'est pas.** L'humeur, la curiosité et la complicité sont des nombres mis à jour par des règles. Ni conscience, ni émotion. L'interface le dit aussi.

## Principe

SPARK décide **s'il** faut parler, **de quoi**, **sur quel ton** et avec **quels faits réels**. Le modèle de langage écrit la phrase. Aucune réplique n'est stockée dans le code ; un test le vérifie.

```
événement réel → contexte (local, gratuit) → envies possibles → frein ou silence → intention + faits → modèle → voix jouée
```

| Module | Fichier | Rôle |
|---|---|---|
| Personality Core | `profils.ts` | dosages, voix et manières de chaque assistant |
| Dynamic Mood | `humeur.ts` | cinq valeurs qui bougent avec les événements et reviennent au calme |
| Humor | `humour.ts` | choisit un mécanisme (décalage, autodérision, rappel…), évite de se répéter, exige un fait réel |
| Curiosity | `curiosite.ts` | fait naître des questions de la mémoire, des contradictions et des sujets laissés ouverts |
| Initiative | `initiative.ts` | quand parler, et surtout quand se taire |
| Social Intelligence, Relationship | `relation.ts` | apprend les heures, sujets et formes d'humour bien reçus |
| Episodic Memory | `memoire.ts` | souvenirs consultables ; refuse secrets et données de patient |
| Surprise | `surprise.ts` | repère un écart réel par rapport aux habitudes |
| Context Awareness | `contexte.ts` | sept registres, du quotidien au critique |
| Action Engine | `actions.ts` | libre, annulable, avec accord, ou interdit |
| Direction vocale | `direction.ts` | pauses, débit, hauteur, soupirs, selon le ton |
| Entre assistants | `cercle.ts` | trois à cinq répliques au plus, en un seul appel, seulement s'il y a un vrai désaccord |

## Garde-fous

- Pas de boucle : une seule échéance à la fois, éteinte quand la fenêtre est cachée. Entre deux, zéro calcul et zéro jeton.
- Une initiative ignorée allonge l'attente suivante. « Plus tard » donne 1 h 30 de silence.
- Plafonds : initiatives par jour, heures calmes, et un budget mensuel séparé (1 $).
- Registre critique (bloc, urgence, détresse) : humour à zéro, aucune initiative.
- Aucune action ne sait payer, publier, envoyer ou supprimer. Ce qui modifie quelque chose s'annule d'un geste.
- La personnalité ne touche jamais au contenu médical : la consigne scientifique passe avant et ne peut pas être modifiée par les réglages.

## L'employer dans un autre assistant

```ts
import { Spark } from './spark';
const s = new Spark({ profil: 'proximus', support });          // support : lire et écrire l'état et les souvenirs
s.emettre({ type: 'repousse', sujet: '…', n: 3 });               // un fait observé, jamais inventé
const intention = s.echeance();                                // null la plupart du temps
if (intention) await modele(s.identite(), s.demande(intention));
```

## Ce que tu contrôles

Panneau « Esprit » : dosages, silence, heures calmes, tutoiement, appellation ; souvenirs à lire, modifier, mettre de côté, supprimer ; journal de ce qu'il a dit et fait ; remise à zéro.

## Banc d'essai (panneau Esprit, onglet Essai)

`src/cerveau/essai.ts` fait tourner le même moteur sur une copie de l'état et des souvenirs : huit situations simulées et annoncées comme telles, une vraie publication, un échange entre assistants. Rien de ce qui s'y passe n'entre dans la mémoire. Chaque carte montre le contexte retenu, l'humeur simulée, le sujet choisi, les faits fournis, quarante tirages de la même situation et le texte exact envoyé au modèle.

Sur claude.ai, aucun appel ne part avant un premier geste, parce que Claude demande alors l'accord. Les initiatives suivantes sont libres tant que la page est ouverte. Une publication n'est montrée que si son adresse figure parmi les sources que la recherche a réellement consultées.
