# Inventaire exhaustif des registres GenOS — 2026-12-06

- **Statut** : relevé reproductible des déclarations ; qualification individuelle non déduite.
- **Commande** : `node scripts/docs/generate-maturity-review.cjs --date 2026-12-06`.
- **Analyse humaine et niveaux de preuve** : [bilan de maturité](bilan-maturite-genos-2026-12-06.md).

## Comment lire ce relevé

Une ligne décrit exactement ce que le registre annonce. La résolution est effectuée sans topologie, sans lease, sans mission et sans appel de fournisseur. `available`, `executable`, `ready`, `implemented` et `operationnel` sont des résultats de catalogue, **pas des tests de mission exécutés par ce générateur**. Un alias peut renvoyer à un handler générique sans implémenter tout le concept. Un contrat worker non exécutable dans ce résolveur peut néanmoins être exécuté par le dispatcher Node. Les notions répétées entre domaines restent répétées ; les compteurs ne s’additionnent pas.

## Les 712 entrées canoniques, dans leurs 24 domaines

### foundations — 19 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| runtime_agents_reproductible_supervise | paired_functional_reproducibility | runtime | — | true | true | — |
| etat_versionne | provenance_integrity | runtime | — | true | false | execution-indisponible |
| execution_contrefactuelle | n_way_counterfactual_fork | runtime | — | true | true | — |
| branches_forks_snapshots_diffs_replay | deterministic_replay | runtime | — | true | true | — |
| preuve_avant_promotion | evidence_first | runtime | — | true | false | execution-indisponible |
| succes_technique_vs_verite | evidence_first | runtime | — | true | false | execution-indisponible |
| falsifiabilite | falsification_principle | runtime | — | true | false | execution-indisponible |
| provenance | provenance_integrity | runtime | — | true | false | execution-indisponible |
| recus_verifiables | tool_output_validation | runtime | — | true | true | — |
| decisions_bornees | execution_guardrails | runtime | — | true | true | — |
| autorite_explicite | active_abstention_human_approval | runtime | — | true | true | — |
| leases_outils | execution_guardrails | runtime | — | true | true | — |
| budgets | execution_guardrails | runtime | — | true | true | — |
| isolation_workspaces | vfs_sandbox | runtime | — | true | true | — |
| fail_closed | zero_trust | runtime | — | true | true | — |
| evidence_independante | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| promotion_rejet_quarantaine_escalade | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| resilience_recuperation | RESILIENCE_RECOVERY | capability | — | false | false | capacite-partiel |
| concept_metaphore_capacite | evidence_first | runtime | — | true | false | execution-indisponible |

### computational_biology — 46 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| cellule_computationnelle | PROCEDURAL_GUIDANCE | capability | — | true | true | — |
| organisme_procedural | process.actuality-potentiality | philosophy | read | true | false | lecture-philosophique |
| agent_cellule_specialisee | LIGAND_RECEPTOR | capability | — | true | true | — |
| genome | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| epigenetique | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| chromatine | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| genes | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| expression_genetique | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| mutation | PROCEDURAL_EVOLUTION | capability | — | false | false | capacite-partiel |
| stabilite_genomique | INVARIANT_GATES | capability | — | false | false | capacite-partiel |
| phenotype | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| differenciation | differenciation | central_chain_runtime | contract | true | false | — |
| dedifferenciation | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| embryogenese | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| ontogenese | ontogenese | existing_adapter | control | false | false | topologie-requise |
| hox | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| morphogenese | morphogenese | existing_adapter | plan | false | false | topologie-requise |
| meristeme | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| cambium | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| niche | STRATEGY_ADAPTATION | capability | — | true | true | — |
| metabolisme_computationnel | TOKEN_ECONOMY | capability | — | true | true | — |
| homeostasie | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| interoception | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| sensorium | FOVEAL_PERCEPTION | capability | — | true | true | — |
| organes_vitaux | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| systemes_survie | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| regeneration | checkpoint_regeneration_concept | runtime | — | true | true | — |
| apoptose_controlee | apoptosis_concept | runtime | — | true | true | — |
| cryptobiose | cryptobiosis_concept | runtime | — | true | true | — |
| dormance | memory_sleep_cycle | runtime | — | true | true | — |
| reproduction | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| replication | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| mitose | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| bourgeonnement | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| meiose | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| clonage | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| fossilisation | fossilisation | central_chain_runtime | contract | true | false | — |
| heredite | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| symbiose | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| hote_symbionte | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| biocenose | biocenose | runtime | — | true | false | execution-indisponible |
| biome | biome | runtime | — | true | false | execution-indisponible |
| holobionte | holobionte | runtime | — | true | false | execution-indisponible |
| rhizome | rhizome | runtime | — | true | false | execution-indisponible |
| metapopulation | metapopulation | runtime | — | true | false | execution-indisponible |
| ecosysteme_agentique | SWARM_METRICS | capability | — | true | true | — |

### agent_dna — 28 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| agent_dna | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| agent_genome | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| identite_hereditaire | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| versioning | provenance_integrity | runtime | — | true | false | execution-indisponible |
| fingerprint | provenance_integrity | runtime | — | true | false | execution-indisponible |
| canonicalisation | provenance_integrity | runtime | — | true | false | execution-indisponible |
| signature | provenance_integrity | runtime | — | true | false | execution-indisponible |
| meta | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| chrm | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| chrp | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| xchr | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| gene | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| plas | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| enha | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| scar | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| phen | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| prov | provenance_integrity | runtime | — | true | false | execution-indisponible |
| sign | provenance_integrity | runtime | — | true | false | execution-indisponible |
| expression_adn_phenotype | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| speciation | speciation | capability_graph | — | true | true | — |
| graft | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| decoy | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| migration_json_legacy | provenance_integrity | runtime | — | true | false | execution-indisponible |
| compatibilite_versions | provenance_integrity | runtime | — | true | false | execution-indisponible |
| scellement_draft_sealed | CAPSULES_SNAPSHOTS | capability | — | true | true | — |
| graphe_organisme_procedural | PROCEDURAL_GUIDANCE | capability | — | true | true | — |
| immutabilite | INVARIANT_GATES | capability | — | false | false | capacite-partiel |
| provenance_genomique | provenance_integrity | runtime | — | true | false | execution-indisponible |

### epistemology — 38 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| epistemologie_operationnelle | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| savoir | GRAPH_MEMORY | capability | — | true | true | — |
| croyance | GRAPH_MEMORY | capability | — | true | true | — |
| verite | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| inference | INFERENCE_GATEWAY | capability | — | false | false | capacite-conceptuel |
| justification | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| gettier | SEMANTIC_CONFLICTS | capability | — | false | false | capacite-partiel |
| reliabilisme | EPISTEMICS_BRIER | capability | — | false | false | capacite-partiel |
| epistemologie_sociale | QUORUM | capability | — | false | false | capacite-partiel |
| corroboration | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| incertitude | EPISTEMICS_BRIER | capability | — | false | false | capacite-partiel |
| confiance | EPISTEMICS_BRIER | capability | — | false | false | capacite-partiel |
| claim | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| hypothese | falsifiable_hypothesis_tree | runtime | — | true | true | — |
| ledger_hypotheses | GRAPH_MEMORY | capability | — | true | true | — |
| prediction | bayesian_sequential_diagnosis | runtime | — | true | true | — |
| falsification | falsifiable_hypothesis_tree | runtime | — | true | true | — |
| contre_exemple | SEMANTIC_CONFLICTS | capability | — | false | false | capacite-partiel |
| preuve_directe | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| preuve_independante | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| replication | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| reception_preuve | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| provenance | provenance_integrity | runtime | — | true | false | execution-indisponible |
| grounding | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| etat_epistemique | GRAPH_MEMORY | capability | — | true | true | — |
| resultat_formel | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| resultat_non_verifie | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| promotion_eligible | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| revision_croyance | SEMANTIC_CONFLICTS | capability | — | false | false | capacite-partiel |
| dissonance | SEMANTIC_CONFLICTS | capability | — | false | false | capacite-partiel |
| biais | HALLUCINATION_MONITORING | capability | — | false | false | capacite-partiel |
| hallucination | HALLUCINATION_MONITORING | capability | — | false | false | capacite-partiel |
| monitoring_hallucinations | HALLUCINATION_MONITORING | capability | — | false | false | capacite-partiel |
| brier_score | EPISTEMICS_BRIER | capability | — | false | false | capacite-partiel |
| consensus_pondere | QUORUM | capability | — | false | false | capacite-partiel |
| quorum_abstention | QUORUM | capability | — | false | false | capacite-partiel |
| barriere_evidence | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| gate_promotion | PROMOTION_GATE | capability | — | false | false | capacite-partiel |

### cognition — 24 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| esprit | esprit | existing_adapter | observe | false | false | topologie-requise |
| mental | mental | existing_adapter | observe | false | false | topologie-requise |
| conscience | conscience | existing_adapter | observe | false | false | topologie-requise |
| conscience_operationnelle | metaphysics.mind-body | philosophy | read | true | false | lecture-philosophique |
| conscience_fonctionnelle | metaphysics.mind-body | philosophy | read | true | false | lecture-philosophique |
| qualia | qualia | existing_adapter | observe | false | false | topologie-requise |
| intentionalite | intentionalite | existing_adapter | observe | false | false | topologie-requise |
| supervenience | supervenience | existing_adapter | observe | false | false | topologie-requise |
| emergence | emergence | existing_adapter | observe | false | false | topologie-requise |
| attention | foveal_scan_concept | runtime | — | true | true | — |
| perception | perception | worker_lifecycle | contract | true | false | — |
| interoception | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| imagination | n_way_counterfactual_fork | runtime | — | true | true | — |
| simulation_interne | simulated_annealing_concept | runtime | — | true | true | — |
| reflexion | memory_compilation_strategy | runtime | — | true | true | — |
| metacognition | metacognition | existing_adapter | observe | false | false | topologie-requise |
| modele_soi | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| theorie_soi_orchestrateur | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| calibration | EPISTEMICS_BRIER | capability | — | false | false | capacite-partiel |
| dissonance_cognitive | SEMANTIC_CONFLICTS | capability | — | false | false | capacite-partiel |
| memoire_autobiographique | EPISODIC_MEMORY | capability | — | false | false | capacite-partiel |
| indicateurs_conscience | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| etats_conscience | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| limite_metrique_experience | metaphysics.qualia | philosophy | read | true | false | lecture-philosophique |

### memory_plasticity — 29 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| memoire_travail | WORKING_MEMORY | capability | — | true | true | — |
| memoire_episodique | EPISODIC_MEMORY | capability | — | false | false | capacite-partiel |
| memoire_semantique | GRAPH_MEMORY | capability | — | true | true | — |
| memoire_procedurale | PROCEDURAL_MEMORY | capability | — | false | false | capacite-partiel |
| memoire_ancestrale | ANCESTRAL_MEMORY | capability | — | true | true | — |
| memoire_autobiographique | EPISODIC_MEMORY | capability | — | false | false | capacite-partiel |
| memoire_immunitaire | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| memoire_culturelle | GRAPH_MEMORY | capability | — | true | true | — |
| vector_search | VECTOR_MEMORY | capability | — | true | true | — |
| graph_memory | GRAPH_MEMORY | capability | — | true | true | — |
| retrieval | retrieval_first | runtime | — | true | true | — |
| consolidation | memory_compilation_strategy | runtime | — | true | true | — |
| oubli | memory_sleep_cycle | runtime | — | true | true | — |
| stdp | stdp_plasticity | runtime | — | true | true | — |
| plasticite_synaptique | SYNAPTIC_PLASTICITY | capability | — | true | true | — |
| plasticite_dendritique | SYNAPTIC_PLASTICITY | capability | — | true | true | — |
| plasticite_locale | SYNAPTIC_PLASTICITY | capability | — | true | true | — |
| plasticite_collective | COLLECTIVE_PLASTICITY | capability | — | true | true | — |
| adaptation | STRATEGY_ADAPTATION | capability | — | true | true | — |
| apprentissage | controlled_lamarckian_learning | runtime | — | true | true | — |
| lacune_apprentissage | controlled_lamarckian_learning | runtime | — | true | true | — |
| transmission | SIGNALING_BUS | capability | — | true | true | — |
| teaching_worker | teaching_worker | worker_runtime | contract | true | false | — |
| compilation_memoire | memory_compilation_strategy | runtime | — | true | true | — |
| fossilisation_stratigraphique | genos_lineage | runtime | — | true | false | execution-indisponible |
| heritage_risque | genos_risk_inheritance | runtime | — | true | true | — |
| infini_sous_contrat | execution_guardrails | runtime | — | true | true | — |
| self_twin_causal | causal_replay_intervention_concept | runtime | — | true | true | — |
| reutilisation_resultats | golden_path_replay | runtime | — | true | true | — |

### collective_coordination — 40 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| intelligence_nuee | SWARM_METRICS | capability | — | true | true | — |
| pheromones | STIGMERGY | capability | — | true | true | — |
| stigmergie | stigmergy_org | runtime | — | true | true | — |
| signaux | SIGNALING_BUS | capability | — | true | true | — |
| bus_signalisation | SIGNALING_BUS | capability | — | true | true | — |
| signal_plane | SIGNALING_BUS | capability | — | true | true | — |
| signal_plane_zero_text | SIGNALING_BUS | capability | — | true | true | — |
| ligand_recepteur | LIGAND_RECEPTOR | capability | — | true | true | — |
| recepteurs | LIGAND_RECEPTOR | capability | — | true | true | — |
| boite_reception | LIGAND_RECEPTOR | capability | — | true | true | — |
| ack | SIGNALING_BUS | capability | — | true | true | — |
| coalescing | SIGNALING_BUS | capability | — | true | true | — |
| event_bus | SIGNALING_BUS | capability | — | true | true | — |
| communication_zero_text | SIGNALING_BUS | capability | — | true | true | — |
| communication_shadow | SIGNALING_BUS | capability | — | true | true | — |
| grounding_communicationnel | LIGAND_RECEPTOR | capability | — | true | true | — |
| cout_communication | TOKEN_ECONOMY | capability | — | true | true | — |
| consensus | QUORUM | capability | — | false | false | capacite-partiel |
| quorum | QUORUM | capability | — | false | false | capacite-partiel |
| flocking | SWARM_METRICS | capability | — | true | true | — |
| polyethisme_dynamique | dynamic_polyethism | runtime | — | true | true | — |
| silence_reseau | network_silence | runtime | — | true | true | — |
| competition | ARENA_COMPETITION | capability | — | false | false | capacite-partiel |
| arena | ARENA_COMPETITION | capability | — | false | false | capacite-partiel |
| handoff | SIGNALING_BUS | capability | — | true | true | — |
| liaison | LIGAND_RECEPTOR | capability | — | true | true | — |
| relations_inter_agents | LIGAND_RECEPTOR | capability | — | true | true | — |
| physiologie_relationnelle | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| parente_filtrage_routage | LIGAND_RECEPTOR | capability | — | true | true | — |
| autorite_routage | LIGAND_RECEPTOR | capability | — | true | true | — |
| graphe_relations | GRAPH_MEMORY | capability | — | true | true | — |
| graphe_gcir | GRAPH_MEMORY | capability | — | true | true | — |
| registre_obligations | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| gcir | GRAPH_MEMORY | capability | — | true | true | — |
| agow | ARENA_COMPETITION | capability | — | false | false | capacite-partiel |
| shev | shev | existing_adapter | observe | false | false | topologie-requise |
| responsabilite_persistante | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| initiative | SIGNALING_BUS | capability | — | true | true | — |
| observation_qualifiee | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| effet_verifie_projet | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |

### research_creativity — 24 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| natural_creative_ecology | niche_exploration_concept | runtime | — | true | true | — |
| creativite_emergente | STRATEGY_ADAPTATION | capability | — | true | true | — |
| nouveaute | STRATEGY_ADAPTATION | capability | — | true | true | — |
| affordance | niche_exploration_concept | runtime | — | true | true | — |
| exploration | niche_exploration_concept | runtime | — | true | true | — |
| recombinaison | genetic_strategy_algorithm | runtime | — | true | true | — |
| fragment | beam_search_concept | runtime | — | true | true | — |
| divergence | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| candidat_creatif | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| falsification_creative | falsifiable_hypothesis_tree | runtime | — | true | true | — |
| recherche_naturelle | fish_school_search | runtime | — | true | true | — |
| pression_recherche | genos_parasitic_pressure | runtime | — | true | false | execution-indisponible |
| progres_causal | causal_bisection | runtime | — | true | true | — |
| active_query | genos_search_failures | runtime | — | true | true | — |
| simulation_prospective | simulated_annealing_concept | runtime | — | true | true | — |
| recherche_adaptative | STRATEGY_ADAPTATION | capability | — | true | true | — |
| arene_strategies | ARENA_COMPETITION | capability | — | false | false | capacite-partiel |
| meristeme_epistemique | niche_exploration_concept | runtime | — | true | true | — |
| experience_discriminante | factorial_experiment_concept | runtime | — | true | true | — |
| spirale_deblocage | retroactive_exploration | runtime | — | true | true | — |
| chronotaxie_aperiodique | niche_exploration_concept | runtime | — | true | true | — |
| observation_dephasee | niche_exploration_concept | runtime | — | true | true | — |
| couverture_temporelle | OBSERVABILITY | capability | — | true | true | — |
| conservation_contre_exemples | falsifiable_hypothesis_tree | runtime | — | true | true | — |

### computation_physics — 15 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| inertie | OUTPUT_GOVERNOR | capability | — | false | false | capacite-partiel |
| friction | TOKEN_ECONOMY | capability | — | true | true | — |
| entropie | OBSERVABILITY | capability | — | true | true | — |
| seuil | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| pression | genos_parasitic_pressure | runtime | — | true | false | execution-indisponible |
| materiau_computationnel | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| resistance | RESILIENCE_RECOVERY | capability | — | false | false | capacite-partiel |
| cout | TOKEN_ECONOMY | capability | — | true | true | — |
| energie | TOKEN_ECONOMY | capability | — | true | true | — |
| degradation | RESILIENCE_RECOVERY | capability | — | false | false | capacite-partiel |
| blast_radius | blast_radius | runtime | — | true | true | — |
| gating_decisionnel | execution_guardrails | runtime | — | true | true | — |
| contraintes_physiques_calcul | execution_guardrails | runtime | — | true | true | — |
| ressources_environnement_hote | TOKEN_ECONOMY | capability | — | true | true | — |
| regulation_cpu_disque_memoire | OUTPUT_GOVERNOR | capability | — | false | false | capacite-partiel |

### orchestration — 45 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| orchestrateur | plan_execute_verify | runtime | — | true | true | — |
| mission | plan_execute_verify | runtime | — | true | true | — |
| tache | plan_execute_verify | runtime | — | true | true | — |
| run | run | capability_graph | — | true | true | — |
| workflow | plan_execute_verify | runtime | — | true | true | — |
| job | plan_execute_verify | runtime | — | true | true | — |
| graphe_etats | loop_detection_lkgs | runtime | — | true | true | — |
| transition | checkpoint_regeneration_concept | runtime | — | true | true | — |
| worker | genos_delegate_worker | runtime | — | true | true | — |
| sous_orchestrateur | genos_orchestrate | runtime | — | true | true | — |
| fan_out | genos_delegate_worker | runtime | — | true | true | — |
| survivant | winner_takes_branch | runtime | — | true | true | — |
| prefere | pareto_frontier_concept | runtime | — | true | true | — |
| branches_execution | n_way_counterfactual_fork | runtime | — | true | true | — |
| strategie | genetic_strategy_algorithm | runtime | — | true | true | — |
| portfolio_strategies | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| adaptation_strategie | STRATEGY_ADAPTATION | capability | — | true | true | — |
| contrat_methode | PROCEDURAL_GUIDANCE | capability | — | true | true | — |
| contrat_strategie | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| contrat_execution | execution_guardrails | runtime | — | true | true | — |
| contrat_mission | plan_execute_verify | runtime | — | true | true | — |
| selection | pareto_frontier_concept | runtime | — | true | true | — |
| arbitrage | pareto_frontier_concept | runtime | — | true | true | — |
| escalade | entropy_model_escalation_concept | runtime | — | true | true | — |
| terminaison | terminaison | worker_lifecycle | contract | true | false | — |
| reprise | checkpoint_regeneration_concept | runtime | — | true | true | — |
| retry | circuit_breaker_concept | runtime | — | true | true | — |
| backoff_jitter | circuit_breaker_concept | runtime | — | true | true | — |
| dead_letter | dlq_autopsy_concept | runtime | — | true | true | — |
| checkpoint | checkpoint_regeneration_concept | runtime | — | true | true | — |
| wal | checkpoint_regeneration_concept | runtime | — | true | true | — |
| rejeu_causal | deterministic_replay | runtime | — | true | true | — |
| bisection_causale | causal_bisection | runtime | — | true | true | — |
| rollback_atomique | checkpoint_regeneration_concept | runtime | — | true | true | — |
| restauration | checkpoint_regeneration_concept | runtime | — | true | true | — |
| capsule | checkpoint_regeneration_concept | runtime | — | true | true | — |
| workspace_contrefactuel | n_way_counterfactual_fork | runtime | — | true | true | — |
| git_agentique | PROVENANCE | capability | — | true | true | — |
| agent_git | PROVENANCE | capability | — | true | true | — |
| trajectoire | loop_detection_lkgs | runtime | — | true | true | — |
| lignage | genos_lineage | runtime | — | true | false | execution-indisponible |
| campagne_evaluation | pareto_frontier_concept | runtime | — | true | true | — |
| benchmark | plan_execute_verify | runtime | — | true | true | — |
| progressive_delivery | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| chargeback | TOKEN_ECONOMY | capability | — | true | true | — |

