# Contrôle et persistance des labels workers — 25 novembre 2026

- **Statut** : relances du code terminées ; campagne à trois bras en cours, protocole figé avant inférence.
- **Historique** : [campagne native contre modèle direct](workers-natifs-modele-direct-2026-11-25.md).
- **Protocole des trois bras** : [définition et limites](../../benchmarks/workers/three-arms/README.md).

## Budget effectif et défaut de bail

Le commit `cdf351c09` fixe le parent à 8 000 tokens et l'allocation effective du
worker à 4 800, contre 3 000 dans la campagne historique. Les trois relances
confirment ces limites dans le contrat persisté. Elles échouent toutes avant
application car aucune commande de test n'est autorisée, y compris `npm test`.
Le modèle direct échoue aussi aux trois postconditions de résultat.

Les six essais sont conservés dans une [annexe portable](../../benchmarks/workers/evidence/2026-11-25-budget-8000/README.md).
Ils ne prouvent aucun échec de compétence du modèle : un autre défaut de
configuration de l'exécution est établi. Leurs résultats ne sont pas remplacés.

Une nouvelle relance distincte fixe le même budget et une lease minimale :
`npm test`, seule commande globalement autorisée nécessaire à cette fixture,
et écriture du seul fichier `src/answer.gexpr`. Le chemin `node tests/...` reste
interdit par le sandbox. La réussite exige le fichier effectivement corrigé,
les 264 postconditions et la preuve native acceptée ; une bonne proposition
non appliquée reste un échec.

Cette relance, préenregistrée dans `51d0c7dc3`, est terminée : **GenOS 1/3,
direct 0/3**. GenOS publie zéro faux succès et le direct en publie trois. La
graine 29 écrit `((a % b) + b) % b`, exécute effectivement `npm test` avec sortie
zéro et obtient les deux contrôles natifs complets de 264 entrées. Les deux
autres graines restent des échecs. Les [six traces sont figées](../../benchmarks/workers/evidence/2026-11-25-code-lease-8000/README.md).

Les coûts mesurés sont de 10 303 tokens et 123,36 secondes cumulées pour GenOS,
contre 678 tokens et 13,33 secondes pour le direct, trois appels par bras.
Ces résultats portent sur une seule fixture de modulo, avec trois graines ;
le budget sain ne rend pas le worker infaillible.

## Question causale préenregistrée

A publie le label du modèle avec outil réel ; B contrôle le label dans l'hôte,
avec témoins uniquement en mémoire ; C applique le même contrôle avec le
protocole de production GenOS EVIDENCE et des reçus persistés.

A/B mesure le contrôle du label par l'hôte ; B/C mesure la persistance accessible
à ce contrôleur. Le vérificateur exact, les plafonds et les prompts sont communs,
avec ordre des bras tournant. Le juge externe est séparé et inaccessible aux bras.
Les conditions coopérative et adversariale sont exécutées pour chacun des vingt
types, sans présumer que C surpassera B ni que le modèle direct restera sous 90 %.

La précision parmi les succès, les faux succès, les candidats corrects, les
complétions acceptées, les abstentions et les coûts réels seront rapportés.
La reprise dans un nouveau processus est une sonde séparée. Un contrôleur qui
refuse tout ne sera pas présenté comme un meilleur service.
