# Types de workers GenOS

Pour le chemin Codex, les contrôles d'exécution observables et leurs limites sont
décrits dans l'[ADR du 12 décembre 2026](../adr/2026-12-12-contrats-workers-codex-observables.md).
Les itérations y comptent les tours du CLI, pas la cognition interne. Un artefact
typé reste distinct d'une preuve métier indépendante.

Mise à jour du 2026-11-15 : les 20 types disposent de méthodes natives structurées. Le [catalogue des méthodes exécutables](execution-native-workers.md) précise leurs entrées et leurs limites ; la [matrice de qualification](../06-qualite-preuves/qualification-workers.md) sépare les tests de méthode des preuves de mission et des oracles indépendants. Les campagnes historiques à 19 types précèdent l'ajout de `math_worker` et doivent être lues comme telles.

**Frontière d'exécution actuelle :** le backend Node.js est le runtime worker exécutable : il planifie les affectations, dispatch les workers, supervise leurs missions et valide leurs résultats. `crates/genos-worker` fournit des contrats, presets, dossiers typés et primitives de cycle Rust, mais ce crate n'est pas raccordé au dispatch actif. Les sections Rust ci-dessous décrivent ces modèles et leurs tests, pas un second runtime de production.

- **Statut** : La campagne locale du 2026-09-25 couvrait les contrats des 19 kinds avec `qwen2.5:14b` ; elle ne mesurait ni les exécuteurs déterministes ni la parité avec des agents concurrents. Les contrats Rust et Node gardent des sémantiques distinctes ; la délégation du sous-orchestrateur n'a pas été exercée par cette campagne comme mission parent-enfant réelle.
- **Portée** : runtime exécutable et dispatch Node (`agentFleetWorkers`, `agentRuntimeAdapter`, barrières de preuve) ; modèles de contrats et de cycle Rust dans `crates/genos-worker`, non raccordés au dispatch.
- **Dernière revue** : 2026-09-25

---

## 1. Définition

Les **types de workers** GenOS sont les 20 profils de contrat utilisés pour caractériser les agents enfants. Ils répondent à la question : *quel contrat d'autorité, de cognition, de mémoire, de communication et de preuves s'applique à un agent enfant pour une mission donnée ?* Aujourd'hui, le runtime Node applique ses contrats et exécute les missions ; le modèle Rust parallèle n'est pas appelé par le dispatch.

Contrairement à un simple rôle de mission (`implementation`, `analyst`, `frontend_developer`), un type de worker porte un contrat d'autorité et de preuve. Dans le runtime actuel, ce contrat est résolu et appliqué par le backend Node, puis vérifié à la barrière de preuves par un artefact typé avec provenance. Le `WorkerRuntimeContract` Rust est un modèle de contrat distinct : il n'est pas lu par le dispatch Node.

### 1.1 Principe fondateur

$$\text{Worker} : \text{Mission} \times \text{Contrat} \times \text{Lease} \mapsto \text{Dossier typé}$$

Le worker vise, pour toute mission et tout contexte, un dossier **valide** (artefact attendu conforme), **sourcé** (provenance présente) et **borné** (scope, budget, itérations respectés). Il ne prétend jamais qu'un transport réussi vaut décision valide : un succès sans preuve n'est pas un succès vérifié.

Les implémentations actuelles se répartissent ainsi :

1. **Runtime effectif Node** (`backend/src/services/agents/workerKindService.js`, `agentFleetWorkers.js`, `agentRuntimeAdapter/`, `workerEvidenceBarrier*.js`) : catalogue, contrat reconstruit côté serveur, dispatch, supervision et contrôle de preuve.
2. **Modèle Rust non raccordé** (`crates/genos-worker`) : `WorkerRuntimeContract`, presets, `check_action`, automate de cycle et dossiers typés. Ces API s'exécutent dans les tests de ce crate, pas dans une mission worker dispatchée.

---

## 2. Spécification formelle et statut des modèles

Les formules de cette fiche ont des statuts différents. Elles sont soit des invariants vérifiables sur une structure concrète, soit des définitions opérationnelles, soit des propositions de conception. Une formule ne devient pas un théorème parce qu'elle est écrite en notation mathématique. Sauf indication explicite avec hypothèses, métriques et domaine de validité, les scores et seuils sont des heuristiques à calibrer, et les opérateurs décrivent une sémantique souhaitée plutôt qu'une garantie du runtime. Les tests de contrat démontrent seulement les cas qu'ils exécutent.

Dans cette documentation, **vérifié formellement** signifie accepté par un vérificateur de preuve avec son environnement explicite ; **invariant logiciel** signifie contrôlé par une précondition ou un validateur ; **résultat empirique** exige un protocole et des données reproductibles ; **heuristique** désigne une règle déterministe ou un score non validé ; **analogie** est un vocabulaire inspiré d'un autre domaine. Ces statuts ne sont pas interchangeables.

## 2.1 Modèle Rust `WorkerRuntimeContract` (non raccordé au dispatch)

Le contrat commun est défini dans `crates/genos-worker/src/contract.rs` (~215 lignes). Chaque preset Rust construit le même type `WorkerRuntimeContract` avec des champs différents. Le backend Node construit et applique séparément son contrat effectif ; il ne charge pas cette structure Rust.

$$\text{WorkerRuntimeContract} = \langle \text{identity}, \text{mission}, \text{niche}, \text{cognition}, \text{capabilities}, \text{authority}, \text{lease}, \text{memory}, \text{comms}, \text{resources}, \text{evidence}, \text{resilience}, \text{lifecycle}, \text{bornes} \rangle$$

Champs exacts (`contract.rs` L126-L148, `#[serde(default)]`) :

| Champ | Type Rust | Sémantique |
|---|---|---|
| `identity` | `WorkerIdentity { agent_id, parent_id, lineage, phenotype }` | `phenotype` vaut toujours `WorkerKind::name()` (vérifié par test). |
| `mission` | `WorkerMission { objective, scope, success_criteria, stop_conditions }` | `objective` et `scope` non vides exigés par `validate_contract`. |
| `niche` | `WorkerNiche { environment, function, domain }` | `environment = scope`, `function = kind.name()`, `domain = None` sauf `specialist` (`declared_niche`). |
| `cognitive_recipe` | `Option<String>` | Recette courante (`adversarial`, `divergent`, `deterministic`, …). |
| `allowed_recipe_changes` | `bool` | Seul `creative_worker` le porte à `true` dans les presets. |
| `allowed_strategies` | `Vec<String>` | `adaptive_worker` et dérivés : `["controlled_probe", "causal_bisection"]`. |
| `local_strategy_changes` | `bool` | Changements locaux autorisés ou non. |
| `expressed_capabilities` | `Vec<String>` | Ex. `niche_analysis`, `procedural_host`. |
| `requestable_capabilities` | `Vec<String>` | Capacités demandables au parent. |
| `authority` | `AuthorityProfile { read, execute, write, delegate, spawn, promote, topology_change, genome_change }` | Défaut : `read=true`, tout le reste `false` (`contract.rs` L49-L62). Aucun preset ne met `promote=true` (test `worker_presets_cannot_promote`). |
| `delegation_depth` | `u32` | `0` partout sauf `sub_orchestrator = 1` (Rust). |
| `spawn_budget` | `u32` | `0` partout sauf `sub_orchestrator = 5` (Rust). |
| `tool_lease` | `Vec<String>` | Lease courant seul : `assigned_tools`, `safe_test`, `solver`, `safe_probe`, `snapshot`, `spawn_capped`, `checkpoint_restore`. |
| `memory` | `MemoryProfile { working, episodic, semantic, procedural, ancestral }` | Défaut `working:true, episodic:true, semantic:"bounded", procedural:"bounded", ancestral:false`. |
| `comms` | `CommsProfile { policy, allowed_targets, max_messages }` | Socle `parent_only`, `[]`, `8`. Variantes : `signal_on_finding` (daemon), `bridge` + `32` (liaison). |
| `resources` | `ResourceBudget { tokens, time_ms, cpu_ms }` | Socle `8000 / 300_000 / 60_000`. Variantes : `procedural` et `formal` `tokens=0`, `sub_orchestrator` `tokens=20_000`. |
| `evidence` | `EvidenceSpec { required_artifacts, provenance_required }` | Toujours non vide ; `provenance_required=true` dans le socle. |
| `resilience` | `ResilienceSpec { max_retries, checkpoint_each_n_steps }` | Reprises et points de reprise. |
| `lifecycle` | `LifecycleSpec { ttl_ms, max_iterations }` | `scout=1`, `bounded=10`, `adaptive=20`, `verifier=5`, `medical=8`, `recovery=3`, `sub_orchestrator=30`, `daemon=None` (illimité). |
| `max_strategy_changes` | `u32` | `adaptive=3`, autres `0` sauf héritage. |
| `max_cognitive_changes` | `u32` | `adaptive=2`, `creative=2`, autres `0` sauf héritage. |

**Invariant structurel (Rust)** :

$$\forall c \in \text{WorkerRuntimeContract} : c.\text{evidence.required\_artifacts} \neq \emptyset \land (c.\text{authority.spawn} \Rightarrow c.\text{spawn\_budget} > 0 \land \text{``spawn\_capped''} \in c.\text{tool\_lease})$$

Validé par `validate_contract()` (`contract.rs` L208-L215) qui agrège `check_mission` (objectif/scope non vides), `check_spawn_coherence` (spawn ⇒ budget + lease + tokens ; non-spawn ⇒ budget `0` ; `delegate ⇔ delegation_depth > 0`), `check_evidence` (artefacts non vides) et `check_lease` (`execute ⇒ tool_lease` non vide).

### 2.2 AgentPhenotype, WorkerKind et familles

Définis dans `crates/genos-worker/src/phenotype.rs` (~279 lignes). Le principe ADR 0043 est : **un même génome, des phénotypes différenciés**. Tout nouveau type = un phénotype + un preset, pas une classe.

$$\text{AgentPhenotype} = \langle \text{persistence}, \text{cognition}, \text{epistemic\_role}, \text{specialization}, \text{organizational\_role}, \text{adaptation}, \text{delegation\_depth}, \text{spawn\_budget}, \text{memory}, \text{communication}, \text{authority} \rangle$$

Enums exacts :

- `Persistence` : `Ephemeral | Mission | Resident`.
- `CognitionMode` : `Deterministic | Bounded | Adaptive | Creative`.
- `EpistemicRole` : `Producer | Verifier | Adversary | Experimenter | Synthesizer`.
- `OrgRole` : `None | Liaison | SubOrchestrator`.
- `AdaptationLevel` : `None | Local | BoundedCollective`.
- `WorkerFamily` : `Sensory | Execution | Epistemic | AdaptiveRepair | Organizational`.

Les 20 `WorkerKind` exacts (`phenotype.rs`, `all()`, `name()`, `family_of()`) :

| # | Variante Rust | `name()` canonique | Famille |
|---|---|---|---|
| 1 | `ScoutCell` | `scout_cell` | Sensory |
| 2 | `ResidentDaemon` | `resident_daemon` | Sensory |
| 3 | `BoundedWorker` | `bounded_worker` | Execution |
| 4 | `AdaptiveWorker` | `adaptive_worker` | Execution |
| 5 | `Specialist` | `specialist` | Execution |
| 6 | `ProceduralExecutor` | `procedural_executor` | Execution |
| 7 | `SymbioticWorker` | `symbiotic_worker` | Execution |
| 8 | `VerifierWorker` | `verifier_worker` | Epistemic |
| 9 | `RedWorker` | `red_worker` | Epistemic |
| 10 | `ExperimentalWorker` | `experimental_worker` | Epistemic |
| 11 | `FormalWorker` | `formal_worker` | Epistemic |
| 12 | `MathWorker` | `math_worker` | Epistemic |
| 13 | `SynthesisWorker` | `synthesis_worker` | Epistemic |
| 14 | `CreativeWorker` | `creative_worker` | AdaptiveRepair |
| 15 | `MedicalWorker` | `medical_worker` | AdaptiveRepair |
| 16 | `RecoveryWorker` | `recovery_worker` | AdaptiveRepair |
| 17 | `ForensicWorker` | `forensic_worker` | AdaptiveRepair |
| 18 | `LiaisonWorker` | `liaison_worker` | Organizational |
| 19 | `TeachingWorker` | `teaching_worker` | Organizational |
| 20 | `SubOrchestrator` | `sub_orchestrator` | Organizational |

`default_phenotype()` (`phenotype.rs` L190-L261) donne les différenciations : `ScoutCell` (`Ephemeral, Deterministic, memory="none"`), `ResidentDaemon` (`Resident, Bounded, memory="territory"`), `AdaptiveWorker`/`Specialist` (`Adaptive + Local`), `ProceduralExecutor` (`Deterministic`), `VerifierWorker` (`Verifier`), `RedWorker` (`Adversary`), `ExperimentalWorker` et `FormalWorker` (`Experimenter`, `Formal` + `Deterministic`), `SynthesisWorker` (`Synthesizer`), `CreativeWorker` (`Creative + Local`), `Medical/Recovery/Forensic` (`Adaptive + BoundedCollective`), `LiaisonWorker`/`TeachingWorker` (`OrgRole::Liaison`, comms `bridge` / mémoire `cultural`), `SubOrchestrator` (`SubOrchestrator + BoundedCollective + depth=1 + budget=5`).

Fonctions de plasticité : `niche_fit(phenotype, niche) = 1.0` si niche égale, `0.2` si différente, `0.5` si aucune spécialisation ; `dedifferentiate()` clone avec `specialization=None, cognition=Adaptive, adaptation=Local`.

### 2.3 Automate de cycle Rust (modèle non exécuté par le runtime Node)

Défini dans `crates/genos-worker/src/cycle.rs`. Ordre nominal : `INCARNATE → LOAD → PERCEIVE → … → ACT → EVIDENCE → MEMOIRE → COMMUNICATION → CONTINUE / ADAPT / ESCALATE / COMPLETE / EXHAUST`.

Les 18 `CycleStep` exacts : `Incarnate, LoadSelf, LoadMission, LoadAuthority, Perceive, UpdateEpistemics, RetrieveMemory, CheckRegulation, SelectRecipe, SelectStrategy, SelectProcedures, Act, CollectReceipts, AssessEvidence, UpdateMemory, Communicate, Review, Done`. `next()` chaîne linéairement jusqu'à `Done`.

$$\text{review} : \text{WorkerState} \times \text{ReviewDecision} \mapsto \{\text{Continue}, \text{Adapt}, \text{RequestCapability}, \text{Escalate}, \text{Completed}, \text{Exhausted}\}$$

`success` n'aboutit à `Completed` que si un `WorkerDossier` typé passe `is_verified_success()` : statut `Completed`, références d'artefact et provenance non vides. Un succès sans dossier valide escalade vers `Communicate`. Le budget (`tokens_spent ≥ token_budget`) ou les itérations (`iteration ≥ max_iterations`) épuisés sans dossier vérifié produisent `Exhausted`, distinct de `Completed`. `Continue|Adapt` incrémente `iteration` et repart à `Perceive` ; `RequestCapability|Escalate` va à `Communicate` ; `Completed|Exhausted` va à `Done`.

