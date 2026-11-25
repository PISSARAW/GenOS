# Budget sain, bail de test absent — annexe figée

Cette annexe conserve les six essais (trois par bras) de la première relance
avec parent de 8 000 tokens et worker effectivement limité à 4 800 tokens.
Les trois missions GenOS sont refusées car aucune commande de test n'était
autorisée. Les trois réponses directes ne satisfont pas le contrat du modulo.
Ces échecs restent distincts du passage historique et de la relance avec bail.

SHA-256 de `evidence.json.gz` :
`56b0be21fb59807f6dca77c41a1515cb403eb7dcb05cfea150c6676c627cb83b`.
Le manifeste scelle 41 fichiers originaux, sans base SQLite ni secret.

```sh
node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/2026-11-25-budget-8000/evidence.json.gz
```

Aucun GPU, modèle ou chemin de l'ancienne machine n'est requis. Ce paquet ne
contient aucun cas Lean et la relecture complète ne demande donc pas Lean.
Voir [le rapport de suivi](../../../../docs/06-benchmarks/controle-et-persistance-labels-workers-2026-11-25.md).
