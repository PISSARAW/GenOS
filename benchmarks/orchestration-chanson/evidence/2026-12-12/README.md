# Annexe figée — chanson GenOS/Codex du 12 décembre 2026

Cette exception de conservation est limitée aux trois fichiers de ce dossier :
ce README, `evidence.json.gz` et son manifeste. Elle est référencée par le
[rapport de campagne](../../../../docs/06-benchmarks/orchestration-chanson-codex-2026-12-12.md)
et explicitée dans `.gitignore`. Aucun run ultérieur n'est autorisé par cette exception.

Le paquet JSON UTF-8 compressé conserve :

- la requête de la relance 09, le TeamRun et le WorkGraph persistés ;
- les trois reçus biologiques, leurs rapports et candidats ;
- neuf événements de démarrage, complétion et sortie, avec une projection explicite
  de leurs payloads ; les identifiants, dates et valeurs sélectionnées sont conservés ;
- les sorties des neuf relances, les refus d'intégration des relances 07 et 08,
  et la comparaison des contrats 08/09 ;
- le brief, le texte du témoin et les résultats de tests observés pendant les corrections ;
- 24 empreintes de sources, sans snapshot exhaustif du code non committé.

Les bases SQLite, sidecars, clés de signature et profils Codex sont exclus.
Les journaux exhaustifs des relances 01 à 06 ne sont pas inclus ; leur diagnostic
reste celui de la session, avec leurs codes de sortie conservés. Les chemins locaux
historiques présents dans certains enregistrements sont des données de provenance,
pas des dépendances de la relecture portable.

Depuis la racine du dépôt :

```bash
python benchmarks/orchestration-chanson/verifier-preuves.py
```

Le vérificateur lit uniquement le paquet et son manifeste. Il contrôle leur
cohérence sans appel modèle, accès réseau ou clé privée. Il ne reconstruit pas
le runtime, ne rejoue pas les oracles et ne fournit pas d'attestation externe.
Le commit documentaire ne contient pas les corrections runtime utilisées lors de l'essai.
