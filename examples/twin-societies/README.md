# Twin Societies V2 — expérience comparative GenOS

Prototype de recherche apparié : six habitants par bras, 28 tours (quatre par jour simulé), mêmes identités, ressources, droits, monde, perturbations et Qwen2.5 3B Instruct local. Aucun objectif collectif imposé et aucun accès aux outils, comptes, réseau ni système de production. Les messages des habitants restent des données de la fiction. Le moteur indépendant valide et applique les conséquences.

## Pourquoi V1 utilisait trop peu GenOS

V1 composait un Biome `resource`, mais créait les individus avec seulement `phenotype.focus` et `genome: null`. Son exécuteur utilisait le même modèle que le témoin. Il tentait en outre de lire les décisions antérieures depuis l'archive écologique Pareto : les résultats mesurés (qualité 1, coût 0) dominaient les entrées d'exécution (qualité 0 par défaut, coût réel). Le registre natif des exécutions contenait toujours les décisions, mais la sélection de l'archive ne les contenait plus. V1 n'appelait pas les API de plasticité, transmission, recette cognitive, morphogenèse ou gouvernance. La campagne V1 est un témoin historique séparé, arrêté après trois tours, et ne doit pas être repris sous ce nouveau protocole.

## Fonctionnement V2 et frontières de la preuve

| Mécanisme | Raccordement réel | Ne prouve pas |
| --- | --- | --- |
| Biome | `BiomeRuntime`, admission, réservation, exécution locale, preuves, feedback, SQLite | Efficacité générale du runtime |
| ADN | Génomes binaires GDNA V2 Hachimoji propres à chaque habitant, décodés et exprimés par `agentDna` et `workerGenomeExpression` avant chaque décision | Scellement Rust ou mutation génétique des personnes ; ADN au statut DRAFT |
| Mémoire | Exécutions natifs vérifiées, liées au digest et à la même identité ; `rankMemories` et `compileContext` alimentent l'entrée du modèle | Amélioration d'un modèle de langue ou capacité de rappel générale |
| Plasticité | Commandes `adapt` natives pour exploration, fabrication ou acquisition culturelle constatées, stratégie phénotypique persistée puis relue | Promotion automatique de compétences non testées |
| Culture NCE | `culturalTransmissionService.measureCulturalTransfer` compare l'état réel du destinataire avant/après l'action rejouée, puis persiste l'événement ; apprentissage vérifié réinjecté dans le contexte | Généralisation de compétences ou cycle NCE/POET complet |
| Curiosité | `computeCuriosity` natif sur compteurs de visites effectifs et affordances, sans inventer d'erreur de prédiction | Progrès d'apprentissage empirique ; explicitement non mesuré |
| Recettes cognitives / mutation | `cognitivePhenotypeResolverService` calcule une recette active, ses instructions entrent dans le prompt. `mutateRecipe` natif produit un candidat borné et sa filiation ; validation de recette, aucun accroissement de population | Le candidat ne devient pas automatiquement le phénotype actif ; gain indépendant non mesuré, ADN inchangé |
| Morphogenèse et Rhizome | Résolveur natif et planificateur à partir des besoins observés ; le routeur Rhizome fournit une suggestion légale si l'exploration est retenue. Un reçu distingue suggestion et action suivie. | Transition complète vers toutes les topologies : Biome reste l'unique topologie de population effectivement exécutée ; la recommandation n'est pas une activation complète |
| Biocenose (quorum ciblé) | `communityQuorumService.evaluate` natif, signatures de propositions visibles et habitants réels, reçu du seuil | Activation intégrale de Biocenose ; sans proposition visible, non applicable |
| Gouvernance | Décision native de risque et gate de provenance sur les actions réelles, revérifiés avant preuve d'exécution | Droit d'agir hors de la simulation |

Le modèle est le même dans les deux bras, avec budget d'inférence égal, température, graine et interfaces identiques. Les mécanismes de GenOS constituent la différence de traitement. Les reçus d'évolution et les propositions morphogénétiques ne valent pas déploiement. Une promotion de mutation nécessiterait une comparaison indépendante appariée (même budget supplémentaire pour les deux bras, tâches non vues), ce pilote ne la force pas. Les heuristiques natives peuvent proposer plusieurs topologies ; elles ne justifient pas de lancer artificiellement des travailleurs ou de contraindre les habitants. Les métriques mesurent ce que produit le moteur, pas ce que l'agent prétend.

## Exécution locale (Linux x86_64)

Prérequis : Node 24, Git, curl/tar, Python 3, outils de compilation natifs. Pas d'API payante. Dans le dépôt GenOS, `bash examples/twin-societies/setup.sh` installe le modèle GGUF et llama.cpp CPU `b13815` (empreintes officielles). Les dépendances backend proviennent du lock. Le modèle et le serveur ne sont jamais committés et résident par défaut à côté du dépôt, ou sous `TWIN_RUNTIME_ROOT`.

```bash
cd examples/twin-societies
node test-world.cjs
node --test dna.test.cjs topologies.test.cjs social-topology.test.cjs
node memory.test.cjs
node curiosity.test.cjs
node nce.test.cjs
node evolution.test.cjs
node integration.test.cjs
# Paire synthétique, sans inférence :
node runner.cjs --agents 6 --days 7 --fixture --out runs/fixture
# Campagne réelle, nouvelle identité de session :
bash run-pilot.sh --agents 6 --days 7 --seed 42 --batch 1 --out runs/v2-seed42
bash run-pilot.sh --resume --batch 2 --out runs/v2-seed42
node render.cjs runs/v2-seed42/state.json observatoire.html
```

La reprise est sûre aux frontières complètes : état apparié et base SQLite sont liés par empreintes, identité session et numéro de tour ; deux échecs d'infrastructure consécutifs arrêtent la tranche sans valider le tour incomplet. Les fichiers d'une campagne existante sont protégés ; fournir une destination neuve. `bundle.py` capture le dernier checkpoint validé. Le runner interdit une reprise d'une révision GenOS différente de celle initialement enregistrée. L'observatoire peut charger l'état JSON hors ligne. Les simulations sont locales, aucune publication ni service public. Les tests à réponses fixes sont seulement des contrôles de câblage, pas de l'inférence réelle.

Kaggle : le portage GPU n'est pas qualifié ici. Exécuter uniquement dans le notebook fermé pour la recherche ; ne pas exposer de service public. Sauvegarder les états des tours complets. Deux bras doivent toujours utiliser le même modèle, la même quantification et le même budget.