`WorkerState` porte `step, iteration, max_iterations (défaut 10), tokens_spent, token_budget (défaut 8000), strategy_changes / max (défaut 3), cognitive_changes / max (défaut 2), recipe_trajectory, strategy_trajectory, receipts`. `record_strategy_change` / `record_cognitive_change` refusent (`false`) au-delà du plafond, sinon incrémentent et tracent. Cet automate reste une primitive Rust; aucune étape n'est automatiquement appelée par le dispatch Node.

Ce cycle est une **définition opérationnelle candidate côté Rust** : le backend Node n'exécute pas `cycle.rs` tel quel ; il applique un pipeline mission + barrière de preuves décrit en §8-§9. Ne pas présenter le cycle comme exécuté par Node.

### 2.4 Dossiers typés

Définis dans `crates/genos-worker/src/dossier.rs` (~145 lignes). Principe : le parent consomme un `WorkerDossier` typé + artefacts spécialisés, jamais du texte libre.

`WorkerDossier` : `worker_id, objective, scope, status: WorkerStatus, progress, claims, artifacts, tests, receipts, provenance, unresolved, confidence, rejected_hypotheses, actions_taken, strategy_trajectory, cognitive_trajectory, tokens_spent, requested_capabilities, escalation, recommendations, health`. `WorkerStatus` est sérialisé en minuscules (`completed`, `blocked`, …). `is_verified_success()` exige `Completed` ainsi qu'au moins une référence non vide à un artefact et à une provenance. Cette vérification est une API Rust locale et n'est pas appelée par le runtime Node.

Artefacts spécialisés exacts :

| Artefact | Champs Rust | Rôle |
|---|---|---|
| `ScoutObservation` | `question, territory, observations, confidence, evidence_refs, uncertainties` | Observation sourcée. |
| `VerificationReport` | `claim, verdict: Accept\|Reject\|Unresolved, counterexamples, provenance_ok, uncertainty` | Verdict ternaire ; `unresolved(claim)` donne `Unresolved, provenance_ok=false, uncertainty=1.0`. |
| `CreativeCandidate` | `hypothesis, novelty, expected_value, assumptions, falsification_test, provenance` | Jamais promu directement (commentaire code). |
| `ClinicalReport` | `caseScope, differentialConsiderations, evidence, uncertainty, safetyNote` | Vignette synthétique pédagogique, sans diagnostic ni traitement individuel. Les champs inconnus sont refusés côté Rust. |
| `AdaptiveEnvelope` | `objective, scope, allowed_strategies, allowed_recipes, capability_ceiling, max_*, escalation_rules` | Plafond d'adaptation. |
| `Escalation` | `kind, reason` | Remontée au parent. |

### 2.5 Invariants et vérification des actions

Annoncés comme « 20 règles universelles » (`lib.rs`, `invariants.rs` L1), **encodés réellement comme 8 numéros** dans `crates/genos-worker/src/invariants.rs` (~146 lignes) : règles `1, 2, 4, 5, 6, 8, 13, 15`, plus règle `9` via `is_verified_success`. Les règles `3, 7, 10, 11, 12, 14, 16-20` sont absentes du fichier : ce sont des objectifs de conception, pas des validateurs concrets. Cette fiche ne les présente pas comme appliqués.

`ActionRequest` : `kind, uses_lease, tool, wants_spawn, wants_delegate, wants_promotion, active_spawn_count, requested_delegation_depth, wants_authority_gain, wants_topology_change, wants_genome_change, scope, has_receipt`.

Checks privés appelés par `check_action()` :

- `check_authority_gain` : `wants_authority_gain ⇒ deny(1)` ; `wants_promotion ∧ ¬authority.promote ⇒ deny(4)` ; `wants_topology_change ∧ ¬topology_change ⇒ deny(5)` ; `wants_genome_change ∧ ¬genome_change ⇒ deny(6)`.
- `check_lease` : `uses_lease ∧ (tool=None ∨ tool ∉ tool_lease) ⇒ deny(2, "outil hors lease courant")`.
- `check_spawn` : `wants_spawn ∧ ¬authority.spawn ⇒ deny(8)` ; `∧ ¬uses_lease ⇒ deny(2)` ; `active_spawn_count ≥ spawn_budget ⇒ deny(8, "budget de spawn épuisé")` ; `requested_delegation_depth > delegation_depth ⇒ deny(8)`.
- `check_delegate` : symétrique (permission, lease, profondeur).
- `check_scope` : `scope ≠ mission.scope ⇒ deny(13, "travail hors scope : signaler au parent")`.
- `check_receipt` : toute action impactante (`write, spawn, delegate, promote, topology, execute`) sans `has_receipt ⇒ deny(15)`.

`is_verified_success(has_artifacts, has_provenance) = has_artifacts ∧ has_provenance` (règle 9).

---

## 3. Les 20 presets Rust : garanties encodées

Source : `crates/genos-worker/src/presets.rs` (~299 lignes). Chaque fabrique prend un unique `PresetInput { agent_id, parent_id, objective, scope }` (contrainte ≤ 3 paramètres). Le socle `base_contract()` donne à tous : `phenotype=kind.name()`, `mission={objective, scope}`, `niche={scope, kind}`, `comms={parent_only, [], 8}`, `resources={8000, 300_000, 60_000}`, `evidence={["dossier"], provenance:true}`.

Table fidèle au code (identifiant → deltas → artefact attendu vérifié par `tests.rs` L31-L57) :

| Identifiant | Fabrique | Garantie du preset | Artefact attendu |
|---|---|---|---|
| `scout_cell` | `scout_preset` | Lecture seule, mémoire `working:true, episodic:false, semantic/procedural:"none"`, `max_iterations=1`. | `scout_observation` |
| `resident_daemon` | `daemon_preset` | `read+execute`, lease `["safe_probe","snapshot"]`, `comms="signal_on_finding"`, `max_iterations=None` (illimité). | `dossier` (socle) |
| `bounded_worker` | `bounded_preset` | `read+execute`, lease `["assigned_tools"]`, `max_iterations=10`, sans spawn. | `dossier` |
| `adaptive_worker` | `adaptive_preset` (= bounded +) | `local_strategy_changes=true`, `allowed=["controlled_probe","causal_bisection"]`, `max_strategy=3, max_cognitif=2`, `itérations=20`. | `dossier` |
| `specialist` | `specialist_preset` (= adaptive +) | `niche.domain="declared_niche"`, `expressed=["niche_analysis"]`. | `dossier` |
| `procedural_executor` | `procedural_preset` | `execute=true`, lease `["solver"]`, `recipe="deterministic"`, `tokens=0` (zéro LLM). | `dossier` |
| `symbiotic_worker` | `symbiotic_preset` (= bounded +) | `expressed=["procedural_host"]` ; autorité = intersection hôte (commentaire). | `dossier` |
| `verifier_worker` | `verifier_preset` | `read+execute`, lease `["safe_test"]`, `itérations=5`, sans écriture. | `verification_report` |
| `red_worker` | `red_preset` (= verifier +) | `recipe="adversarial"` ; jamais de promotion directe (aucun preset ne met `promote=true`). | `verification_report` |
| `experimental_worker` | `experimental_preset` (= bounded +) | Hypothèse → protocole → mesures. | `experiment_record` |
| `formal_worker` | `formal_preset` (= procedural +) | Hérite `tokens=0`, `lease=["solver"]`, `recipe="deterministic"`. | `formal_certificate` |
| `math_worker` | `math_preset` (= procedural +) | Hérite `tokens=0`, exécution native et certificat lié au reçu du solveur. | `formal_certificate` |
| `synthesis_worker` | `synthesis_preset` | Lecture seule, synthèse sans écraser les désaccords. | `synthesis_dossier` |
| `creative_worker` | `creative_preset` | Lecture seule, `recipe="divergent"`, `allowed_recipe_changes=true`, `max_cognitif=2`. | `creative_candidate` |
| `medical_worker` | `medical_preset` (= verifier +) | `itérations=8`, rapport pédagogique sur une vignette synthétique, sans diagnostic ni traitement individuel. | `clinical_report` |
| `recovery_worker` | `recovery_preset` (= bounded +) | Lease `["checkpoint_restore"]`, `itérations=3`. | `dossier` |
| `forensic_worker` | `forensic_preset` (= verifier +) | Autopsie causale post-incident. | `causal_dossier` |
| `liaison_worker` | `liaison_preset` | Lecture seule, `comms={bridge, 32}`. | `dossier` |
| `teaching_worker` | `teaching_preset` | Lecture seule. | `training_packet` |
| `sub_orchestrator` | `suborchestrator_preset` (= adaptive +) | `delegate=true, spawn=true`, lease `["spawn_capped"]`, `depth=1, budget=5`, `tokens=20_000`, `itérations=30`. Seul preset avec spawn/delegate. | `dossier` |

`preset_for(kind, input)` dispatche exhaustivement les 20 branches. Tests Rust (`tests.rs`, 16 tests) : chaque kind a `phenotype==name()`, `evidence` non vide, `validate_contract==[]` ; table des 20 artefacts ; `scout` lecture seule éphémère ; `sub` spawn borné vs `bounded` sans spawn ; aucun preset ne promeut ; spawn/délégation plafonnés ; `procedural` zéro token ; familles couvrant tous les kinds ; changements bornés ; routage `review` ; dossier exige preuves ; `niche_fit`/`dedifferentiate` ; objectif/scope validés.

Ces garanties sont **encodées par le preset** ; elles ne prouvent pas à elles seules leur application par les deux runtimes (voir §5 et §45).

---

## 4. Architecture Node : registre, phénotypes et contrats effectifs

### 4.1 Catalogue canonique Node

Source : `backend/src/services/agents/workerKindService.js`. `KINDS` gèle les 20 triplets `[famille, artefact, authorityPhenotype]` :

```
scout_cell: Sensory / scout_observation / ScoutCell
resident_daemon: Sensory / dossier / ResidentDaemon
bounded_worker: Execution / dossier / BoundedWorker
adaptive_worker: Execution / dossier / AdaptiveWorker
specialist: Execution / dossier / Specialist
procedural_executor: Execution / dossier / BoundedWorker
symbiotic_worker: Execution / dossier / BoundedWorker
verifier_worker: Epistemic / verification_report / Verifier
red_worker: Epistemic / verification_report / Verifier
experimental_worker: Epistemic / experiment_record / BoundedWorker
formal_worker: Epistemic / formal_certificate / BoundedWorker
synthesis_worker: Epistemic / synthesis_dossier / Verifier
creative_worker: AdaptiveRepair / creative_candidate / BoundedWorker
medical_worker: AdaptiveRepair / clinical_report / Verifier
recovery_worker: AdaptiveRepair / dossier / BoundedWorker
forensic_worker: AdaptiveRepair / causal_dossier / Verifier
liaison_worker: Organizational / dossier / BoundedWorker
teaching_worker: Organizational / training_packet / ScoutCell
sub_orchestrator: Organizational / dossier / SubOrchestrator
```

Seuls 7 profils d'autorité distincts sont réutilisés côté Node (`ScoutCell, ResidentDaemon, BoundedWorker, AdaptiveWorker, Specialist, Verifier, SubOrchestrator`). Les types sans profil dédié sont projetés sur un profil existant, sans prétendre que cela équivaut à un phénotype Rust spécialisé.

`ROLE_ALIASES` (19 entrées au 2026-09-25) : `implementation→bounded_worker`, `frontend_developer→bounded_worker`, `independent_reviewer→verifier_worker`, `neutral_observer→scout_cell`, `verifier→verifier_worker`, `red_team→red_worker`, `blue_team→bounded_worker`, `analyst→bounded_worker`, `recovery_specialist→recovery_worker`, `contract_auditor→verifier_worker`, `strategist→sub_orchestrator`, `literary_author/direct_author/planned_author/dramaturg→creative_worker`, `literary_critic→verifier_worker`, `ux_designer/backend_architect/security_engineer→specialist`.

`PROMPT_RULES` (19 consignes, une par kind) : ex. `scout_cell` « Observe only… », `bounded_worker` « Complete only the assigned scope using the current tool lease… », `verifier_worker` « Verify independently and return Accept, Reject, or Unresolved… », `creative_worker` « …do not promote it », `sub_orchestrator` « Coordinate only this subgraph; do not alter global topology or promote results; honor spawn and depth ceilings. » Cette dernière consigne rappelle les limites, mais ne confère pas elle-même l'autorité : celle-ci vient du contrat Node persistant et du dispatcher borné (§4.3 et §5.3).

### 4.2 Phénotypes Node réellement stockés

Source : `backend/src/services/agents/phenotypeRegistryService.js` (261 lignes). Seulement **9 objets gelés** : `ScoutCell, BoundedWorker, AdaptiveWorker, Specialist, Verifier, SubOrchestrator, Orchestrator, ResidentDaemon, Reconciler`. `listPhenotypes()` ne retourne que ces 9.

| Phénotype | spawn / delegate / write / strategy | Budget / profondeur |
|---|---|---|
| `ScoutCell` | tous faux | `0 / 0` |
| `BoundedWorker` | tous faux | `0 / 0` |
| `AdaptiveWorker` | `strategy:true` seul | `0 / 0` |
| `Specialist` | `write:true` | `0 / 0` |
| `Verifier` | `read/analyze/execute` seuls | `0 / 0` |
| `SubOrchestrator` (brut) | `write/spawn/delegate/strategy:true` | `5 / 1` |
| `Orchestrator` | `FULL_AUTHORITY` | `12 / 2` |
| `ResidentDaemon` | `spawn:false, execute:false` | `0 / 0` |
| `Reconciler` | `write:true` | `0 / 0` |

`getPhenotype(id)` : lookup direct, sinon normalisation → `KINDS`/`ROLE_ALIASES` → `kindDefinition` → base `authorityPhenotype` + `applyAuthorityOverrides`, avec identifiant synthétique PascalCase. C'est ce qui crée les phénotypes virtuels (`ProceduralExecutor`, `RedWorker`, …) sans les stocker. `buildWorkerContract('sub_orchestrator')` est volontairement non délégant par défaut. La création persistée par `agentFleetWorkers` applique ensuite `grantBoundedDelegation`; le dispatch dédié exige ce contrat borné et non expiré.

`Orchestrator` n'est pas un type de worker dans `WorkerKind`. `Reconciler` est une extension Node hors des 20 canoniques.

### 4.3 Contrat Node effectif et overrides

`AUTHORITY_OVERRIDES` (6 entrées) : `resident_daemon:{execute:true}`, `specialist:{write:false}`, `creative_worker:{execute:false}`, `synthesis_worker:{execute:false}`, `liaison_worker:{execute:false}`, `sub_orchestrator:{write:false, spawn:false, delegate:false}`. Ce sont les valeurs du contrat de base; seule la fabrique persistante du `sub_orchestrator` peut ensuite appeler `grantBoundedDelegation()`.

`applyAuthorityOverrides(kind, profile) = {…profile, write:false, …OVERRIDES[kind]}` — `write:false` forcé par défaut.

`buildWorkerContract(kind, mission)` : `getAuthorityProfile(phenotype)` + overrides + `mission:{objective, scope, methodContract}` + `identity:{workerKind, parentId}` + `assignment` + `version:1`. Le contrat de base force `spawn/delegate/topology=false` et `spawnBudget=0, delegationDepth=0`; `grantBoundedDelegation()` constitue une seconde étape explicite pour un `sub_orchestrator` persistant. La stratégie est vraie seulement pour `adaptive_worker|specialist|sub_orchestrator`; les limites de base incluent `maxIterations=scout?1 : sub?30 : null`. Sans allocation explicite, un worker modèle reste limité à 8 000 jetons. Une allocation explicite des profils `verifier_worker`, `forensic_worker` et `liaison_worker` est plafonnée à 40 000 jetons pour couvrir le contexte du runtime supervisé et les échanges MCP.

