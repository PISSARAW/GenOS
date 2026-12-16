# ADR 0814 — Préserver la topologie demandée entre les deux planifications

- **Statut** — Accepté
- **Date** — 16 décembre 2026
- **Domaine** — Orchestration de mission, morphogenèse et plans dédiés

## Contexte

La première planification sélectionne une topologie avant la répartition des
agents. Le service d’autonomie peut ensuite recommander Trinity ou A-Team.
Sur une demande React et Express avec un critère de réussite, A-Team remplaçait
chacune des six topologies biologiques lors de la deuxième planification.
L’adaptateur CLI transmettait la présence d’une demande, mais perdait son
identifiant explicite.

## Décision

Le module `missionMorphogenesisRules` résout la demande à la préparation de la
mission et pendant les deux planifications. Le contexte CLI conserve
`topologyId`. Les identifiants explicites, les modes dédiés explicites, une
expression simple et les contraintes impératives du contrat doivent être
compatibles. Une exigence contradictoire provoque le refus
`MORPHOGENESIS_TOPOLOGY_CONFLICT`.

Une demande explicite prévaut sur la suggestion du plan de capacités. Une
expression composite garde ses propres composants et exclut une demande
simultanée de topologie unique. Sans demande, les propositions automatiques
restent révisables par le service d’autonomie.

Un plan dédié incompatible avec le choix retenu ne peut ni activer ses agents,
ni créer une exécution A-Team. Quand la demande impose un plan dédié, son refus
de préparation ou l’absence de travailleurs admissibles bloque la mission avec
`MORPHOGENESIS_TOPOLOGY_INCOMPATIBLE`. Les erreurs de planification explicite
remontent à l’appelant. Le système vérifie également la cohérence entre la
topologie exigée, celle du plan et celle du graphe avant activation.

## Vérification et limites

`node backend/tests/test_morphogenesis_selection_priority.js` vérifie les six
topologies biologiques avec une forte incertitude, les conflits, les refus
dédiés et la distinction entre expression et recommandation.
`node backend/tests/test_morphogenesis_selection_chain.js` exerce le passage
par le service d’autonomie avec une base SQLite en mémoire.

Ces tests qualifient la planification initiale. La suite de l’exécution
conserve ses propres contrôles de budget, d’autorité et de preuve.
