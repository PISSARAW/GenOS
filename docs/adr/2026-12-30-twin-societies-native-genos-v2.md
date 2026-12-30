# ADR 2026-12-30 — Twin Societies V2 : effets natifs vérifiables en monde fermé

**Statut :** accepté pour le prototype expérimental, hors qualification générale.

## Contexte
Le premier test de sociétés de GenOS comparait agents classiques à une intégration Biome minimale. L'archive écologique Pareto éliminait les entrées de décision dominées par les résultats ; filtrer cette archive pour les décisions vérifiées ne permettra pas une récupération fiable. Les habitants n'avaient pas de génome natif, les autres mécanismes n'étaient pas raccordés. Tout changement du traitement pendant une campagne compromet la comparaison.

## Décision
Ajouter `examples/twin-societies` et reprendre une nouvelle session appariée au même modèle et état initial. Récupérer exclusivement les exécutions vérifiées portant l'identité et le digest correspondant à l'habitant, via rappel situationnel et compilation de contexte natifs. Le génome binaire DRAFT est décodé/exprimé par le backend natif ; ne pas inventer un scellement. Réinjecter uniquement plasticité et transmission reposant sur le moteur indépendant et une preuve liée à l'action, par replay déterministe des mondes. Activer les recettes cognitives, curiosité sur observations et candidats de mutation traçables ; ne pas promouvoir les mutants sans évaluation indépendante. Morphogenèse peut émettre un plan et Rhizome une suggestion autorisée ; aucune transition de topologie ou création d'habitant ne doit être fabriquée pour faire croire à une activation. Le quorum Biocenose natif évalue les signatures des propositions visibles, sans inventer des votes. La gouvernance et la provenance conditionnent les reçus de décisions. Journal et checkpoint versionnés, reprise seulement entre tours complets et révision épinglée.

## Conséquences
Les mesures distinguent proposition, décision, action et effet réellement appliqué. Un seul essai ne valide ni NCE/POET complet, ni les huit topologies intégrales, ni la cognition générale. Une réserve ou une autorisation est une propriété vérifiée du runtime, pas la preuve d'une meilleure société. Les expériences futures doivent varier les graines et définir à l'avance leur fitness ; une promotion nécessite une comparaison indépendante et un budget apparié. Voir la documentation et les tests du prototype.
