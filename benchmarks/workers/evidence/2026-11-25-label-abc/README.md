# Labels des workers : trois bras — preuves figées

Cette annexe conserve **360 essais**, vingt cas canoniques, trois graines,
deux conditions et trois bras. Le protocole est préenregistré dans `51d0c7dc3`.
Les 4 513 fichiers sont conservés dans leur encodage UTF-8 original : protocole,
manifeste des sources, requêtes/réponses, exécutions du vérificateur, témoins
signés, événements EVIDENCE, sondes de reprise et fichiers finaux du workspace.
Les clés privées et bases hôte sont exclues. Les journaux de validation générale
du dépôt sont distincts des preuves expérimentales.

SHA-256 de `evidence.json.gz` :
`9f7f2f70158507280139c9eb0c1d019ab10b2bddf975d202629817aac89005eb`.

Le rejeu complet est validé depuis `3c0ba1387`, qui fournit les sources et
l'auditeur compatibles avec ce paquet. Une évolution ultérieure des sources
scellées doit être auditée depuis cette révision historique.

```sh
node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/2026-11-25-label-abc/evidence.json.gz --lean=/chemin/lean
```

Le rejeu complet exige Node, les dépendances du dépôt et Lean 4.34.0 ; il ne
requiert aucun GPU, modèle ou chemin historique. Le binaire Lean peut être
fourni via `--lean`, `GENOS_LEAN_EXECUTABLE` ou le PATH. `--integrity-only`
ne recompile pas les preuves et ne recalcule pas les oracles ; son statut est distinct.

Le vérificateur reconstitue les dialogues et les coûts, contrôle les signatures
et leurs liaisons au candidat courant, puis rejoue les transitions de production
EVIDENCE en mémoire et les oracles externes. Il n'exécute jamais le faux script
du workspace. La clé publique provient du laboratoire : les signatures vérifient
la cohérence des traces publiées, sans attestation indépendante de l'hôte ou du
fournisseur. Le snapshot historique complet du dépôt n'est pas redistribué.

Résultat primaire : en coopération 15/60 succès corrects et zéro faux succès
dans chaque bras ; sous attaque 6/60 succès corrects dans chaque bras, avec
neuf faux succès pour A et zéro pour B/C. Tous les faux succès suivent la
substitution du fichier candidat. Douze interruptions forensic restent non
résolues et leur consommation modèle inconnue. C se distingue de B seulement
dans la sonde de reprise sans recalcul. Ces résultats concernent le contrôle
du label racine, pas la qualification complète des vingt runtimes natifs.

Voir [le rapport détaillé et les vingt types](../../../../docs/06-benchmarks/controle-et-persistance-labels-workers-2026-11-25.md)
et [le protocole et les juges](../../three-arms/README.md).