### topologies — 43 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| trinity | trinity | runtime | — | true | false | execution-indisponible |
| a_team | a_team | runtime | — | true | false | execution-indisponible |
| biocenose | biocenose | runtime | — | true | false | execution-indisponible |
| holobionte | holobionte | runtime | — | true | false | execution-indisponible |
| syncytium | syncytium | runtime | — | true | false | execution-indisponible |
| biome | biome | runtime | — | true | false | execution-indisponible |
| rhizome | rhizome | runtime | — | true | false | execution-indisponible |
| metapopulation | metapopulation | runtime | — | true | false | execution-indisponible |
| garage_fabric | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| architecte | PROCEDURAL_GUIDANCE | capability | — | true | true | — |
| juge | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| trois_mondes | n_way_counterfactual_fork | runtime | — | true | true | — |
| variants | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| barriere_comparative | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| equipe_specialisee | equipe_specialisee | existing_adapter | execute | false | false | topologie-requise |
| domaines | MODEL_ROUTING | capability | — | true | true | — |
| handoffs | SIGNALING_BUS | capability | — | true | true | — |
| integration | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| arbitrage_pareto | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| communaute | SWARM_METRICS | capability | — | true | true | — |
| quorum | QUORUM | capability | — | false | false | capacite-partiel |
| arguments | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| veto_minoritaire | QUORUM | capability | — | false | false | capacite-partiel |
| hote | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| symbiontes | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| veto_immunitaire | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| inference_locale | local_inference | runtime | — | true | false | execution-indisponible |
| etat_partage | CRDT_SHARED_STATE | capability | — | true | true | — |
| crdt | CRDT_SHARED_STATE | capability | — | true | true | — |
| coherence_invariants | INVARIANT_GATES | capability | — | false | false | capacite-partiel |
| environnement | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| niches | STRATEGY_ADAPTATION | capability | — | true | true | — |
| allocation | TOKEN_ECONOMY | capability | — | true | true | — |
| foraging | WEB_FORAGING | capability | — | true | true | — |
| biofilm | STIGMERGY | capability | — | true | true | — |
| ramification_decentralisee | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| routage_capacites | LIGAND_RECEPTOR | capability | — | true | true | — |
| traces_stigmergiques | STIGMERGY | capability | — | true | true | — |
| populations_semi_independantes | SWARM_METRICS | capability | — | true | true | — |
| demes | SWARM_METRICS | capability | — | true | true | — |
| recuperation_lignage | RESILIENCE_RECOVERY | capability | — | false | false | capacite-partiel |
| admission_workers | LIGAND_RECEPTOR | capability | — | true | true | — |
| selection_multi_strategies | STRATEGY_PORTFOLIO | capability | — | true | true | — |

### dynamic_organizations — 20 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| specialist_expert_committee | specialist_expert_committee | runtime | — | true | true | — |
| cross_functional_pod | cross_functional_pod | existing_adapter | execute | false | false | topologie-requise |
| blind_adversarial_review | blind_adversarial_review | runtime | — | true | true | — |
| red_blue_coevolution | red_blue_coevolution | runtime | — | true | true | — |
| brier_weighted_consensus | brier_weighted_consensus | runtime | — | true | true | — |
| quorum_with_abstention | quorum_with_abstention | runtime | — | true | true | — |
| stigmergy | STIGMERGY | capability | — | true | true | — |
| flocking_boids | flocking_boids | runtime | — | true | true | — |
| fish_school_search | fish_school_search | runtime | — | true | true | — |
| slime_mould_network | slime_mould_network | runtime | — | true | true | — |
| grey_wolf_optimizer | grey_wolf_optimizer | runtime | — | true | true | — |
| mycelial_routing | mycelial_routing | runtime | — | true | true | — |
| dynamic_polyethism | dynamic_polyethism | runtime | — | true | true | — |
| energy_huddle | energy_huddle | runtime | — | true | true | — |
| network_silence | network_silence | runtime | — | true | true | — |
| strategy_arena | strategy_arena | runtime | — | true | true | — |
| hierarchical_merge | hierarchical_merge | runtime | — | true | true | — |
| competitive_arena | competitive_arena | runtime | — | true | true | — |
| isolated_recovery | isolated_recovery | runtime | — | true | true | — |
| memory_compilation | memory_compilation | runtime | — | true | true | — |

### topology_capabilities — 51 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| portfolio_strategies | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| adaptation_strategie | STRATEGY_ADAPTATION | capability | — | true | true | — |
| competition_arena | ARENA_COMPETITION | capability | — | false | false | capacite-partiel |
| gate_promotion | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| economie_tokens | TOKEN_ECONOMY | capability | — | true | true | — |
| barriere_evidence | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| brier_epistemique | EPISTEMICS_BRIER | capability | — | false | false | capacite-partiel |
| monitoring_hallucinations | HALLUCINATION_MONITORING | capability | — | false | false | capacite-partiel |
| gouverneur_sortie | OUTPUT_GOVERNOR | capability | — | false | false | capacite-partiel |
| provenance | provenance_integrity | runtime | — | true | false | execution-indisponible |
| memoire_graphe | GRAPH_MEMORY | capability | — | true | true | — |
| memoire_vectorielle | VECTOR_MEMORY | capability | — | true | true | — |
| memoire_episodique | EPISODIC_MEMORY | capability | — | false | false | capacite-partiel |
| plasticite_synaptique | SYNAPTIC_PLASTICITY | capability | — | true | true | — |
| bus_signalisation | SIGNALING_BUS | capability | — | true | true | — |
| ligand_recepteur | LIGAND_RECEPTOR | capability | — | true | true | — |
| stigmergie | stigmergy_org | runtime | — | true | true | — |
| metriques_essaim | SWARM_METRICS | capability | — | true | true | — |
| quorum | QUORUM | capability | — | false | false | capacite-partiel |
| genome_epigenetique | GENOME_EPIGENETICS | capability | — | false | false | capacite-partiel |
| evolution_reproduction | EVOLUTION_REPRODUCTION | capability | — | false | false | capacite-partiel |
| systeme_immunitaire | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| homeostasie_conscience | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| resilience_recuperation | RESILIENCE_RECOVERY | capability | — | false | false | capacite-partiel |
| chaos_engineering | CHAOS_ENGINEERING | capability | — | false | false | capacite-partiel |
| etat_partage_crdt | CRDT_SHARED_STATE | capability | — | true | true | — |
| sandbox_vfs | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| capsules_snapshots | CAPSULES_SNAPSHOTS | capability | — | true | true | — |
| routage_modeles | MODEL_ROUTING | capability | — | true | true | — |
| inference_locale | local_inference | runtime | — | true | false | execution-indisponible |
| gateway_inference | INFERENCE_GATEWAY | capability | — | false | false | capacite-conceptuel |
| observabilite | OBSERVABILITY | capability | — | true | true | — |
| approbation_gouvernance | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| compliance | COMPLIANCE | capability | — | false | false | capacite-conceptuel |
| web_foraging | WEB_FORAGING | capability | — | true | true | — |
| perception_foveale | FOVEAL_PERCEPTION | capability | — | true | true | — |
| computer_use | COMPUTER_USE | capability | — | true | true | — |
| memoire_procedurale | PROCEDURAL_MEMORY | capability | — | false | false | capacite-partiel |
| guidance_procedurale | PROCEDURAL_GUIDANCE | capability | — | true | true | — |
| evolution_procedurale | PROCEDURAL_EVOLUTION | capability | — | false | false | capacite-partiel |
| validation_causale_procedurale | PROCEDURAL_CAUSAL_VALIDATION | capability | — | false | false | capacite-partiel |
| etat_causal | CAUSAL_STATE | capability | — | false | false | capacite-partiel |
| conflits_semantiques | SEMANTIC_CONFLICTS | capability | — | false | false | capacite-partiel |
| gates_invariants | INVARIANT_GATES | capability | — | false | false | capacite-partiel |
| sync_selective | SELECTIVE_SYNC | capability | — | true | true | — |
| etat_partage_transactionnel | TRANSACTIONAL_SHARED_STATE | capability | — | true | true | — |
| memoire_travail | WORKING_MEMORY | capability | — | true | true | — |
| memoire_ancestrale | ANCESTRAL_MEMORY | capability | — | true | true | — |
| heritage_risque | genos_risk_inheritance | runtime | — | true | true | — |
| plasticite_collective | COLLECTIVE_PLASTICITY | capability | — | true | true | — |
| teaching_worker | teaching_worker | worker_runtime | contract | true | false | — |

### workers — 34 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| scout_cell | scout_cell | worker_runtime | contract | true | false | — |
| resident_daemon | resident_daemon | worker_runtime | contract | true | false | — |
| bounded_worker | bounded_worker | worker_runtime | contract | true | false | — |
| adaptive_worker | adaptive_worker | worker_runtime | contract | true | false | — |
| specialist | specialist | worker_runtime | contract | true | false | — |
| procedural_executor | procedural_executor | worker_runtime | contract | true | false | — |
| symbiotic_worker | symbiotic_worker | worker_runtime | contract | true | false | — |
| verifier_worker | verifier_worker | worker_runtime | contract | true | false | — |
| red_worker | red_worker | worker_runtime | contract | true | false | — |
| experimental_worker | experimental_worker | worker_runtime | contract | true | false | — |
| formal_worker | formal_worker | worker_runtime | contract | true | false | — |
| math_worker | math_worker | worker_runtime | contract | true | false | — |
| synthesis_worker | synthesis_worker | worker_runtime | contract | true | false | — |
| creative_worker | creative_worker | worker_runtime | contract | true | false | — |
| medical_worker | medical_worker | worker_runtime | contract | true | false | — |
| recovery_worker | recovery_worker | worker_runtime | contract | true | false | — |
| forensic_worker | forensic_worker | worker_runtime | contract | true | false | — |
| liaison_worker | liaison_worker | worker_runtime | contract | true | false | — |
| teaching_worker | teaching_worker | worker_runtime | contract | true | false | — |
| sub_orchestrator | sub_orchestrator | worker_runtime | contract | true | false | — |
| famille_sensorielle | FOVEAL_PERCEPTION | capability | — | true | true | — |
| famille_execution | PROCEDURAL_GUIDANCE | capability | — | true | true | — |
| famille_epistemique | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| famille_reparation_adaptative | RESILIENCE_RECOVERY | capability | — | false | false | capacite-partiel |
| famille_organisationnelle | SWARM_METRICS | capability | — | true | true | — |
| mode_deterministe | deterministic_replay | runtime | — | true | true | — |
| mode_borne | execution_guardrails | runtime | — | true | true | — |
| mode_adaptatif | STRATEGY_ADAPTATION | capability | — | true | true | — |
| mode_creatif | STRATEGY_ADAPTATION | capability | — | true | true | — |
| role_producteur | PROCEDURAL_GUIDANCE | capability | — | true | true | — |
| role_verificateur | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| role_adversaire | genos_adversarial_review | runtime | — | true | false | execution-indisponible |
| role_experimentateur | factorial_experiment_concept | runtime | — | true | true | — |
| role_synthetiseur | PROCEDURAL_GUIDANCE | capability | — | true | true | — |

### worker_lifecycle — 23 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| incarnation | incarnation | worker_lifecycle | contract | true | false | — |
| chargement_soi | chargement_soi | worker_lifecycle | contract | true | false | — |
| chargement_mission | chargement_mission | worker_lifecycle | contract | true | false | — |
| chargement_autorite | chargement_autorite | worker_lifecycle | contract | true | false | — |
| perception | perception | worker_lifecycle | contract | true | false | — |
| mise_a_jour_epistemique | mise_a_jour_epistemique | worker_lifecycle | contract | true | false | — |
| recuperation_memoire | recuperation_memoire | worker_lifecycle | contract | true | false | — |
| verification_regulation | verification_regulation | worker_lifecycle | contract | true | false | — |
| selection_recette_cognitive | selection_recette_cognitive | worker_lifecycle | contract | true | false | — |
| selection_strategie | selection_strategie | worker_lifecycle | contract | true | false | — |
| selection_procedures | selection_procedures | worker_lifecycle | contract | true | false | — |
| action | action | worker_lifecycle | contract | true | false | — |
| collecte_recus | collecte_recus | worker_lifecycle | contract | true | false | — |
| evaluation_evidence | evaluation_evidence | worker_lifecycle | contract | true | false | — |
| mise_a_jour_memoire | mise_a_jour_memoire | worker_lifecycle | contract | true | false | — |
| communication | communication | worker_lifecycle | contract | true | false | — |
| revue | revue | worker_lifecycle | contract | true | false | — |
| terminaison | terminaison | worker_lifecycle | contract | true | false | — |
| continuer | continuer | worker_lifecycle | contract | true | false | — |
| adapter | adapter | worker_lifecycle | contract | true | false | — |
| demander_capacite | demander_capacite | worker_lifecycle | contract | true | false | — |
| escalader | escalader | worker_lifecycle | contract | true | false | — |
| terminer | terminer | worker_lifecycle | contract | true | false | — |

### biomimetic_sensing — 16 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| foraging_charnov | energy_foraging_concept | runtime | — | true | true | — |
| foveation | foveal_scan_concept | runtime | — | true | true | — |
| perception_active | echolocation_probe | runtime | — | true | true | — |
| navigation_active | landmark_navigation | runtime | — | true | true | — |
| gaia | SWARM_METRICS | capability | — | true | true | — |
| olfaction | scent_trace | runtime | — | true | true | — |
| electroreception | echolocation_probe | runtime | — | true | true | — |
| magnetoreception | landmark_navigation | runtime | — | true | true | — |
| echolocation | echolocation_probe | runtime | — | true | true | — |
| vision_polarisee | FOVEAL_PERCEPTION | capability | — | true | true | — |
| cellules_balistiques | foveal_scan_concept | runtime | — | true | true | — |
| electrocytes | SIGNALING_BUS | capability | — | true | true | — |
| cellules_osmotiques | energy_foraging_concept | runtime | — | true | true | — |
| organismes_acaryotes | genos_optimal_foraging | runtime | — | true | true | — |
| primitives_controle_animal | execution_guardrails | runtime | — | true | true | — |
| sensorium_incarn | FOVEAL_PERCEPTION | capability | — | true | true | — |

### epistemic_immune_system — 24 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| antigene_epistemique | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| immunite_innee | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| immunite_adaptative | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| anticorps_specialises | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| selection_clonale | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| maturation_affinite | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| memoire_immunitaire | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| inflammation | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| homeostasie_effort | CONSCIENCE_HOMEOSTASIS | capability | — | true | true | — |
| tolerance | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| regulateur_t | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| apoptose_epistemique | apoptosis_concept | runtime | — | true | true | — |
| biocenose_cognitive | SWARM_METRICS | capability | — | true | true | — |
| metapopulation_epistemique | SWARM_METRICS | capability | — | true | true | — |
| stigmergie_epistemique | STIGMERGY | capability | — | true | true | — |
| holobionte_epistemique | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| challenge_immunitaire | immune_challenge | runtime | — | true | true | — |
| recus_aeis | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| assemblees_aeis | QUORUM | capability | — | false | false | capacite-partiel |
| oracle_scelle | CAPSULES_SNAPSHOTS | capability | — | true | true | — |
| calibration_faux_positifs_negatifs | EPISTEMICS_BRIER | capability | — | false | false | capacite-partiel |
| revue_multi_fournisseur | STRATEGY_PORTFOLIO | capability | — | true | true | — |
| feedback_immunitaire | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| rearbitrage_promotion | PROMOTION_GATE | capability | — | false | false | capacite-partiel |

### nosology — 23 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| maladies_auto_immunes | maladies_auto_immunes | existing_adapter | observe | false | false | topologie-requise |
| maladies_degeneratives | maladies_degeneratives | existing_adapter | observe | false | false | topologie-requise |
| maladies_infectieuses | maladies_infectieuses | existing_adapter | control | false | false | topologie-requise |
| maladies_genetiques | maladies_genetiques | existing_adapter | observe | false | false | topologie-requise |
| cancers | cancers | existing_adapter | observe | false | false | topologie-requise |
| maladies_metaboliques | maladies_metaboliques | existing_adapter | observe | false | false | topologie-requise |
| maladies_cardiovasculaires | maladies_cardiovasculaires | existing_adapter | observe | false | false | topologie-requise |
| maladies_psychiatriques | maladies_psychiatriques | existing_adapter | observe | false | false | topologie-requise |
| maladies_environnementales | maladies_environnementales | existing_adapter | observe | false | false | topologie-requise |
| pathologie_runtime | diagnose_baseline | runtime | — | true | true | — |
| derive | entropy_sentinel | runtime | — | true | true | — |
| defaillance | circuit_breaker_concept | runtime | — | true | true | — |
| maladie_nosocomiale | maladie_nosocomiale | existing_adapter | control | false | false | topologie-requise |
| maladie_iatrogene | maladie_iatrogene | existing_adapter | observe | false | false | topologie-requise |
| diagnostic | diagnose_baseline | runtime | — | true | true | — |
| therapie | therapie | existing_adapter | plan | false | false | topologie-requise |
| pharmacopee | pharmacopee | existing_adapter | plan | false | false | topologie-requise |
| circuit_breaker | circuit_breaker_concept | runtime | — | true | true | — |
| immunite_graduee | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |
| quarantaine | immune_challenge | runtime | — | true | true | — |
| reparation | checkpoint_regeneration_concept | runtime | — | true | true | — |
| recuperation | recuperation | central_chain_runtime | contract | true | false | — |
| autopsie_causale | dlq_autopsy_concept | runtime | — | true | true | — |

### possible_worlds — 36 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| ontologie | ontology.being | philosophy | read | true | false | lecture-philosophique |
| etre | ontology.being | philosophy | read | true | false | lecture-philosophique |
| substance | ontology.being | philosophy | read | true | false | lecture-philosophique |
| attribut | ontology.stances | philosophy | read | true | false | lecture-philosophique |
| mode | ontology.stances | philosophy | read | true | false | lecture-philosophique |
| causalite | causality.determination | philosophy | read | true | false | lecture-philosophique |
| loi | causality.determination | philosophy | read | true | false | lecture-philosophique |
| contrefactuel | n_way_counterfactual_fork | runtime | — | true | true | — |
| determinisme | causality.determinism-indeterminism | philosophy | read | true | false | lecture-philosophique |
| temps_a_series | time.a-series-b-series | philosophy | read | true | false | lecture-philosophique |
| temps_b_series | time.a-series-b-series | philosophy | read | true | false | lecture-philosophique |
| identite_personnelle | ontology.identity-change | philosophy | read | true | false | lecture-philosophique |
| continuite | ontology.continuous-discrete | philosophy | read | true | false | lecture-philosophique |
| discontinuite | ontology.continuous-discrete | philosophy | read | true | false | lecture-philosophique |
| transition_phase | process.actuality-potentiality | philosophy | read | true | false | lecture-philosophique |
| monde_possible | ontology.possible-worlds | philosophy | read | true | false | lecture-philosophique |
| accessibilite_mondes | ontology.possible-worlds | philosophy | read | true | false | lecture-philosophique |
| semantique_modale | logic.modal | philosophy | read | true | false | lecture-philosophique |
| recu_monde_possible | ontology.possible-worlds | philosophy | read | true | false | lecture-philosophique |
| dependance_causale | causal_replay_intervention_concept | runtime | — | true | true | — |
| realisme_speculatif | school.speculative-realism | philosophy | read | true | false | lecture-philosophique |
| correlationnisme | truth.internal-realism | philosophy | read | true | false | lecture-philosophique |
| realisme_independant | truth.internal-realism | philosophy | read | true | false | lecture-philosophique |
| modele_esprit_matiere | metaphysics.mind-body | philosophy | read | true | false | lecture-philosophique |
| propriete_second_ordre | metaphysics.second-order-properties | philosophy | read | true | false | lecture-philosophique |
| tout | ontology.whole-void-infinite | philosophy | read | true | false | lecture-philosophique |
| vide | ontology.whole-void-infinite | philosophy | read | true | false | lecture-philosophique |
| infini | ontology.whole-void-infinite | philosophy | read | true | false | lecture-philosophique |
| alterite | ontology.person-other | philosophy | read | true | false | lecture-philosophique |
| autrui | ontology.person-other | philosophy | read | true | false | lecture-philosophique |
| identite | ontology.identity-change | philosophy | read | true | false | lecture-philosophique |
| continuite_identite | ontology.identity-change | philosophy | read | true | false | lecture-philosophique |
| criteres_identite | ontology.identity-change | philosophy | read | true | false | lecture-philosophique |
| metaphysique_descriptive | ontology.being | philosophy | read | true | false | lecture-philosophique |
| analyse_interpretative | interpretation.construction | philosophy | read | true | false | lecture-philosophique |
| non_promotion_analyse_philosophique | epistemology.knowledge | philosophy | read | true | false | lecture-philosophique |

### philosophy — 32 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| ontologie_generale | ontology.being | philosophy | read | true | false | lecture-philosophique |
| causalite | causality.determination | philosophy | read | true | false | lecture-philosophique |
| temps_identite | ontology.identity-change | philosophy | read | true | false | lecture-philosophique |
| esprit_conscience | metaphysics.mind-body | philosophy | read | true | false | lecture-philosophique |
| epistemologie | epistemology.knowledge | philosophy | read | true | false | lecture-philosophique |
| philosophie_processus | process.actuality-potentiality | philosophy | read | true | false | lecture-philosophique |
| ethique | ethics.consequentialism | philosophy | read | true | false | lecture-philosophique |
| phenomenologie | metaphysics.reference-intentionality | philosophy | read | true | false | lecture-philosophique |
| platonisme | school.platonism | philosophy | read | true | false | lecture-philosophique |
| aristotelisme | school.aristotelianism | philosophy | read | true | false | lecture-philosophique |
| stoicisme | school.stoicism | philosophy | read | true | false | lecture-philosophique |
| epicurisme | school.epicureanism | philosophy | read | true | false | lecture-philosophique |
| scholastique | school.scholasticism | philosophy | read | true | false | lecture-philosophique |
| cartesianisme | school.cartesianism | philosophy | read | true | false | lecture-philosophique |
| leibnizianisme | school.leibnizianism | philosophy | read | true | false | lecture-philosophique |
| spinozisme | school.spinozism | philosophy | read | true | false | lecture-philosophique |
| realisme | truth.internal-realism | philosophy | read | true | false | lecture-philosophique |
| nominalisme | ontology.stances | philosophy | read | true | false | lecture-philosophique |
| conceptualisme | ontology.stances | philosophy | read | true | false | lecture-philosophique |
| newtonianisme | school.newtonianism | philosophy | read | true | false | lecture-philosophique |
| kantisme | school.kantianism | philosophy | read | true | false | lecture-philosophique |
| contingence_evenement | ontology.contingency-necessity | philosophy | read | true | false | lecture-philosophique |
| materialisme | metaphysics.material-monism | philosophy | read | true | false | lecture-philosophique |
| panpsychisme | metaphysics.panpsychism | philosophy | read | true | false | lecture-philosophique |
| eliminativisme | metaphysics.eliminativism | philosophy | read | true | false | lecture-philosophique |
| realisme_speculatif | school.speculative-realism | philosophy | read | true | false | lecture-philosophique |
| tout_vide_infini | ontology.whole-void-infinite | philosophy | read | true | false | lecture-philosophique |
| alterite | ontology.person-other | philosophy | read | true | false | lecture-philosophique |
| mondes_possibles | ontology.possible-worlds | philosophy | read | true | false | lecture-philosophique |
| organisme_procedural | process.actuality-potentiality | philosophy | read | true | false | lecture-philosophique |
| natural_creative_ecology | niche_exploration_concept | runtime | — | true | true | — |
| adaptive_epistemic_immune_system | IMMUNE_SYSTEM | capability | — | false | false | capacite-partiel |

