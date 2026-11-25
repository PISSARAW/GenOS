# ADR 0803 — Adaptation native bornée et oracles indépendants

- **Statut** : Accepté
- **Date** : 2026-11-25
- **Domaine** : workers, adaptation, ordonnancement, preuves

## Contexte

`adapt_procedure` répétait uniquement la procédure LPT avec la même stratégie.
Ses traces déclaraient correctement `retained`, mais ces répétitions ne prouvaient
pas qu'un worker adaptatif pouvait changer d'approche lorsque le résultat était
insuffisant. Une recette minimale doit exercer ce changement sur le même problème,
sans inventer une implémentation de `causal_bisection`.

## Décision

Le contrat scellé peut prévoir les stratégies `controlled_probe` et
`bounded_search`, avec une cible facultative `targetMakespan`. La première exécute
LPT ; la seconde cherche une affectation minimale par exploration avec élagage,
limitée à huit travaux et quatre machines. Les paramètres du problème restent
identiques entre essais. Les plafonds d'itérations et de changements de stratégie
restent opposables avant exécution. La recherche contrôle aussi son échéance.

La boucle s'arrête dès que la cible déclarée est atteinte. Si les stratégies
autorisées ne l'atteignent pas, elle échoue avec
`WORKER_ADAPTATION_TARGET_UNMET`, en conservant les traces et reçus dans l'erreur.
Elle ne publie pas un succès de mission pour une cible non atteinte.

Chaque stratégie produit un reçu lié à ses paramètres et à son résultat. Les
reçus adaptatifs portent le schéma `genos.adaptive-trial/v1` ; leurs digests
utilisent l'encodage canonique, pour survivre au tri des clés par la persistance.
Un changement de paramètres, de résultat ou de digest reste refusé. Les
oracles ne chargent pas le solveur du producteur : l'un énumère les affectations,
l'autre calcule une partition optimale par programmation dynamique sur les
sous-ensembles. Ils vérifient aussi les affectations, les identifiants et charges,
les digests des reçus, la trace de changement, l'arrêt anticipé et la cible.
Le vérificateur comparatif Trinity reconnaît ce même contrat canonique, vérifie
les deux stratégies d'oracle et mesure séparément une perturbation de l'ordre
des travaux. Il conserve les dimensions non mesurées comme inconnues.

## Conséquences

La recette persistée d'`adaptive_worker` utilise cinq travaux de durées
`[3, 3, 2, 2, 2]` sur deux machines. LPT produit une durée maximale de sept ; le
changement de stratégie atteint six, avec deux reçus distincts et un changement
tracé. Le test dédié couvre aussi quarante autres problèmes bornés, les anciennes
répétitions, les limites, les faux reçus et une solution faisable mais sous-optimale
dont le digest a été recalculé.

L'optimum est vérifié uniquement dans ce petit domaine déterministe. Cette décision
n'ajoute ni stratégie cognitive générale, ni mutation d'autorité, ni délégation,
ni preuve de causalité. Les répétitions LPT existantes restent prises en charge.

## Alternatives

Conserver uniquement des répétitions aurait laissé le minimum adaptatif non
démontré. Renommer LPT en une autre stratégie aurait créé une adaptation fictive.
Une recherche non bornée aurait exposé le runtime à une explosion combinatoire.