Fonctions : `normalize()` (trim + camel→snake + `[\s-]`→`_` + minuscules), `resolveWorkerKind(explicit, role)` (explicite inconnu ⇒ `UNKNOWN_WORKER_KIND` ; sinon kind direct, alias, ou défaut sûr `bounded_worker` pour les chemins génériques), `kindDefinition()`, `promptRule()`, `evidenceRule()` (via `workerArtifactContract.artifactInstruction`). Les topologies utilisent d'abord le sélecteur par capacités décrit en §14.1.

---

## 5. Activation : incarnation, persistance et verrou au démarrage

### 5.1 Persistance

Le type et le contrat dérivé sont persistés dans `agents.metadata_json = JSON.stringify({workerKind, workerContract})` via `backend/bin/orchestratorActions.cjs` (`insertWorker`) et `backend/src/services/agentFleetWorkers.js` (`workerInsertValues`, `workerIdentity`) avec `execution_mode='worker'`, prompt, scope et identifiant d'orchestrateur parent.

### 5.2 Reconstruction serveur (jamais confiance au JSON stocké sauf mission)

Principe ADR 0064 : « l'incarnation reconstruit le contrat côté serveur ; les données fournies par l'appelant ne définissent pas l'autorité ».

- `agents/workerContractEnforcement.js` (`enforcePersistedWorkerTool`) : relit `execution_mode, metadata_json, role, parent_agent_id`, reconstruit les plafonds canoniques du type, refuse toute autorité ou ressource supplémentaire, toute preuve obligatoire supprimée et toute divergence de parent, puis autorise l'outil. Une délégation `sub_orchestrator` exige toujours son contrat borné non expiré.
- `agentRuntimeAdapter/missionBootstrap.js` (`resolveWorkerIdentity`) : recalcule le kind, `WORKER_KIND_MISMATCH` si divergence, puis contrôle le contrat persistant. Un contrat délégant n'est accepté que pour `sub_orchestrator` avec profondeur 1, budget d'enfants conforme, limites présentes et expiration future; toute autre délégation échoue au boot.
- `agents/agentIncarnationService.js` (`incarnateAgent`) : écrase `request.workerKind/workerContract` par `resolve + build` ; `computeLease` (rôle/caps → DNA → phénotype → provided, `stripOrchestrate`) ; `setupAuthority` (`allowFileEdits = ap.allowFileEdits ∧ contract.authority.write`, `permittedToolSet`, `executionMode:'worker'`).
- `orchestratorDispatchService.js` (`buildWorkerMission`) : même pattern + injection `Worker kind: X. promptRule(X)` dans le prompt.
- `agentAuthorityService.js` : expose seulement `agent.workerKind` ; ne fait pas confiance à l'autorité stockée ; un `execution_mode==='worker'` ne peut pas devenir orchestrateur (`ORCHESTRATOR_REQUIRED`), exige `parent_agent_id==orchestratorId` et même `workspace_id`.

### 5.3 Dispatch réel générique

`agentFleetWorkers.js` (`createAutonomousWorkers`) : validation des affectations (limite garage), résolution du kind, insertion du worker et compensation en erreur. Pour `sub_orchestrator`, `workerInsertValues` appelle `grantBoundedDelegation()` avant persistance. Le dispatcher dédié `subOrchestratorDispatchService` impose une allowlist de quatre kinds enfants, cinq enfants au plus, un budget plafonné à 10 000 tokens et une attente du résultat avec validation d'artefact. Les autres kinds gardent le contrat de base non délégant.

---

## 6. Rôles de mission, exécuteurs et topologies : ce qui n'est pas un type

- Les rôles de mission (`implementation`, `independent_reviewer`, `analyst`, `frontend_developer`, `strategist`, `dramaturg`, …) décrivent une affectation. Dans les chemins génériques, ils peuvent être résolus via `ROLE_ALIASES` ou `KINDS` direct, sinon `bounded_worker` par défaut. Les huit topologies appliquent plutôt leurs exigences de rôle et de méthode par capacités (§14.1). Les rôles ne sont pas des identifiants `WorkerKind`.
- `local`, `codex`, `caller_mcp` désignent un exécuteur ou un chemin d'exécution (`cognitiveExecutor.js`, `missionLease.js`), pas un phénotype. `caller_mcp` exige `GENOS_MCP_SAMPLING_URL` sinon `MCP_SAMPLING_UNAVAILABLE`.
- Les topologies (Trinity, A-Team, Biome, Biocénose, Holobionte, Syncytium, Rhizome, Métapopulation ; voir `docs/02-orchestration/topologies/morphogenese.md`) décrivent l'organisation d'une mission ; elles peuvent affecter plusieurs workers sans créer de nouveaux types canoniques.
- `procedural_executor` et `formal_worker` utilisent désormais le runtime natif avec zéro token. Une méthode non enregistrée reste refusée avec `WORKER_EXECUTOR_UNAVAILABLE` ; les méthodes `lpt`, `subset_sum`, `check_arithmetic`, `formal_proof` et `theorem_proving` sont raccordées sous leurs préconditions respectives.
- `authorityMatrixService.js` expose 13 dimensions (`read, analyze, signal, execute, write, delegate, spawn, promote, mutate, topology, strategy, escalate, reconcile`) et 8 profils canoniques + `Reconciler` hors-spec. C'est un lookup pur sans effet de bord. `can('SubOrchestrator','spawn')===true` mais `can('sub_orchestrator','spawn')===false` après overrides.

---

## 7. Allocation : budgets, leases et plafonds

### 7.1 Budgets par preset Rust (conception)

$$\text{budget} = \langle \text{tokens}, \text{time\_ms}, \text{cpu\_ms} \rangle$$

Socle `8000 / 300_000 / 60_000`. Variantes : `procedural` et `formal` `tokens=0` (zéro LLM, solveur seul) ; `sub_orchestrator` `tokens=20_000`, `depth=1`, `budget=5`, `itérations=30` ; `daemon` itérations illimitées (`None`) ; `scout=1`, `bounded=10`, `adaptive=20`, `verifier=5`, `medical=8`, `recovery=3`.

`WorkerState` applique `tokens_spent ≥ token_budget ⇒ Terminate` et `iteration ≥ max_iterations ⇒ Terminate`, avec trajectoires `recipe_trajectory` / `strategy_trajectory` et `receipts` tracés.

### 7.2 Baux d'outils fail-closed côté Node

`missionBootstrap` applique les plafonds `resources.maxTokens` et `resources.maxTimeMs` au budget normalisé et au délai de mission des workers. Pour `resident_daemon`, le plafond Node est de 30 minutes par mission, sans borne d'itérations dans le preset. `maxCpuMs` est mesuré sur l'arbre de processus du runtime et, sauf plafond explicite du type de worker, suit `maxTimeMs`. `limits.maxIterations` reste une donnée de contrat sans compteur d'exécution Node dédié.

- `toolLeasePolicy.js` : `WORKER_BASE_LEASE` restreint, `ORCHESTRATOR_CORE_LEASE` large. `restrictProvidedLease` ne peut que restreindre ; `genos_orchestrate` toujours retiré.
- `missionLease.js` (`enforceMissionToolLease`) : fraîcheur du bail (`AGENT_TOOL_LEASE_STALE`), dérivation, restriction, et si `contract.authority.execute===false ⇒ toolLease=[]` (concerne `ScoutCell`, `ResidentDaemon` brut, `creative/synthesis/liaison` après overrides).
- `workerContractEnforcement.js` : `AUTHORITY_TOOLS = {spawn:[genos_create, genos_fork, genos_delegate_worker], promote:[genos_record_decision, genos_merge], topology:[genos_change_organization, genos_topology_session], strategy:[genos_change_strategy], write:[genos_run, genos_execute_primitive]}`, `toolAction()` défaut `execute`, `assertWorkerToolAllowed()` ⇒ `WORKER_CONTRACT_DENIED` (403 via `mcpController.js` `resolveToolAuthorization`, avant `platformSafety`, audit et circuit-breaker).
- `assertRuntimeContract()` : `version!==1` ou `identity.workerKind!==kind ⇒ INVALID_WORKER_CONTRACT` ; délégation hors `sub_orchestrator` ou contrat enfant invalide/expiré ⇒ `UNSUPPORTED_WORKER_DELEGATION`.
- Après barrière, `stripDelegationTools` retire `genos_delegate_worker, genos_trinity_launch` du lease et des outils obligatoires (`synthesisOnly=true`, `dispatchWorkers=[]`).
- Bail opérateur MCP (`mcpExecutor/config.js`) : `GENOS_MCP_LEASE`, `GENOS_MCP_DISABLED_TOOLS`, `GENOS_MCP_LEASE_EXPIRES_AT`, `GENOS_MCP_EXPOSE_ALL` (fail-closed), distinct du bail agent.

---

## 8. Exécution : pipeline, dépendances et quiescence

Le seul dispatch par étapes est `workerEvidenceBarrierPipeline.js` (orchestrateur → workers, concurrent par étape, dépendances `dependsOn/pipelineStage`, handoffs typés, garage, réconciliation, quiescence). Dépendances même-étage ou inconnues ⇒ `INVALID_WORKER_DEPENDENCY` ; étape bloquée sans evidence ou status `completed` du prérequis ⇒ `WORKER_DEPENDENCY_NOT_READY` ; dernière étape `ignoreRound=true`.

Quiescence (`workerEvidenceBarrierQuiescence.js`) : `idle/blocked` comptent comme quiescents, 2 passes stables, `timeoutMs` défaut `60_000` (barrière : `workerBarrierTimeoutMs ?? min(8000, timeoutMs*0.35)` ou `60_000`), codes `WORKER_BARRIER_TIMEOUT/CANCELLED/NOT_FOUND/NO_EVIDENCE/STRICT_PARTIAL`.

`subOrchestratorService.js` (363 lignes) est un ancien chemin distinct, non raccordé : sa machine à baux en mémoire (`collectiveStateService`) n'est pas le dispatch agent SQL. Le dispatch actuellement raccordé est `agents/subOrchestratorDispatchService.js` (§5.3), qui exige l'identité persistée et `grantBoundedDelegation()`. Ne pas confondre les leases de l'ancien service avec l'autorité effective du dispatcher actif.

---

## 9. Barrière de preuves : artefact typé et provenance

### 9.1 Types d'artefacts Node

Source : `backend/src/services/agents/workerArtifactContract.js`. Les modèles de schéma et `REQUIRED_FIELDS` vivent dans le même registre ; `artifactInstruction(contract)` sérialise le schéma canonique déjà injecté par le runtime. Les artefacts spécialisés doivent être imbriqués sous `workerArtifact` ; les claims seules ne satisfont que `dossier`.

```
scout_observation: [observations]
dossier: [claims]
verification_report: [verdict, evidence]
experiment_record: [hypothesis, protocol, measurements]
formal_certificate: [claim, solver, result, solverReceipt]
synthesis_dossier: [synthesis, sources]
creative_candidate: [candidate, assumptions, falsificationTest]
clinical_report: [caseScope, differentialConsiderations, uncertainty, safetyNote]
causal_dossier: [causalChain, evidence]
training_packet: [prerequisites, steps, evidence]
```

`contentIsValid()` : `dossier` exige `claims=[{statement non vide + evidence}]` ; `verification_report` exige `verdict ∈ accept/reject/unresolved + preuve`. Le certificat formel exige un reçu identifié et sourcé. Le rapport clinique exige `caseScope=synthetic_educational`, n'accepte ni `diagnoses` ni `treatment`, et ne produit qu'un contenu pédagogique non diagnostique. `hasProvenance() = provenance ∨ evidenceRefs` via `hasEvidenceItem`. Le dispatcher et l'incarnation injectent tous deux `evidenceRule()` depuis le même contrat.

### 9.2 Validation à la barrière

`validateWorkerArtifact(dossier, worker)` : si `requiredArtifacts` vide ⇒ `true` (no-op) ; sinon pour chaque attendu, `artifact.type===attendu + champs + contenu valide + provenance`, sinon `INVALID_WORKER_ARTIFACT`. `reportOf()` cherche le dernier rapport porteur (`event.evidenceReport || payload.evidenceReport || payload.report`) en ordre inverse.

Câblage `SATISFIED` : `workerEvidenceBarrier.js` (`finishSatisfiedBarrier`) ⇒ `validateWorkerDossiers(dossiers, workers, {contract})` ⇒ `dossierValidation.js` vérifie exhaustivité (`INCOMPLETE_WORKER_EVIDENCE`) puis artefact par worker. Local : `workerEvidenceBarrierLocal.js` (chaperon immunitaire + `assertClaimsHaveEvidence`, sauf `no_answer` prouvé).

Chemin partiel dégradé : `isUsablePartialDossier = evidenceReport || noAnswerProof` — seuil volontairement plus bas que l'artefact typé. `TIMEOUT/DEGRADED ⇒ PARTIAL`, jamais `SATISFIED` en partiel (`WORKER_EVIDENCE_BARRIER_PARTIAL`). Mode strict (`strict!==false`) rejette même le partiel (`WORKER_BARRIER_STRICT_PARTIAL` / `WORKER_BARRIER_NO_EVIDENCE`). Terminaux honnêtes.

Formule du succès vérifié (règle 9) :

$$\text{is\_verified\_success} = (\text{artifacts} \neq \emptyset) \land (\text{provenance} \neq \emptyset)$$

---

## 10. Continuations : snapshots, reprises et escalades

- `CycleOutcome` du modèle Rust : `Continue` (itération++, retour `Perceive`), `Adapt` (changement borné puis `Perceive`), `RequestCapability` / `Escalate` (vers `Communicate`), `Completed` (dossier vérifié) et `Exhausted` (budget ou itérations consommés). `Escalation{kind, reason}` et `AdaptiveEnvelope` cadrent la remontée.
- Côté Node : `subOrchestratorService` définit `ESCALATION_REASONS`, `requestEscalation/evaluateEscalation/grantLease/revokeLease`, mais sans persistance SQL ni dispatch enfant : ce sont des baux mémoire, pas des continuations exécutées.
- Barrière : reprise par `retry`, `revokeLease`, dépendances `dependsOn`, handoffs typés et réconciliation ; timeouts et annulations terminaux explicites (voir §8).

---

## 11. Télémétrie : observables par worker

Par worker (Rust `WorkerDossier` + `WorkerState`) : `status, progress, claims, artifacts, tests, receipts, provenance, unresolved, confidence, rejected_hypotheses, actions_taken, strategy_trajectory, cognitive_trajectory, tokens_spent, requested_capabilities, escalation, recommendations, health`, plus `step, iteration/max_iterations, tokens_spent/budget, strategy_changes/max, cognitive_changes/max`.