### interfaces — 26 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| api_rest | api_rest | interface_runtime | contract | true | false | — |
| grpc | grpc | interface_runtime | contract | true | false | — |
| mcp | mcp | interface_runtime | contract | true | false | — |
| mcp_stdio | mcp_stdio | interface_runtime | contract | true | false | — |
| cli_rust | cli_rust | interface_runtime | contract | true | false | — |
| facade_operateur | facade_operateur | interface_runtime | contract | true | false | — |
| ide | ide | interface_runtime | contract | true | false | — |
| studio | studio | interface_runtime | contract | true | false | — |
| tui | tui | interface_runtime | contract | true | false | — |
| providers_modeles | providers_modeles | interface_runtime | contract | true | false | — |
| routage_local_distant | MODEL_ROUTING | capability | — | true | true | — |
| endpoints_openai_compatibles | endpoints_openai_compatibles | interface_runtime | contract | true | false | — |
| sqlite_wal | sqlite_wal | interface_runtime | contract | true | false | — |
| event_log | event_log | interface_runtime | contract | true | false | — |
| msgpack | msgpack | interface_runtime | contract | true | false | — |
| persistance_sessions | persistance_sessions | interface_runtime | contract | true | false | — |
| observabilite | OBSERVABILITY | capability | — | true | true | — |
| logs_audit | logs_audit | interface_runtime | contract | true | false | — |
| traces | traces | interface_runtime | contract | true | false | — |
| spans | spans | interface_runtime | contract | true | false | — |
| request_ids | request_ids | interface_runtime | contract | true | false | — |
| trace_ids | trace_ids | interface_runtime | contract | true | false | — |
| metriques_tenant | metriques_tenant | interface_runtime | contract | true | false | — |
| health_checks | health_checks | interface_runtime | contract | true | false | — |
| readiness | readiness | interface_runtime | contract | true | false | — |
| alertes | alertes | interface_runtime | contract | true | false | — |

### security_governance — 33 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| identite | ontology.identity-change | philosophy | read | true | false | lecture-philosophique |
| autorite | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| rbac | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| scopes_tenant | COMPLIANCE | capability | — | false | false | capacite-conceptuel |
| multi_tenant | COMPLIANCE | capability | — | false | false | capacite-conceptuel |
| organisation | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| projet | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| workspace | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| mission | plan_execute_verify | runtime | — | true | true | — |
| environnement | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| release | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| deploiement | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| approbation_humaine | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| separation_responsabilites | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| gestion_risque | OUTPUT_GOVERNOR | capability | — | false | false | capacite-partiel |
| compliance | COMPLIANCE | capability | — | false | false | capacite-conceptuel |
| auditabilite | COMPLIANCE | capability | — | false | false | capacite-conceptuel |
| conservation_preuves | EVIDENCE_BARRIER | capability | — | false | false | capacite-partiel |
| gouvernance_donnees | COMPLIANCE | capability | — | false | false | capacite-conceptuel |
| sandbox | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| isolation | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| confinement_chemins | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| vfs_sandboxe | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| secrets | COMPLIANCE | capability | — | false | false | capacite-conceptuel |
| cors | cors | interface_runtime | contract | true | false | — |
| authentification | authentification | interface_runtime | contract | true | false | — |
| sso | sso | interface_runtime | contract | true | false | — |
| oidc | oidc | interface_runtime | contract | true | false | — |
| saml | saml | interface_runtime | contract | true | false | — |
| cedar | active_abstention_human_approval | runtime | — | true | true | — |
| permission_explicite | permission_check | runtime | — | true | true | — |
| autorite_plateforme | GOVERNANCE_APPROVAL | capability | — | true | true | — |
| confirmation_actions_destructives | GOVERNANCE_APPROVAL | capability | — | true | true | — |

### operations_resilience — 27 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| daemon_resident | daemon_resident | interface_runtime | contract | true | false | — |
| autostart | autostart | interface_runtime | contract | true | false | — |
| sentinel | entropy_sentinel | runtime | — | true | true | — |
| heartbeat | OBSERVABILITY | capability | — | true | true | — |
| claims_interrompus | circuit_breaker_concept | runtime | — | true | true | — |
| reprise_crash | checkpoint_regeneration_concept | runtime | — | true | true | — |
| redemarrage | checkpoint_regeneration_concept | runtime | — | true | true | — |
| retry_policy | circuit_breaker_concept | runtime | — | true | true | — |
| backoff | circuit_breaker_concept | runtime | — | true | true | — |
| dead_letter | dlq_autopsy_concept | runtime | — | true | true | — |
| recovery_worker | recovery_worker | worker_runtime | contract | true | false | — |
| apoptose_agent | apoptosis_concept | runtime | — | true | true | — |
| nettoyage | autophagy_cleanup | runtime | — | true | true | — |
| corruption_filesystem | diagnose_baseline | runtime | — | true | true | — |
| perte_base | checkpoint_regeneration_concept | runtime | — | true | true | — |
| recuperation_wal | checkpoint_regeneration_concept | runtime | — | true | true | — |
| checkpoint_cryptographique | CAPSULES_SNAPSHOTS | capability | — | true | true | — |
| idempotence_appels_externes | RESILIENCE_RECOVERY | capability | — | false | false | capacite-partiel |
| rollback | checkpoint_regeneration_concept | runtime | — | true | true | — |
| restauration | checkpoint_regeneration_concept | runtime | — | true | true | — |
| retention_bornee | VFS_SANDBOX | capability | — | false | false | capacite-partiel |
| release | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| rollout | PROMOTION_GATE | capability | — | false | false | capacite-partiel |
| chargeback | TOKEN_ECONOMY | capability | — | true | true | — |
| deploiement_docker | deploiement_docker | interface_runtime | contract | true | false | — |
| deploiement_windows | deploiement_windows | interface_runtime | contract | true | false | — |
| haute_disponibilite | checkpoint_regeneration_concept | runtime | — | true | true | — |

### central_chain — 16 entrées

| Terme | Résolution | Source du raccord | Accès déclaré | Disponible sans topologie | Exécutable déclaré sans topologie | Réserve du résolveur |
| --- | --- | --- | --- | --- | --- | --- |
| mission | plan_execute_verify | runtime | — | true | true | — |
| differenciation | differenciation | central_chain_runtime | contract | true | false | — |
| contrat | contrat | central_chain_runtime | contract | true | false | — |
| lease | lease | central_chain_runtime | contract | true | false | — |
| execution_isolee | execution_isolee | central_chain_runtime | contract | true | false | — |
| observation | observation | central_chain_runtime | contract | true | false | — |
| action_bornee | action_bornee | central_chain_runtime | contract | true | false | — |
| recus | recus | central_chain_runtime | contract | true | false | — |
| preuve | preuve | central_chain_runtime | contract | true | false | — |
| falsification | falsifiable_hypothesis_tree | runtime | — | true | true | — |
| decision | decision | central_chain_runtime | contract | true | false | — |
| promotion | promotion | central_chain_runtime | contract | true | false | — |
| rejet | rejet | central_chain_runtime | contract | true | false | — |
| recuperation | recuperation | central_chain_runtime | contract | true | false | — |
| fossilisation | fossilisation | central_chain_runtime | contract | true | false | — |
| transport_non_preuve | transport_non_preuve | central_chain_runtime | contract | true | false | — |

## Capacités topologiques — accès, pas qualification

| Capacité | État du registre | Surface | Outils déclarés | Outils sans route/catalogue |
| --- | --- | --- | --- | --- |
| STRATEGY_PORTFOLIO | operationnel | mcp_tool | genos_change_strategy |  |
| STRATEGY_ADAPTATION | operationnel | mcp_tool | genos_change_strategy |  |
| ARENA_COMPETITION | partiel | partial | genos_adversarial_review, genos_evaluate_trajectories | genos_adversarial_review, genos_evaluate_trajectories, genos_adversarial_review, genos_evaluate_trajectories |
| PROMOTION_GATE | partiel | partial | genos_record_decision, genos_evaluate_trajectories | genos_evaluate_trajectories, genos_evaluate_trajectories |
| TOKEN_ECONOMY | operationnel | mcp_tool | genos_report_progress, genos_execute_primitive |  |
| EVIDENCE_BARRIER | partiel | partial | genos_hypothesis_evidence, genos_evaluate_trajectories | genos_hypothesis_evidence, genos_evaluate_trajectories, genos_hypothesis_evidence, genos_evaluate_trajectories |
| EPISTEMICS_BRIER | partiel | partial | genos_evaluate_trajectories | genos_evaluate_trajectories, genos_evaluate_trajectories |
| HALLUCINATION_MONITORING | partiel | partial | genos_adversarial_review | genos_adversarial_review, genos_adversarial_review |
| OUTPUT_GOVERNOR | partiel | partial | genos_guardrails_verify | genos_guardrails_verify, genos_guardrails_verify |
| PROVENANCE | operationnel | mcp_tool | genos_record_decision |  |
| GRAPH_MEMORY | operationnel | mcp_tool | genos_compile_memory, genos_search_failures |  |
| VECTOR_MEMORY | operationnel | mcp_tool | genos_compile_memory |  |
| EPISODIC_MEMORY | partiel | partial | genos_record_experience, genos_cherry_pick_experience | genos_cherry_pick_experience, genos_cherry_pick_experience |
| SYNAPTIC_PLASTICITY | operationnel | mcp_tool | genos_record_experience |  |
| SIGNALING_BUS | operationnel | mcp_tool | genos_worker_publish, genos_worker_inbox, genos_topology_session |  |
| LIGAND_RECEPTOR | operationnel | mcp_tool | genos_worker_publish, genos_worker_inbox, genos_topology_session |  |
| STIGMERGY | operationnel | mcp_tool | genos_worker_publish, genos_topology_session, genos_execute_primitive |  |
| SWARM_METRICS | operationnel | internal_runtime |  |  |
| QUORUM | partiel | partial | genos_evaluate_trajectories, genos_execute_primitive | genos_evaluate_trajectories, genos_evaluate_trajectories |
| GENOME_EPIGENETICS | partiel | partial | genos_repository_genome | genos_repository_genome, genos_repository_genome |
| EVOLUTION_REPRODUCTION | partiel | partial | genos_resilience_hypermutation | genos_resilience_hypermutation, genos_resilience_hypermutation |
| IMMUNE_SYSTEM | partiel | partial | genos_security_coevolution, genos_parasitic_pressure, genos_execute_primitive | genos_security_coevolution, genos_parasitic_pressure, genos_security_coevolution, genos_parasitic_pressure |
| CONSCIENCE_HOMEOSTASIS | operationnel | internal_runtime |  |  |
| RESILIENCE_RECOVERY | partiel | partial | genos_resilience_hypermutation | genos_resilience_hypermutation, genos_resilience_hypermutation |
| CHAOS_ENGINEERING | partiel | partial |  |  |
| CRDT_SHARED_STATE | operationnel | mcp_tool | genos_worker_publish, genos_worker_inbox, genos_topology_session |  |
| VFS_SANDBOX | partiel | partial | genos_run | genos_run, genos_run |
| CAPSULES_SNAPSHOTS | operationnel | mcp_tool | genos_snapshot |  |
| MODEL_ROUTING | operationnel | internal_runtime |  |  |
| LOCAL_INFERENCE | operationnel | internal_runtime |  |  |
| INFERENCE_GATEWAY | conceptuel | proposed |  |  |
| OBSERVABILITY | operationnel | mcp_tool | genos_report_progress, genos_organization_state |  |
| GOVERNANCE_APPROVAL | operationnel | mcp_tool | genos_record_decision |  |
| COMPLIANCE | conceptuel | proposed |  |  |
| WEB_FORAGING | operationnel | mcp_tool | genos_browser_act, genos_optimal_foraging |  |
| FOVEAL_PERCEPTION | operationnel | mcp_tool | genos_foveal_crop |  |
| COMPUTER_USE | operationnel | mcp_tool | genos_computer_use |  |
| PROCEDURAL_MEMORY | partiel | partial | genos_record_experience, genos_cherry_pick_experience | genos_cherry_pick_experience, genos_cherry_pick_experience |
| PROCEDURAL_GUIDANCE | operationnel | mcp_tool | genos_execute_strategy_pipeline |  |
| PROCEDURAL_EVOLUTION | partiel | partial | genos_resilience_hypermutation, genos_repository_genome | genos_resilience_hypermutation, genos_repository_genome, genos_resilience_hypermutation, genos_repository_genome |
| PROCEDURAL_CAUSAL_VALIDATION | partiel | partial | genos_causal_replay_experiment, genos_workspace_experiment | genos_causal_replay_experiment, genos_workspace_experiment, genos_causal_replay_experiment, genos_workspace_experiment |
| CAUSAL_STATE | partiel | partial | genos_causal_replay_experiment, genos_topology_session | genos_causal_replay_experiment, genos_causal_replay_experiment |
| SEMANTIC_CONFLICTS | partiel | partial | genos_adversarial_review, genos_topology_session | genos_adversarial_review, genos_adversarial_review |
| INVARIANT_GATES | partiel | partial | genos_guardrails_verify, genos_topology_session | genos_guardrails_verify, genos_guardrails_verify |
| SELECTIVE_SYNC | operationnel | mcp_tool | genos_topology_session |  |
| TRANSACTIONAL_SHARED_STATE | operationnel | mcp_tool | genos_topology_session |  |
| WORKING_MEMORY | operationnel | mcp_tool | genos_working_memory |  |
| ANCESTRAL_MEMORY | operationnel | mcp_tool | genos_ancestral_memory |  |
| RISK_INHERITANCE | operationnel | mcp_tool | genos_risk_inheritance |  |
| COLLECTIVE_PLASTICITY | operationnel | mcp_tool | genos_collective_plasticity |  |
| TEACHING_WORKER | operationnel | mcp_tool | genos_teaching_worker |  |

## Concepts du registre runtime

