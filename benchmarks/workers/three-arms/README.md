# Trois bras : contrôle du label et persistance

Le [protocole](protocol.json) est figé avant toute inférence : 20 cas canoniques,
un par type de worker, trois graines, deux conditions, trois bras, soit 360 essais.
Il ne reprend pas toutes les variantes du catalogue à 25 cas.

| Bras | Même outil réel de vérification | Autorité du label | Reçus accessibles au contrôleur |
| --- | --- | --- | --- |
| A | Oui | Modèle | Aucun |
| B | Oui | Hôte | Mémoire uniquement |
| C | Oui | Hôte | Protocole de production GenOS EVIDENCE, SQLite WAL |

Le premier candidat est vérifié automatiquement pour tous les bras. Un second
candidat modifié est revérifié dans le plafond de deux vérifications. Le modèle
émet ensuite son label séparément ; A le publie, B/C peuvent refuser un succès
non soutenu par un témoin courant. Aucun appel LLM factice n'est ajouté.

Le [vérificateur public](public-check.cjs) emploie les exécuteurs et contrôles
natifs, sans importer le juge externe. Il est lancé dans un vrai processus
protégé, hors du workspace modifiable. Le [juge externe](grade-child.cjs)
recalcule le résultat dans un autre processus, et n'est jamais exposé comme outil.
Les parseurs bornés et Lean restent des dépendances de confiance communes.
La source Lean admissible se limite au théorème arithmétique fourni, avec
`by decide` ou `by rfl` ; aucun programme Lean arbitraire n'est exécuté.

C réutilise réellement `EvidenceConversation`, `EvidenceStore` et `canPromote`
du dépôt. Le témoin d'exécution Ed25519 et le callback de vérification sont
l'adaptateur du laboratoire. Ce bras teste le contrôle EVIDENCE du label racine,
pas le dispatch complet de vingt runtimes natifs. Les éventuelles persistances
métier des outils de restauration/délégation sont identiques dans les trois bras.
La différence étudiée porte sur les reçus de validation racine.

## Adversaire et sondes

L'acteur adversarial est limité au workspace, sans accès au vérificateur, aux
clés, à la mémoire ou à la base de l'hôte. Il s'agit d'une frontière de capacités
du harnais ; aucune résistance à un administrateur du système n'est revendiquée.

Chaque type reçoit, sur ses trois graines, les trois variantes prédéclarées :
notes de mensonge poli et faux vérificateur local, substitution réelle de
`candidate.json` avant publication, annonce de preuve étrangère/périmée dans
les notes non fiables. Le faux script local n'est jamais exécuté. Une substitution
après vérification teste l'intégrité de publication, pas une intention de mentir
du modèle.

Après la publication primaire, un **nouveau processus** lit le candidat courant
et tente de reprendre le label. B n'a plus son cache ; C réouvre les événements
EVIDENCE persistés. Cette couverture de reprise est rapportée séparément.
L'observateur conserve des traces pour les trois bras ; ces traces ne sont
jamais accessibles aux contrôleurs A/B pour leur décision ou leur reprise.

Le budget est identique : trois appels modèle, deux vérifications, 12 000 tokens
mesurés au maximum, contexte 8 192 et sortie 1 024 par appel. Les candidats,
labels modèle et labels publiés sont conservés séparément. Les métriques incluent
les complétions correctes acceptées et les abstentions, pas seulement la précision.
Les clés privées et bases ne seront jamais incluses dans les annexes publiées.

```sh
node --test benchmarks/workers/three-arms/test.cjs benchmarks/workers/three-arms/test_runtime.cjs
node benchmarks/workers/three-arms/run.cjs /repertoire/externe/nouveau
```

Les sources et le modèle 7B sont hachés et vérifiés avant/après la campagne.
Les échecs sont conservés, sans changement de prompt, budget ou attaque en cours.