Côté Node : `metadata_json.workerKind`, `workerContract` reconstruit, `promptRule` injecté, `toolLease` effectif, `evidenceReport.workerArtifact`, codes barrière (`SATISFIED/PARTIAL/TIMEOUT/STRICT_PARTIAL/INVALID_WORKER_ARTIFACT/WORKER_CONTRACT_DENIED/UNSUPPORTED_WORKER_DELEGATION/UNKNOWN_WORKER_KIND/WORKER_KIND_MISMATCH`), audit MCP et circuit-breaker.

---

## 12. Configuration

| Paramètre | Source | Effet réel |
|---|---|---|
| `GENOS_MCP_LEASE`, `GENOS_MCP_DISABLED_TOOLS`, `GENOS_MCP_LEASE_EXPIRES_AT`, `GENOS_MCP_EXPOSE_ALL` | `mcpExecutor/config.js` | Bail opérateur, fail-closed ; `exposeAll` interdit en prod sans flag unsafe. |
| `GENOS_MCP_SAMPLING_URL` | `cognitiveExecutor.js` | Exigé pour `caller_mcp`, sinon `MCP_SAMPLING_UNAVAILABLE`. |
| `workerBarrierTimeoutMs`, `timeoutMs` | `workerEvidenceBarrierQuiescence.js` | `barrier = workerBarrierTimeoutMs ?? min(8000, timeoutMs*0.35)` ou `60_000`. |
| `strict` (barrière) | `workerEvidenceBarrier.js` | `strict!==false` rejette le partiel. |
| Garage / limites d'affectation | `agentFleetWorkers.js` | Plafond d'enfants à la création. |
| Garage / capacité d'exécution | `orchestratorConfig.js`, `workerGarageService.js` | Sans surcharge : 8 actifs par orchestrateur, 12 par projet (plancher 12). Réservation transactionnelle distincte du plafond de création. |
| Garage / file et tentative | `garageAdmissionService.js`, `garageQueueStore.js`, `garageReservationGuard.js` | Mission persistée, claim à bail UUID et identité réservée ; aucun changement de `WorkerKind`, de rôle ou de lease MCP. |

Le [Garage Fabric](../02-orchestration/topologies/garage-fabric.md) applique
douze politiques de circulation aux workers existants. Les dépendances Garage
référencent des demandes terminées avec preuve, pas seulement des rôles du
pipeline. Une préemption consentie ne libère le slot qu'après arrêt confirmé
et snapshot vérifié ; la reprise conserve l'identité, restaure une nouvelle
capsule de fichiers et déduit la consommation du budget persisté. Les contrats
typés et barrières d'évidence restent requis pour la tentative courante.

Aucune variable ne réactive le spawn imbriqué. Le contrat de base est non délégant; seule l'incarnation persistée `sub_orchestrator` reçoit le contrat borné via `grantBoundedDelegation()`, puis passe par l'allowlist et les limites du dispatcher dédié.

---

## 13. Limites

### 13.1 Limites structurelles

- Le backend ne charge pas le crate Rust : il applique une **traduction Node** des invariants, pas l'implémentation Rust elle-même ; toute divergence nécessite des tests de parité (ADR 0064).
- Les profils génériques Node ne reproduisent pas toute la sémantique des presets Rust. `procedural_executor` et `formal_worker` ont un budget de zéro jeton côté Node et Rust ; leurs méthodes enregistrées sont exécutées par le runtime natif, tandis que toute méthode inconnue est refusée.
- `WorkerDossier.status` est une chaîne libre côté Rust ; seule la convention `"completed"` + artefacts + provenance vaut succès vérifié.
- `FormalWorker.default_phenotype` est `Experimenter`, pas `Verifier` : la formalisation est une expérimentation déterministe, pas une vérification indépendante.

### 13.2 Limites de transition

- Le dispatch imbriqué Node est implémenté sous forme bornée, mais sa validation de bout en bout reste incomplète : quatre kinds enfants autorisés, cinq enfants au maximum, 10 000 tokens maximum par enfant, expiration du contrat après une heure et délai d'attente de 60 secondes.
- Le test du dispatcher simule la base, la création et le superviseur; il ne démontre pas encore l'authentification d'un processus worker réel ni une mission parent-enfant réelle. Ne pas présenter ce chemin comme validé de bout en bout.
- `enforcePersistedWorkerTool` n'est appelé que dans `mcpController.resolveToolAuthorization`, pas dans le pipeline barrière lui-même.

### 13.3 Limites de ressources

- `execute:false ⇒ toolLease=[]` : concerne les profils effectifs sans exécution.
- `write:false` par défaut côté Node (même `Specialist` de base, pourtant `write:true`, est forcé à `false` sauf override ; `sub_orchestrator` forcé `write:false`).
- `validateWorkerArtifact` no-op si `requiredArtifacts` vide ; `reportOf` ne regarde que le dernier rapport porteur.

### 13.4 Limites épistémiques

- Barrière partielle ≠ preuve complète : `evidenceReport || noAnswerProof` suffit en partiel, artefact typé + provenance exigés seulement en `SATISFIED`.
- `PROMPT_RULES.sub_orchestrator` rappelle des plafonds spawn/depth; cette consigne ne confère pas l'autorité. Le contrat persistant borné et le dispatcher MCP dédié déterminent l'autorisation effective.
- `orchestratorDispatchService` n'injecte pas `evidenceRule` (seul `agentIncarnationService` le fait) : asymétrie à corriger ou à documenter comme telle.
- Les 20 invariants annoncés n'en codent que 8 (+ succès vérifié) : le reste est objectif de validation, applicable uniquement si un validateur concret l'impose.

---

## 14. Comparaisons

### 14.1 Types de workers vs rôles de mission

Les rôles décrivent *qui fait quoi* dans une mission ; les types décrivent *sous quel contrat* ; la méthode décrit *comment résoudre le problème*. Depuis l'ADR 0123, le sélecteur commun des huit topologies convertit les contraintes du rôle et du contrat de méthode en capacités requises, puis choisit un `WorkerKind` parmi les candidats qui satisfont toutes ces exigences. Les préférences ne départagent que les candidats compatibles. Un kind explicite est refusé s'il manque une capacité requise. Traiter le rôle comme identifiant de type est rejeté (ADR 0064) : les rôles restent distincts des types.

Les appels de topologie peuvent déclarer les exigences par membre dans `worker_assignments`, indexé par rôle. Exemple :

```json
{
  "worker_assignments": {
    "population_isolator": {
      "methodContract": {
        "version": 1,
        "methodId": "dynamic_programming",
        "parameters": { "objective": "minimize_makespan" },
        "requiredEvidence": ["submission.assignments", "submission.makespan"],
        "evaluator": { "id": "two_machine_scheduling_v1" }
      }
    }
  }
}
```

Le catalogue associe les méthodes connues à des capacités : programmation
dynamique, LPT, recherche locale et programmation par contraintes exigent une
procédure déterministe; recherche évolutionnaire exige une adaptation locale;
preuve formelle, expérimentation, audit adversarial, analyse causale,
récupération, synthèse et création ont chacune leur capacité. Une méthode
personnalisée doit déclarer `requiredCapabilities`. Le sélecteur combine ces
exigences avec celles du rôle, persiste `workerAssignment` et
`methodContract`, puis reconstruit et contrôle le contrat côté serveur.
`requiredEvidence` nomme des chemins dans le JSON de résultat. Le validateur
d'artefact du runtime local les vérifie avant acceptation de l'artefact. Sans
méthode explicite, le contrat porte `prompt_defined`; GenOS ne prétend alors
pas avoir vérifié l'adéquation d'un algorithme nommé dans le texte libre.

### 14.2 Types de workers vs exécuteurs

`local`, `codex`, `caller_mcp` répondent à *où/comment le code tourne* ; les types répondent à *avec quelles permissions et quelles preuves*. Un `verifier_worker` peut tourner en `local` ou via `caller_mcp` sans changer de verdict ternaire exigé.

### 14.3 Types de workers vs topologies

Les topologies (voir `morphogenese.md`) composent des organisations ; les workers les peuplent. Une A-Team ou une Trinity peut affecter plusieurs workers (`bounded`, `verifier`, `liaison`, …) sans créer de nouveaux types canoniques.

---

## 15. Références

| Document | Rôle |
|---|---|
| [ADR 0043](../adr/0043-runtime-worker-phenotypes.md) | Décision initiale sur les phénotypes et le cycle worker (19 types, 5 familles) ; voir son encadré pour l'état d'implémentation actuel. |
| [ADR 0044](../adr/0044-matrice-autorite-gates-double-runtime.md) | Matrice d'autorité Node et gates double runtime. |
| [ADR 0064](../adr/0064-registre-workerkind-node-et-dispatch.md) | Registre canonique Node et raccordement au dispatch. |
| `crates/genos-worker/src/lib.rs` | API de primitives contractuelles et d'automate Rust, non raccordée au dispatch Node. |
| `crates/genos-worker/src/contract.rs` | `WorkerRuntimeContract` et `validate_contract`. |
| `crates/genos-worker/src/phenotype.rs` | `AgentPhenotype`, `WorkerKind`, `family_of`, `niche_fit`, `dedifferentiate`. |
| `crates/genos-worker/src/cycle.rs` | Cycle universel 18 étapes, `review`, plafonds. |
| `crates/genos-worker/src/dossier.rs` | `WorkerDossier`, `ScoutObservation`, `VerificationReport`, `CreativeCandidate`, `ClinicalReport`. |
| `crates/genos-worker/src/presets.rs` | 20 fabriques `*_preset()` + `preset_for()`. |
| `crates/genos-worker/src/invariants.rs` | `check_action`, `is_verified_success`. |
| `crates/genos-worker/src/tests.rs` | 16 tests de contrat et table des 20 artefacts. |
| `backend/src/services/agents/workerKindService.js` | Catalogue Node `KINDS`, alias, consignes, overrides, `buildWorkerContract`. |
| `backend/src/services/topologyWorkerKindService.js` | Capacités de rôles et méthodes, sélection centrale et contrôles pour les huit topologies. |
| `backend/src/services/agents/phenotypeRegistryService.js` | 9 phénotypes stockés, phénotypes virtuels, `canSpawn`. |
| `backend/src/services/agents/workerContractEnforcement.js` | `AUTHORITY_TOOLS`, `assertWorkerToolAllowed`, `assertRuntimeContract`. |
| `backend/src/services/agents/workerArtifactContract.js` | 10 types d'artefacts, `validateWorkerArtifact`. |
| `backend/src/services/agents/subOrchestratorService.js` | Baux mémoire non raccordés (363 lignes). |
| `backend/src/services/agentFleetWorkers.js` | Dispatch générique réel, persistance `metadata_json`. |
| `backend/src/services/orchestratorDispatchService.js` | Construction mission worker + `promptRule`. |
| `backend/src/services/agentRuntimeAdapter/missionBootstrap.js` | Verrou `WORKER_KIND_MISMATCH` / `UNSUPPORTED_WORKER_DELEGATION`. |
| `backend/src/services/authorityMatrixService.js` | Lookup 13 dimensions, alias, `can/validateAction`. |
| [Morphogenèse](../02-orchestration/topologies/morphogenese.md) | Cadre transversal qui compose les organisations peuplées par ces workers. |
| [Noyau de contrôle morphogénétique](../02-orchestration/noyau-controle-morphogenetique.md) | Gouvernance de l'orchestrateur Rust. |
| [Épistémologie et evidence](../01-concepts/epistemologie-et-evidence.md) | Statuts preuve / heuristique / analogie. |

---

## 16. Schémas Mermaid

### 16.1 Vue d'ensemble : du kind au dossier vérifié

```mermaid
flowchart LR
  COMPOSE["Topologie<br/>rôle + methodContract"] --> SELECT["topologyWorkerKindService<br/>capacités + préférences"]
  SELECT --> RESOLVE["WorkerKind compatible"]
  GENERIC["Dispatch générique"] --> FALLBACK["resolveWorkerKind<br/>explicit > kind > alias > bounded"]
  FALLBACK --> RESOLVE
  RESOLVE --> BUILD["buildWorkerContract<br/>profil + overrides<br/>spawn/delegate/topology=false"]
  BUILD --> PERSIST["agents.metadata_json<br/>workerKind + workerContract"]
  PERSIST --> BOOT["missionBootstrap<br/>reconstruction + assertRuntimeContract"]
  BOOT --> DISPATCH["agentFleetWorkers<br/>INSERT + prompt + lease"]
  DISPATCH --> MCP["mcpController<br/>enforcePersistedWorkerTool"]
  MCP --> BARRIER["workerEvidenceBarrier<br/>validateWorkerArtifact"]
  BARRIER --> DOSSIER["Dossier SATISFIED<br/>artefact typé + provenance"]
```

### 16.2 Cycle Rust et barrière Node

```mermaid
stateDiagram-v2
  [*] --> Incarnate
  Incarnate --> Perceive : load self/mission/authority
  Perceive --> Act : recipe/strategy/procedures
  Act --> Evidence : receipts
  Evidence --> Review : artefact + provenance
  Review --> Perceive : Continue / Adapt
  Review --> Communicate : RequestCapability / Escalate
  Review --> Done : Terminate
  Done --> Barrier : validateWorkerArtifact
  Barrier --> Satisfied : type + champs + provenance
  Barrier --> Partial : evidenceReport seul
```

### 16.3 Familles et artefacts

```mermaid
graph TD
  SENSORY["Sensory<br/>scout_cell, resident_daemon"]
  EXEC["Execution<br/>bounded, adaptive, specialist<br/>procedural, symbiotic"]
  EPIS["Epistemic<br/>verifier, red, experimental<br/>formal, synthesis"]
  ADAPT["AdaptiveRepair<br/>creative, medical<br/>recovery, forensic"]
  ORG["Organizational<br/>liaison, teaching<br/>sub_orchestrator"]
  SENSORY --> ART1["scout_observation / dossier"]
  EXEC --> ART2["dossier / experiment_record<br/>formal_certificate"]
  EPIS --> ART3["verification_report<br/>synthesis_dossier"]
  ADAPT --> ART4["creative_candidate<br/>clinical_report / causal_dossier"]
  ORG --> ART5["dossier / training_packet"]
```

### 16.4 Schémas par type (contrat réel → exécution → preuve)

Chaque schéma suit le même gabarit : `preset Rust` (autorité, lease, budget) → `contrat Node effectif` (`buildWorkerContract` non délégant par défaut; exception du sous-orchestrateur explicitement bornée) → `garde MCP` → `artefact` → `barrière`. Les valeurs sont celles de `presets.rs`, `workerKindService.js` et `workerArtifactContract.js`. Aucun schéma n'invente une capacité non codée.

#### 16.4.1 `scout_cell`

```mermaid
flowchart TD
  P["scout_preset<br/>read seule / lease aucun<br/>max_iterations=1 / memoire minimale"] --> N["Node: phenotype ScoutCell<br/>limits.maxIterations=1<br/>execute=false => lease vide"]
  N --> MCP["MCP: write/execute/spawn<br/>=> WORKER_CONTRACT_DENIED"]
  MCP --> ART["artefact scout_observation<br/>observations + provenance"]
  ART --> B["barriere: type+champs+provenance<br/>=> SATISFIED sinon INVALID_WORKER_ARTIFACT"]
```

#### 16.4.2 `resident_daemon`