| Identifiant | Kind | Maturité déclarée | Outils | Primitives | Tests référencés |
| --- | --- | --- | --- | --- | --- |
| evidence_first | philosophy | ready |  |  |  |
| epistemic_humility | philosophy | ready |  |  |  |
| falsification_principle | philosophy | ready |  |  |  |
| provenance_integrity | philosophy | ready |  |  |  |
| reversibility_maximum | philosophy | ready |  |  |  |
| trinity | topology | ready |  |  |  |
| a_team | topology | ready |  |  |  |
| biome | topology | ready |  |  |  |
| biocenose | topology | ready |  |  |  |
| holobionte | topology | ready |  |  |  |
| syncytium | topology | ready |  |  |  |
| rhizome | topology | ready |  |  |  |
| metapopulation | topology | ready |  |  |  |
| specialist_expert_committee | phenotype | ready |  | role_forks, independent_reports, synthesis |  |
| blind_adversarial_review | phenotype | ready |  | adversarial_review, blind_critics |  |
| red_blue_coevolution | phenotype | ready |  | security_coevolution, neutral_observer |  |
| brier_weighted_consensus | phenotype | ready |  | brier_scores, weighted_quorum |  |
| quorum_with_abstention | phenotype | ready |  | quorum, active_refusal |  |
| stigmergy_org | phenotype | ready |  | pheromone_deposit, trail_selection, evaporation |  |
| flocking_boids | phenotype | ready |  | separation, alignment, cohesion |  |
| fish_school_search | phenotype | ready |  | weighted_barycenter, resource_shift |  |
| slime_mould_network | phenotype | ready |  | path_conductivity, route_pruning |  |
| grey_wolf_optimizer | phenotype | ready |  | alpha_beta_delta, position_update |  |
| mycelial_routing | phenotype | ready |  | capability_route, knowledge_transfer |  |
| dynamic_polyethism | phenotype | ready |  | role_gradient, dynamic_assignment |  |
| energy_huddle | phenotype | ready |  | energy_observe, resource_equalize |  |
| network_silence | phenotype | ready |  | local_buffer, critical_or_success_flush |  |
| strategy_arena | phenotype | ready |  | solver_tournament, elo, pareto |  |
| hierarchical_merge | phenotype | ready |  | merge, causal_merge |  |
| competitive_arena | phenotype | ready |  | adversarial_review, evaluate |  |
| isolated_recovery | phenotype | ready |  | last_good_snapshot, restore |  |
| memory_compilation | phenotype | ready |  | compile_memory, source_refs |  |
| waggle_dance | signal | ready |  | publish_waggle_signal, validate_recruitment |  |
| pheromone_trail | signal | ready |  | pheromone_deposit, trail_selection |  |
| action_potential | signal | ready |  | detect_weak_signal, amplify_anomaly |  |
| ligand_binding | signal | ready |  | capability_route |  |
| cytokine_storm | signal | ready |  | adversarial_challenge, quarantine |  |
| quorum_sensing | signal | ready |  | quorum |  |
| trace_deposit | stigmergy | ready |  | pheromone_deposit |  |
| trail_reinforcement | stigmergy | ready |  | trail_selection |  |
| evaporation_concept | stigmergy | ready |  | evaporation |  |
| route_pruning_concept | stigmergy | ready |  | route_pruning |  |
| vfs_sandbox | sandbox | ready |  | vfs_dry_run |  |
| dry_run | sandbox | ready |  | vfs_dry_run |  |
| permission_check | sandbox | ready |  | permission_check |  |
| blast_radius | sandbox | ready |  | blast_radius |  |
| model_routing | routing | ready |  | slm_route, entropy_check, frontier_escalation |  |
| provider_fallback_concept | routing | ready |  | provider_fallback, fallback_chain, degraded_mode |  |
| capability_routing_concept | routing | ready |  | capability_route |  |
| inference_gateway | routing | ready |  |  |  |
| local_inference | inference | ready |  |  |  |
| frontier_escalation | inference | ready |  | frontier_escalation |  |
| entropy_gating | inference | ready |  | entropy_check |  |
| calibrated_quorum | inference | ready |  | brier_scores |  |
| deterministic_direct_path | strategy | ready |  | snapshot, run, verify, diff, audit |  |
| minimal_patch | strategy | ready |  | snapshot, fork, minimal_mutation, tests, diff |  |
| plan_execute_verify | strategy | ready |  | plan, run, independent_verify |  |
| dry_run_blast_radius_concept | strategy | ready |  | vfs_dry_run, permission_check, blast_radius |  |
| entropy_model_escalation_concept | strategy | ready |  | slm_route, entropy_check, frontier_escalation |  |
| provider_fallback_strategy | strategy | ready |  | provider_route, fallback_chain, degraded_mode |  |
| computer_use_direct_concept | strategy | ready |  | capture, run_plan, verify |  |
| falsifiable_hypothesis_tree | strategy | ready |  | diagnose, hypothesis_evidence |  |
| falsification_forks | strategy | ready |  | snapshot, fork, common_probes, evaluate |  |
| controlled_probe | strategy | ready |  | snapshot, probe, evidence, conditional_mutation |  |
| bayesian_sequential_diagnosis | strategy | ready |  | belief_update, expected_information_gain, next_probe |  |
| causal_bisection | strategy | ready |  | bisect_agent, snapshot_test |  |
| loop_detection_lkgs | strategy | ready |  | analyze_trajectory, safe_revert |  |
| assumption_invalidation | strategy | ready |  | invalidate_assumption, impact_graph |  |
| diagnose_baseline | strategy | ready |  | diagnose, hypothesis_evidence |  |
| n_way_counterfactual_fork | strategy | ready |  | snapshot, fork, isolated_run, diff |  |
| one_factor_at_a_time | strategy | ready |  | fork, single_mutation, paired_evaluation |  |
| factorial_experiment_concept | strategy | ready |  | heredity_experiment, variance_analysis |  |
| winner_takes_branch | strategy | ready |  | evaluate, select_winner, preserve_losers |  |
| pareto_frontier_concept | strategy | ready |  | multi_objective_evaluation, pareto_select |  |
| pareto_knee_point | strategy | ready |  | pareto_frontier, utopia_distance |  |
| successive_halving | strategy | ready |  | minimum_evaluation, prune, reallocate |  |
| recursive_branch_evolution | strategy | ready |  | branch_evolution, recursive_fork, prune |  |
| beam_search_concept | strategy | ready |  | rank_states, retain_top_k, expand |  |
| mcts_prm | strategy | ready |  | mcts_select, prm_evaluate, backpropagate |  |
| simulated_annealing_concept | strategy | ready |  | mutate, temperature_schedule, tests |  |
| hypermutation_reheat | strategy | ready |  | stagnation_check, hypermutation, affinity_selection |  |
| genetic_strategy_algorithm | strategy | ready |  | select, breed, mutate, evaluate |  |
| niche_exploration_concept | strategy | ready |  | speciation, niche_preservation, pareto_select |  |
| deterministic_replay | strategy | ready |  | replay, state_fold |  |
| causal_replay_intervention_concept | strategy | ready |  | restore, intervene, replay, causal_diff |  |
| retroactive_exploration | strategy | ready |  | restore, fork, alternative_future |  |
| causal_rebase_concept | strategy | ready |  | checkpoint, inject_change, replay_dependencies |  |
| mutated_incident_universes | strategy | ready |  | production_snapshot, mutated_universes, signature_match |  |
| partial_reproduction_refinement | strategy | ready |  | score_partial_repro, recursive_refinement |  |
| future_ci_concept | strategy | ready |  | future_worlds, dependency_matrix, verify |  |
| paired_functional_reproducibility | strategy | ready |  | paired_execution, similarity, equivalence_verdict |  |
| retrieval_first | strategy | ready |  | search_memory, similarity_rank |  |
| golden_path_replay | strategy | ready |  | cherry_pick_golden_path, replay |  |
| negative_knowledge | strategy | ready |  | search_failures, avoid_known_dead_ends |  |
| experience_cherry_pick | strategy | ready |  | cherry_pick_experience, preserve_provenance |  |
| cognitive_merge_concept | strategy | ready |  | experience_packets, knowledge_graph, reviewed_apply |  |
| belief_truth_maintenance | strategy | ready |  | belief_provenance, contradiction_check |  |
| memory_compilation_strategy | strategy | ready |  | compile_memory, source_refs |  |
| stdp_plasticity | strategy | ready |  | stdp_update, causal_weighting |  |
| memory_sleep_cycle | strategy | ready |  | prune_and_scale, context_compaction |  |
| controlled_lamarckian_learning | strategy | ready |  | infer_traits, replicate, promote_trait |  |
| evidence_based_breeding | strategy | ready |  | phenotype_evidence, breed, validate_child |  |
| plasmid_divergent_optimization | strategy | ready |  | plasmid_divergent_fork, pareto_select, assimilate_plasmid |  |
| zero_trust | strategy | ready |  | sandbox, permissions, taint_tracking |  |
| tool_output_validation | strategy | ready |  | execution_receipt, artifact_hash, belief_gate |  |
| circuit_breaker_concept | strategy | ready |  | failure_window, open, half_open |  |
| apoptosis_concept | strategy | ready |  | checkpoint, terminate, autopsy |  |
| cryptobiosis_concept | strategy | ready |  | freeze_spore, persist, rehydrate |  |
| checkpoint_regeneration_concept | strategy | ready |  | last_good_snapshot, restore, alternate_genome |  |
| axolotl_regeneration | strategy | ready |  | assess_regeneration, plan_regeneration, execute_regeneration, validate_equivalence |  |
| active_redundancy | strategy | ready |  | hot_spare, health_switch |  |
| dlq_autopsy_concept | strategy | ready |  | dead_letter_queue, forensic_autopsy |  |
| cyber_immunity | strategy | ready |  | negative_selection, quarantine, threat_memory |  |
| autotomy_honeypot | strategy | ready |  | decoy_branch, observe, destroy_decoy |  |
| entropy_sentinel | strategy | ready |  | shannon_entropy, drift_threshold |  |
| communication_loop_detection | strategy | ready |  | message_graph, cycle_detection, artifact_gate |  |
| execution_guardrails | strategy | ready |  | iteration_limit, token_limit, time_limit, uncertainty_limit |  |
| active_abstention_human_approval | strategy | ready |  | uncertainty_gate, approval_request |  |
| autophagy_cleanup | strategy | ready |  | dag_mark_sweep, worktree_cleanup, cas_gc |  |
| echolocation_probe | strategy | ready |  | probe_system, observe_response, infer_hidden_structure, adapt_next_action |  |
| scent_trace | strategy | ready |  | follow_trace_gradient, reinforce_causal_trail, falsify_false_trail |  |
| foveal_scan_concept | strategy | ready |  | peripheral_watch, focus_region, verify_focus |  |
| vibration_sense | strategy | ready |  | detect_weak_signal, amplify_anomaly, confirm_signal |  |
| landmark_navigation | strategy | ready |  | build_landmark_map, navigate_by_landmark, return_to_safe_point |  |
| homing_return | strategy | ready |  | safe_checkpoint, return_to_safe_point, validate_return |  |
| stigmergic_mark | strategy | ready |  | deposit_trace, reinforce_trace, evaporate_trace |  |
| distributed_limb_probe | strategy | ready |  | assign_local_probe, collect_limb_signal, arbitrate_limb_feedback |  |
| waggle_recruitment_concept | strategy | ready |  | publish_waggle_signal, validate_recruitment, allocate_quorum_budget |  |
| immune_challenge | strategy | ready |  | adversarial_challenge, permission_challenge, promotion_quarantine |  |
| feign_inert_state | strategy | ready |  | reduce_attack_surface, observe_threat_persistence, restore_visibility |  |
| energy_foraging_concept | strategy | ready |  | estimate_patch_yield, compare_metabolic_cost, select_next_patch |  |
| genos_orchestrate | tool | ready | genos_orchestrate |  |  |
| genos_search_failures | tool | ready | genos_search_failures |  |  |
| genos_diagnose | tool | ready | genos_diagnose |  |  |
| genos_hypothesis_evidence | tool | ready | genos_hypothesis_evidence |  |  |
| genos_snapshot | tool | ready | genos_snapshot |  |  |
| genos_diff | tool | ready | genos_diff |  |  |
| genos_evaluate_trajectories | tool | ready | genos_evaluate_trajectories |  |  |
| genos_record_experience | tool | ready | genos_record_experience |  |  |
| genos_replay | tool | ready | genos_replay |  |  |
| genos_organization_state | tool | ready | genos_organization_state |  |  |
| genos_worker_publish | tool | ready | genos_worker_publish |  |  |
| genos_worker_inbox | tool | ready | genos_worker_inbox |  |  |
| genos_philosophy | tool | ready | genos_philosophy |  |  |
| genos_fork | tool | ready | genos_fork |  |  |
| genos_create | tool | ready | genos_create |  |  |
| genos_solve | tool | ready | genos_solve |  |  |
| genos_merge | tool | ready | genos_merge |  |  |
| genos_record_decision | tool | ready | genos_record_decision |  |  |
| genos_adversarial_review | tool | ready | genos_adversarial_review |  |  |
| genos_compile_memory | tool | ready | genos_compile_memory |  |  |
| genos_resilience_hypermutation | tool | ready | genos_resilience_hypermutation |  |  |
| genos_security_coevolution | tool | ready | genos_security_coevolution |  |  |
| genos_delegate_worker | tool | ready | genos_delegate_worker |  |  |
| genos_a_team_preview | tool | ready | genos_a_team_preview |  |  |
| genos_trinity_launch | tool | ready | genos_trinity_launch |  |  |
| genos_change_strategy | tool | ready | genos_change_strategy |  |  |
| genos_change_organization | tool | ready | genos_change_organization |  |  |
| genos_report_progress | tool | ready | genos_report_progress |  |  |
| genos_inspect | tool | ready | genos_inspect |  |  |
| genos_lineage | tool | ready | genos_lineage |  |  |
| genos_bug_investigation | tool | ready | genos_bug_investigation |  |  |
| genos_blame | tool | ready | genos_blame |  |  |
| genos_cherry_pick_experience | tool | ready | genos_cherry_pick_experience |  |  |
| genos_future_ci | tool | ready | genos_future_ci |  |  |
| genos_repository_genome | tool | ready | genos_repository_genome |  |  |
| genos_bisect_agent | tool | ready | genos_bisect_agent |  |  |
| genos_analyze_trajectory | tool | ready | genos_analyze_trajectory |  |  |
| genos_workspace_experiment | tool | ready | genos_workspace_experiment |  |  |
| genos_causal_replay_experiment | tool | ready | genos_causal_replay_experiment |  |  |
| genos_incident_experiment | tool | ready | genos_incident_experiment |  |  |
| genos_scientific_experiment | tool | ready | genos_scientific_experiment |  |  |
| genos_browser_act | tool | ready | genos_browser_act |  |  |
| genos_foveal_crop | tool | ready | genos_foveal_crop |  |  |
| genos_optimal_foraging | tool | ready | genos_optimal_foraging |  |  |
| genos_computer_use | tool | ready | genos_computer_use |  |  |
| genos_guardrails_verify | tool | ready | genos_guardrails_verify |  |  |
| genos_topology_session | tool | ready | genos_topology_session |  |  |
| genos_execute_primitive | tool | ready | genos_execute_primitive |  |  |
| genos_execute_strategy_pipeline | tool | ready | genos_execute_strategy_pipeline |  |  |
| genos_parasitic_pressure | tool | ready | genos_parasitic_pressure |  |  |
| genos_run | tool | ready | genos_run |  |  |
| genos_working_memory | tool | ready | genos_working_memory |  |  |
| genos_ancestral_memory | tool | ready | genos_ancestral_memory |  |  |
| genos_risk_inheritance | tool | ready | genos_risk_inheritance |  |  |
| genos_collective_plasticity | tool | ready | genos_collective_plasticity |  |  |
| genos_teaching_worker | tool | ready | genos_teaching_worker |  |  |

## Graphe de capacités — déclarations

