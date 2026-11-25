# Exécution native des workers

Date de vérification : 2026-11-25. Voir [ADR-0334](../adr/0334-registre-executeurs-workers.md).

Les 20 types disposent d'un exécuteur natif et d'un artefact validé par leur contrat. Un appel natif utilise un `methodContract` de version 1, avec `methodId` et `parameters`, persisté lors de l'assignation. Modifier ce contrat au lancement est refusé. Le budget de tokens natif est nul ; le lancement ne demande pas de route de modèle.

| Type | Méthode native |
| --- | --- |
| scout_cell | scan_literal |
| resident_daemon | monitor_samples |
| bounded_worker | scoped_procedure |
| adaptive_worker | adapt_procedure |
| specialist | niche_procedure |
| procedural_executor | lpt, subset_sum |
| symbiotic_worker | host_procedure |
| verifier_worker | verify_procedure |
| red_worker | falsify_procedure |
| experimental_worker | measure_lpt |
| formal_worker | check_arithmetic, formal_proof, theorem_proving |
| math_worker | compute_integral |
| synthesis_worker | synthesize_claims |
| creative_worker | combine_candidates |
| medical_worker | review_synthetic_case |
| recovery_worker | restore_checkpoint |
| forensic_worker | trace_declared_causes |
| liaison_worker | prepare_handoff |
| teaching_worker | teach_subset_sum |
| sub_orchestrator | coordinate_children |

Les entrées exécutables sont illustrées dans `backend/tests/helpers/nativeWorkerFixtures.js`. Le registre valide les paramètres avant exécution et refuse toute méthode inconnue.

`scoped_procedure` enveloppe `lpt` ou `subset_sum` dans le scope persisté. `niche_procedure` exige la niche assignée. `host_procedure` exige la capacité `deterministic_procedure` de l'hôte.

`adapt_procedure` exécute jusqu'à vingt essais sur le même problème LPT scellé.
`controlled_probe` applique LPT ; `bounded_search` explore les affectations de huit
travaux sur quatre machines au maximum. Une cible facultative `targetMakespan`
arrête les essais dès qu'elle est atteinte ; une cible non atteinte produit
`WORKER_ADAPTATION_TARGET_UNMET`. Chaque changement réel est tracé et consomme le
plafond contractuel. Deux oracles distincts contrôlent la recherche par énumération
et programmation dynamique, sans utiliser le solveur du producteur. L'optimum ne
concerne que ce domaine borné ; `causal_bisection` reste refusée. Voir
[ADR 0803](../adr/0803-adaptation-native-bornee-et-oracles-independants.md).

`combine_candidates` énumère au plus 100 combinaisons et conserve alternatives, hypothèses et test de falsification fournis. La nouveauté et la qualité restent non vérifiées. `review_synthetic_case` compile des considérations référencées pour un cas explicitement éducatif et synthétique ; il ne fournit pas de directive clinique.

`restore_checkpoint` exige une lease persistée `recoveryLease` avec action `restore_checkpoint` et chemin relatif autorisé, le hash du checkpoint et le hash attendu du fichier courant. Le workspace et le scope doivent coïncider. Les liens symboliques et sorties du scope sont refusés. L'écriture est atomique, puis vérifiée par hash.

`prepare_handoff` produit un dossier destiné au parent ; l'accusé de réception externe reste explicitement en attente. `coordinate_children` supervise au plus cinq enfants et une profondeur de délégation. Il accepte les 19 types feuilles avec un contrat complet et refuse un second sous-orchestrateur. Chaque enfant reçoit sa méthode, sa niche, son hôte ou sa lease lorsque le type l'exige. La délégation conserve les plafonds de budget et d'autorité du dispatcher.

`check_arithmetic` vérifie exactement une proposition arithmétique naturelle dans une grammaire fermée ; il ne remplace pas Lean. Les méthodes `formal_proof` et `theorem_proving` exigent leur solveur et leurs reçus existants.

`compute_integral` accepte uniquement les préfixes ordonnés des dix premiers nombres
premiers. Chaque résultat déclare sa `precision` : `exact` jusqu'à trois termes,
`numeric` au-delà. Pour ces approximations par quadrature sur `[0, 50]`, `exact`
vaut `null` ; le certificat ne constitue pas une preuve de forme exacte.
Les deux stratégies d'oracle contrôlent cette distinction et la cohérence des
valeurs récapitulatives. La suite `test_worker_math_precision.cjs` couvre les dix
tailles, les entrées hors domaine et les résultats altérés.

Le test `test_worker_compliance_native_missions.js` parcourt le registre `KINDS`
pour éviter qu'un type ajouté soit omis des missions persistées. Les arrêts avant
exécution par annulation et échéance expirée sont également vérifiés pour tous les
types par `test_worker_native_lifecycle.js`.

Validation : `npm --prefix backend run test:workers`. La matrice exécute une méthode par type, valide les artefacts, leur provenance et le refus des contrats altérés. Le transport des enfants est simulé dans cette matrice ; les tests du dispatcher vérifient séparément la délégation. Cette couverture ne démontre pas toutes les missions possibles ni une parité d'exécution universelle avec Rust.
