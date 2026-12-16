# Benchmarks

Protocoles et résultats de comparaison des topologies GenOS.

## Conservation des preuves brutes

Les sorties de benchmark sont générées et restent ignorées par défaut. Les annexes
figées suivantes sont néanmoins versionnées car leurs comptes rendus les citent
directement :

- `benchmarks/orchestration-chanson/evidence/2026-12-12/` : uniquement le paquet
  `evidence.json.gz`, son manifeste et le README, cités par le
  [rapport chanson GenOS/Codex](orchestration-chanson-codex-2026-12-12.md).
  Cette annexe figée exclut les bases SQLite et les secrets, et ne couvre aucun run ultérieur ;

- `benchmarks/biological-reproduction/campaigns/2026-10-22/logs/`, référencé par
  le `README.md` et le `results.json` de cette campagne ;
- les journaux `*preflight*.log` et le dossier
  `evidence-runtime-llm-20261022/` sous
  `benchmarks/cognitive-key-ablation/results/`, référencés par les comptes rendus
  d'échec et de run LLM réel associés.
- `benchmarks/workers/evidence/2026-11-25-v3/evidence.json.gz` et son manifeste,
  annexe figée explicitement autorisée pour la relecture portable des 150 essais,
  référencée par [le rapport workers](workers-natifs-modele-direct-2026-11-25.md).
  Cette exception ne couvre aucun run ultérieur.
- `benchmarks/workers/evidence/2026-11-25-budget-8000/` : seuls le paquet,
  son manifeste et son README, référencés par le [suivi des labels](controle-et-persistance-labels-workers-2026-11-25.md).
- `benchmarks/workers/evidence/2026-11-25-code-lease-8000/` : mêmes trois fichiers
  pour les six essais avec budget et bail corrigés, référencés par le même suivi.
- `benchmarks/workers/evidence/2026-11-25-label-abc/` : seuls le paquet, son
  manifeste et son README pour les 360 essais des trois bras, cités par ce suivi.
- `benchmarks/workers/evidence/2026-11-25-code-repair/` : seuls le paquet, son
  manifeste et son README, référencés par la [comparaison de reprise unique](reprise-unique-worker-code-2026-11-25.md).

Ces exceptions sont figées dans `.gitignore`. Elles ne constituent pas une règle
générale autorisant les journaux ou codes de sortie de nouveaux runs. À la racine,
`arch_snapshot.json` reste versionné comme fixture documentaire référencée par
`docs/README.md`; les snapshots de session et requêtes de test ponctuelles doivent
être écrits dans les emplacements ignorés.

Une exception supplémentaire est limitée au reçu
`docs/06-qualite-preuves/receipts/principes-fondateurs-2026-12-06.json`,
annexe figée de la [requalification des principes du 6 décembre](../06-qualite-preuves/requalification-principes-fondateurs-2026-12-06.md).
Elle ne couvre ni ses journaux locaux ni un run ultérieur ; les reçus historiques restent intacts.

Une exception supplémentaire couvre exactement les six fichiers du dossier
`docs/06-qualite-preuves/receipts/morphogenese-codex-boku-2026-12-12/` :
`morphogenesis-proof.json`, `qualification.json`, `source-manifest.json`,
`targeted-tests.json`, `authority-public.json` et `manifest.json`.
Ils sont les annexes figées du [rapport de morphogenèse avec Codex](../06-qualite-preuves/morphogenese-codex-boku-2026-12-12.md).
Cette exception n'inclut ni base, ni clé privée, ni paroles, ni journal exhaustif,
ni run ultérieur. Les modifications runtime ne font pas partie du commit documentaire.

- [FP-AMB sur les services mémoire GenOS — campagne du 26 octobre 2026](fp-amb-genos-2026-10-26.md) — exécution complète du benchmark officiel, configuration, scores, catégories, preuves, limites et reproduction.

- [Comparaison locale entre un agent Codex et un worker GenOS](comparaison-agent-codex-worker-genos-2026-10-15.md) — même mission MCP, preuves, coûts observés, verdict `unresolved` et gate de promotion.
- [Campagnes empiriques AGOW, MBH-RNN et Lipson-like](campagnes-agow-mbh-lipson.md) — campagnes locales exécutées et limites des résultats.
- [Benchmark longitudinal Holobionte](benchmark-longitudinal-holobionte.md) — protocole apparié à douze bras ; campagne longitudinale non exécutée.
- [Protocole d'exécution Holobionte](protocole-execution-holobionte.md) — budgets, topologies, workers, nosologie, échanges, graphe d'agents et télémétrie.
- [Campagne causale bornée Holobionte](campagne-causale-holobionte.md) — bras isolés, oracle séparé, provenance SHA-256, verdict conjonctif et limites d'inférence.
- [Benchmark A-Team](benchmark-ateam.md) — protocole comparatif A-Team.
- [Remplacement adaptatif sur Qwen et Llama](morphogenese-ateam-ollama-2026-12-16.md) — 96 missions, exactitude, jetons et durées avec ou sans morphogenèse.
- [Chanson avec et sans GenOS — essai Codex du 12 décembre 2026](orchestration-chanson-codex-2026-12-12.md) — trois workers, transmissions vérifiées, huit relances refusées, clôture acceptée et limites de comparaison.
- [Missions de réflexion comparatives](missions-reflexion-comparatives.md) — pilote exécutable avec/sans GenOS sur branches, budget et porte de preuve, sans résultat préfabriqué.
- [Workers natifs contre modèle direct](workers-natifs-modele-direct-2026-11-25.md) — 25 cas, 20 types, juge commun, labels, coûts et limites de comparabilité.
- [Contrôle et persistance des labels workers](controle-et-persistance-labels-workers-2026-11-25.md) — relance du code, 360 essais des trois bras, preuves portables et limites du gain de persistance.
- [Une reprise guidée par les tests du worker de code](reprise-unique-worker-code-2026-11-25.md) — six missions à budget total égal, reprise effective et absence de gain causal démontré.
- [Organisations qualité-diversité](qualite-diversite-organisations.md) — laboratoire Pyribs et ShinkaEvolve, validation tenue à l'écart.
- [Bancs AgentDojo et BrowserGym](../../integrations/agent_benchmarks/README.md) — sécurité et utilité de navigation évaluées séparément.
- [Protocole de benchmark Syncytium](benchmark-syncytium.md) — agrégateur, runner baseline/Syncytium et matrice de 53 cas ; campagne réelle non attestée.