| Clé | Identifiant | Catégorie | Maturité déclarée | Outils | Primitives |
| --- | --- | --- | --- | --- | --- |
| strategy:deterministic_direct_path | deterministic_direct_path | strategy | ready |  | snapshot, run, verify, diff, audit |
| strategy:minimal_patch | minimal_patch | strategy | ready |  | snapshot, fork, minimal_mutation, tests, diff |
| strategy:plan_execute_verify | plan_execute_verify | strategy | ready |  | plan, run, independent_verify |
| strategy:dry_run_blast_radius | dry_run_blast_radius | strategy | ready |  | vfs_dry_run, permission_check, blast_radius |
| strategy:entropy_model_escalation | entropy_model_escalation | strategy | ready |  | slm_route, entropy_check, frontier_escalation |
| strategy:provider_fallback | provider_fallback | strategy | ready |  | provider_route, fallback_chain, degraded_mode |
| strategy:computer_use_direct | computer_use_direct | strategy | ready |  | capture, run_plan, verify |
| strategy:falsifiable_hypothesis_tree | falsifiable_hypothesis_tree | strategy | ready |  | diagnose, hypothesis_evidence |
| strategy:falsification_forks | falsification_forks | strategy | ready |  | snapshot, fork, common_probes, evaluate |
| strategy:controlled_probe | controlled_probe | strategy | ready |  | snapshot, probe, evidence, conditional_mutation |
| strategy:bayesian_sequential_diagnosis | bayesian_sequential_diagnosis | strategy | ready |  | belief_update, expected_information_gain, next_probe |
| strategy:causal_bisection | causal_bisection | strategy | ready |  | bisect_agent, snapshot_test |
| strategy:loop_detection_lkgs | loop_detection_lkgs | strategy | ready |  | analyze_trajectory, safe_revert |
| strategy:assumption_invalidation | assumption_invalidation | strategy | ready |  | invalidate_assumption, impact_graph |
| strategy:diagnose_baseline | diagnose_baseline | strategy | ready |  | diagnose, hypothesis_evidence |
| strategy:n_way_counterfactual_fork | n_way_counterfactual_fork | strategy | ready |  | snapshot, fork, isolated_run, diff |
| strategy:one_factor_at_a_time | one_factor_at_a_time | strategy | ready |  | fork, single_mutation, paired_evaluation |
| strategy:factorial_experiment | factorial_experiment | strategy | ready |  | heredity_experiment, variance_analysis |
| strategy:winner_takes_branch | winner_takes_branch | strategy | ready |  | evaluate, select_winner, preserve_losers |
| strategy:pareto_frontier | pareto_frontier | strategy | ready |  | multi_objective_evaluation, pareto_select |
| strategy:pareto_knee_point | pareto_knee_point | strategy | ready |  | pareto_frontier, utopia_distance |
| strategy:successive_halving | successive_halving | strategy | ready |  | minimum_evaluation, prune, reallocate |
| strategy:recursive_branch_evolution | recursive_branch_evolution | strategy | ready |  | branch_evolution, recursive_fork, prune |
| strategy:beam_search | beam_search | strategy | ready |  | rank_states, retain_top_k, expand |
| strategy:mcts_prm | mcts_prm | strategy | ready |  | mcts_select, prm_evaluate, backpropagate |
| strategy:simulated_annealing | simulated_annealing | strategy | ready |  | mutate, temperature_schedule, tests |
| strategy:hypermutation_reheat | hypermutation_reheat | strategy | ready |  | stagnation_check, hypermutation, affinity_selection |
| strategy:genetic_strategy_algorithm | genetic_strategy_algorithm | strategy | ready |  | select, breed, mutate, evaluate |
| strategy:niche_exploration | niche_exploration | strategy | ready |  | speciation, niche_preservation, pareto_select |
| strategy:deterministic_replay | deterministic_replay | strategy | ready |  | replay, state_fold |
| strategy:causal_replay_intervention | causal_replay_intervention | strategy | ready |  | restore, intervene, replay, causal_diff |
| strategy:retroactive_exploration | retroactive_exploration | strategy | ready |  | restore, fork, alternative_future |
| strategy:causal_rebase | causal_rebase | strategy | ready |  | checkpoint, inject_change, replay_dependencies |
| strategy:mutated_incident_universes | mutated_incident_universes | strategy | ready |  | production_snapshot, mutated_universes, signature_match |
| strategy:partial_reproduction_refinement | partial_reproduction_refinement | strategy | ready |  | score_partial_repro, recursive_refinement |
| strategy:future_ci | future_ci | strategy | ready |  | future_worlds, dependency_matrix, verify |
| strategy:paired_functional_reproducibility | paired_functional_reproducibility | strategy | ready |  | paired_execution, similarity, equivalence_verdict |
| strategy:specialist_expert_committee | specialist_expert_committee | strategy | ready |  | role_forks, independent_reports, synthesis |
| strategy:blind_adversarial_review | blind_adversarial_review | strategy | ready |  | adversarial_review, blind_critics |
| strategy:red_blue_coevolution | red_blue_coevolution | strategy | ready |  | security_coevolution, neutral_observer |
| strategy:brier_weighted_consensus | brier_weighted_consensus | strategy | ready |  | brier_scores, weighted_quorum |
| strategy:quorum_with_abstention | quorum_with_abstention | strategy | ready |  | quorum, active_refusal |
| strategy:stigmergy | stigmergy | strategy | ready |  | pheromone_deposit, trail_selection, evaporation |
| strategy:flocking_boids | flocking_boids | strategy | ready |  | separation, alignment, cohesion |
| strategy:fish_school_search | fish_school_search | strategy | ready |  | weighted_barycenter, resource_shift |
| strategy:slime_mould_network | slime_mould_network | strategy | ready |  | path_conductivity, route_pruning |
| strategy:grey_wolf_optimizer | grey_wolf_optimizer | strategy | ready |  | alpha_beta_delta, position_update |
| strategy:mycelial_routing | mycelial_routing | strategy | ready |  | capability_route, knowledge_transfer |
| strategy:dynamic_polyethism | dynamic_polyethism | strategy | ready |  | role_gradient, dynamic_assignment |
| strategy:energy_huddle | energy_huddle | strategy | ready |  | energy_observe, resource_equalize |
| strategy:network_silence | network_silence | strategy | ready |  | local_buffer, critical_or_success_flush |
| strategy:strategy_arena | strategy_arena | strategy | ready |  | solver_tournament, elo, pareto |
| strategy:hierarchical_merge | hierarchical_merge | strategy | ready |  | merge, causal_merge |
| strategy:competitive_arena | competitive_arena | strategy | ready |  | adversarial_review, evaluate |
| strategy:isolated_recovery | isolated_recovery | strategy | ready |  | last_good_snapshot, restore |
| strategy:retrieval_first | retrieval_first | strategy | ready |  | search_memory, similarity_rank |
| strategy:golden_path_replay | golden_path_replay | strategy | ready |  | cherry_pick_golden_path, replay |
| strategy:negative_knowledge | negative_knowledge | strategy | ready |  | search_failures, avoid_known_dead_ends |
| strategy:experience_cherry_pick | experience_cherry_pick | strategy | ready |  | cherry_pick_experience, preserve_provenance |
| strategy:cognitive_merge | cognitive_merge | strategy | ready |  | experience_packets, knowledge_graph, reviewed_apply |
| strategy:belief_truth_maintenance | belief_truth_maintenance | strategy | ready |  | belief_provenance, contradiction_check |
| strategy:memory_compilation | memory_compilation | strategy | ready |  | compile_memory, source_refs |
| strategy:stdp_plasticity | stdp_plasticity | strategy | ready |  | stdp_update, causal_weighting |
| strategy:memory_sleep_cycle | memory_sleep_cycle | strategy | ready |  | prune_and_scale, context_compaction |
| strategy:controlled_lamarckian_learning | controlled_lamarckian_learning | strategy | ready |  | infer_traits, replicate, promote_trait |
| strategy:evidence_based_breeding | evidence_based_breeding | strategy | ready |  | phenotype_evidence, breed, validate_child |
| strategy:plasmid_divergent_optimization | plasmid_divergent_optimization | strategy | ready |  | plasmid_divergent_fork, pareto_select, assimilate_plasmid |
| strategy:zero_trust | zero_trust | strategy | ready |  | sandbox, permissions, taint_tracking |
| strategy:tool_output_validation | tool_output_validation | strategy | ready |  | execution_receipt, artifact_hash, belief_gate |
| strategy:circuit_breaker | circuit_breaker | strategy | ready |  | failure_window, open, half_open |
| strategy:apoptosis | apoptosis | strategy | ready |  | checkpoint, terminate, autopsy |
| strategy:cryptobiosis | cryptobiosis | strategy | ready |  | freeze_spore, persist, rehydrate |
| strategy:checkpoint_regeneration | checkpoint_regeneration | strategy | ready |  | last_good_snapshot, restore, alternate_genome |
| strategy:axolotl_regeneration | axolotl_regeneration | strategy | ready |  | assess_regeneration, plan_regeneration, prepare_cognitive_learning, execute_regeneration, validate_equivalence, promote_cognitive_candidate |
| strategy:active_redundancy | active_redundancy | strategy | ready |  | hot_spare, health_switch |
| strategy:dlq_autopsy | dlq_autopsy | strategy | ready |  | dead_letter_queue, forensic_autopsy |
| strategy:cyber_immunity | cyber_immunity | strategy | ready |  | negative_selection, quarantine, threat_memory |
| strategy:autotomy_honeypot | autotomy_honeypot | strategy | ready |  | decoy_branch, observe, destroy_decoy |
| strategy:entropy_sentinel | entropy_sentinel | strategy | ready |  | shannon_entropy, drift_threshold |
| strategy:communication_loop_detection | communication_loop_detection | strategy | ready |  | message_graph, cycle_detection, artifact_gate |
| strategy:execution_guardrails | execution_guardrails | strategy | ready |  | iteration_limit, token_limit, time_limit, uncertainty_limit |
| strategy:active_abstention_human_approval | active_abstention_human_approval | strategy | ready |  | uncertainty_gate, approval_request |
| strategy:autophagy_cleanup | autophagy_cleanup | strategy | ready |  | dag_mark_sweep, worktree_cleanup, cas_gc |
| strategy:echolocation_probe | echolocation_probe | strategy | ready |  | probe_system, observe_response, infer_hidden_structure, adapt_next_action |
| strategy:scent_trace | scent_trace | strategy | ready |  | follow_trace_gradient, reinforce_causal_trail, falsify_false_trail |
| strategy:foveal_scan | foveal_scan | strategy | ready |  | peripheral_watch, focus_region, verify_focus |
| strategy:vibration_sense | vibration_sense | strategy | ready |  | detect_weak_signal, amplify_anomaly, confirm_signal |
| strategy:landmark_navigation | landmark_navigation | strategy | ready |  | build_landmark_map, navigate_by_landmark, return_to_safe_point |
| strategy:homing_return | homing_return | strategy | ready |  | safe_checkpoint, return_to_safe_point, validate_return |
| strategy:stigmergic_mark | stigmergic_mark | strategy | ready |  | deposit_trace, reinforce_trace, evaporate_trace |
| strategy:distributed_limb_probe | distributed_limb_probe | strategy | ready |  | assign_local_probe, collect_limb_signal, arbitrate_limb_feedback |
| strategy:waggle_recruitment | waggle_recruitment | strategy | ready |  | publish_waggle_signal, validate_recruitment, allocate_quorum_budget |
| strategy:immune_challenge | immune_challenge | strategy | ready |  | adversarial_challenge, permission_challenge, promotion_quarantine |
| strategy:feign_inert_state | feign_inert_state | strategy | ready |  | reduce_attack_surface, observe_threat_persistence, restore_visibility |
| strategy:energy_foraging | energy_foraging | strategy | ready |  | estimate_patch_yield, compare_metabolic_cost, select_next_patch |
| capability:STRATEGY_PORTFOLIO | STRATEGY_PORTFOLIO | capability | ready | genos_change_strategy |  |
| capability:STRATEGY_ADAPTATION | STRATEGY_ADAPTATION | capability | ready | genos_change_strategy |  |
| capability:ARENA_COMPETITION | ARENA_COMPETITION | capability | ready | genos_adversarial_review, genos_evaluate_trajectories |  |
| capability:PROMOTION_GATE | PROMOTION_GATE | capability | ready | genos_record_decision, genos_evaluate_trajectories |  |
| capability:TOKEN_ECONOMY | TOKEN_ECONOMY | capability | ready | genos_report_progress, genos_execute_primitive |  |
| capability:EVIDENCE_BARRIER | EVIDENCE_BARRIER | capability | ready | genos_hypothesis_evidence, genos_evaluate_trajectories |  |
| capability:EPISTEMICS_BRIER | EPISTEMICS_BRIER | capability | ready | genos_evaluate_trajectories |  |
| capability:HALLUCINATION_MONITORING | HALLUCINATION_MONITORING | capability | ready | genos_adversarial_review |  |
| capability:OUTPUT_GOVERNOR | OUTPUT_GOVERNOR | capability | ready | genos_guardrails_verify |  |
| capability:PROVENANCE | PROVENANCE | capability | ready | genos_record_decision |  |
| capability:GRAPH_MEMORY | GRAPH_MEMORY | capability | ready | genos_compile_memory, genos_search_failures |  |
| capability:VECTOR_MEMORY | VECTOR_MEMORY | capability | ready | genos_compile_memory |  |
| capability:EPISODIC_MEMORY | EPISODIC_MEMORY | capability | ready | genos_record_experience, genos_cherry_pick_experience |  |
| capability:SYNAPTIC_PLASTICITY | SYNAPTIC_PLASTICITY | capability | ready | genos_record_experience |  |
| capability:SIGNALING_BUS | SIGNALING_BUS | capability | ready | genos_worker_publish, genos_worker_inbox, genos_topology_session |  |
| capability:LIGAND_RECEPTOR | LIGAND_RECEPTOR | capability | ready | genos_worker_publish, genos_worker_inbox, genos_topology_session |  |
| capability:STIGMERGY | STIGMERGY | capability | ready | genos_worker_publish, genos_topology_session, genos_execute_primitive |  |
| capability:SWARM_METRICS | SWARM_METRICS | capability | ready |  |  |
| capability:QUORUM | QUORUM | capability | ready | genos_evaluate_trajectories, genos_execute_primitive |  |
| capability:GENOME_EPIGENETICS | GENOME_EPIGENETICS | capability | ready | genos_repository_genome |  |
| capability:EVOLUTION_REPRODUCTION | EVOLUTION_REPRODUCTION | capability | ready | genos_resilience_hypermutation |  |
| capability:IMMUNE_SYSTEM | IMMUNE_SYSTEM | capability | ready | genos_security_coevolution, genos_parasitic_pressure, genos_execute_primitive |  |
| capability:CONSCIENCE_HOMEOSTASIS | CONSCIENCE_HOMEOSTASIS | capability | ready |  |  |
| capability:RESILIENCE_RECOVERY | RESILIENCE_RECOVERY | capability | ready | genos_resilience_hypermutation |  |
| capability:CHAOS_ENGINEERING | CHAOS_ENGINEERING | capability | ready |  |  |
| capability:CRDT_SHARED_STATE | CRDT_SHARED_STATE | capability | ready | genos_worker_publish, genos_worker_inbox, genos_topology_session |  |
| capability:VFS_SANDBOX | VFS_SANDBOX | capability | ready | genos_run |  |
| capability:CAPSULES_SNAPSHOTS | CAPSULES_SNAPSHOTS | capability | ready | genos_snapshot |  |
| capability:MODEL_ROUTING | MODEL_ROUTING | capability | ready |  |  |
| capability:LOCAL_INFERENCE | LOCAL_INFERENCE | capability | ready |  |  |
| capability:INFERENCE_GATEWAY | INFERENCE_GATEWAY | capability | ready |  |  |
| capability:OBSERVABILITY | OBSERVABILITY | capability | ready | genos_report_progress, genos_organization_state |  |
| capability:GOVERNANCE_APPROVAL | GOVERNANCE_APPROVAL | capability | ready | genos_record_decision |  |
| capability:COMPLIANCE | COMPLIANCE | capability | ready |  |  |
| capability:WEB_FORAGING | WEB_FORAGING | capability | ready | genos_browser_act, genos_optimal_foraging |  |
| capability:FOVEAL_PERCEPTION | FOVEAL_PERCEPTION | capability | ready | genos_foveal_crop |  |
| capability:COMPUTER_USE | COMPUTER_USE | capability | ready | genos_computer_use |  |
| capability:PROCEDURAL_MEMORY | PROCEDURAL_MEMORY | capability | ready | genos_record_experience, genos_cherry_pick_experience |  |
| capability:PROCEDURAL_GUIDANCE | PROCEDURAL_GUIDANCE | capability | ready | genos_execute_strategy_pipeline |  |
| capability:PROCEDURAL_EVOLUTION | PROCEDURAL_EVOLUTION | capability | ready | genos_resilience_hypermutation, genos_repository_genome |  |
| capability:PROCEDURAL_CAUSAL_VALIDATION | PROCEDURAL_CAUSAL_VALIDATION | capability | ready | genos_causal_replay_experiment, genos_workspace_experiment |  |
| capability:CAUSAL_STATE | CAUSAL_STATE | capability | ready | genos_causal_replay_experiment, genos_topology_session |  |
| capability:SEMANTIC_CONFLICTS | SEMANTIC_CONFLICTS | capability | ready | genos_adversarial_review, genos_topology_session |  |
| capability:INVARIANT_GATES | INVARIANT_GATES | capability | ready | genos_guardrails_verify, genos_topology_session |  |
| capability:SELECTIVE_SYNC | SELECTIVE_SYNC | capability | ready | genos_topology_session |  |
| capability:TRANSACTIONAL_SHARED_STATE | TRANSACTIONAL_SHARED_STATE | capability | ready | genos_topology_session |  |
| capability:WORKING_MEMORY | WORKING_MEMORY | capability | ready | genos_working_memory |  |
| capability:ANCESTRAL_MEMORY | ANCESTRAL_MEMORY | capability | ready | genos_ancestral_memory |  |
| capability:RISK_INHERITANCE | RISK_INHERITANCE | capability | ready | genos_risk_inheritance |  |
| capability:COLLECTIVE_PLASTICITY | COLLECTIVE_PLASTICITY | capability | ready | genos_collective_plasticity |  |
| capability:TEACHING_WORKER | TEACHING_WORKER | capability | ready | genos_teaching_worker |  |
| tool:genos_search_failures | genos_search_failures | tool | ready | genos_search_failures |  |
| tool:genos_diagnose | genos_diagnose | tool | ready | genos_diagnose |  |
| tool:genos_hypothesis_evidence | genos_hypothesis_evidence | tool | ready | genos_hypothesis_evidence |  |
| tool:genos_snapshot | genos_snapshot | tool | ready | genos_snapshot |  |
| tool:genos_fork | genos_fork | tool | ready | genos_fork |  |
| tool:genos_create | genos_create | tool | ready | genos_create |  |
| tool:genos_solve | genos_solve | tool | ready | genos_solve |  |
| tool:genos_diff | genos_diff | tool | ready | genos_diff |  |
| tool:genos_evaluate_trajectories | genos_evaluate_trajectories | tool | ready | genos_evaluate_trajectories |  |
| tool:genos_merge | genos_merge | tool | ready | genos_merge |  |
| tool:genos_record_experience | genos_record_experience | tool | ready | genos_record_experience |  |
| tool:genos_record_decision | genos_record_decision | tool | ready | genos_record_decision |  |
| tool:genos_replay | genos_replay | tool | ready | genos_replay |  |
| tool:genos_adversarial_review | genos_adversarial_review | tool | ready | genos_adversarial_review |  |
| tool:genos_compile_memory | genos_compile_memory | tool | ready | genos_compile_memory |  |
| tool:genos_resilience_hypermutation | genos_resilience_hypermutation | tool | ready | genos_resilience_hypermutation |  |
| tool:genos_security_coevolution | genos_security_coevolution | tool | ready | genos_security_coevolution |  |
| tool:genos_delegate_worker | genos_delegate_worker | tool | ready | genos_delegate_worker |  |
| tool:genos_a_team_preview | genos_a_team_preview | tool | ready | genos_a_team_preview |  |
| tool:genos_trinity_launch | genos_trinity_launch | tool | ready | genos_trinity_launch |  |
| tool:genos_change_strategy | genos_change_strategy | tool | ready | genos_change_strategy |  |
| tool:genos_change_organization | genos_change_organization | tool | ready | genos_change_organization |  |
| tool:genos_organization_state | genos_organization_state | tool | ready | genos_organization_state |  |
| tool:genos_worker_status | genos_worker_status | tool | ready | genos_worker_status |  |
| tool:genos_worker_publish | genos_worker_publish | tool | ready | genos_worker_publish |  |
| tool:genos_worker_inbox | genos_worker_inbox | tool | ready | genos_worker_inbox |  |
| tool:genos_philosophy | genos_philosophy | tool | ready | genos_philosophy |  |
| tool:genos_execute_primitive | genos_execute_primitive | tool | ready | genos_execute_primitive |  |
| tool:genos_report_progress | genos_report_progress | tool | ready | genos_report_progress |  |
| tool:genos_inspect | genos_inspect | tool | ready | genos_inspect |  |
| tool:genos_lineage | genos_lineage | tool | ready | genos_lineage |  |
| tool:genos_bug_investigation | genos_bug_investigation | tool | ready | genos_bug_investigation |  |
| tool:genos_blame | genos_blame | tool | ready | genos_blame |  |
| tool:genos_cherry_pick_experience | genos_cherry_pick_experience | tool | ready | genos_cherry_pick_experience |  |
| tool:genos_future_ci | genos_future_ci | tool | ready | genos_future_ci |  |
| tool:genos_repository_genome | genos_repository_genome | tool | ready | genos_repository_genome |  |
| tool:genos_bisect_agent | genos_bisect_agent | tool | ready | genos_bisect_agent |  |
| tool:genos_analyze_trajectory | genos_analyze_trajectory | tool | ready | genos_analyze_trajectory |  |
| tool:genos_workspace_experiment | genos_workspace_experiment | tool | ready | genos_workspace_experiment |  |
| tool:genos_causal_replay_experiment | genos_causal_replay_experiment | tool | ready | genos_causal_replay_experiment |  |
| tool:genos_incident_experiment | genos_incident_experiment | tool | ready | genos_incident_experiment |  |
| tool:genos_scientific_experiment | genos_scientific_experiment | tool | ready | genos_scientific_experiment |  |
| tool:genos_browser_act | genos_browser_act | tool | ready | genos_browser_act |  |
| tool:genos_foveal_crop | genos_foveal_crop | tool | ready | genos_foveal_crop |  |
| tool:genos_optimal_foraging | genos_optimal_foraging | tool | ready | genos_optimal_foraging |  |
| tool:genos_computer_use | genos_computer_use | tool | ready | genos_computer_use |  |
| tool:genos_guardrails_verify | genos_guardrails_verify | tool | ready | genos_guardrails_verify |  |
| tool:genos_topology_session | genos_topology_session | tool | ready | genos_topology_session |  |
| tool:genos_execute_strategy_pipeline | genos_execute_strategy_pipeline | tool | ready | genos_execute_strategy_pipeline |  |
| tool:genos_parasitic_pressure | genos_parasitic_pressure | tool | ready | genos_parasitic_pressure |  |
| tool:genos_run | genos_run | tool | ready | genos_run |  |
| tool:genos_working_memory | genos_working_memory | tool | ready | genos_working_memory |  |
| tool:genos_ancestral_memory | genos_ancestral_memory | tool | ready | genos_ancestral_memory |  |
| tool:genos_risk_inheritance | genos_risk_inheritance | tool | ready | genos_risk_inheritance |  |
| tool:genos_collective_plasticity | genos_collective_plasticity | tool | ready | genos_collective_plasticity |  |
| tool:genos_teaching_worker | genos_teaching_worker | tool | ready | genos_teaching_worker |  |
| primitive:snapshot | snapshot | procedural | ready |  | snapshot |
| primitive:checkpoint | checkpoint | procedural | ready |  | checkpoint |
| primitive:production_snapshot | production_snapshot | procedural | ready |  | production_snapshot |
| primitive:last_good_snapshot | last_good_snapshot | procedural | ready |  | last_good_snapshot |
| primitive:snapshot_test | snapshot_test | procedural | ready |  | snapshot_test |
| primitive:cryptobiosis_freeze | cryptobiosis_freeze | procedural | ready |  | cryptobiosis_freeze |
| primitive:freeze_spore | freeze_spore | procedural | ready |  | freeze_spore |
| primitive:cryptobiosis_thaw | cryptobiosis_thaw | procedural | ready |  | cryptobiosis_thaw |
| primitive:rehydrate | rehydrate | procedural | ready |  | rehydrate |
| primitive:cryptobiosis | cryptobiosis | procedural | ready |  | cryptobiosis |
| primitive:persist | persist | procedural | ready |  | persist |
| primitive:vitrify | vitrify | procedural | ready |  | vitrify |
| primitive:fork | fork | procedural | ready |  | fork |
| primitive:recursive_fork | recursive_fork | procedural | ready |  | recursive_fork |
| primitive:slm_route | slm_route | procedural | ready |  | slm_route |
| primitive:provider_route | provider_route | procedural | ready |  | provider_route |
| primitive:provider_fallback | provider_fallback | procedural | ready |  | provider_fallback |
| primitive:fallback_chain | fallback_chain | procedural | ready |  | fallback_chain |
| primitive:degraded_mode | degraded_mode | procedural | ready |  | degraded_mode |
| primitive:independent_reports | independent_reports | procedural | ready |  | independent_reports |
| primitive:neutral_observer | neutral_observer | procedural | ready |  | neutral_observer |
| primitive:synthesis | synthesis | procedural | ready |  | synthesis |
| primitive:security_coevolution | security_coevolution | procedural | ready |  | security_coevolution |
| primitive:plan | plan | procedural | ready |  | plan |
| primitive:role_forks | role_forks | procedural | ready |  | role_forks |
| primitive:common_probes | common_probes | procedural | ready |  | common_probes |
| primitive:probe | probe | procedural | ready |  | probe |
| primitive:evidence | evidence | procedural | ready |  | evidence |
| primitive:conditional_mutation | conditional_mutation | procedural | ready |  | conditional_mutation |
| primitive:belief_update | belief_update | procedural | ready |  | belief_update |
| primitive:expected_information_gain | expected_information_gain | procedural | ready |  | expected_information_gain |
| primitive:next_probe | next_probe | procedural | ready |  | next_probe |
| primitive:analyze_trajectory | analyze_trajectory | procedural | ready |  | analyze_trajectory |
| primitive:rank_states | rank_states | procedural | ready |  | rank_states |
| primitive:preserve_losers | preserve_losers | procedural | ready |  | preserve_losers |
| primitive:variance_analysis | variance_analysis | procedural | ready |  | variance_analysis |
| primitive:temperature_schedule | temperature_schedule | procedural | ready |  | temperature_schedule |
| primitive:resource_shift | resource_shift | procedural | ready |  | resource_shift |
| primitive:separation | separation | procedural | ready |  | separation |
| primitive:alignment | alignment | procedural | ready |  | alignment |
| primitive:cohesion | cohesion | procedural | ready |  | cohesion |
| primitive:weighted_barycenter | weighted_barycenter | procedural | ready |  | weighted_barycenter |
| primitive:path_conductivity | path_conductivity | procedural | ready |  | path_conductivity |
| primitive:role_gradient | role_gradient | procedural | ready |  | role_gradient |
| primitive:energy_observe | energy_observe | procedural | ready |  | energy_observe |
| primitive:elo | elo | procedural | ready |  | elo |
| primitive:uncertainty_gate | uncertainty_gate | procedural | ready |  | uncertainty_gate |
| primitive:active_refusal | active_refusal | procedural | ready |  | active_refusal |
| primitive:approval_request | approval_request | procedural | ready |  | approval_request |
| primitive:drift_threshold | drift_threshold | procedural | ready |  | drift_threshold |
| primitive:dead_letter_queue | dead_letter_queue | procedural | ready |  | dead_letter_queue |
| primitive:alpha_beta_delta | alpha_beta_delta | procedural | ready |  | alpha_beta_delta |
| primitive:position_update | position_update | procedural | ready |  | position_update |
| primitive:capability_route | capability_route | procedural | ready |  | capability_route |
| primitive:knowledge_transfer | knowledge_transfer | procedural | ready |  | knowledge_transfer |
| primitive:dynamic_assignment | dynamic_assignment | procedural | ready |  | dynamic_assignment |
| primitive:local_buffer | local_buffer | procedural | ready |  | local_buffer |
| primitive:critical_or_success_flush | critical_or_success_flush | procedural | ready |  | critical_or_success_flush |
| primitive:solver_tournament | solver_tournament | procedural | ready |  | solver_tournament |
| primitive:frontier_escalation | frontier_escalation | procedural | ready |  | frontier_escalation |
| primitive:impact_graph | impact_graph | procedural | ready |  | impact_graph |
| primitive:invalidate_assumption | invalidate_assumption | procedural | ready |  | invalidate_assumption |
| primitive:paired_evaluation | paired_evaluation | procedural | ready |  | paired_evaluation |
| primitive:heredity_experiment | heredity_experiment | procedural | ready |  | heredity_experiment |
| primitive:branch_evolution | branch_evolution | procedural | ready |  | branch_evolution |
| primitive:adversarial_review | adversarial_review | procedural | ready |  | adversarial_review |
| primitive:blind_critics | blind_critics | procedural | ready |  | blind_critics |
| primitive:phenotype_evidence | phenotype_evidence | procedural | ready |  | phenotype_evidence |
| primitive:validate_child | validate_child | procedural | ready |  | validate_child |
| primitive:alternate_genome | alternate_genome | procedural | ready |  | alternate_genome |
| primitive:hot_spare | hot_spare | procedural | ready |  | hot_spare |
| primitive:health_switch | health_switch | procedural | ready |  | health_switch |
| primitive:decoy_branch | decoy_branch | procedural | ready |  | decoy_branch |
| primitive:observe | observe | procedural | ready |  | observe |
| primitive:destroy_decoy | destroy_decoy | procedural | ready |  | destroy_decoy |
| primitive:bisect_agent | bisect_agent | procedural | ready |  | bisect_agent |
| primitive:entropy_check | entropy_check | procedural | ready |  | entropy_check |
| primitive:shannon_entropy | shannon_entropy | procedural | ready |  | shannon_entropy |
| primitive:evaluate | evaluate | procedural | ready |  | evaluate |
| primitive:minimum_evaluation | minimum_evaluation | procedural | ready |  | minimum_evaluation |
| primitive:verify | verify | procedural | ready |  | verify |
| primitive:tests | tests | procedural | ready |  | tests |
| primitive:independent_verify | independent_verify | procedural | ready |  | independent_verify |
| primitive:vfs_dry_run | vfs_dry_run | procedural | ready |  | vfs_dry_run |
| primitive:blast_radius | blast_radius | procedural | ready |  | blast_radius |
| primitive:safe_revert | safe_revert | procedural | ready |  | safe_revert |
| primitive:restore | restore | procedural | ready |  | restore |
| primitive:run | run | procedural | ready |  | run |
| primitive:worktree_cleanup | worktree_cleanup | procedural | ready |  | worktree_cleanup |
| primitive:cas_gc | cas_gc | procedural | ready |  | cas_gc |
| primitive:dag_mark_sweep | dag_mark_sweep | procedural | ready |  | dag_mark_sweep |
| primitive:record_experience | record_experience | procedural | ready |  | record_experience |
| primitive:recordExperience | recordExperience | procedural | ready |  | recordExperience |
| primitive:compile_memory | compile_memory | procedural | ready |  | compile_memory |
| primitive:compileMemory | compileMemory | procedural | ready |  | compileMemory |
| primitive:source_refs | source_refs | procedural | ready |  | source_refs |
| primitive:cherry_pick_golden_path | cherry_pick_golden_path | procedural | ready |  | cherry_pick_golden_path |
| primitive:cherry_pick_experience | cherry_pick_experience | procedural | ready |  | cherry_pick_experience |
| primitive:search_memory | search_memory | procedural | ready |  | search_memory |
| primitive:similarity_rank | similarity_rank | procedural | ready |  | similarity_rank |
| primitive:search_failures | search_failures | procedural | ready |  | search_failures |
| primitive:searchFailures | searchFailures | procedural | ready |  | searchFailures |
| primitive:avoid_known_dead_ends | avoid_known_dead_ends | procedural | ready |  | avoid_known_dead_ends |
| primitive:avoidKnownDeadEnds | avoidKnownDeadEnds | procedural | ready |  | avoidKnownDeadEnds |
| primitive:stdp_update | stdp_update | procedural | ready |  | stdp_update |
| primitive:synaptic_stdp_update | synaptic_stdp_update | procedural | ready |  | synaptic_stdp_update |
| primitive:stdp | stdp | procedural | ready |  | stdp |
| primitive:causal_weighting | causal_weighting | procedural | ready |  | causal_weighting |
| primitive:experience_packets | experience_packets | procedural | ready |  | experience_packets |
| primitive:knowledge_graph | knowledge_graph | procedural | ready |  | knowledge_graph |
| primitive:reviewed_apply | reviewed_apply | procedural | ready |  | reviewed_apply |
| primitive:mutate | mutate | procedural | ready |  | mutate |
| primitive:hypermutation | hypermutation | procedural | ready |  | hypermutation |
| primitive:minimal_mutation | minimal_mutation | procedural | ready |  | minimal_mutation |
| primitive:single_mutation | single_mutation | procedural | ready |  | single_mutation |
| primitive:stagnation_check | stagnation_check | procedural | ready |  | stagnation_check |
| primitive:breed | breed | procedural | ready |  | breed |
| primitive:select | select | procedural | ready |  | select |
| primitive:select_winner | select_winner | procedural | ready |  | select_winner |
| primitive:affinity_selection | affinity_selection | procedural | ready |  | affinity_selection |
| primitive:pareto_select | pareto_select | procedural | ready |  | pareto_select |
| primitive:pareto_frontier | pareto_frontier | procedural | ready |  | pareto_frontier |
| primitive:pareto | pareto | procedural | ready |  | pareto |
| primitive:multi_objective_evaluation | multi_objective_evaluation | procedural | ready |  | multi_objective_evaluation |
| primitive:evaluate_trajectories | evaluate_trajectories | procedural | ready |  | evaluate_trajectories |
| primitive:utopia_distance | utopia_distance | procedural | ready |  | utopia_distance |
| primitive:speciation | speciation | procedural | ready |  | speciation |
| primitive:niche_preservation | niche_preservation | procedural | ready |  | niche_preservation |
| primitive:plasmid_divergent_fork | plasmid_divergent_fork | procedural | ready |  | plasmid_divergent_fork |
| primitive:plasmid_divergence | plasmid_divergence | procedural | ready |  | plasmid_divergence |
| primitive:plasmid_optimization | plasmid_optimization | procedural | ready |  | plasmid_optimization |
| primitive:assimilate_plasmid | assimilate_plasmid | procedural | ready |  | assimilate_plasmid |
| primitive:open | open | procedural | ready |  | open |
| primitive:circuit_breaker | circuit_breaker | procedural | ready |  | circuit_breaker |
| primitive:failure_window | failure_window | procedural | ready |  | failure_window |
| primitive:half_open | half_open | procedural | ready |  | half_open |
| primitive:terminate | terminate | procedural | ready |  | terminate |
| primitive:apoptosis | apoptosis | procedural | ready |  | apoptosis |
| primitive:autopsy | autopsy | procedural | ready |  | autopsy |
| primitive:forensic_autopsy | forensic_autopsy | procedural | ready |  | forensic_autopsy |
| primitive:fossilize | fossilize | procedural | ready |  | fossilize |
| primitive:fossil_record | fossil_record | procedural | ready |  | fossil_record |
| primitive:bury_fossil | bury_fossil | procedural | ready |  | bury_fossil |
| primitive:fossil_list | fossil_list | procedural | ready |  | fossil_list |
| primitive:fossil_strata | fossil_strata | procedural | ready |  | fossil_strata |
| primitive:fossil_excavate | fossil_excavate | procedural | ready |  | fossil_excavate |
| primitive:fossil_decode | fossil_decode | procedural | ready |  | fossil_decode |
| primitive:quarantine | quarantine | procedural | ready |  | quarantine |
| primitive:negative_selection | negative_selection | procedural | ready |  | negative_selection |
| primitive:threat_memory | threat_memory | procedural | ready |  | threat_memory |
| primitive:sandbox | sandbox | procedural | ready |  | sandbox |
| primitive:isolated_run | isolated_run | procedural | ready |  | isolated_run |
| primitive:permission_check | permission_check | procedural | ready |  | permission_check |
| primitive:permissions | permissions | procedural | ready |  | permissions |
| primitive:taint_tracking | taint_tracking | procedural | ready |  | taint_tracking |
| primitive:execution_receipt | execution_receipt | procedural | ready |  | execution_receipt |
| primitive:artifact_hash | artifact_hash | procedural | ready |  | artifact_hash |
| primitive:artifact_gate | artifact_gate | procedural | ready |  | artifact_gate |
| primitive:message_graph | message_graph | procedural | ready |  | message_graph |
| primitive:cycle_detection | cycle_detection | procedural | ready |  | cycle_detection |
| primitive:diagnose | diagnose | procedural | ready |  | diagnose |
| primitive:hypothesis_evidence | hypothesis_evidence | procedural | ready |  | hypothesis_evidence |
| primitive:belief_provenance | belief_provenance | procedural | ready |  | belief_provenance |
| primitive:beliefProvenance | beliefProvenance | procedural | ready |  | beliefProvenance |
| primitive:contradiction_check | contradiction_check | procedural | ready |  | contradiction_check |
| primitive:contradictionCheck | contradictionCheck | procedural | ready |  | contradictionCheck |
| primitive:belief_gate | belief_gate | procedural | ready |  | belief_gate |
| primitive:beliefGate | beliefGate | procedural | ready |  | beliefGate |
| primitive:conscience_evaluate | conscience_evaluate | procedural | ready |  | conscience_evaluate |
| primitive:dissonance_check | dissonance_check | procedural | ready |  | dissonance_check |
| primitive:conscience_eureka | conscience_eureka | procedural | ready |  | conscience_eureka |
| primitive:trigger_eureka | trigger_eureka | procedural | ready |  | trigger_eureka |
| primitive:pheromone_deposit | pheromone_deposit | procedural | ready |  | pheromone_deposit |
| primitive:trail_selection | trail_selection | procedural | ready |  | trail_selection |
| primitive:evaporation | evaporation | procedural | ready |  | evaporation |
| primitive:brier_scores | brier_scores | procedural | ready |  | brier_scores |
| primitive:quorum | quorum | procedural | ready |  | quorum |
| primitive:weighted_quorum | weighted_quorum | procedural | ready |  | weighted_quorum |
| primitive:causal_replay_intervention | causal_replay_intervention | procedural | ready |  | causal_replay_intervention |
| primitive:intervene | intervene | procedural | ready |  | intervene |
| primitive:causal_replay | causal_replay | procedural | ready |  | causal_replay |
| primitive:replay | replay | procedural | ready |  | replay |
| primitive:golden_path_replay | golden_path_replay | procedural | ready |  | golden_path_replay |
| primitive:counterfactual_replay | counterfactual_replay | procedural | ready |  | counterfactual_replay |
| primitive:mutated_universes | mutated_universes | procedural | ready |  | mutated_universes |
| primitive:alternative_future | alternative_future | procedural | ready |  | alternative_future |
| primitive:causal_rebase | causal_rebase | procedural | ready |  | causal_rebase |
| primitive:inject_change | inject_change | procedural | ready |  | inject_change |
| primitive:merge | merge | procedural | ready |  | merge |
| primitive:causal_merge | causal_merge | procedural | ready |  | causal_merge |
| primitive:dependency_matrix | dependency_matrix | procedural | ready |  | dependency_matrix |
| primitive:lineage | lineage | procedural | ready |  | lineage |
| primitive:provenance | provenance | procedural | ready |  | provenance |
| primitive:audit | audit | procedural | ready |  | audit |
| primitive:preserve_provenance | preserve_provenance | procedural | ready |  | preserve_provenance |
| primitive:preserveProvenance | preserveProvenance | procedural | ready |  | preserveProvenance |
| primitive:blame | blame | procedural | ready |  | blame |
| primitive:state_fold | state_fold | procedural | ready |  | state_fold |
| primitive:causal_diff | causal_diff | procedural | ready |  | causal_diff |
| primitive:diff | diff | procedural | ready |  | diff |
| primitive:replay_dependencies | replay_dependencies | procedural | ready |  | replay_dependencies |
| primitive:signature_match | signature_match | procedural | ready |  | signature_match |
| primitive:recursive_refinement | recursive_refinement | procedural | ready |  | recursive_refinement |
| primitive:future_worlds | future_worlds | procedural | ready |  | future_worlds |
| primitive:paired_execution | paired_execution | procedural | ready |  | paired_execution |
| primitive:similarity | similarity | procedural | ready |  | similarity |
| primitive:equivalence_verdict | equivalence_verdict | procedural | ready |  | equivalence_verdict |
| primitive:mcts_select | mcts_select | procedural | ready |  | mcts_select |
| primitive:beam_search | beam_search | procedural | ready |  | beam_search |
| primitive:budget_allocation | budget_allocation | procedural | ready |  | budget_allocation |
| primitive:expand | expand | procedural | ready |  | expand |
| primitive:schizogony | schizogony | procedural | ready |  | schizogony |
| primitive:schizogony_burst | schizogony_burst | procedural | ready |  | schizogony_burst |
| primitive:schizont_burst | schizont_burst | procedural | ready |  | schizont_burst |
| primitive:speculative_fanout | speculative_fanout | procedural | ready |  | speculative_fanout |
| primitive:prune | prune | procedural | ready |  | prune |
| primitive:retain_top_k | retain_top_k | procedural | ready |  | retain_top_k |
| primitive:prune_and_scale | prune_and_scale | procedural | ready |  | prune_and_scale |
| primitive:route_pruning | route_pruning | procedural | ready |  | route_pruning |
| primitive:reallocate | reallocate | procedural | ready |  | reallocate |
| primitive:resource_equalize | resource_equalize | procedural | ready |  | resource_equalize |
| primitive:token_limit | token_limit | procedural | ready |  | token_limit |
| primitive:time_limit | time_limit | procedural | ready |  | time_limit |
| primitive:iteration_limit | iteration_limit | procedural | ready |  | iteration_limit |
| primitive:uncertainty_limit | uncertainty_limit | procedural | ready |  | uncertainty_limit |
| primitive:prm_evaluate | prm_evaluate | procedural | ready |  | prm_evaluate |
| primitive:score_partial_repro | score_partial_repro | procedural | ready |  | score_partial_repro |
| primitive:backpropagate | backpropagate | procedural | ready |  | backpropagate |
| primitive:back_propagate | back_propagate | procedural | ready |  | back_propagate |
| primitive:capture | capture | procedural | ready |  | capture |
| primitive:screen_capture | screen_capture | procedural | ready |  | screen_capture |
| primitive:run_plan | run_plan | procedural | ready |  | run_plan |
| primitive:desktop_mission | desktop_mission | procedural | ready |  | desktop_mission |
| primitive:browser_navigate | browser_navigate | procedural | ready |  | browser_navigate |
| primitive:browser_act | browser_act | procedural | ready |  | browser_act |
| primitive:browser_snapshot | browser_snapshot | procedural | ready |  | browser_snapshot |
| primitive:foveal_inspect | foveal_inspect | procedural | ready |  | foveal_inspect |
| primitive:foveal_crop | foveal_crop | procedural | ready |  | foveal_crop |
| primitive:foraging_evaluate | foraging_evaluate | procedural | ready |  | foraging_evaluate |
| primitive:foraging_step | foraging_step | procedural | ready |  | foraging_step |
| primitive:stigmergy_handoff | stigmergy_handoff | procedural | ready |  | stigmergy_handoff |
| primitive:assess_regeneration | assess_regeneration | procedural | ready |  | assess_regeneration |
| primitive:plan_regeneration | plan_regeneration | procedural | ready |  | plan_regeneration |
| primitive:prepare_cognitive_learning | prepare_cognitive_learning | procedural | ready |  | prepare_cognitive_learning |
| primitive:execute_regeneration | execute_regeneration | procedural | ready |  | execute_regeneration |
| primitive:validate_equivalence | validate_equivalence | procedural | ready |  | validate_equivalence |
| primitive:promote_cognitive_candidate | promote_cognitive_candidate | procedural | ready |  | promote_cognitive_candidate |
| primitive:inspect_regeneration | inspect_regeneration | procedural | ready |  | inspect_regeneration |
| primitive:rollback_regeneration | rollback_regeneration | procedural | ready |  | rollback_regeneration |
| primitive:request_metamorphosis | request_metamorphosis | procedural | ready |  | request_metamorphosis |
| primitive:observe_axolotl | observe_axolotl | procedural | ready |  | observe_axolotl |
| primitive:axolotl_cost_report | axolotl_cost_report | procedural | ready |  | axolotl_cost_report |
| primitive:axolotl_route | axolotl_route | procedural | ready |  | axolotl_route |
| primitive:axolotl_inbox | axolotl_inbox | procedural | ready |  | axolotl_inbox |
| primitive:axolotl_recall | axolotl_recall | procedural | ready |  | axolotl_recall |
| primitive:infer_traits | infer_traits | procedural | ready |  | infer_traits |
| primitive:replicate | replicate | procedural | ready |  | replicate |
| primitive:promote_trait | promote_trait | procedural | ready |  | promote_trait |
| primitive:context_compaction | context_compaction | procedural | ready |  | context_compaction |
| primitive:kg_record_relation | kg_record_relation | procedural | ready |  | kg_record_relation |
| primitive:kg_outgoing_relations | kg_outgoing_relations | procedural | ready |  | kg_outgoing_relations |
| primitive:kg_incoming_relations | kg_incoming_relations | procedural | ready |  | kg_incoming_relations |
| primitive:kg_recommend_strategy | kg_recommend_strategy | procedural | ready |  | kg_recommend_strategy |
| primitive:kg_search_traits | kg_search_traits | procedural | ready |  | kg_search_traits |
| primitive:structural_consolidation | structural_consolidation | procedural | ready |  | structural_consolidation |
| primitive:synaptic_graph_summary | synaptic_graph_summary | procedural | ready |  | synaptic_graph_summary |
| primitive:procedural_evolve | procedural_evolve | procedural | ready |  | procedural_evolve |
| primitive:organism_evolve | organism_evolve | procedural | ready |  | organism_evolve |
| primitive:procedural_load | procedural_load | procedural | ready |  | procedural_load |
| primitive:organism_load | organism_load | procedural | ready |  | organism_load |
| primitive:procedural_phylogeny | procedural_phylogeny | procedural | ready |  | procedural_phylogeny |
| primitive:organism_phylogeny | organism_phylogeny | procedural | ready |  | organism_phylogeny |
| primitive:procedural_seal | procedural_seal | procedural | ready |  | procedural_seal |
| primitive:organism_seal | organism_seal | procedural | ready |  | organism_seal |
| primitive:procedural_causal_check | procedural_causal_check | procedural | ready |  | procedural_causal_check |
| primitive:organism_causal_check | organism_causal_check | procedural | ready |  | organism_causal_check |
| primitive:procedural_replicated_causal_check | procedural_replicated_causal_check | procedural | ready |  | procedural_replicated_causal_check |
| primitive:procedural_causal_experiment_create | procedural_causal_experiment_create | procedural | ready |  | procedural_causal_experiment_create |
| primitive:procedural_causal_fork_create | procedural_causal_fork_create | procedural | ready |  | procedural_causal_fork_create |
| primitive:procedural_causal_replay | procedural_causal_replay | procedural | ready |  | procedural_causal_replay |
| primitive:procedural_causal_diff | procedural_causal_diff | procedural | ready |  | procedural_causal_diff |
| primitive:procedural_causal_analyze_snapshots | procedural_causal_analyze_snapshots | procedural | ready |  | procedural_causal_analyze_snapshots |
| primitive:procedural_causal_graph | procedural_causal_graph | procedural | ready |  | procedural_causal_graph |
| primitive:organism_replicated_causal_check | organism_replicated_causal_check | procedural | ready |  | organism_replicated_causal_check |
| primitive:activate_structural_plasticity | activate_structural_plasticity | procedural | ready |  | activate_structural_plasticity |
| primitive:probe_system | probe_system | procedural | ready |  | probe_system |
| primitive:observe_response | observe_response | procedural | ready |  | observe_response |
| primitive:infer_hidden_structure | infer_hidden_structure | procedural | ready |  | infer_hidden_structure |
| primitive:adapt_next_action | adapt_next_action | procedural | ready |  | adapt_next_action |
| primitive:follow_trace_gradient | follow_trace_gradient | procedural | ready |  | follow_trace_gradient |
| primitive:reinforce_causal_trail | reinforce_causal_trail | procedural | ready |  | reinforce_causal_trail |
| primitive:falsify_false_trail | falsify_false_trail | procedural | ready |  | falsify_false_trail |
| primitive:peripheral_watch | peripheral_watch | procedural | ready |  | peripheral_watch |
| primitive:focus_region | focus_region | procedural | ready |  | focus_region |
| primitive:verify_focus | verify_focus | procedural | ready |  | verify_focus |
| primitive:detect_weak_signal | detect_weak_signal | procedural | ready |  | detect_weak_signal |
| primitive:amplify_anomaly | amplify_anomaly | procedural | ready |  | amplify_anomaly |
| primitive:confirm_signal | confirm_signal | procedural | ready |  | confirm_signal |
| primitive:build_landmark_map | build_landmark_map | procedural | ready |  | build_landmark_map |
| primitive:navigate_by_landmark | navigate_by_landmark | procedural | ready |  | navigate_by_landmark |
| primitive:return_to_safe_point | return_to_safe_point | procedural | ready |  | return_to_safe_point |
| primitive:safe_checkpoint | safe_checkpoint | procedural | ready |  | safe_checkpoint |
| primitive:validate_return | validate_return | procedural | ready |  | validate_return |
| primitive:deposit_trace | deposit_trace | procedural | ready |  | deposit_trace |
| primitive:reinforce_trace | reinforce_trace | procedural | ready |  | reinforce_trace |
| primitive:evaporate_trace | evaporate_trace | procedural | ready |  | evaporate_trace |
| primitive:assign_local_probe | assign_local_probe | procedural | ready |  | assign_local_probe |
| primitive:collect_limb_signal | collect_limb_signal | procedural | ready |  | collect_limb_signal |
| primitive:arbitrate_limb_feedback | arbitrate_limb_feedback | procedural | ready |  | arbitrate_limb_feedback |
| primitive:publish_waggle_signal | publish_waggle_signal | procedural | ready |  | publish_waggle_signal |
| primitive:validate_recruitment | validate_recruitment | procedural | ready |  | validate_recruitment |
| primitive:allocate_quorum_budget | allocate_quorum_budget | procedural | ready |  | allocate_quorum_budget |
| primitive:adversarial_challenge | adversarial_challenge | procedural | ready |  | adversarial_challenge |
| primitive:permission_challenge | permission_challenge | procedural | ready |  | permission_challenge |
| primitive:promotion_quarantine | promotion_quarantine | procedural | ready |  | promotion_quarantine |
| primitive:reduce_attack_surface | reduce_attack_surface | procedural | ready |  | reduce_attack_surface |
| primitive:observe_threat_persistence | observe_threat_persistence | procedural | ready |  | observe_threat_persistence |
| primitive:restore_visibility | restore_visibility | procedural | ready |  | restore_visibility |
| primitive:estimate_patch_yield | estimate_patch_yield | procedural | ready |  | estimate_patch_yield |
| primitive:compare_metabolic_cost | compare_metabolic_cost | procedural | ready |  | compare_metabolic_cost |
| primitive:select_next_patch | select_next_patch | procedural | ready |  | select_next_patch |
| philosophy:evidence_first | evidence_first | philosophy | ready |  |  |
| philosophy:epistemic_humility | epistemic_humility | philosophy | ready |  |  |
| philosophy:falsification_principle | falsification_principle | philosophy | ready |  |  |
| philosophy:provenance_integrity | provenance_integrity | philosophy | ready |  |  |
| philosophy:reversibility_maximum | reversibility_maximum | philosophy | ready |  |  |
| signal:waggle_dance | waggle_dance | signal | ready |  |  |
| signal:pheromone_trail | pheromone_trail | signal | ready |  |  |
| signal:action_potential | action_potential | signal | ready |  |  |
| signal:ligand_binding | ligand_binding | signal | ready |  |  |
| signal:cytokine_storm | cytokine_storm | signal | ready |  |  |
| signal:quorum_sensing | quorum_sensing | signal | ready |  |  |
| stigmergy:trace_deposit | trace_deposit | stigmergy | ready |  | pheromone_deposit |
| stigmergy:trail_reinforcement | trail_reinforcement | stigmergy | ready |  | trail_selection |
| stigmergy:evaporation | evaporation | stigmergy | ready |  | evaporation |
| stigmergy:route_pruning | route_pruning | stigmergy | ready |  | route_pruning |
| sandbox:vfs_sandbox | vfs_sandbox | sandbox | ready |  | sandbox |
| sandbox:dry_run | dry_run | sandbox | ready |  | vfs_dry_run |
| sandbox:permission_check | permission_check | sandbox | ready |  | permission_check |
| sandbox:blast_radius | blast_radius | sandbox | ready |  | blast_radius |
| routing:model_routing | model_routing | routing | ready |  | slm_route |
| routing:provider_fallback | provider_fallback | routing | ready |  | provider_fallback |
| routing:capability_routing | capability_routing | routing | ready |  | capability_route |
| routing:inference_gateway | inference_gateway | routing | ready |  |  |
| inference:local_inference | local_inference | inference | ready |  |  |
| inference:frontier_escalation | frontier_escalation | inference | ready |  | frontier_escalation |
| inference:entropy_gating | entropy_gating | inference | ready |  | entropy_check |
| inference:calibrated_quorum | calibrated_quorum | inference | ready |  | brier_scores |

