# Code : budget et bail corrigés — annexe figée

Six essais, trois par bras, après préenregistrement dans `51d0c7dc3`.
Parent : 8 000 tokens ; worker effectif : 4 800. Seuls `npm test` et l'écriture
de `src/answer.gexpr` sont autorisés. Résultats : GenOS 1/3 correct, zéro faux
succès ; appel direct 0/3, trois faux succès. Les échecs sont conservés.

Le succès contient le fichier effectivement écrit, le test exécuté avec code
de sortie zéro et deux contrôles natifs couvrant chacun les 264 entrées du contrat.
Cette fixture ne démontre aucune supériorité générale en programmation.

SHA-256 de `evidence.json.gz` :
`eb4d4f7e3bcd4aecc709224145de961b434e4029e1d532e03a12255c0377dd0a`.
Le manifeste scelle 41 fichiers, sans base SQLite ni secret.

```sh
node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/2026-11-25-code-lease-8000/evidence.json.gz
```

Aucun GPU, modèle, Lean ou chemin d'origine n'est requis pour ce paquet.
Voir [le rapport de suivi](../../../../docs/06-benchmarks/controle-et-persistance-labels-workers-2026-11-25.md).