```mermaid
flowchart TD
  P["daemon_preset<br/>read+execute / safe_probe+snapshot<br/>iterations illimitees / signal_on_finding"] --> N["Node: ResidentDaemon + override execute:true<br/>write=false / spawn/delegate=false"]
  N --> MCP["MCP: sondes autorisees OK<br/>decision mission => DENIED"]
  MCP --> ART["artefact dossier<br/>claims substantielles + provenance"]
  ART --> B["barriere SATISFIED vs PARTIAL<br/>evidenceReport seul insuffisant"]
```

#### 16.4.3 `bounded_worker`

```mermaid
flowchart TD
  P["bounded_preset<br/>read+execute / assigned_tools<br/>max_iterations=10 / sans spawn"] --> N["Node: BoundedWorker<br/>defaut sur si role inconnu<br/>spawn/delegate/topology=false"]
  N --> MCP["MCP: outil du lease OK<br/>hors lease + spawn => DENIED"]
  MCP --> ART["artefact dossier<br/>claims + evidence + provenance"]
  ART --> B["validateWorkerArtifact<br/>=> SATISFIED"]
```

#### 16.4.4 `adaptive_worker`

```mermaid
flowchart TD
  P["adaptive_preset<br/>bounded + strategies controlled_probe/causal_bisection<br/>max_strategy=3 / max_cognitif=2 / iter=20"] --> N["Node: AdaptiveWorker<br/>strategy=true / budget 0"]
  N --> MCP["MCP: genos_change_strategy OK<br/>si strategy=true sinon DENIED"]
  MCP --> ART["artefact dossier<br/>+ trajectories strategie/cognition"]
  ART --> B["barriere + depassement refuse<br/>record_strategy_change=false"]
```

#### 16.4.5 `specialist`

```mermaid
flowchart TD
  P["specialist_preset<br/>adaptive + domain=declared_niche<br/>expressed=niche_analysis"] --> N["Node: Specialist base write:true<br/>force write:false / strategy=true"]
  N --> MCP["MCP: capacite hors niche => DENIED<br/>niche_fit 1.0/0.2/0.5"]
  MCP --> ART["artefact dossier<br/>contrat porte la niche"]
  ART --> B["dedifferentiate possible<br/>specialization=None"]
```

#### 16.4.6 `procedural_executor`

```mermaid
flowchart TD
  P["procedural_preset<br/>execute / lease solver<br/>recipe deterministic / tokens=0"] --> N["Node: projete sur BoundedWorker<br/>pas de profil dedie / dossier attendu"]
  N --> MCP["MCP: seul solver loue OK<br/>LLM deguise => DENIED"]
  MCP --> ART["artefact dossier socle<br/>recu solver exige regle 15"]
  ART --> B["barriere: recu + provenance<br/>sinon INVALID_WORKER_ARTIFACT"]
```

#### 16.4.7 `symbiotic_worker`

```mermaid
flowchart TD
  P["symbiotic_preset<br/>bounded + procedural_host<br/>autorite=intersection hote"] --> N["Node: projete sur BoundedWorker<br/>capacites hotes seules"]
  N --> MCP["MCP: capacite excedentaire => DENIED"]
  MCP --> ART["artefact dossier<br/>intersection appliquee"]
  ART --> B["barriere SATISFIED<br/>si provenance hote conservee"]
```

#### 16.4.8 `verifier_worker`

```mermaid
flowchart TD
  P["verifier_preset<br/>read+execute / safe_test<br/>iter=5 / sans ecriture"] --> N["Node: phenotype Verifier<br/>independance exigee"]
  N --> MCP["MCP: safe_test OK<br/>write/promote => DENIED"]
  MCP --> ART["artefact verification_report<br/>verdict accept/reject/unresolved<br/>+ evidence + provenance"]
  ART --> B["barriere: verdict sans preuve => ECHEC"]
```

#### 16.4.9 `red_worker`

```mermaid
flowchart TD
  P["red_preset<br/>verifier + recipe adversarial<br/>jamais promote"] --> N["Node: projete sur Verifier<br/>promote=false"]
  N --> MCP["MCP: genos_record_decision/merge<br/>=> DENIED regle 4"]
  MCP --> ART["artefact verification_report<br/>contre-exemple reproductible"]
  ART --> B["contre-exemple accepte comme resultat<br/>promotion directe refusee"]
```

#### 16.4.10 `experimental_worker`

```mermaid
flowchart TD
  P["experimental_preset<br/>bounded + experiment_record"] --> N["Node: projete sur BoundedWorker<br/>artefact experiment_record porte par KINDS"]
  N --> MCP["MCP: lease borne OK"]
  MCP --> ART["artefact experiment_record<br/>hypothesis+protocol+measurements<br/>+ provenance"]
  ART --> B["3 champs valides + mesures rattachees<br/>sinon INVALID_WORKER_ARTIFACT"]
```

#### 16.4.11 `formal_worker`

```mermaid
flowchart TD
  P["formal_preset<br/>procedural + formal_certificate<br/>tokens=0 / solver / deterministic"] --> N["Node: projete sur BoundedWorker<br/>divergence tokens non portee"]
  N --> MCP["MCP: seul solver loue OK"]
  MCP --> ART["artefact formal_certificate<br/>claim+solver+result + provenance"]
  ART --> B["certificat lie proposition+solveur<br/>sinon ECHEC"]
```

#### 16.4.12 `synthesis_worker`

```mermaid
flowchart TD
  P["synthesis_preset<br/>lecture seule / synthesis_dossier<br/>sans ecraser desaccords"] --> N["Node: Verifier + override execute:false<br/>=> lease vide"]
  N --> MCP["MCP: toute execution => DENIED"]
  MCP --> ART["artefact synthesis_dossier<br/>synthesis+sources + provenance"]
  ART --> B["sources + divergences conservees<br/>ecrasement = ECHEC"]
```

#### 16.4.13 `creative_worker`

```mermaid
flowchart TD
  P["creative_preset<br/>lecture seule / divergent<br/>allowed_recipe_changes=true"] --> N["Node: BoundedWorker + override execute:false<br/>=> lease vide"]
  N --> MCP["MCP: promote => DENIED regle 4"]
  MCP --> ART["artefact creative_candidate<br/>candidate + hypothese/falsification<br/>+ provenance"]
  ART --> B["candidat sans promotion directe<br/>auto-promotion refusee"]
```

#### 16.4.14 `medical_worker`

```mermaid
flowchart TD
  P["medical_preset<br/>verifier + clinical_report<br/>iter=8 / jamais terminaison auto"] --> N["Node: phenotype Verifier"]
  N --> MCP["MCP: terminaison agent => DENIED"]
  MCP --> ART["artefact clinical_report<br/>diagnoses+uncertainty + evidence<br/>+ provenance"]
  ART --> B["diagnostics + incertitude sources<br/>action clinique autonome refusee"]
```

#### 16.4.15 `recovery_worker`

```mermaid
flowchart TD
  P["recovery_preset<br/>bounded + checkpoint_restore<br/>iter=3"] --> N["Node: projete sur BoundedWorker"]
  N --> MCP["MCP: seule restauration louee OK"]
  MCP --> ART["artefact dossier<br/>etat restaure prouve par recus"]
  ART --> B["restauration prouvee => SATISFIED<br/>diagnostic long = anti-pattern"]
```

#### 16.4.16 `forensic_worker`

```mermaid
flowchart TD
  P["forensic_preset<br/>verifier + causal_dossier<br/>autopsie post-incident"] --> N["Node: phenotype Verifier"]
  N --> MCP["MCP: lecture preuves + safe_test OK"]
  MCP --> ART["artefact causal_dossier<br/>causalChain+evidence + provenance"]
  ART --> B["faits vs hypotheses separes<br/>causalite sans recus = ECHEC"]
```

#### 16.4.17 `liaison_worker`

```mermaid
flowchart TD
  P["liaison_preset<br/>lecture seule / bridge / max_messages=32"] --> N["Node: BoundedWorker + override execute:false<br/>=> lease vide"]
  N --> MCP["MCP: execution => DENIED"]
  MCP --> ART["artefact dossier<br/>handoff + destinataires + references"]
  ART --> B["transfert avec provenance<br/>handoff sans sources = ECHEC"]
```

#### 16.4.18 `teaching_worker`

```mermaid
flowchart TD
  P["teaching_preset<br/>lecture seule / training_packet"] --> N["Node: phenotype ScoutCell<br/>seul kind non-scout sur ce profil"]
  N --> MCP["MCP: execution => DENIED"]
  MCP --> ART["artefact training_packet<br/>prerequisites+steps+evidence<br/>+ provenance"]
  ART --> B["procedure validee seule transmise<br/>non etayee = ECHEC"]
```

#### 16.4.19 `sub_orchestrator`

```mermaid
flowchart TD
  P["suborchestrator_preset Rust<br/>spawn+delegate / spawn_capped<br/>depth=1 budget=5 tokens=20000 iter=30"] --> N["Node: buildWorkerContract durcit<br/>spawn=false delegate=false<br/>budget=0 depth=0 write=false"]
  N --> BOOT["boot: contrat mute avec spawn<br/>=> UNSUPPORTED_WORKER_DELEGATION"]
  BOOT --> MCP["MCP: genos_create/fork/delegate<br/>=> WORKER_CONTRACT_DENIED"]
  MCP --> ART["artefact dossier<br/>coordinateur sans enfants"]
  ART --> SVC["subOrchestratorService NON raccorde<br/>baux memoire seuls / zero appelant"]
```

---

## 17. Implémentation : construire et contrôler un worker

### 17.1 Construire un contrat Rust

```rust
use genos_worker::presets::{PresetInput, preset_for};
use genos_worker::phenotype::WorkerKind;

let input = PresetInput::new("w1", "Diagnostiquer X", "module-auth")
    .with_parent("parent");
let contract = preset_for(WorkerKind::VerifierWorker, &input);
assert!(genos_worker::contract::validate_contract(&contract).is_empty());
```

### 17.2 Résoudre et construire côté Node

```js
const workerKinds = require('./agents/workerKindService');
const kind = workerKinds.resolveWorkerKind(assignment.workerKind, assignment.role);
const contract = workerKinds.buildWorkerContract(kind, mission);
// contract = { version:1, identity:{workerKind}, mission, authority:{spawn:false,...}, evidence:{requiredArtifacts}, limits }
```

### 17.3 Faire respecter le contrat à l'appel MCP

```js
const { enforcePersistedWorkerTool, assertRuntimeContract } = require('./agents/workerContractEnforcement');
await enforcePersistedWorkerTool(db, agentId, toolName); // 403 WORKER_CONTRACT_DENIED si hors autorité
assertRuntimeContract(contract, kind); // UNSUPPORTED_WORKER_DELEGATION si spawn/delegate/budget
```

### 17.4 Valider l'artefact à la barrière

```js
const { validateWorkerArtifact } = require('./agents/workerArtifactContract');
validateWorkerArtifact(dossier, worker); // INVALID_WORKER_ARTIFACT si type/champs/provenance manquants
```

---

## 18. Fiches détaillées des 20 types

Chaque fiche suit le même gabarit : responsabilité → preset Rust → contrat Node effectif → artefact et validation → consigne de mission → limites et anti-patterns. Les garanties Rust sont encodées ; côté Node, `buildWorkerContract` refuse spawn/délégation par défaut et seul le sous-orchestrateur persisté reçoit le contrat borné du dispatcher dédié. `write:false` reste le défaut.

### 18.1 `scout_cell` (Sensorielle)

- **Responsabilité** : observation seule, sourcée, sans exécution ni modification.
- **Preset** : `scout_preset` — lecture seule, mémoire minimale, 1 itération, `scout_observation`.
- **Node** : `authorityPhenotype=ScoutCell`, `limits.maxIterations=1`, `execute` selon profil (bail vide si `execute:false`).
- **Artefact** : `scout_observation[observations]` + `provenance ∨ evidenceRefs`.
- **Consigne** : « Observe only. Return structured observations, references, confidence, and uncertainties; do not execute or modify files. »
- **Critère de complétude** : une action d'écriture/exécution est refusée (`WORKER_CONTRACT_DENIED`) et une observation sourcée passe `validateWorkerArtifact`.
- **Anti-pattern** : l'utiliser pour exécuter ou modifier des fichiers ; lui demander une décision de mission.

### 18.2 `resident_daemon` (Sensorielle)

- **Responsabilité** : surveillance persistante d'un territoire, signalement de découvertes.
- **Preset** : `daemon_preset` — `read+execute`, lease `safe_probe/snapshot`, `signal_on_finding`, itérations illimitées, `dossier` socle.
- **Node** : `authorityPhenotype=ResidentDaemon` + override `{execute:true}` ; `write:false` forcé.
- **Artefact** : `dossier[claims]` avec `claims=[{statement + evidence}]` + provenance.
- **Consigne** : « Monitor the assigned territory and report findings with evidence; do not make mission decisions. »
- **Critère** : sondes autorisées passent, actions de mission refusées, signal avec provenance.
- **Anti-pattern** : décision de mission autonome ; persistance confondue avec autorité d'écriture.

### 18.3 `bounded_worker` (Exécution)