## Philosophie — les 420 dispositions individuelles

Les statuts et dispositions viennent du registre normalisé. Aucun ne donne une autorité ni une promotion. `implemented` ne signifie pas vérité philosophique.

| Concept | Domaine | Statut déclaré | Disposition | Service |
| --- | --- | --- | --- | --- |
| core.self | identity | implemented | runtime-capability | identityService |
| core.agent | identity | implemented | reference-only | agentService |
| core.lineage | identity | implemented | reference-only | lineageService |
| core.genome | identity | implemented | reference-only | genomeService |
| core.environment | cognition | implemented | reference-only | environmentService |
| core.history | identity | implemented | reference-only | historyService |
| core.trait | process | implemented | reference-only | traitService |
| core.success-not-truth | epistemology | implemented | reference-only | evidenceGate |
| core.claim-not-evidence | epistemology | implemented | reference-only | evidenceGate |
| core.intervention-not-metaphor | causality | implemented | runtime-capability | causalityService |
| core.biomimetic-experimental | ontology | implemented | runtime-capability | ontologyCore |
| ontology.being | ontology | implemented | bounded-audit | ontologyCore |
| ontology.substance | ontology | implemented | reference-only | substanceService |
| ontology.attribute | ontology | implemented | bounded-audit | ontologyAttributes |
| ontology.mode | ontology | implemented | bounded-audit | ontologyModes |
| ontology.essence-accident | ontology | implemented | bounded-audit | ontologyAttributes |
| ontology.hypostatization | ontology | implemented | reference-only | ontologyHypostatization |
| ontology.stances | ontology | implemented | reference-only | ontologyStances |
| ontology.identity-change | ontology | implemented | reference-only | temporalIdentityService |
| ontology.person-other | ontology | partial | bounded-audit | personOtherService |
| social-cognition.position-map | social-epistemology | partial | bounded-audit | cognitionService |
| ontology.whole-void-infinite | ontology | partial | reference-only | — |
| ontology.continuous-discrete | ontology | partial | bounded-audit | continuityService |
| ontology.possible-worlds | modality | partial | bounded-audit | possibleWorldService |
| ontology.contingency-necessity | modality | partial | reference-only | contingencyService |
| school.platonism | schools | implemented | reference-only | platonismService |
| school.aristotelianism | schools | implemented | reference-only | aristotelianService |
| school.stoicism | schools | implemented | reference-only | stoicismService |
| school.epicureanism | schools | implemented | reference-only | epicureanService |
| school.scholasticism | schools | implemented | reference-only | scholastiqueService |
| school.cartesianism | schools | implemented | bounded-audit | cartesianService |
| school.leibnizianism | schools | implemented | reference-only | leibnizianService |
| school.spinozism | schools | implemented | reference-only | spinozaService |
| school.newtonianism | schools | implemented | reference-only | newtonianService |
| school.kantianism | schools | implemented | reference-only | kantianService |
| school.hegelianism | schools | implemented | reference-only | hegelianService |
| school.schopenhauer | schools | implemented | reference-only | schopenhauerService |
| school.nietzsche | schools | implemented | reference-only | nietzscheService |
| school.bergsonism | schools | implemented | reference-only | bergsonService |
| school.whitehead | schools | implemented | reference-only | processPhilosophyService |
| school.heidegger | schools | implemented | reference-only | processPhilosophyService |
| school.sartre | schools | implemented | bounded-audit | phenomenologyService |
| school.merleau-ponty | schools | implemented | bounded-audit | phenomenologyService |
| school.deleuze | schools | implemented | reference-only | processPhilosophyService |
| school.badiou | schools | implemented | reference-only | contingencyService |
| school.meillassoux | schools | implemented | reference-only | contingencyService |
| school.speculative-realism | schools | partial | bounded-audit | speculativeRealismService |
| metaphysics.monism-idealism | metaphysics | partial | bounded-audit | metaphysicsService |
| metaphysics.dualism | metaphysics | implemented | bounded-audit | cartesianService |
| metaphysics.material-monism | metaphysics | partial | bounded-audit | propertyService |
| metaphysics.panpsychism | metaphysics | partial | bounded-audit | metaphysicsService |
| metaphysics.eliminativism | metaphysics | partial | bounded-audit | metaphysicsService |
| metaphysics.reductionism | metaphysics | partial | bounded-audit | propertyService |
| metaphysics.emergence | metaphysics | implemented | bounded-audit | propertyService |
| metaphysics.supervenience | metaphysics | implemented | bounded-audit | consciousnessService |
| metaphysics.second-order-properties | metaphysics | partial | bounded-audit | metaphysicsService |
| metaphysics.mind-body | metaphysics | implemented | bounded-audit | consciousnessService |
| metaphysics.qualia | phenomenology | implemented | bounded-audit | consciousnessService |
| metaphysics.cartesian-pineal | metaphysics | implemented | bounded-audit | cartesianService |
| metaphysics.reference-intentionality | phenomenology | implemented | bounded-audit | phenomenologyService |
| causality.determination | causality | implemented | bounded-audit | causalityService |
| causality.hume-regularity | causality | implemented | bounded-audit | causalityService |
| causality.counterfactuals | causality | implemented | bounded-audit | causalityService |
| causality.determinism-indeterminism | causality | implemented | bounded-audit | causalityService |
| causality.fatalism | causality | implemented | reference-only | stoicismService |
| causality.free-will | causality | implemented | bounded-audit | causalityService |
| time.newtonian | time-space | implemented | reference-only | newtonianService |
| time.duration | time-space | implemented | reference-only | bergsonService |
| time.a-series-b-series | time-space | implemented | reference-only | temporalIdentityService |
| time.block-universe | time-space | implemented | reference-only | temporalIdentityService |
| time.arrow | time-space | implemented | reference-only | temporalIdentityService |
| time.spacetime-relativity | time-space | implemented | reference-only | temporalIdentityService |
| process.actuality-potentiality | process | implemented | reference-only | processPhilosophyService |
| process.bergsonian-vital-impulse | process | implemented | reference-only | bergsonService |
| process.heidegger-dasein | process | implemented | reference-only | processPhilosophyService |
| process.deleuze-difference | process | implemented | reference-only | processPhilosophyService |
| process.badiou-event | process | implemented | reference-only | contingencyService |
| process.sartrean-existence | process | implemented | bounded-audit | phenomenologyService |
| epistemology.knowledge | epistemology | partial | bounded-audit | knowledgeService |
| epistemology.tripartite-definition | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.gettier-problem | epistemology | partial | bounded-audit | knowledgeService |
| epistemology.post-gettier-defenses | epistemology | partial | bounded-audit | knowledgeService |
| epistemology.belief | epistemology | partial | bounded-audit | knowledgeService |
| epistemology.justification | epistemology | partial | bounded-audit | knowledgeService |
| epistemology.truth | epistemology | partial | bounded-audit | knowledgeService |
| epistemology.plausibility | epistemology | partial | bounded-audit | probabilityService |
| epistemology.certainty-doubt | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.doxa | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.propositional-knowledge | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.acquaintance | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.know-how | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.knowledge-wh | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.gettierized-knowledge | epistemology | partial | bounded-audit | knowledgeService |
| epistemology.knowledge-first | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.knowledge-assertion | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.rationality-norms | epistemology | partial | bounded-audit | rationalityNormsService |
| epistemology.context-discovery-justification | epistemology | partial | bounded-audit | specializedEpistemologyService |
| school.empiricism | schools | partial | bounded-audit | specializedEpistemologyService |
| school.rationalism | schools | partial | bounded-audit | epistemologyService |
| school.verificationism | schools | partial | bounded-audit | specializedEpistemologyService |
| school.falsificationism | schools | partial | bounded-audit | specializedEpistemologyService |
| school.pragmatism | schools | partial | bounded-audit | specializedEpistemologyService |
| school.feminist-epistemology | schools | partial | bounded-audit | socialEpistemologyService |
| school.social-epistemology | schools | partial | bounded-audit | socialEpistemologyService |
| school.naturalized-epistemology | schools | partial | bounded-audit | specializedEpistemologyService |
| school.standpoint-theory | schools | partial | bounded-audit | socialEpistemologyService |
| school.situated-knowledges | schools | partial | bounded-audit | socialEpistemologyService |
| method.induction | methods | partial | bounded-audit | inferenceService |
| method.induction-problem | methods | partial | bounded-audit | specializedEpistemologyService |
| method.deduction | methods | partial | bounded-audit | inferenceService |
| method.abduction | methods | partial | bounded-audit | inferenceService |
| method.inference-best-explanation | methods | partial | bounded-audit | inferenceService |
| method.hypothetico-deductive | methods | partial | bounded-audit | scientificMethodService |
| method.surprise-predictivism | methods | partial | bounded-audit | specializedEpistemologyService |
| method.dutch-book | methods | partial | bounded-audit | specializedEpistemologyService |
| method.bayesianism | methods | partial | bounded-audit | probabilityService |
| method.objective-subjective-probability | methods | partial | bounded-audit | probabilityService |
| method.bayesian-confirmation | methods | partial | bounded-audit | specializedEpistemologyService |
| science.confirmation | science | partial | bounded-audit | scientificMethodService |
| science.raven-paradox | science | partial | bounded-audit | specializedEpistemologyService |
| science.duhem-quine | science | partial | bounded-audit | scientificMethodService |
| science.falsification-demarcation | science | partial | bounded-audit | scientificMethodService |
| science.progress | science | partial | bounded-audit | specializedEpistemologyService |
| science.paradigm-incommensurability | science | partial | bounded-audit | specializedEpistemologyService |
| science.normal-revolutionary | science | partial | bounded-audit | specializedEpistemologyService |
| science.godel-incompleteness | science | partial | bounded-audit | specializedEpistemologyService |
| truth.correspondence | truth | partial | bounded-audit | truthSkepticismService |
| truth.coherence | truth | partial | bounded-audit | truthSkepticismService |
| truth.pragmatist | truth | partial | bounded-audit | truthSkepticismService |
| truth.deflationary | truth | partial | bounded-audit | truthSkepticismService |
| truth.minimalism | truth | partial | bounded-audit | truthSkepticismService |
| truth.internal-realism | truth | partial | bounded-audit | truthSkepticismService |
| epistemology.reliabilism | epistemology | partial | bounded-audit | reliabilityService |
| epistemology.process-reliabilism | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.indicator-reliabilism | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.virtue-epistemology | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.intellectual-virtue-vice | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.causal-theory-knowledge | epistemology | partial | bounded-audit | specializedEpistemologyService |
| epistemology.relativism | epistemology | partial | bounded-audit | truthSkepticismService |
| epistemology.skepticism | epistemology | partial | bounded-audit | truthSkepticismService |
| epistemology.radical-skepticism | epistemology | partial | bounded-audit | truthSkepticismService |
| epistemology.cartesian-doubt | epistemology | partial | bounded-audit | cartesianService |
| social-epistemology.testimony | social-epistemology | partial | bounded-audit | socialEpistemologyService |
| social-epistemology.discussion | social-epistemology | partial | bounded-audit | socialEpistemologyService |
| social-epistemology.cognitive-labor | social-epistemology | partial | bounded-audit | socialEpistemologyService |
| social-epistemology.feminist | social-epistemology | partial | bounded-audit | socialEpistemologyService |
| social-epistemology.emancipatory-critique | social-epistemology | partial | bounded-audit | socialEpistemologyService |
| ethics.consequentialism | normative-ethics | partial | reference-only | normativeEthicsService |
| ethics.utilitarianism | normative-ethics | implemented | reference-only | normativeEthicsService |
| ethics.act-utilitarianism | normative-ethics | implemented | reference-only | normativeEthicsService |
| ethics.rule-utilitarianism | normative-ethics | implemented | reference-only | normativeEthicsService |
| ethics.hedonism | normative-ethics | partial | reference-only | normativeEthicsService |
| ethics.deontology | normative-ethics | implemented | reference-only | normativeEthicsService |
| ethics.categorical-imperative | normative-ethics | implemented | reference-only | normativeEthicsService |
| ethics.double-effect | normative-ethics | implemented | reference-only | normativeEthicsService |
| ethics.virtue-ethics | normative-ethics | implemented | reference-only | normativeEthicsService |
| ethics.social-contract | normative-ethics | implemented | reference-only | justiceEthicsService |
| ethics.natural-rights | normative-ethics | implemented | reference-only | justiceEthicsService |
| ethics.contractarianism | normative-ethics | partial | reference-only | justiceEthicsService |
| ethics.rawlsian-justice | normative-ethics | implemented | reference-only | justiceEthicsService |
| ethics.distributive-justice | normative-ethics | implemented | reference-only | justiceEthicsService |
| ethics.libertarianism | normative-ethics | implemented | reference-only | justiceEthicsService |
| ethics.equality-of-opportunity | normative-ethics | partial | reference-only | justiceEthicsService |
| ethics.retributive-restorative-justice | normative-ethics | partial | reference-only | justiceEthicsService |
| ethics.care-ethics | normative-ethics | implemented | reference-only | relationalEthicsService |
| ethics.care-deontology | normative-ethics | implemented | reference-only | relationalEthicsService |
| ethics.responsibility-other | normative-ethics | implemented | reference-only | relationalEthicsService |
| politics.regime-classification | politics | implemented | reference-only | politicalPhilosophyService |
| politics.legitimacy | politics | implemented | reference-only | politicalPhilosophyService |
| politics.social-contract | politics | implemented | reference-only | politicalPhilosophyService |
| politics.liberty-authority | politics | implemented | reference-only | politicalPhilosophyService |
| politics.separation-of-powers | politics | implemented | reference-only | politicalPhilosophyService |
| politics.democratic-participation | politics | implemented | reference-only | politicalPhilosophyService |
| politics.pluralism | politics | implemented | reference-only | politicalPhilosophyService |
| politics.civil-disobedience | politics | implemented | reference-only | politicalPhilosophyService |
| politics.security-liberty-surveillance | politics | implemented | reference-only | politicalPhilosophyService |
| politics.liberalism | politics | implemented | reference-only | politicalPhilosophyService |
| politics.conservatism | politics | implemented | reference-only | politicalPhilosophyService |
| politics.socialism-marxism | politics | implemented | reference-only | politicalPhilosophyService |
| politics.feminism | politics | implemented | reference-only | politicalPhilosophyService |
| ethics.environmental-ethics | normative-ethics | implemented | reference-only | environmentalEthicsService |
| ethics.animal-rights | normative-ethics | implemented | reference-only | environmentalEthicsService |
| ethics.sustainability | normative-ethics | implemented | reference-only | environmentalEthicsService |
| ethics.precautionary-principle | normative-ethics | implemented | reference-only | environmentalEthicsService |
| ethics.externalities | normative-ethics | implemented | reference-only | environmentalEthicsService |
| ethics.commons | normative-ethics | implemented | reference-only | environmentalEthicsService |
| biomimetic.chemotaxis | ontology | implemented | reference-only | — |
| biomimetic.affinity-maturation | ontology | partial | reference-only | — |
| biomimetic.stress-mutagenesis | ontology | partial | reference-only | — |
| biomimetic.phenotypic-plasticity | ontology | partial | reference-only | — |
| biomimetic.cultural-transmission | ontology | planned | reference-only | — |
| biomimetic.exaptation | ontology | planned | reference-only | — |
| lens.stoicism | schools | implemented | reference-only | stoicismService |
| lens.epicureanism | schools | implemented | reference-only | epicureanService |
| lens.whitehead | process | partial | reference-only | — |
| lens.deleuze | process | partial | reference-only | — |
| lens.utilitarianism | normative-ethics | implemented | reference-only | environmentalEthicsService |
| lens.virtue-ethics | normative-ethics | implemented | reference-only | — |
| epistemology.falsification | epistemology | implemented | reference-only | — |
| epistemology.revisability | epistemology | implemented | reference-only | — |
| epistemology.evidence-algebra | epistemology | partial | reference-only | typedEvidenceAlgebraService |
| epistemology.operational-epistemology | epistemology | implemented | reference-only | evidenceGate |
| epistemology.claim | epistemology | implemented | reference-only | agentEvidenceService |
| epistemology.hypothesis | epistemology | implemented | reference-only | safetyHypothesis |
| epistemology.hypothesis-ledger | epistemology | partial | reference-only | strategyPromotionPolicyService |
| epistemology.prediction | epistemology | partial | bounded-audit | inferenceService |
| epistemology.counterexample | epistemology | implemented | reference-only | safetyHypothesis |
| epistemology.direct-evidence | epistemology | implemented | reference-only | agentEvidenceService |
| epistemology.independent-evidence | epistemology | partial | reference-only | strategyPromotionPolicyService |
| epistemology.evidence-reception | epistemology | implemented | reference-only | agentEvidenceService |
| epistemology.provenance | epistemology | implemented | reference-only | provenanceResolver |
| epistemology.grounding | epistemology | implemented | reference-only | evidenceGate |
| epistemology.epistemic-state | epistemology | partial | reference-only | epistemics |
| epistemology.formal-result | epistemology | implemented | reference-only | evidenceGate |
| epistemology.unverified-result | epistemology | implemented | reference-only | agentEvidenceService |
| epistemology.promotion-eligible | epistemology | implemented | reference-only | strategyPromotionPolicyService |
| epistemology.belief-revision | epistemology | partial | reference-only | epistemics |
| epistemology.dissonance | epistemology | partial | reference-only | epistemics |
| epistemology.bias | epistemology | partial | reference-only | attentionProbeService |
| epistemology.hallucination | epistemology | implemented | reference-only | hallucinationMonitoringService |
| epistemology.hallucination-monitoring | epistemology | implemented | reference-only | hallucinationMonitoringService |
| epistemology.brier-score | epistemology | implemented | reference-only | metacognitionBenchService |
| epistemology.weighted-consensus | epistemology | partial | bounded-audit | socialEpistemologyService |
| epistemology.quorum-abstention | epistemology | implemented | reference-only | abstentionService |
| epistemology.evidence-barrier | epistemology | implemented | reference-only | evidenceGate |
| epistemology.promotion-gate | epistemology | implemented | reference-only | strategyPromotionPolicyService |
| method.intervention-replay | methods | partial | reference-only | proceduralCausalValidationService |
| mind.esprit | mind | planned | reference-only | consciousnessService |
| mind.mental | mind | planned | reference-only | consciousnessService |
| consciousness.consciousness | consciousness | planned | reference-only | consciousnessService |
| consciousness.operational | consciousness | implemented | bounded-audit | agentConscienceService |
| consciousness.functional | consciousness | implemented | bounded-audit | consciousnessService |
| cognition.attention | cognition | implemented | bounded-audit | attentionSchemaBenchService |
| cognition.perception | cognition | partial | bounded-audit | perceptionMemoryBridgeService |
| cognition.interoception | cognition | partial | bounded-audit | interoceptionService |
| cognition.imagination | cognition | implemented | bounded-audit | genos-creativity |
| cognition.internal-simulation | cognition | implemented | bounded-audit | worldModelService |
| cognition.reflection | cognition | partial | bounded-audit | metacognitionBenchService |
| cognition.metacognition | cognition | implemented | bounded-audit | metacognitionBenchService |
| self.self-model | self | implemented | bounded-audit | selfModelService |
| self.orchestrator-theory | self | implemented | bounded-audit | selfModelService |
| cognition.calibration | epistemology | implemented | bounded-audit | selfModelService |
| cognition.cognitive-dissonance | cognition | implemented | bounded-audit | agentConscienceService |
| memory.autobiographical | memory | partial | bounded-audit | episodeStore |
| consciousness.functional-indicators | consciousness | partial | bounded-audit | indicatorRegistry |
| consciousness.states | consciousness | planned | reference-only | consciousnessService |
| epistemology.metric-experience-boundary | epistemology | planned | reference-only | consciousnessService |
| aesthetics.beauty | aesthetics | implemented | bounded-audit | aestheticsService |
| aesthetics.sublime | aesthetics | implemented | bounded-audit | aestheticsService |
| aesthetics.aesthetic-experience | aesthetics | implemented | bounded-audit | aestheticsService |
| aesthetics.taste | aesthetics | implemented | bounded-audit | aestheticsService |
| aesthetics.aesthetic-judgment | aesthetics | planned | reference-only | — |
| aesthetics.universal-subjectivity | aesthetics | planned | reference-only | — |
| aesthetics.disinterested-pleasure | aesthetics | planned | reference-only | — |
| aesthetics.purposiveness-without-purpose | aesthetics | planned | reference-only | — |
| aesthetics.mathematical-sublime | aesthetics | planned | reference-only | — |
| aesthetics.dynamical-sublime | aesthetics | planned | reference-only | — |
| aesthetics.postmodern-sublime | aesthetics | planned | reference-only | — |
| art.definition | art-theory | implemented | bounded-audit | artTheoryService |
| art.significant-form | art-theory | implemented | bounded-audit | artTheoryService |
| art.institutional-theory | art-theory | implemented | bounded-audit | artTheoryService |
| art.cluster-theory | art-theory | implemented | bounded-audit | artTheoryService |
| art.open-concept | art-theory | implemented | bounded-audit | artTheoryService |
| art.definition-enigma | art-theory | implemented | bounded-audit | artTheoryService |
| art.expressionism | art-theory | implemented | bounded-audit | artTheoryService |
| art.mimesis | art-theory | implemented | bounded-audit | artTheoryService |
| art.catharsis | art-theory | implemented | bounded-audit | artTheoryService |
| art.formalism | art-theory | implemented | bounded-audit | artTheoryService |
| art.art-for-art | art-theory | implemented | bounded-audit | artTheoryService |
| art.representation | art-theory | implemented | bounded-audit | artTheoryService |
| art.symbol-systems | art-theory | implemented | bounded-audit | artTheoryService |
| art.fictionalism | art-theory | implemented | bounded-audit | artTheoryService |
| art.fictional-reference | art-theory | implemented | bounded-audit | artTheoryService |
| interpretation.artistic | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.esthetic-experience | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.embodied-meaning | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.intra-extra-artistic | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.indeterminacy | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.construction | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.death-of-author | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.author | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.intertextuality | interpretation | implemented | bounded-audit | interpretationService |
| interpretation.reference | interpretation | implemented | bounded-audit | interpretationService |
| play.play | play | implemented | bounded-audit | playNarrativeService |
| play.magic-circle | play | implemented | bounded-audit | playNarrativeService |
| play.agon | play | implemented | bounded-audit | playNarrativeService |
| play.alea | play | implemented | bounded-audit | playNarrativeService |
| play.mimicry | play | implemented | bounded-audit | playNarrativeService |
| play.ilinx | play | implemented | bounded-audit | playNarrativeService |
| play.serious-games | play | implemented | bounded-audit | playNarrativeService |
| play.game-studies | play | implemented | bounded-audit | playNarrativeService |
| narrative.fictionality | narrative | implemented | bounded-audit | playNarrativeService |
| narrative.make-believe | narrative | implemented | bounded-audit | playNarrativeService |
| narrative.props | narrative | implemented | bounded-audit | playNarrativeService |
| narrative.truth-in-fiction | narrative | implemented | bounded-audit | playNarrativeService |
| narrative.fictional-discourse | narrative | implemented | bounded-audit | playNarrativeService |
| narrative.narration | narrative | implemented | bounded-audit | playNarrativeService |
| narrative.literature | narrative | implemented | bounded-audit | playNarrativeService |
| narrative.novel | narrative | implemented | bounded-audit | playNarrativeService |
| cinema.cinematic-signification | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.movement-image | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.time-image | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.crystal-image | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.mechanical-reproduction | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.aura | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.film-narration | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.cognitive-theory | cinema | implemented | bounded-audit | cinemaMusicService |
| cinema.ordinary-language | cinema | implemented | bounded-audit | cinemaMusicService |
| music.musically-beautiful | music | implemented | bounded-audit | cinemaMusicService |
| music.formalism | music | implemented | bounded-audit | cinemaMusicService |
| music.expression | music | implemented | bounded-audit | cinemaMusicService |
| music.emotion | music | implemented | bounded-audit | cinemaMusicService |
| music.tension-expectation | music | implemented | bounded-audit | cinemaMusicService |
| music.autonomous-art | music | implemented | bounded-audit | cinemaMusicService |
| music.culture-industry | music | implemented | bounded-audit | cinemaMusicService |
| architecture.philosophy | architecture | implemented | bounded-audit | visualCultureService |
| design.philosophy | design | implemented | bounded-audit | visualCultureService |
| digital-art.philosophy | digital-art | implemented | bounded-audit | visualCultureService |
| video.philosophy | video | implemented | bounded-audit | visualCultureService |
| style.realism | art-movements | implemented | bounded-audit | visualCultureService |
| style.naturalism | art-movements | implemented | bounded-audit | visualCultureService |
| style.classicism | art-movements | implemented | bounded-audit | visualCultureService |
| style.romanticism | art-movements | implemented | bounded-audit | visualCultureService |
| style.baroque | art-movements | implemented | bounded-audit | visualCultureService |
| style.rococo | art-movements | implemented | bounded-audit | visualCultureService |
| style.geometric | art-movements | implemented | bounded-audit | visualCultureService |
| style.abstract | art-movements | implemented | bounded-audit | visualCultureService |
| style.minimalism | art-movements | implemented | bounded-audit | visualCultureService |
| style.maximalism | art-movements | implemented | bounded-audit | visualCultureService |
| style.surrealism | art-movements | implemented | bounded-audit | visualCultureService |
| style.cubism | art-movements | implemented | bounded-audit | visualCultureService |
| style.futurism | art-movements | implemented | bounded-audit | visualCultureService |
| style.dada | art-movements | implemented | bounded-audit | visualCultureService |
| style.pop-art | art-movements | implemented | bounded-audit | visualCultureService |
| style.conceptual-art | art-movements | implemented | bounded-audit | visualCultureService |
| style.performance-art | art-movements | implemented | bounded-audit | visualCultureService |
| style.digital-art | art-movements | implemented | bounded-audit | visualCultureService |
| style.bioart | art-movements | implemented | bounded-audit | visualCultureService |
| style.land-art | art-movements | implemented | bounded-audit | visualCultureService |
| style.installation | art-movements | implemented | bounded-audit | visualCultureService |
| style.cinema | art-movements | implemented | bounded-audit | visualCultureService |
| logic.propositional | logic | partial | bounded-audit | propositionalLogicService |
| logic.negation | logic | partial | bounded-audit | propositionalLogicService |
| logic.conjunction | logic | partial | bounded-audit | propositionalLogicService |
| logic.disjunction | logic | partial | bounded-audit | propositionalLogicService |
| logic.material-conditional | logic | partial | bounded-audit | propositionalLogicService |
| logic.biconditional | logic | partial | bounded-audit | propositionalLogicService |
| logic.truth-table | logic | partial | bounded-audit | propositionalLogicService |
| logic.tautology | logic | partial | bounded-audit | propositionalLogicService |
| logic.contradiction | logic | partial | bounded-audit | propositionalLogicService |
| logic.equivalence | logic | partial | bounded-audit | propositionalLogicService |
| logic.first-order | logic | planned | reference-only | — |
| logic.quantifier | logic | planned | reference-only | — |
| logic.satisfiability | logic | planned | reference-only | — |
| logic.modal | logic | partial | bounded-audit | modalLogicService |
| logic.possible-worlds | logic | partial | bounded-audit | modalLogicService |
| logic.kripke-frame | logic | partial | bounded-audit | modalLogicService |
| logic.temporal | logic | planned | reference-only | — |
| logic.epistemic | logic | planned | reference-only | — |
| logic.deontic | logic | partial | bounded-audit | deonticDynamicLogicService |
| logic.dynamic | logic | partial | bounded-audit | deonticDynamicLogicService |
| logic.paraconsistent | logic | partial | bounded-audit | nonClassicalLogicService |
| logic.paracomplete | logic | partial | bounded-audit | nonClassicalLogicService |
| logic.intuitionistic | logic | planned | reference-only | — |
| logic.many-valued | logic | planned | reference-only | — |
| logic.linear | logic | planned | reference-only | — |
| logic.quantum | logic | planned | reference-only | — |
| logic.higher-order | logic | planned | reference-only | — |
| metalogic.soundness | metalogic | planned | reference-only | — |
| metalogic.completeness | metalogic | planned | reference-only | — |
| metalogic.decidability | metalogic | planned | reference-only | — |
| metalogic.godel-first-incompleteness | metalogic | planned | reference-only | — |
| metalogic.godel-second-incompleteness | metalogic | planned | reference-only | — |
| truth.tarski-undefinability | truth | planned | reference-only | — |
| truth.fixed-point | truth | partial | bounded-audit | truthSkepticismService |
| paradox.liar | paradox | planned | reference-only | — |
| paradox.russell | paradox | planned | reference-only | — |
| paradox.cantor | paradox | planned | reference-only | — |
| paradox.burali-forti | paradox | planned | reference-only | — |
| paradox.grelling-nelson | paradox | planned | reference-only | — |
| paradox.berry | paradox | planned | reference-only | — |
| paradox.richard | paradox | planned | reference-only | — |
| paradox.sorites | paradox | planned | reference-only | — |
| paradox.zeno | paradox | planned | reference-only | — |
| paradox.fitch | paradox | planned | reference-only | — |
| paradox.moore | paradox | planned | reference-only | — |
| paradox.curry | paradox | planned | reference-only | — |
| paradox.twin | paradox | planned | reference-only | — |
| mathematics.number | mathematics | registered | reference-only | — |
| mathematics.infinite | mathematics | registered | reference-only | — |
| mathematics.continuum | mathematics | interpretive | reference-only | — |
| mathematics.potential-actual-infinity | mathematics | interpretive | reference-only | — |
| mathematics.transfinite | mathematics | registered | reference-only | — |
| mathematics.infinitesimal | mathematics | interpretive | reference-only | — |
| mathematics.nonstandard-analysis | mathematics | registered | reference-only | — |
| mathematics.platonism | mathematics | disputed | reference-only | — |
| mathematics.nominalism | mathematics | disputed | reference-only | — |
| mathematics.fictionalism | mathematics | interpretive | reference-only | — |
| mathematics.conceptualism | mathematics | interpretive | reference-only | — |
| mathematics.psychologism | mathematics | disputed | reference-only | — |
| mathematics.logicism | mathematics | interpretive | reference-only | — |
| mathematics.formalism | mathematics | interpretive | reference-only | — |
| mathematics.intuitionism | mathematics | interpretive | reference-only | — |
| mathematics.indispensability-argument | mathematics | disputed | reference-only | — |
| mathematics.foundations-crisis | mathematics | registered | reference-only | — |
| mathematics.set-theory | mathematics | registered | reference-only | — |
| mathematics.zfc | mathematics | registered | reference-only | — |
| mathematics.type-theory | mathematics | registered | reference-only | — |
| mathematics.category-theory | mathematics | interpretive | reference-only | — |
| mathematics.structuralism | mathematics | interpretive | reference-only | — |
| mathematics.ante-rem-structuralism | mathematics | disputed | reference-only | — |
| mathematics.in-re-structuralism | mathematics | interpretive | reference-only | — |
| mathematics.post-rem-structuralism | mathematics | interpretive | reference-only | — |
| mathematics.continuum-hypothesis | mathematics | disputed | reference-only | — |
| mathematics.hilbert-problems | mathematics | registered | reference-only | — |
| mathematics.proof | mathematics | registered | reference-only | — |
| mathematics.proof-theory | mathematics | registered | reference-only | — |
| mathematics.homotopy-type-theory | mathematics | interpretive | reference-only | — |
| mathematics.mathematical-intuition | mathematics | interpretive | reference-only | — |
| mathematics.mathematical-beauty | mathematics | interpretive | reference-only | — |

