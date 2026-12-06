# Qualification minimale des daemons — 2026-11-25

- **Statut** : qualification locale des contrats ; maturité empirique EXPERIMENTAL conservée.
- **Portée** : ResidentDaemon, dix phénotypes, auxiliaires et compatibilité historique.
- **Révision de départ** : `b89d402a1d9800e2f178bee4ddb9064e1803d021`, avec changements locaux.

## Protocole

La commande `npm run test:daemon` exécute les suites dans des ressources
temporaires isolées : base SQLite, configuration, rapports, découverte des dépôts
et dossier Startup. Aucun autostart réel n'est requis pour la qualification.

Le nouveau scénario
[`test_daemon_minimum_e2e.js`](../../backend/tests/test_daemon_minimum_e2e.js)
traverse les services réels : événements, cycle sérialisé, détecteurs, hypothèses
Natural Search, findings, preuves avec provenance, brief persisté, consommation
et retour orchestrateur. Les observations sont déterministes ; aucun LLM externe
n'est invoqué par ce scénario.

## Minimum vérifié par famille

| Famille | Observation traversant le cycle, la provenance et le brief |
| --- | --- |
| `security` | motif de secret synthétique, valeur absente du brief |
| `contract` | événement de dérive producteur/consommateur |
| `dependency` | import relatif non résolu |
| `documentation` | source modifiée après sa documentation sœur |
| `historian` | échecs répétés avec récupération intermédiaire |
| `chaperone` | composant sans import relatif ni test voisin |
| `metabolic` | ressource signalée orpheline |
| `cross_repo` | empreintes divergentes d'un contrat et territoire pair explicitement référencés |
| `repair` | signal de régression de test ; exécution de réparation qualifiée séparément |
| `deep_research` | lacune de connaissance, hypothèse falsifiable et passation |

Les dix lignes testent une observation représentative par famille. Elles ne
prouvent ni une couverture exhaustive du domaine ni un bénéfice de chaque
phénotype. La sélection sous pression et le retour en dormance restent couverts
par `test_daemon_phenotype.js`.

Le même scénario vérifie un changement sain sans anomalie, la déduplication des
findings, la réfutation après résolution d'import, retrait du motif de secret,
ajout de tests et mise à jour de documentation, puis le passage à STALE au
changement de HEAD.

## Socle opérationnel et refus

| Capacité | Suites exécutables de référence sous `backend/tests/` |
| --- | --- |
| Identité, territoire, démarrage et arrêt | `test_resident_daemon_runtime.js`, `test_daemon_host_cli.js`, `test_daemon_host_process.js` |
| Cycle, sauvegarde, reprise et événements interprocessus | `test_daemon_completion.js`, `test_daemon_event_crash_recovery.js`, `test_daemon_shared_event_database.js` |
| Observation Git réelle et indexation incrémentale | `test_daemon_repository_observer_e2e.js`, `test_daemon_file_change.js` |
| Scan tronqué, scope non indexé, fraîcheur et confinement | `test_daemon_truncated_cartography.js`, `test_daemon_unindexed_scope.js`, `test_daemon_completion.js` |
| Budgets, cooldowns et dormance | `test_daemon_event_bridge.js`, `test_daemon_scheduler.js`, `test_daemon_phenotype.js` |
| Preuves et promotions refusées sans justification | `test_daemon_findings.js`, `test_daemon_causal_gate.js`, `test_daemon_integration.js` |
| Réparation isolée, claim concurrent, scope et double exécution réelle | `test_daemon_repair_episode.js`, `test_daemon_repair_verification.js` |
| Passation, consommation et retour | `test_daemon_handoff.js`, `test_daemon_handoff_feedback.js`, `test_daemon_direct_worker_handoff.js` |
| Scouts bornés et persistés | `test_daemon_scout_colony.js` |
| Supervision et compatibilité | `test_resident_daemon_runtime.js`, `test_daemon_runtime_contract.js`, `test_daemon_autofix_deprecated.js`, `test_daemon_repo_worker_branch_persistence.js` |
| Admission et adaptateurs de topologie | `test_holobiont_resident_daemon.js`, `test_rhizome_daemon_adapter.js`, `test_topology_daemon_support.js` |
| Observation typée du worker résident | `test_daemon_observation_contract.cjs` |
| Mission native du worker résident et deux oracles indépendants | `test_daemon_native_worker.cjs` |