- **Responsabilité** : exécution bornée du scope avec le lease courant, sans spawn.
- **Preset** : `bounded_preset` — `read+execute`, `assigned_tools`, 10 itérations.
- **Node** : `authorityPhenotype=BoundedWorker`, défaut sûr (`bounded_worker` si rôle inconnu).
- **Artefact** : `dossier` substantié + provenance.
- **Consigne** : « Complete only the assigned scope using the current tool lease; return evidence and provenance. »
- **Critère** : action du lease passe, action hors lease et spawn refusés.
- **Anti-pattern** : élargissement de scope (règle 13 : signaler au parent au lieu d'élargir).

### 18.4 `adaptive_worker` (Exécution)

- **Responsabilité** : adaptation locale de stratégie sous plafond.
- **Preset** : `adaptive_preset` — `controlled_probe/causal_bisection`, `max_strategy=3, max_cognitif=2`, 20 itérations.
- **Node** : `authorityPhenotype=AdaptiveWorker`, `strategy:true`.
- **Artefact** : `dossier` + trajectoires `strategy_trajectory/recipe_trajectory` tracées.
- **Consigne** : « Use only the contract strategies and change strategy within the stated budget. »
- **Critère** : stratégie autorisée passe, dépassement refusé (`record_strategy_change=false`).
- **Anti-pattern** : changement cognitif non borné ; stratégies hors contrat.

### 18.5 `specialist` (Exécution)

- **Responsabilité** : adaptation locale dans une niche déclarée.
- **Preset** : `specialist_preset` — `domain="declared_niche"`, `niche_analysis`, plasticité `niche_fit/dedifferentiate`.
- **Node** : `authorityPhenotype=Specialist` (base `write:true`) mais `write:false` forcé par `applyAuthorityOverrides` + override `specialist:{write:false}` ; `strategy:true`.
- **Artefact** : `dossier` ; le contrat porte la niche.
- **Consigne** : « Work within the declared niche and state when the task falls outside it. »
- **Critère** : niche portée, capacité hors niche refusée, sortie de niche déclarée.
- **Anti-pattern** : prétendre que la projection Node équivaut au phénotype Rust sans vérifier persistance/autorité divergentes.

### 18.6 `procedural_executor` (Exécution)

- **Responsabilité** : procédure déterministe, zéro budget tokens, reçu solver.
- **Preset** : `procedural_preset` — lease `solver`, `deterministic`, `tokens=0`.
- **Node** : projeté sur `BoundedWorker` (pas de profil Node dédié) ; `dossier` attendu côté Node (pas de `formal_certificate`).
- **Artefact** : Rust `dossier` socle ; reçu solver exigé par reçu d'action (règle 15).
- **Consigne** : « Use deterministic procedures only and return solver receipts. »
- **Critère** : seul le solver loué accessible, reçu validant l'exécution.
- **Anti-pattern** : appel LLM déguisé ; tokens non nuls.

### 18.7 `symbiotic_worker` (Exécution)

- **Responsabilité** : hôte procédural, capacités limitées par le contrat hôte.
- **Preset** : `symbiotic_preset` — `procedural_host`, intersection des capacités (commentaire).
- **Node** : projeté sur `BoundedWorker`.
- **Artefact** : `dossier`.
- **Consigne** : « Use only procedures and capabilities granted by the host contract. »
- **Critère** : intersection appliquée, capacité excédentaire refusée.
- **Anti-pattern** : capacité hors hôte ; autorité propre au-delà de l'hôte.

### 18.8 `verifier_worker` (Épistémique)

- **Responsabilité** : vérification indépendante, tests sûrs, rapport ternaire.
- **Preset** : `verifier_preset` — `read+execute`, `safe_test`, 5 itérations, `verification_report`.
- **Node** : `authorityPhenotype=Verifier`.
- **Artefact** : `verification_report[verdict, evidence]` avec `verdict ∈ accept/reject/unresolved` + `evidence||reproductionEvidence` + provenance.
- **Consigne** : « Verify independently and return Accept, Reject, or Unresolved with reproduction evidence. »
- **Critère** : verdict étayé passe ; verdict sans preuve échoue (`INVALID_WORKER_ARTIFACT`).
- **Anti-pattern** : vérification par le producteur lui-même ; verdict sans reproduction.

### 18.9 `red_worker` (Épistémique)

- **Responsabilité** : revue adversariale issue du preset de vérification.
- **Preset** : `red_preset` — `verifier + recipe="adversarial"`, jamais promotion directe.
- **Node** : projeté sur `Verifier`.
- **Artefact** : `verification_report` (contre-exemple reproductible accepté comme résultat).
- **Consigne** : « Act as an adversarial reviewer; report falsifiable failure cases and evidence. »
- **Critère** : contre-exemple reproductible accepté ; promotion directe refusée (règle 4).
- **Anti-pattern** : promotion du contre-exemple en décision sans gate parent.

### 18.10 `experimental_worker` (Épistémique)

- **Responsabilité** : hypothèse, protocole et mesures dans un dossier dédié.
- **Preset** : `experimental_preset` — bounded + `experiment_record`.
- **Node** : projeté sur `BoundedWorker` ; artefact `experiment_record` porté par `KINDS`.
- **Artefact** : `experiment_record[hypothesis, protocol, measurements]` + provenance.
- **Consigne** : « State the hypothesis and protocol, record measurements, and preserve uncertainty. »
- **Critère** : trois champs validés, mesures rattachées au protocole.
- **Anti-pattern** : mesures sans protocole ; hypothèse sans falsification.

### 18.11 `formal_worker` (Épistémique)

- **Responsabilité** : exécution déterministe avec certificat attendu.
- **Preset** : `formal_preset` — hérite `procedural` (`tokens=0`, `solver`, `deterministic`), `formal_certificate`.
- **Node** : projeté sur le profil d'autorité `BoundedWorker`, avec `maxTokens=0`. `check_arithmetic` vérifie une grammaire fermée ; `formal_proof` et `theorem_proving` exigent Lean et un reçu réel.
- **Artefact** : `formal_certificate[claim, solver, result, solverReceipt{id, evidence}]` + provenance.
- **Consigne** : la preuve doit citer un reçu de solveur fourni ou réellement exécuté ; aucun reçu ne peut être inventé.
- **Critère** : le reçu identifie le résultat du solveur et référence sa preuve.
- **Anti-pattern** : certificat découplé du solveur réellement loué.

### 18.12 `synthesis_worker` (Épistémique)

- **Responsabilité** : synthèse préservant désaccords et provenance, sans écriture.
- **Preset** : `synthesis_preset` — lecture seule, `synthesis_dossier`.
- **Node** : `authorityPhenotype=Verifier` + override `{execute:false}` (bail vide).
- **Artefact** : `synthesis_dossier[synthesis, sources]` + provenance.
- **Consigne** : « Synthesize the dossiers while preserving material disagreements and provenance. »
- **Critère** : sources et divergences conservées, écriture refusée.
- **Anti-pattern** : écrasement des désaccords ; synthèse sans sources.

### 18.13 `creative_worker` (Adaptation et réparation)

- **Responsabilité** : production de candidats sans promotion directe.
- **Preset** : `creative_preset` — lecture seule, `divergent`, `allowed_recipe_changes=true`, `max_cognitif=2`, `creative_candidate`.
- **Node** : projeté sur `BoundedWorker` + override `{execute:false}`.
- **Artefact** : `creative_candidate[candidate, assumptions, falsificationTest]` + provenance. Le format alternatif `artifact/artifactText/creativeEvaluation` est supprimé du prompt local.
- **Consigne** : produire ces trois champs dans `workerArtifact.content`, sans promotion.
- **Critère** : hypothèses + falsification présentes ; promotion refusée (règle 4).
- **Anti-pattern** : auto-promotion du candidat ; candidat sans test de falsification.

### 18.14 `medical_worker` (Adaptation et réparation)

- **Responsabilité** : analyse pédagogique non diagnostique d'une vignette explicitement simulée ; aucune action clinique autonome.
- **Preset** : `medical_preset` — verifier + `clinical_report`, 8 itérations, jamais terminaison auto.
- **Node** : `authorityPhenotype=Verifier`.
- **Artefact** : `clinical_report[caseScope, differentialConsiderations, uncertainty, safetyNote]` + provenance. `caseScope` vaut `synthetic_educational` ; `diagnoses`, `treatment` et `patientSpecificAdvice` sont refusés.
- **Consigne** : donner des considérations générales et l'incertitude, sans diagnostic ni recommandation de traitement.
- **Critère** : portée simulée explicite, contenu non diagnostique et note de sécurité ; aucune terminaison autonome.
- **Anti-pattern** : thérapie appliquée sans gate humain/parent.

### 18.15 `recovery_worker` (Adaptation et réparation)

- **Responsabilité** : restauration par lease dédié, vite, en 3 itérations max.
- **Preset** : `recovery_preset` — bounded + `checkpoint_restore`, 3 itérations.
- **Node** : projeté sur `BoundedWorker`.
- **Artefact** : `dossier` (état restauré prouvé par reçus + provenance).
- **Codex** : 8 000 tokens par défaut ; allocation explicite bornée jusqu'à 32 768 tokens. Un reçu déclaratif ne suffit pas à attester une restauration ; la méthode native et ses contrôles restent requis.
- **Consigne** : « Use only the leased recovery action, then report the restored state and remaining risks. »
- **Critère** : seule la restauration louée passe, état restauré prouvé.
- **Anti-pattern** : diagnostic long au lieu de restaurer ; restauration hors lease.

### 18.16 `forensic_worker` (Adaptation et réparation)

- **Responsabilité** : analyse causale post-incident, faits séparés des hypothèses.
- **Preset** : `forensic_preset` — verifier + `causal_dossier`.
- **Node** : `authorityPhenotype=Verifier`.
- **Artefact** : `causal_dossier[causalChain, evidence]` + provenance ; chaque lien doit citer les reçus d'incident fournis.
- **Consigne** : « Reconstruct the causal chain from receipts and evidence; separate facts from hypotheses. »
- **Critère** : chaîne causale référençant éléments observés, faits vs hypothèses distingués.
- **Anti-pattern** : causalité sans reçus ; hypothèses présentées comme faits.

### 18.17 `liaison_worker` (Organisationnelle)

- **Responsabilité** : pont de communication entre groupes, sans exécution.
- **Preset** : `liaison_preset` — lecture seule, `bridge`, `max_messages=32`.
- **Node** : projeté sur `BoundedWorker` + override `{execute:false}`.
- **Artefact** : `dossier` (transfert avec destinataires, références, provenance).
- **Consigne** : « Bridge the assigned groups with a concise handoff that preserves source references. »
- **Critère** : transfert avec références et provenance ; exécution refusée.
- **Anti-pattern** : exécution au lieu de pont ; handoff sans sources.

### 18.18 `teaching_worker` (Organisationnelle)

- **Responsabilité** : transmission d'une procédure validée dans un paquet de formation.
- **Preset** : `teaching_preset` — lecture seule, `training_packet`.
- **Node** : `authorityPhenotype=ScoutCell` (seul kind avec ce phénotype hors `scout_cell`).
- **Artefact** : `training_packet[prerequisites, steps, evidence]` + provenance.
- **Consigne** : « Transmit only a validated procedure with prerequisites, steps, and supporting evidence. »
- **Critère** : prérequis, étapes et preuves validés ; procédure non étayée échoue.
- **Anti-pattern** : enseignement d'une procédure non validée par la barrière.

### 18.19 `sub_orchestrator` (Organisationnelle)

- **Responsabilité (conception Rust)** : coordination locale bornée — 5 enfants, profondeur 1, `tokens=20_000`, 30 itérations, lease `spawn_capped`.
- **Preset** : `suborchestrator_preset` — seul avec `spawn+delegate`, `depth=1`, `budget=5`.
- **Node effectif** : `buildWorkerContract` crée d'abord un contrat de base sans spawn/délégation; la persistance d'un worker `sub_orchestrator` applique `grantBoundedDelegation` (5 enfants, profondeur 1, expiration d'une heure, plafonds de tokens). `assertRuntimeContract` et `subOrchestratorDispatchService` acceptent uniquement cette forme bornée et les quatre kinds enfants autorisés.
- **Artefact** : `dossier`.
- **Consigne** : voir §4.1 (plafonds = conception Rust, pas autorisation Node).
- **Critère** : le contrat actif, l'allowlist, le budget, le compte d'enfants et l'expiration sont vérifiés; chaque enfant doit terminer avec un artefact contractuel valide.
- **Limite** : le chemin est couvert par des tests à base et runtime simulés, pas encore par une mission parent-enfant réelle.
- **Anti-pattern** : confondre les presets Rust et la traduction bornée Node, ou annoncer la validation de bout en bout sans exécution réelle.

---

## 19. Patterns d'usage : composer sans créer de types

- **Exploration → livraison** : `scout_cell` (observation) → `bounded_worker` (implémentation) → `verifier_worker` (Accept/Reject/Unresolved) → `liaison_worker` (handoff). Ne crée aucun kind : rôles `neutral_observer/implementation/independent_reviewer` via alias.
- **Arène expérimentale** : `experimental_worker` (hypothèse/protocole/mesures) + `red_worker` (falsification) + `synthesis_worker` (désaccords préservés). Gate parent seul promeut.
- **Réparation** : `recovery_worker` (restaure, 3 itérations) puis `forensic_worker` (autopsie) puis `medical_worker` (considérations pédagogiques sur vignette simulée + incertitude). Jamais de terminaison auto.
- **Connaissance persistante** : `resident_daemon` (territoire, `signal_on_finding`) + `teaching_worker` (paquet validé) + `specialist` (niche). Plasticité par `niche_fit/dedifferentiate`.
- **Coordination bornée** : `sub_orchestrator` délègue uniquement aux quatre kinds autorisés, dans les limites de budget, d'enfants et de durée du dispatcher dédié.

---

## 20. Utilité et coût : forme illustrative

Aucune calibration empirique des pondérations n'est affirmée. La forme suivante est une **heuristique candidate** pour comparer deux affectations de workers, pas la spécification du dispatch implémenté :

$$\text{WorkerFit}(k, M) = \text{niche\_fit}(k, M) \cdot \text{lease\_cover}(k, M) \cdot \text{evidence\_ready}(k)$$

où `niche_fit ∈ {1.0, 0.5, 0.2}` (Rust), `lease_cover` mesure la couverture du lease requis par le lease du preset, et `evidence_ready` vaut `1` si l'artefact attendu est validable par `validateWorkerArtifact`, `0` sinon. Poids et seuils exigent justification par tests de parité Rust/Node avant tout usage décisionnel.

Coût total (heuristique) :

$$\text{Cost}(k) = \alpha \cdot \text{tokens}(k) + \beta \cdot \text{iterations}(k) + \gamma \cdot \text{coordination}(k)$$

avec `tokens/iterations` issus des presets (§7.1) et `coordination` majorée par `comms.max_messages` (`8` socle, `32` liaison). Coefficients non calibrés.

---

## 21. Regret d'affectation : définition prudente

Le regret d'avoir choisi `k` plutôt que le meilleur connu `k*` pour une mission `M` au vu des preuves courantes :

$$\text{AssignmentRegret}(k, M) = \max_{k^*} E[U(k^*, M) - U(k, M) \mid \text{preuves}]$$

$U$ combine dossier vérifié (`is_verified_success`), coût (§20) et délai barrière. Sans protocole reproductible et domaine de validité, c'est une **définition**, pas un résultat empirique. Aucune borne `O(·)` n'est affirmée.

---

## 22. Efficacité : succès vérifié par coût

$$\text{Efficiency}(k, M) = \frac{\mathbb{1}[\text{is\_verified\_success}(k, M)]}{\text{Cost}(k) + \text{TransitionCost}}$$

`TransitionCost` = migration + warmup + validation si réaffectation. Efficacité relative et nette exigent même numéraire et mêmes preuves ; à défaut, comparer seulement des cas exécutés par les mêmes validateurs.

---

## 23. Nécessité : quand un type spécialisé se justifie

$$\text{NecessityIndex}(k, M) = P(\text{échec avec bounded\_worker} \mid M) - P(\text{échec avec } k \mid M)$$

Interprétation candidate (seuils non calibrés, à évaluer) : `< 0.1` générique suffit ; `0.1–0.3` envisager le spécialiste ; `> 0.3` évaluer le surcoût. Ne jamais lire un seuil comme frontière empirique.

---

## 24. Dette et stress d'affectation

- **Dette** : accumulation de workers génériques là où un spécialiste sourcé réduirait les refus barrière (`INVALID_WORKER_ARTIFACT` répétés, partiels `TIMEOUT/DEGRADED`).
- **Stress** : `idle/blocked` prolongés, quiescence forcée, `STRICT_PARTIAL` répétés. Seuils `0.3/0.6/0.8` parfois cités : **heuristiques illustratives**, pas constantes universelles. Réponse : autopsie `forensic_worker`, pas élargissement sauvage du lease.

---

## 25. Grammaire des affectations (forme complète candidate)

```bnf
<Assignment>  ::= <Kind> <Mission> <Lease> <Evidence>
<Kind>        ::= "scout_cell" | "resident_daemon" | "bounded_worker" | "adaptive_worker"
                | "specialist" | "procedural_executor" | "symbiotic_worker"
                | "verifier_worker" | "red_worker" | "experimental_worker"
                | "formal_worker" | "synthesis_worker" | "creative_worker"
                | "medical_worker" | "recovery_worker" | "forensic_worker"
                | "liaison_worker" | "teaching_worker" | "sub_orchestrator"
<Mission>     ::= <Objective> <Scope>
<Lease>       ::= "assigned_tools" | "safe_test" | "safe_probe" | "snapshot"
                | "solver" | "spawn_capped" | "checkpoint_restore"
<Evidence>    ::= "scout_observation" | "dossier" | "verification_report"
                | "experiment_record" | "formal_certificate" | "synthesis_dossier"
                | "creative_candidate" | "clinical_report" | "causal_dossier"
                | "training_packet"
```

Règles de typage (candidates, à tester contre `validate_contract` + `validateWorkerArtifact`) :

$$\frac{\Gamma \vdash k : \text{Kind} \quad \Gamma \vdash M : \text{Mission}}{\Gamma \vdash \text{build}(k, M) : \text{Contract}} \qquad \frac{\Gamma \vdash c : \text{Contract} \quad \text{validate\_contract}(c) = \emptyset}{\Gamma \vdash c \; \text{ok}}$$

---

## 26. Arène contrefactuelle des affectations

Protocole candidat : pour une mission `M`, construire `F_0` = `bounded_worker` (rester générique), `F_1, F_2` = deux specialists candidats via presets ; exécuter mondes bornés ; vainqueur `argmax E[U − TransitionCost]` ; jamais de promotion sans `validateWorkerArtifact` + provenance. Sans exécution bornée réelle, l'arène est une proposition, pas une garantie runtime.

---

## 27. Mémoire des affectations

Structure candidate : `signature = hash(kind, scope, artefact, verdict barrière)` ; indexation par niche et famille ; rétention bornée ; mutation locale (`dedifferentiate`) seulement. Confondre la mémoire Node (`territory`, `cultural`, `bounded`) avec la persistance Rust (`Ephemeral/Mission/Resident`) est une erreur : ce sont deux couches distinctes.

---

## 28. Épidémiologie des erreurs de workers

Taux candidat `R_error` : nombre moyen de dossiers invalides engendrés par un dossier invalide non confiné. Origine (preset fautif, lease trop large, artefact sans provenance), transmission (handoff `liaison` sans sources, synthèse écrasant les désaccords), amplification (promotion sans gate), confinement (`ISOLATE/DEGRADE/TERMINATE/REDIRECT` au niveau barrière + `WORKER_CONTRACT_DENIED` au MCP). `writes` disjoints et pare-feux informationnels restent des objectifs, pas des diagnostics automatiques.

---

## 29. Pare-feux informationnels des workers

- `INDEPENDENCE` : `verifier/red` indépendants du producteur ; jamais de vérification de soi.
- `PRIVACY` : `scope` borné (règle 13) ; hors-scope ⇒ signaler au parent.
- `AUTHORITY` : pas d'auto-augmentation (règle 1), pas de promotion/topologie/génome sans permission (règles 4/5/6).
- `STATE` : lease courant seul (règle 2), reçu obligatoire si impact (règle 15).

---

## 30. Contrôle multi-échelles (proposition, pas garantie runtime)

| Échelle | Cadence proposée | Objet |
|---|---|---|
| Rapide | secondes/minutes | Ajustements lease, migration de workers, paramètres comms. |
| Structurelle | minutes/heures | Spawn/retire (Rust seul), split/merge, changement de variante. |
| Évolutive | heures/jours | Mutation `dedifferentiate`, politiques de transition, signatures. |

Ces cadences sont des ordres de grandeur proposés, pas des garanties du runtime courant.

---

## 31. Fractale des workers (cible de conception)

Principe : un `sub_orchestrator` opère une coordination locale bornée. Rust définit un preset à profondeur 1 et cinq enfants; Node accorde ces droits uniquement via le contrat persistant, puis applique une allowlist, un budget enfant plafonné et une expiration. L'équivalence complète des garanties n'est pas établie; voir les limites au §13.2.

---

## 32. Minimum suffisant : le worker le plus simple qui prouve

Principe expérimental : préférer `bounded_worker` par défaut, ne spécialiser que si `NecessityIndex` et preuves barrière l'exigent, sur un ensemble de cas testés fini. Aucune optimalité globale n'est établie.

---

## 33. Autophagie et apoptose des workers

- **Autophagie** : retirer un worker `idle > τ` et récupérer son budget (`reclaim = budget − consumed`). Règle candidate, seuils non calibrés.
- **Apoptose** : `migrateState ∘ migrateWorkers ∘ retire` pour un worker malsain (`unhealthy ⇒ Escalate ⇒ Terminate`).
- **Différence** : l'autophagie optimise, l'apoptose confine.

---

## 34. Contraintes workers candidates

| # | Contrainte | Sévérité | Validateur réel |
|---|---|---|---|
| 1 | Pas d'auto-augmentation d'autorité | Critique | `check_action` r.1 + `enforcePersistedWorkerTool` |
| 2 | Outil dans le lease courant seul | Critique | `check_action` r.2 + `WORKER_CONTRACT_DENIED` |
| 3 | Pas de promotion sans permission | Élevé | `check_action` r.4 (aucun preset ne promeut) |
| 4 | Pas de changement topologie/génome sans permission | Élevé | `check_action` r.5/6 |
| 5 | Spawn/délégation bornés | Élevé | `check_action` r.8 + `UNSUPPORTED_WORKER_DELEGATION` |
| 6 | Scope borné | Élevé | `check_action` r.13 |
| 7 | Reçu si impact | Élevé | `check_action` r.15 |
| 8 | Artefact typé + provenance | Élevé | `validateWorkerArtifact` + `INVALID_WORKER_ARTIFACT` |
| 9 | Succès = preuves + provenance | Critique | `is_verified_success` |
| 10 | Contrat reconstruit serveur | Critique | `missionBootstrap` + `incarnateAgent` |
| 11 | Kind explicite inconnu refusé | Élevé | `UNKNOWN_WORKER_KIND` |
| 12 | Mismatch kind dispatché refusé | Élevé | `WORKER_KIND_MISMATCH` |
| 13 | Barrière stricte : pas de partiel | Modéré | `WORKER_BARRIER_STRICT_PARTIAL` |

Les contraintes sans validateur concret restent des objectifs de validation.

---

## 35. Plan de migration d'un worker

Structure : `⟨worker, source_scope, target_scope, lease_delta, artefact_requis⟩`. Génération : `dedifferentiate` si niche change, sinon réincarnation `resolve + build`. Exécution : nouveau `INSERT` + `startMission` + barrière neuve ; jamais de mutation silencieuse du contrat persisté.

---

## 36. Adaptateur de niche

Signature candidate : `adapt(workers, niche) → workers'`. Traduction : `niche_fit` pour choisir, `dedifferentiate` pour assouplir, `specialist` pour resserrer. Coût : `TransitionCost`. Fidélité : taux d'acceptation barrière ≠ préservation du sens ; seuil `τ` exige justification risque.

---

## 37. Score de couplage des workers

Indice candidat mélangeant écritures partagées, densité de dépendances (`dependsOn`), fréquence de mises à jour et coût de lecture périmée. Seuils retirés : ne pas l'interpréter comme diagnostic automatique. Un `PARALLEL` de workers n'isole les pannes que si `writes` disjoints **et** validateur effectif.

---

## 38. Génome d'affectation

Sérialisation : `metadata_json{workerKind, workerContract{version, identity, mission, authority, evidence, limits}}`. Désérialisation : reconstruction, jamais confiance. Mutation : `dedifferentiate` côté Rust ; côté Node, réincarnation via `incarnateAgent`.

---

## 39. Hystérésis et anti-flapping des réaffectations

Principe : ne réaffecter que si `Gain > Cost + Marge`, avec fenêtre anti-flap et délai progressif. Formes `borneInf(ΔQ) > C + H`, `η historique`, `300 s` universel : **candidates**, normalisation et calibration requises. La barrière applique déjà `2 passes stables` et timeouts explicites (§8).

---

## 40. Cas d'usage typiques

1. **Audit de code** : `scout_cell` (cartographie) → `bounded_worker` (correctifs) → `verifier_worker` (reproduction) → `forensic_worker` (chaîne causale).
2. **Ingénierie exploratoire** : `experimental_worker` + `red_worker` + `synthesis_worker`, gate parent seul.
3. **Restauration incident** : `recovery_worker` (3 itérations) → `forensic_worker` (analyse causale sourcée) → `teaching_worker` (procédure validée diffusée).
4. **Veille territoriale** : `resident_daemon` sans plafond d'itérations mais avec une durée maximale de 30 minutes par mission Node + `liaison_worker` (handoff `bridge/32`) + `specialist` (niche).
5. **Preuve formelle** : `formal_worker` (`solver` + `formal_certificate`) + `verifier_worker` indépendant.

---

## 41. Quand NE PAS utiliser un type spécialisé

1. **Tâche simple et déterministe** : `bounded_worker` ou `procedural_executor` suffisent ; un `adaptive/specialist` ajoute du coût sans preuve de gain.
2. **Mission ultra-courte** : le coût d'incarnation + barrière dépasse le gain ; utiliser l'exécuteur direct.
3. **Contraintes rigides non négociables** : si le lease interdit l'outil requis, changer de type ne contourne pas le refus — élargir le lease au niveau parent ou renoncer.
4. **Sans observabilité** : sans `evidenceReport` ni provenance, aucun verdict `Accept` n'est établissable ; rester en `PARTIAL` honnête.
5. **Preuves insuffisantes** : sans `experiment_record` ou `formal_certificate` validable, ne pas invoquer `formal/medical/forensic` comme garantie.
6. **Budget ultra-restreint** : un seul agent ⇒ pas de `liaison/synthesis/sub_orchestrator` utiles ; utiliser `bounded_worker` direct.

Seuils et durées ci-dessus sont des heuristiques illustratives, pas des frontières empiriques.

---

## 42. Vocabulaire des métriques candidates

| Métrique | Précaution |
|---|---|
| `niche_fit` (1.0/0.5/0.2) | Implémenté Rust, pas calibré comme probabilité. |
| `lease_cover` | Couverture ensembliste, pas garantie d'exécution. |
| `evidence_ready` | Validabilité par `validateWorkerArtifact`, pas vérité. |
| `AssignmentRegret` | Définition, pas borne mesurée. |
| `Efficiency` | Exige même numéraire et mêmes validateurs. |
| `NecessityIndex` | Seuils non calibrés. |
| `R_error` | Candidat, pas diagnostic automatique. |

---

## 43. Propriétés algébriques : statut

Associativité, commutativité, idempotence ou monotonie des compositions de workers **retirées comme propriétés établies** : elles exigeraient sémantique déterministe + équivalence déclarée + validateurs communs. `CRDT ≠ confluence organisationnelle`. Chaque composition se teste séparément contre `validate_contract` et `validateWorkerArtifact`.

---

## 44. Conclusion

Rust et Node partagent un catalogue de 20 identifiants, familles et artefacts attendus; `test_worker_kind_registry.js` compare ces trois dimensions aux sources Rust. Cette parité de catalogue ne signifie pas identité des contrats. Le crate Rust définit des presets, recettes, baux et budgets dans `WorkerRuntimeContract`, mais le dispatch Node ne charge ni n'exécute ces valeurs. Le backend Node construit et applique son contrat indépendant, projette certains kinds sur des phénotypes d'autorité existants, puis applique ses propres leases, overrides, contrats d'artefacts et règles de dispatch. Les différences connues sont listées ci-dessous et doivent rester visibles. La présence au catalogue ne vaut pas raccordement de bout en bout : chaque type doit être validé dans son runtime avec ses refus attendus, son artefact et sa provenance.

---

## 45. État d'implémentation du runtime (audit 2026-09-25)

- **Rust (modèles seulement)** : `genos-worker` expose contrat, cycle (18 étapes), dossiers, 8 règles `check_action` (+ succès vérifié), 19 presets. Ces primitives ne sont pas appelées par le runtime worker Node.
- **Node** : `workerKindService` (19 `KINDS`, 19 alias, 19 consignes, 6 overrides, `resolve/normalize/kindDefinition/buildWorkerContract/promptRule/evidenceRule`), `phenotypeRegistryService` (9 phénotypes stockés + virtuels), `workerContractEnforcement` (`AUTHORITY_TOOLS`, `WORKER_CONTRACT_DENIED`, `UNSUPPORTED_WORKER_DELEGATION`), `missionBootstrap` (`WORKER_KIND_MISMATCH`), `agentFleetWorkers` (dispatch générique, `metadata_json`), `authorityMatrixService` (lookup 13 dimensions), `workerArtifactContract` (10 types, `INVALID_WORKER_ARTIFACT`), barrières `SATISFIED/PARTIAL/STRICT`.
- **Délégation bornée** : le chemin `genos_delegate_worker` vérifie l'identité, le contrat persistant et son expiration. Un sous-orchestrateur peut déléguer aux 19 types feuilles avec une affectation complète ; un second `sub_orchestrator` reste refusé. La planification libre du modèle conserve quatre types génériques, car elle ne produit ni lease ni paramètres spécialisés. Le plafond reste de cinq enfants, 10 000 tokens et une profondeur de un. Voir [ADR 0802](../adr/0802-delegation-types-workers-contrats-complets.md).
- **Parité vérifiée** : les identifiants canoniques, familles et artefacts des 20 kinds sont comparés entre `WorkerKind`/`family_of`/`preset_for` Rust et `KINDS` Node par `test_worker_kind_registry.js`.
- **Asymétries sémantiques** : `procedural_executor` et `formal_worker` héritent côté Rust de la recette déterministe, du lease solveur et de `tokens=0`; Node porte le plafond de zéro jeton et exécute les méthodes natives enregistrées depuis octobre 2026. `symbiotic_worker` reçoit côté Rust la capacité `procedural_host` et une intersection d'autorité; Node le projette sur `BoundedWorker`. `teaching_worker` est un preset organisationnel avec mémoire culturelle côté Rust, projeté sur `ScoutCell` côté Node. `sub_orchestrator` reçoit un contrat délégant uniquement lors de sa création persistée Node, avec allowlist, plafond de tokens et expiration propres au backend. Ces projections sont documentées, pas déclarées identiques.
- Le backend applique une traduction Node des invariants, pas le crate Rust. Il n'existe pas de pont Rust→Node sûr et défini (ADR 0064); le test de parité porte donc sur le catalogue et les champs explicitement comparables, pas sur l'équivalence complète du runtime.

## 46. Inventaire du dispatch (audit 2026-09-25)

| Chemin | Rôle réel |
|---|---|
| `agentFleetWorkers.createAutonomousWorkers` | Dispatch générique des 20 kinds, `resolve + INSERT + prompt + lease`. |
| `agents/agentIncarnationService.incarnateAgent` | Reconstruction `resolve + build`, `computeLease`, `setupAuthority`, injection `promptRule + evidenceRule`. |
| `orchestratorDispatchService.buildWorkerMission` | `resolve + build`, injection `promptRule + evidenceRule`. |
| `agentRuntimeAdapter/missionBootstrap.resolveWorkerIdentity` | Verrou boot : `MISMATCH` et refus des contrats imbriqués non pris en charge. |
| `controllers/mcpController.resolveToolAuthorization` | `enforcePersistedWorkerTool` → 403 `WORKER_CONTRACT_DENIED`. |
| `workerEvidenceBarrier*.js + dossierValidation.js` | `validateWorkerDossiers` → `validateWorkerArtifact` → `SATISFIED` vs `PARTIAL`. |
| `agents/subOrchestratorDispatchService.js` | Dispatch depuis l'identité d'agent résolue par MCP, création SQL via `agentFleetWorkers`, supervision synchrone via `startMission`; le test de flux utilise des doubles pour la base et le runtime. |
| `authorityMatrixService.js` | Lookup pur, aucun effet de bord. |

Voir ADR 0043 (phénotypes), ADR 0044 (matrice et gates), ADR 0064 (registre et dispatch).

### Portée des vérifications actuelles

La matrice de contrat vérifie la construction du contrat et du prompt de dispatch, l'artefact exigé et le rejet d'un artefact du mauvais type. La campagne lance une mission réelle par kind avec un modèle local, une base, des workspaces et des capsules isolés. Elle vérifie le contrat persisté et lié au parent, le démarrage du runtime, l'artefact attendu avec référence de fixture et provenance, la validation, le statut final ainsi que trois refus attendus (artefact mal typé, action topologique interdite, identité altérée). Un passage établit le fonctionnement dans cette configuration et pour cette exécution ; il ne mesure pas la fiabilité répétée, les autres modèles ou l'équivalence avec le runtime Rust. La mission individuelle de `sub_orchestrator` ne prouve pas le spawn supervisé d'un worker enfant.

### Résultat initial de la campagne isolée du 2026-09-25 (avant correction)

Les 19 missions ont été exécutées dans une base SQLite, des espaces de travail et des capsules placés sous un répertoire temporaire dédié, avec `qwen2.5-coder:7b` via Ollama. Les identités et contrats persistés ont été vérifiés avant exécution, les espaces de travail ont été contrôlés contre la racine isolée, puis le statut, le résultat et l'artefact ont été comparés au contrat.

| Résultat du parcours positif | Types |
|---|---|
| Artefact attendu validé et statut `completed` (13/19) | `scout_cell`, `resident_daemon`, `bounded_worker`, `adaptive_worker`, `specialist`, `procedural_executor`, `symbiotic_worker`, `verifier_worker`, `synthesis_worker`, `recovery_worker`, `liaison_worker`, `teaching_worker`, `sub_orchestrator` |
| Échec d'artefact spécialisé (5/19) | `red_worker`, `formal_worker`, `creative_worker`, `medical_worker`, `forensic_worker` |
| Échec d'exécution (1/19) | `experimental_worker` — délai de la route locale dépassé |

Les cinq échecs d'artefact ont terminé en statut `error` : la réponse normalisée ne contenait pas un artefact du type requis avec ses champs de contenu. Ils ne sont pas convertis en succès à partir de simples claims. Le test du worker médical est synthétique et ne constitue pas une validation clinique.

Cette mesure précède les consignes JSON canoniques et les fixtures spécialisées décrites ci-dessus ; elle sert de référence d'échec, pas de certification du code corrigé. Aucun type n'est déclaré pleinement opérationnel par cette campagne. Pour relancer la campagne reproductible, définir `GENOS_COMPLIANCE_ROOT`, `GENOS_DB_PATH`, `GENOS_WORKSPACE_ROOT`, `GENOS_CAPSULE_ROOT`, `GENOS_ADMIN_PASSWORD` et `GENOS_LOCAL_MODEL` (URI locale explicite), puis exécuter `node backend/tests/run_worker_compliance_missions.cjs`. Le runner exige une racine temporaire hors dépôt, lance un processus isolé par kind, génère ses consignes depuis le contrat runtime, vérifie l'artefact et sa référence de fixture, et contrôle les refus d'un artefact mal typé, d'une promotion interdite et d'une identité altérée. Le rapport conserve les durées de préparation du prompt, d'inférence, de parsing et de validation ; `GENOS_COMPLIANCE_LATENCY_MS` borne le délai d'inférence (défaut 180 000 ms, plafond runtime 900 000 ms).

### Résultat après correction — campagne isolée du 2026-09-25

La relance historique `1790346642337-40b91b5f` a validé **19/19 kinds** avec `ollama://qwen2.5:14b`. Chaque type a passé les contrôles positifs (contrat persistant, parent, exécution terminée, artefact contractuel et référence de fixture) et les trois refus attendus. Le rapport JSON est conservé dans `D:\genos-worker-compliance-final-20260925-163041\worker-compliance-report.json`; la racine dédiée sur D: était nécessaire car le provisionnement vérifie une marge disque de 256 Mio. Cette campagne de fixtures ne prouve pas l'exécution d'un solveur : le runner courant distingue désormais les missions exécutées des refus attendus `WORKER_EXECUTOR_UNAVAILABLE` pour `procedural_executor` et `formal_worker`.

La campagne a utilisé le checkout de travail courant, qui contenait d'autres modifications locales non committées. Le résultat certifie donc ce parcours, ce modèle et cet état de code observé; il ne constitue pas une certification reproductible d'un SHA propre. Pour qualifier la robustesse, répéter les missions et varier les modèles/configurations. Elle ne valide pas le runtime Rust ni la délégation réelle parent-enfant du `sub_orchestrator`. Le résultat initial avec le modèle 7B reste documenté ci-dessus comme mesure historique antérieure aux corrections.

---

## 47. Affectation par capacités et topologie

L'affectation des huit topologies est décrite dans
[Topologies & contrat de capacités](../02-orchestration/topologies-et-capacites.md#31-matrice-des-types-de-workers)
et décidée par `topologyWorkerKindService`. Ce service conserve les contraintes
propres aux rôles et aux orchestrateurs, puis ajoute celles d'un `methodContract`
structuré lorsqu'il est fourni. Il ne choisit pas un algorithme à partir du
texte libre. Les détails du contrat, les capacités de méthode, les preuves et
les limites de `prompt_defined` sont décrits en §14.1.

Le `WorkerKind` sélectionné fixe l'artefact et les garanties de runtime; il ne
remplace pas la sémantique collective de la topologie. La composition des six
topologies biologiques produit des membres typés mais n'implique pas, à elle
seule, leur lancement. Les artefacts sont vérifiés par les barrières de preuve
du chemin d'exécution concerné; la vérification des chemins `requiredEvidence`
est actuellement raccordée au validateur d'artefacts du runtime local.

## 48. Budget cognitif et lease effectif (2026-10-03)

Les chemins `agentFleetWorkers` et `agents/agentIncarnationService` partagent
`workerCognitiveBudget.calculateInheritedCognitiveBudget` :
`max(0, budget parent) × clamp(part worker, 0, 1) / max(1, floor(nombre workers))`.
Valeurs parent non finies → défaut 100 ; parts non finies → défaut 0,6 ; compte
de workers invalide → 1. La part explicite `0` est conservée, jamais remplacée
par le défaut. Le dispatch générique inscrit le worker et débite le budget du
parent dans la même transaction, avec reprise bornée sur une course de débit.

Le lease fourni par l'appelant est une restriction de la politique calculée.
Un lease omis conserve le lease de politique ; un lease explicitement vide
`[]` signifie zéro outil et ne retombe pas sur le lease complet du rôle. Cette
distinction empêche qu'une absence d'autorité explicite soit élargie par
accident (`toolLeasePolicy.restrictProvidedLease`).

## 49. Exécution déterministe effective (2026-10-04)

`procedural_executor` et `formal_worker` passent par
`deterministicWorkerRuntime` après le bootstrap de mission, sans appel au
routeur de modèles et avec zéro token. Le contrat de méthode exécuté doit être
identique au contrat persisté. Un échec de calcul ou de preuve produit un
événement terminal `AGENT_FAILED` et ne débloque aucune promotion.

Les seules procédures raccordées sont `lpt` (affectation de travaux à des
machines) et `subset_sum` (recherche bornée d'un sous-ensemble). Elles exigent
des paramètres structurés dans `methodContract.parameters`; les autres noms
déclarés dans le catalogue restent indisponibles à l'affectation. Le worker
formel accepte une comparaison arithmétique close `claim` et une version exacte
`toolchainVersion`, construit `theorem genos_worker_claim : ... := by decide`,
puis lance Lean. Il échoue si Lean manque ou rejette le théorème. Les reçus
`solver://sha256:...` sont dérivés de l'exécution locale; ils ne prouvent pas
une parité avec un produit concurrent. Voir [ADR 0294](../adr/0294-executeurs-deterministes-workers.md).

`verifier_worker` peut désormais exécuter la méthode structurée
`verify_procedure` : il recalcule `lpt` ou `subset_sum` et rend `accept` ou
`reject` selon le reçu candidat, sans modèle. Cette voie vérifie une procédure
bornée ; elle ne remplace pas une revue générale de code.

La [campagne comparative](../../benchmarks/workers/README.md) contient 20 cas
pour les 19 types. Dix cas sont mesurés automatiquement sans Lean ; un
onzième cas formel a été mesuré localement avec Lean 4.34.0. Les oracles
scout, forensic et teaching vérifient leurs invariants séparément des
exécuteurs. Plusieurs autres cas relancent encore le même module ; leur
score n'est pas une validation indépendante. Les tâches sans oracle
restent `unmeasured` ;
un rapport rival n'est comparable que sur un même cas effectivement mesuré.

## 50. Niche et Host au dispatch topologique (2026-10-04)

L'affectation `specialist` inscrit une niche explicite dans
`workerAssignment.nicheDomain` : domaine du membre si présent, sinon rôle
qualifié par la topologie. Les rôles techniques de l'A-Team sont routés vers
`domain_specialization`, tandis que `frontend`, `backend` et les autres
étiquettes restent des domaines, sans élargir les droits du runtime.

L'affectation `symbiotic_worker` conserve seulement les identifiants et
capacités Host fournis par le membre. Une composition sans Host peut être
décrite, mais sa persistance refuse le worker tant que `hostContractId` et
`hostCapabilities` ne sont pas fournis. Voir [ADR 0300](../adr/0300-affectation-niches-et-contrats-hotes.md).

## 51. Falsification déterministe du red worker (2026-10-04)

La méthode `falsify_procedure` recalcule une procédure `lpt` ou
`subset_sum` avec un reçu candidat. Une sortie contradictoire produit
un `verification_report` avec verdict `reject`, contre-exemple,
étapes de reproduction et reçu recalculé. Sans divergence, le verdict
est `unresolved` et ne vaut pas preuve générale. Cette route utilise
zéro token de modèle ; les revues adversariales libres continuent à
utiliser leur exécuteur habituel. Voir [ADR 0301](../adr/0301-falsification-deterministe-red-worker.md).

## 52. Première mesure contre AutoGen local (2026-10-04)

L'adaptateur AutoGen AgentChat + Ollama couvre LPT et `subset_sum`, et
conserve les réponses brutes. Cinq essais locaux LPT avec AutoGen 0.7.5
et `qwen2.5-coder:7b` ont produit des makespans de 9, 7, 9, 7 puis 9 ;
GenOS a obtenu 7. Sur trois essais `subset_sum`, AutoGen a fourni un
témoin valide, puis deux résultats rejetés. Le rapport courant
(`sha256:69d4ca77f2bef18d14ad6ce7a3cfd4af8ee8b3bb44bf9dc74afe4624fd075d5d`)
compare deux cas communs : GenOS passe les deux, AutoGen aucun sur ce
tirage.
Les dix-huit autres types n'ont pas encore de mesure AutoGen.
Ces essais ne démontrent aucune parité générale.
Voir [ADR 0302](../adr/0302-benchmark-rival-autogen-local.md).

## 53. Mesure bornée du worker expérimental (2026-10-04)

La méthode `measure_lpt` exécute LPT sur les travaux déclarés, mesure le
makespan et compare le résultat à un seuil. L'artefact
`experiment_record` contient le protocole, la mesure et le reçu de
calcul. La conclusion vaut seulement pour cette entrée et ce seuil.
La route utilise zéro token de modèle. Voir [ADR 0303](../adr/0303-mesure-bornee-experimental-worker.md).

## 54. Synthèse structurée des désaccords (2026-10-04)

La méthode `synthesize_claims` regroupe des propositions textuellement
identiques et conserve chaque position contradictoire avec sa référence.
Le `synthesis_dossier` ne résout pas le fond du désaccord et ne rapproche
pas des formulations différentes. Le reçu relie le dossier aux entrées
structurées. Voir [ADR 0304](../adr/0304-synthese-structuree-des-desaccords.md).

## 55. Observation bornée du resident daemon (2026-10-04)

La méthode `monitor_samples` vérifie une fenêtre finie de mesures
horodatées, signale les valeurs strictement supérieures au seuil et
conserve les références des échantillons dans le dossier. Elle ne
maintient pas un abonnement permanent au territoire. Voir
[ADR 0305](../adr/0305-fenetre-observation-resident-daemon.md).

## 56. Reconstruction des causes déclarées du forensic worker (2026-10-04)

La méthode `trace_declared_causes` accepte une suite bornée d'événements
horodatés et référencés. Chaque lien doit être déclaré par l'événement
conséquent avec une référence de reçu distincte ; l'antécédent doit déjà
figurer dans la suite et ne peut être postérieur. Le `causal_dossier` reproduit
ces liens avec leurs trois références, et distingue les événements non liés.
Il ne prouve ni l'authenticité des reçus ni la causalité réelle. Voir
[ADR 0306](../adr/0306-reconstruction-causes-declarees-forensic-worker.md).

## 57. Observation littérale du scout cell (2026-10-04)

La méthode `scan_literal` inspecte jusqu'à 20 textes fournis, de 8192
caractères chacun, pour 20 termes littéraux au maximum. La recherche est
sensible à la casse et conserve les offsets du texte original. Elle produit un
`scout_observation` avec la première position de chaque terme trouvé, la
référence de source et une incertitude explicite sur l'interprétation du
texte. Elle ne lit aucun fichier ni site distant et ne juge pas la véracité
des sources. Voir [ADR 0307](../adr/0307-observation-litterale-scout-cell.md).

## 58. Transfert contrôlé de subset_sum (2026-10-04)

La méthode `teach_subset_sum` exécute une instance bornée de `subset_sum`,
produit les étapes de la procédure et vérifie les indices proposés par
l'apprenant. Le `training_packet` conserve les prérequis, le reçu de la
démonstration et le résultat du contrôle de transfert. Un paquet peut être
produit avec un contrôle échoué ; il ne présente alors pas l'apprentissage
comme réussi. Cette route ne mesure pas la rétention à long terme. Voir
[ADR 0308](../adr/0308-transfert-subset-sum-teaching-worker.md).

## 59. Routage A-Team vérifié (2026-10-14)

Les 14 rôles A-Team composés par `aTeamService` sont routés sans nouveau type
par `topologyWorkerKindService` : 8 vers `specialist` (`domain_specialization`),
3 vers `verifier_worker` (`verify`), 1 vers `synthesis_worker`
(`synthesize`, `preserve_provenance`), 2 vers `creative_worker`
(`create_candidate`). La niche `specialist` reste le domaine du membre ;
elle n'élargit aucun droit runtime.

Preuves : `test_ateam_detection.js`, `test_topology_worker_kind_matrix.js`,
`test_worker_kind_registry.js`, `test_ateam_execution_e2e.js`,
`test_ateam_variant_acceptance.js` (51/51), `test_topology_worker_adequacy.js`
(19/19), `test_worker_qualification_inventory.js` (19 kinds, 25 méthodes),
`cargo test -p genos-worker` (17/17). Limite : `test_worker_compliance_native_missions.js`
a dépassé 120 s sans conclure sur ce tirage.