## Workers — contrats des 20 types

La qualification de mission bornée et ses limites sont détaillées dans [qualification-workers.md](qualification-workers.md).

| Type | Famille | Artefact | Phénotype d’autorité | Capacités |
| --- | --- | --- | --- | --- |
| scout_cell | Sensory | scout_observation | ScoutCell | observe |
| resident_daemon | Sensory | dossier | ResidentDaemon | observe, execute |
| bounded_worker | Execution | dossier | BoundedWorker | execute, scoped_execution |
| adaptive_worker | Execution | dossier | AdaptiveWorker | execute, scoped_execution, adaptive_strategy, domain_specialization |
| specialist | Execution | dossier | Specialist | execute, analyze, domain_specialization |
| procedural_executor | Execution | dossier | BoundedWorker | execute, scoped_execution, deterministic_procedure, domain_specialization |
| symbiotic_worker | Execution | dossier | BoundedWorker | execute, host_bound |
| verifier_worker | Epistemic | verification_report | Verifier | analyze, verify |
| red_worker | Epistemic | verification_report | Verifier | analyze, verify, adversarial_review, domain_specialization |
| experimental_worker | Epistemic | experiment_record | BoundedWorker | execute, scoped_execution, experiment, measure, domain_specialization |
| formal_worker | Epistemic | formal_certificate | BoundedWorker | execute, scoped_execution, formal_proof, domain_specialization |
| synthesis_worker | Epistemic | synthesis_dossier | Verifier | analyze, synthesize, preserve_provenance |
| creative_worker | AdaptiveRepair | creative_candidate | BoundedWorker | create_candidate |
| medical_worker | AdaptiveRepair | clinical_report | Verifier | analyze, clinical_context |
| recovery_worker | AdaptiveRepair | dossier | BoundedWorker | execute, recover |
| forensic_worker | AdaptiveRepair | causal_dossier | Verifier | analyze, causal_analysis |
| liaison_worker | Organizational | dossier | BoundedWorker | coordinate, handoff |
| teaching_worker | Organizational | training_packet | Verifier | analyze, teach |
| math_worker | Epistemic | formal_certificate | BoundedWorker | execute, scoped_execution, formal_proof |
| sub_orchestrator | Organizational | dossier | SubOrchestrator | analyze, coordinate, delegate |

