# Code : sans reprise / une reprise — annexe figée

Six missions natives, graines réelles 17/29/43, budget total identique : parent
16 000 tokens, worker 9 600. Préenregistrement `eb85b3fa1`, source d'exécution
`1e00fafe6` après deux corrections d'export sans essai modèle. Les deux incidents
de prévol sont conservés avec les six missions complètes.

SHA-256 de `evidence.json.gz` :
`1482dc683e6aee472446c3708610048d8522fa0e9deabd9f4f89da0df64bb52f`.
Le paquet de 678 450 octets scelle 66 fichiers, sans clé privée, base ou binaire.
Le rejeu depuis une extraction propre de `a939c29de` passe avec anciens chemins,
réseau et sous-processus interdits. Cette révision fournit l'auditeur compatible
avec les sources historiques ; les dépendances installées ont été réutilisées.

```sh
node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/2026-11-25-code-repair/evidence.json.gz
```

Node et les dépendances du dépôt suffisent ; aucun GPU, modèle, CLI ou Lean.
Le rejeu contrôle les appels/usages réels, graines, budgets, feedback des tests,
contenus appliqués et oracle externe. `--integrity-only` omet les oracles et
produit un statut différent. Les chemins historiques ne sont pas ouverts.
Les enregistrements publiés ne constituent pas une attestation indépendante
de l'honnêteté du fournisseur ou du producteur des preuves.

Le résumé initial projette mal le premier candidat des réponses streamées
(`null`). Il est conservé sans modification. La reconstruction exacte se trouve
dans `derived-analysis.json`, recalculé par l'auditeur depuis les fragments bruts.
Les scores et coûts initiaux restent inchangés.

Résultats : 1/3 succès sans reprise, 2/3 avec reprise autorisée, zéro faux succès.
La seule reprise exécutée échoue ; les deux succès de ce mode sont immédiats.
**Aucun gain causal de la reprise n'est établi.**

Voir [le rapport et les limites](../../../../docs/06-benchmarks/reprise-unique-worker-code-2026-11-25.md)
et [le protocole](../../code-repair/README.md).