## Défaut reproduit et correctif

Avant correction, une modification de `probe.md` postérieure au constat de
dérive laissait le finding `HYPOTHESIZED`. La sonde locale et le nouveau test
échouaient avec un code de sortie 1.

Le détecteur et sa réévaluation consultent désormais l'ordre durable des
événements de fichiers. Une documentation modifiée après la source, ou dans
le même événement, retire le candidat de dérive temporelle. Une documentation
modifiée avant la source ne suffit pas à le retirer. Les payloads `file`,
`files` et `changedFiles` sont pris en compte.

Ce constat décrit un décalage temporel. Le retrait du candidat ne certifie pas
la justesse sémantique de la documentation.

Le filtre du runner accepte désormais `.js`, `.cjs` et `.mjs`, afin d'inclure
le contrat d'observation typée auparavant omis.

## Résultats

La [qualification complémentaire de recherche et d'endurance](qualification-recherche-et-endurance-daemons-2026-11-25.md)
ajoute les sources externes bornées, les routes autorisées et trente minutes
d'observation réelle. Elle termine avec 57/57 suites daemon et `npm test` global
au vert après correction du worker adaptatif. Les résultats intermédiaires
ci-dessous restent conservés comme historique de cette première qualification.

- Baseline avant correction : `npm run test:daemon`, **50/50**, code 0.
- Suite complète après correction : `npm run test:daemon`, **52/52**, code 0.
- Scénario ajouté et contrat `.cjs` : **2/2**, code 0 après correction.
- Cycle, investigateur, vérificateur et nouveau scénario : **4/4**, code 0.
- Mission native `resident_daemon` isolée : code 0, état `completed`, artefact validé, deux processus d'oracle `monitor_filter` et `monitor_count` acceptés à la décision. Le scénario est ajouté à la suite daemon dans `test_daemon_native_worker.cjs`.
- Gate de qualité sur les cinq fichiers de code modifiés ou ajoutés : aucune nouvelle violation.
- `python scripts/ci/check_code_quality.py` : **9 322 fichiers**, aucune violation nouvelle, code 0 à la réexécution. Le premier passage avait signalé une complexité 11 dans `backend/tests/run_worker_compliance_mission.cjs`, modifié en parallèle hors du périmètre daemon.
- `cargo test --workspace` : code 0, tests unitaires, intégration et documentation terminés.
- `npm test` : code 1 dans `test_worker_compliance_native_missions.js`, sur `adaptive_worker`. Les deux oracles `adaptive_trial_map` et `adaptive_trial_replay` refusent avec `adaptive_trials_recomputed`, puis l'exécution se termine par `ORACLE_ASSEMBLY_NOT_ACCEPTED`. Cet échec est extérieur aux fichiers modifiés pour les daemons ; les gates restent fermés. Le parcours `resident_daemon` est qualifié séparément ci-dessus. La chaîne globale s'arrête avant ses profils racine suivants.
- Suite finale incluant la mission native : `npm run test:daemon`, **53/53**, code 0.

Les journaux de session restent locaux et ignorés par Git. Aucun artefact généré
n'est ajouté comme annexe figée.

## Limites

Cette qualification porte sur des fixtures et des processus locaux. Elle ne
démontre pas une exploitation continue sans incident, une analyse de sécurité
exhaustive, une comparaison sémantique générale de contrats, ni une recherche
externe autonome avec triangulation de sources.

La fermeture d'un épisode de réparation sous preuve est distincte de son
autorisation de publication ou de merge. Sentinel reste un observateur de
liveness ; le redémarrage relève du gestionnaire de processus. Les scouts et
les phénotypes ne reçoivent aucune autorité supplémentaire.

La promotion STABLE et les gains en missions réelles exigent les campagnes live
et leurs gates ; ils ne sont pas accordés par ce rapport.