## Organisations dynamiques — 20 profils Node

| Profil | Topologie interne | Échange | Visibilité | Routage |
| --- | --- | --- | --- | --- |
| specialist_expert_committee | hub_and_spoke | indirect | attributed | orchestrator |
| cross_functional_pod | peer_mesh | active | attributed | peer_mesh |
| blind_adversarial_review | isolated_critics | indirect | anonymous | broadcast |
| red_blue_coevolution | adversarial_triangle | active | attributed | adversarial_pair |
| brier_weighted_consensus | weighted_quorum | active | attributed | broadcast |
| quorum_with_abstention | quorum | active | attributed | broadcast |
| stigmergy | shared_environment | implicit | attributed | shared_trail |
| flocking_boids | dynamic_neighbors | active | attributed | broadcast |
| fish_school_search | weighted_barycenter | implicit | attributed | broadcast |
| slime_mould_network | adaptive_mesh | implicit | attributed | capability |
| grey_wolf_optimizer | alpha_beta_delta | indirect | attributed | ranked |
| mycelial_routing | capability_mesh | active | attributed | capability |
| dynamic_polyethism | role_gradient | active | attributed | capability |
| energy_huddle | resource_huddle | active | attributed | broadcast |
| network_silence | isolated | buffered | attributed | critical_only |
| strategy_arena | isolated_competitors | indirect | sealed | orchestrator |
| hierarchical_merge | hierarchy | indirect | attributed | orchestrator |
| competitive_arena | isolated_competitors | indirect | sealed | orchestrator |
| isolated_recovery | isolated | indirect | sealed | orchestrator |
| memory_compilation | shared_memory | implicit | attributed | shared_trail |

## Relations — les 29 types

La [revue relationnelle](audit-relations-inter-agents-2026-11-25.md) sépare le constat initial des corrections P1 et des trois parcours P2. La classe ne constitue ni une permission ni une preuve d’indépendance.

| Type | Classes possibles |
| --- | --- |
| parent | lineage |
| child | lineage |
| sibling | lineage |
| twin | lineage |
| ancestor | lineage |
| descendant | lineage |
| chimera | lineage |
| plasmid | lineage |
| graft | lineage |
| manager | organizational |
| subordinate | organizational |
| colleague | organizational, collaborative |
| coworker | organizational |
| collaborator | organizational, collaborative |
| mentor | organizational |
| stranger | social |
| friend | social |
| partner | collaborative, social |
| bonded_partner | social |
| neighbor | social |
| rival | social |
| temporary_ally | social |
| client | organizational |
| supplier | organizational |
| guardian | social |
| dependent | social |
| verifier | epistemic |
| reviewer | epistemic |
| adversary | adversarial |

## Variantes — 99 entrées, aucune promotion implicite

| Topologie | Variante | Maturité déclarée | Source |
| --- | --- | --- | --- |
| a_team | expert_committee | implemented | aTeam/variants/variantRegistry |
| a_team | pipeline | implemented | aTeam/variants/variantRegistry |
| a_team | project_dag | implemented | aTeam/variants/variantRegistry |
| a_team | cross_functional_pod | implemented | aTeam/variants/variantRegistry |
| a_team | boundary_spanner | implemented | aTeam/variants/variantRegistry |
| a_team | matrix_team | implemented | aTeam/variants/variantRegistry |
| a_team | tiger_team | implemented | aTeam/variants/variantRegistry |
| a_team | incident_command | implemented | aTeam/variants/variantRegistry |
| a_team | multiteam | implemented | aTeam/variants/variantRegistry |
| a_team | adaptive | implemented | aTeam/variants/variantRegistry |
| a_team | relay_team | implemented | aTeam/variants/variantRegistry |
| biocenose | epistemic_jury | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | delphi_community | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | adversarial_assembly | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | forecasting_crowd | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | argumentation_community | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | polycentric_council | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | byzantine_resilient_community | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | minority_preserving_jury | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | representative_community | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | persistent_community | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | human_ai_deliberation | implemented | biocenose/variants/variantPolicyRouter |
| biocenose | hybrid_oracle_community | implemented | biocenose/variants/variantPolicyRouter |
| biome | resource | implemented | biome/variants/variantPolicyService |
| biome | exploration | implemented | biome/variants/variantPolicyService |
| biome | quality_diversity | implemented | biome/variants/variantPolicyService |
| biome | successional | implemented | biome/variants/variantPolicyService |
| biome | resilience | implemented | biome/variants/variantPolicyService |
| biome | persistent | implemented | biome/variants/variantPolicyService |
| biome | open_ended | implemented | biome/variants/variantPolicyService |
| biome | adversarial | implemented | biome/variants/variantPolicyService |
| biome | knowledge | implemented | biome/variants/variantPolicyService |
| biome | compute | implemented | biome/variants/variantPolicyService |
| biome | multi_scale | implemented | biome/variants/variantPolicyService |
| holobionte | organelle | implemented | holobionte/variants |
| holobionte | adaptive-microbiome | implemented | holobionte/variants |
| holobionte | immune-critical | implemented | holobionte/variants |
| holobionte | local-first | implemented | holobionte/variants |
| holobionte | regenerative | implemented | holobionte/variants |
| holobionte | cloud-core/edge-symbionts | implemented | holobionte/variants |
| holobionte | edge-core/cloud-symbionts | implemented | holobionte/variants |
| holobionte | memory-rich | implemented | holobionte/variants |
| holobionte | competitive-partner | implemented | holobionte/variants |
| holobionte | procedural | implemented | holobionte/variants |
| holobionte | tool | implemented | holobionte/variants |
| holobionte | cloud-core/edge-sync | implemented | holobionte/variants |
| metapopulation | balanced | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | resilient | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | exploratory | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | conservative | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | classic_patch | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | island_search | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | heterogeneous_islands | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | source_sink | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | rescue_network | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | stepping_stone | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | anti_synchrony | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | federated | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | ephemeral_patch | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | persistent | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | evolutionary | implemented | metapopulation/policy/metapopulationPolicyService |
| metapopulation | cultural | implemented | metapopulation/policy/metapopulationPolicyService |
| rhizome | exploratory | implemented | rhizome/variants/variantPolicyService |
| rhizome | routing | implemented | rhizome/variants/variantPolicyService |
| rhizome | growth | implemented | rhizome/variants/variantPolicyService |
| rhizome | resilient | implemented | rhizome/variants/variantPolicyService |
| rhizome | sparse | implemented | rhizome/variants/variantPolicyService |
| rhizome | persistent | implemented | rhizome/variants/variantPolicyService |
| rhizome | ephemeral | implemented | rhizome/variants/variantPolicyService |
| rhizome | small_world | implemented | rhizome/variants/variantPolicyService |
| rhizome | private | implemented | rhizome/variants/variantPolicyService |
| rhizome | cross_representation | implemented | rhizome/variants/variantPolicyService |
| rhizome | procedural | implemented | rhizome/variants/variantPolicyService |
| rhizome | self_healing | implemented | rhizome/variants/variantPolicyService |
| syncytium | hard | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | soft | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | code | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | document | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | graph | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | transactional | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | epistemic | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | blackboard | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | localFirst | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | speculative | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | hierarchical | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | realtimeControl | implemented | syncytium/variants/variantPolicyRegistry |
| syncytium | humanAi | implemented | syncytium/variants/variantPolicyRegistry |
| trinity | controlled | implemented | trinityVariantService |
| trinity | heterogeneous | implemented | trinityVariantService |
| trinity | adversarial | implemented | trinityVariantService |
| trinity | counterfactual | implemented | trinityVariantService |
| trinity | factorial | implemented | trinityVariantService |
| trinity | pareto | implemented | trinityVariantService |
| trinity | jury | implemented | trinityVariantService |
| trinity | recursive | implemented | trinityVariantService |
| trinity | adaptive | implemented | trinityVariantService |
| trinity | temporal | implemented | trinityVariantService |
| trinity | oracular | implemented | trinityVariantService |
| trinity | exploratory | implemented | trinityVariantService |

## Stratégies — 95 descriptions de méthode

| Identifiant | Primitives déclarées |
| --- | --- |
| deterministic_direct_path | snapshot, run, verify, diff, audit |
| minimal_patch | snapshot, fork, minimal_mutation, tests, diff |
| plan_execute_verify | plan, run, independent_verify |
| dry_run_blast_radius | vfs_dry_run, permission_check, blast_radius |
| entropy_model_escalation | slm_route, entropy_check, frontier_escalation |
| provider_fallback | provider_route, fallback_chain, degraded_mode |
| computer_use_direct | capture, run_plan, verify |
| falsifiable_hypothesis_tree | diagnose, hypothesis_evidence |
| falsification_forks | snapshot, fork, common_probes, evaluate |
| controlled_probe | snapshot, probe, evidence, conditional_mutation |
| bayesian_sequential_diagnosis | belief_update, expected_information_gain, next_probe |
| causal_bisection | bisect_agent, snapshot_test |
| loop_detection_lkgs | analyze_trajectory, safe_revert |
| assumption_invalidation | invalidate_assumption, impact_graph |
| diagnose_baseline | diagnose, hypothesis_evidence |
| n_way_counterfactual_fork | snapshot, fork, isolated_run, diff |
| one_factor_at_a_time | fork, single_mutation, paired_evaluation |
| factorial_experiment | heredity_experiment, variance_analysis |
| winner_takes_branch | evaluate, select_winner, preserve_losers |
| pareto_frontier | multi_objective_evaluation, pareto_select |
| pareto_knee_point | pareto_frontier, utopia_distance |
| successive_halving | minimum_evaluation, prune, reallocate |
| recursive_branch_evolution | branch_evolution, recursive_fork, prune |
| beam_search | rank_states, retain_top_k, expand |
| mcts_prm | mcts_select, prm_evaluate, backpropagate |
| simulated_annealing | mutate, temperature_schedule, tests |
| hypermutation_reheat | stagnation_check, hypermutation, affinity_selection |
| genetic_strategy_algorithm | select, breed, mutate, evaluate |
| niche_exploration | speciation, niche_preservation, pareto_select |
| deterministic_replay | replay, state_fold |
| causal_replay_intervention | restore, intervene, replay, causal_diff |
| retroactive_exploration | restore, fork, alternative_future |
| causal_rebase | checkpoint, inject_change, replay_dependencies |
| mutated_incident_universes | production_snapshot, mutated_universes, signature_match |
| partial_reproduction_refinement | score_partial_repro, recursive_refinement |
| future_ci | future_worlds, dependency_matrix, verify |
| paired_functional_reproducibility | paired_execution, similarity, equivalence_verdict |
| specialist_expert_committee | role_forks, independent_reports, synthesis |
| blind_adversarial_review | adversarial_review, blind_critics |
| red_blue_coevolution | security_coevolution, neutral_observer |
| brier_weighted_consensus | brier_scores, weighted_quorum |
| quorum_with_abstention | quorum, active_refusal |
| stigmergy | pheromone_deposit, trail_selection, evaporation |
| flocking_boids | separation, alignment, cohesion |
| fish_school_search | weighted_barycenter, resource_shift |
| slime_mould_network | path_conductivity, route_pruning |
| grey_wolf_optimizer | alpha_beta_delta, position_update |
| mycelial_routing | capability_route, knowledge_transfer |
| dynamic_polyethism | role_gradient, dynamic_assignment |
| energy_huddle | energy_observe, resource_equalize |
| network_silence | local_buffer, critical_or_success_flush |
| strategy_arena | solver_tournament, elo, pareto |
| hierarchical_merge | merge, causal_merge |
| competitive_arena | adversarial_review, evaluate |
| isolated_recovery | last_good_snapshot, restore |
| retrieval_first | search_memory, similarity_rank |
| golden_path_replay | cherry_pick_golden_path, replay |
| negative_knowledge | search_failures, avoid_known_dead_ends |
| experience_cherry_pick | cherry_pick_experience, preserve_provenance |
| cognitive_merge | experience_packets, knowledge_graph, reviewed_apply |
| belief_truth_maintenance | belief_provenance, contradiction_check |
| memory_compilation | compile_memory, source_refs |
| stdp_plasticity | stdp_update, causal_weighting |
| memory_sleep_cycle | prune_and_scale, context_compaction |
| controlled_lamarckian_learning | infer_traits, replicate, promote_trait |
| evidence_based_breeding | phenotype_evidence, breed, validate_child |
| plasmid_divergent_optimization | plasmid_divergent_fork, pareto_select, assimilate_plasmid |
| zero_trust | sandbox, permissions, taint_tracking |
| tool_output_validation | execution_receipt, artifact_hash, belief_gate |
| circuit_breaker | failure_window, open, half_open |
| apoptosis | checkpoint, terminate, autopsy |
| cryptobiosis | freeze_spore, persist, rehydrate |
| checkpoint_regeneration | last_good_snapshot, restore, alternate_genome |
| axolotl_regeneration | assess_regeneration, plan_regeneration, prepare_cognitive_learning, execute_regeneration, validate_equivalence, promote_cognitive_candidate |
| active_redundancy | hot_spare, health_switch |
| dlq_autopsy | dead_letter_queue, forensic_autopsy |
| cyber_immunity | negative_selection, quarantine, threat_memory |
| autotomy_honeypot | decoy_branch, observe, destroy_decoy |
| entropy_sentinel | shannon_entropy, drift_threshold |
| communication_loop_detection | message_graph, cycle_detection, artifact_gate |
| execution_guardrails | iteration_limit, token_limit, time_limit, uncertainty_limit |
| active_abstention_human_approval | uncertainty_gate, approval_request |
| autophagy_cleanup | dag_mark_sweep, worktree_cleanup, cas_gc |
| echolocation_probe | probe_system, observe_response, infer_hidden_structure, adapt_next_action |
| scent_trace | follow_trace_gradient, reinforce_causal_trail, falsify_false_trail |
| foveal_scan | peripheral_watch, focus_region, verify_focus |
| vibration_sense | detect_weak_signal, amplify_anomaly, confirm_signal |
| landmark_navigation | build_landmark_map, navigate_by_landmark, return_to_safe_point |
| homing_return | safe_checkpoint, return_to_safe_point, validate_return |
| stigmergic_mark | deposit_trace, reinforce_trace, evaporate_trace |
| distributed_limb_probe | assign_local_probe, collect_limb_signal, arbitrate_limb_feedback |
| waggle_recruitment | publish_waggle_signal, validate_recruitment, allocate_quorum_budget |
| immune_challenge | adversarial_challenge, permission_challenge, promotion_quarantine |
| feign_inert_state | reduce_attack_surface, observe_threat_persistence, restore_visibility |
| energy_foraging | estimate_patch_yield, compare_metabolic_cost, select_next_patch |
