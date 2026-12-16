# ADR — Confiner les tests et l'autorité MCP après la revue Daybreak

- Statut : Accepté
- Date : 2026-12-06
- Périmètre : GenOS v3, constats élevés de la revue `32ed027c1160`

## Contexte

La revue statique Daybreak a signalé neuf constats élevés. Une commande autorisée
comme `npm test` exécute le code du workspace ; un environnement minimal, un
timeout et une liste de commandes ne constituent pas une isolation du système.
Le nom d'un outil MCP ne suffit pas non plus si ses arguments peuvent remplacer
l'action finale ou son identité. Enfin, une opération HTTP tenantée doit conserver
son organisation et son projet jusqu'à chaque lecture et mutation.

## Décision

1. Les tests de snapshots et le service `sandboxExecutor` utilisent un conteneur
   Docker pour toute commande exécutant du code du workspace. Seul `echo`, réalisé
   par une expression Node fixe, reste exécuté sur l'hôte. Il n'existe aucun repli
   vers l'hôte en cas d'indisponibilité du conteneur.
2. L'opérateur configure `GENOS_TEST_SANDBOX_IMAGE` avec une image locale de confiance
   épinglée sous la forme `registre/image@sha256:<64 chiffres hexadécimaux>`.
   L'image doit fournir `/bin/sh`, `cp` et les outils de test nécessaires.
   Le runner ne télécharge pas d'image. Il copie l'entrée montée en lecture seule
   vers un tmpfs et exécute sous UID/GID 65534, sans réseau, sans capacités Linux,
   avec racine en lecture seule et limites de mémoire, CPU, processus et stockage.
   Aucun secret de l'hôte ni socket Docker n'est monté. La suppression du conteneur
   est demandée à la terminaison, y compris après un timeout.
3. La racine d'une mission, y compris une racine retrouvée par identifiant, doit
   exister sous `GENOS_WORKSPACES_ROOT` (ou la racine locale de confiance résolue
   par le registre). Un identifiant de scope ne permet pas d'adopter un répertoire
   extérieur. Les contrôles de liens symboliques existants restent applicables.
4. Les wrappers Node scellent l'action après les arguments et refusent une action
   contradictoire. Les appels biomimétiques exigent le sous-bail canonique
   `genos_biomimicry::<feature>::<action>` et respectent les capacités désactivées.
   Les paramètres ne peuvent pas remplacer feature/action. Le CLI refuse les
   charges cellulaires hors limites avant toute allocation.
5. Le secret gRPC partagé ne fournit aucune identité ou capacité par appel.
   `McpService.CallTool` refuse donc toute exécution, même avec ce secret valide.
   La découverte et les probes restent disponibles. Les clients exécutants doivent
   utiliser le transport MCP disposant d'une identité explicite et d'un bail.
6. Les primitives accessibles par MCP et les outils de développement dérivent
   l'agent, le workspace et le tenant depuis le contexte serveur et la base.
   Les identités contradictoires, y compris dans `args` et `context`, sont refusées.
   La persistance des trajectoires MCP reste en base ; les noms des exports locaux
   sont dérivés par SHA-256 et ne contiennent plus de chemin fourni par l'appelant.
7. Le replay HTTP recherche la trajectoire dans les workspaces du tenant résolu,
   pour un identifiant explicite comme pour la trajectoire la plus récente. Une
   absence retourne une erreur ; aucune trajectoire de démonstration n'est créée.
8. La maintenance mémoire HTTP exige une permission d'écriture et transmet son
   tenant au service. Le service refuse l'absence de scope. Le job interne global
   utilise explicitement `globalMaintenance: true` ; cette option n'est pas copiée
   depuis un corps HTTP. Les cycles tenantés ne drainent pas la file globale
   d'exosomes. L'élagage des trajectoires filtre par le tenant de leur workspace.
9. L'API Rust exige une clé explicite d'au moins 32 caractères et refuse l'ancien
   fallback de développement. Une configuration absente échoue au démarrage.

## Conséquences

Les installations sans Docker opérationnel et sans image approuvée ne peuvent
plus exécuter de scripts de test via les snapshots ou le sandbox applicatif.
Ce refus reste un échec technique, jamais une preuve de test réussi.
Les intégrations gRPC utilisant `CallTool` doivent migrer. Les clients MCP doivent
être associés à un agent enregistré dans un workspace tenanté. La maintenance
globale reste réservée au code interne de l'opérateur ; elle n'est pas un mode
d'API utilisateur.

Les contrôles de chemins ne remplacent pas une protection contre tous les races
de système de fichiers : les constats moyens de symlinks font l'objet d'un travail
distinct. La sécurité d'une image de conteneur et du daemon reste une obligation
d'exploitation. Les tests de refus ne prouvent pas le fonctionnement d'un daemon
Docker indisponible sur la machine de validation.

## Alternatives

- Conserver une liste de commandes et un environnement minimal : rejeté, car les
  scripts et hooks de compilation restent arbitraires.
- Ajouter une option de retour à l'exécution hôte : rejeté, car elle réintroduit
  l'effet signalé et peut être confondue avec une isolation.
- Traiter le secret gRPC comme une identité tenantée : rejeté ; l'authentification
  de transport partagée ne prouve aucune autorisation individuelle.
- Réécrire tout le protocole gRPC avec mTLS et délégation : envisageable dans une
  évolution dédiée ; le refus actuel ferme immédiatement le pont MCP privilégié.

## Validation

Régressions exécutables : `backend/tests/test_daybreak_host_execution.cjs`,
`backend/tests/test_daybreak_mcp_authorization.cjs`,
`backend/tests/test_daybreak_tenant_isolation.cjs`,
`backend/tests/test_workspace_registry.js`, ainsi que les tests unitaires Rust
`validate_api_key` et `biomimicry_limits`. Les trois nouveaux tests backend sont
inscrits au runner de validation. Les résultats des suites requises sont rapportés
séparément ; la persistance d'une décision ne vaut pas validation.

### Résultats locaux du 6 décembre 2026

| Contrôle | Résultat observé |
| --- | --- |
| `python scripts/ci/check_code_quality.py` | Code de sortie 0 ; 9 390 fichiers, aucune violation nouvelle |
| `cargo test --workspace` | Code de sortie 0, dont les nouvelles régressions Rust |
| `npm --prefix mcp test` | Code de sortie 0 ; transport stdio, persistance et identité tenantée |
| `npm --prefix backend run test:mcp` | Code de sortie 0 ; 10 suites |
| `npm --prefix backend run test:tenancy` | Code de sortie 0 ; 4 suites avec base isolée |
| `node backend/tests/test_backend.js` | Code de sortie 0 ; 58 contrôles HTTP |
| `node backend/tests/test_grpc_services.js` | Code de sortie 0 ; 41 services et refus MCP via le vrai transport |
| Régressions Daybreak et admission du workspace | Codes de sortie 0 ; les cycles tenantés et la maintenance interne explicite sont distincts |
| API Rust construite, sans clé et avec ancien fallback | Refus observés avant écoute, code de sortie 2 dans les deux cas |

La validation complète n'est **pas verte** :

- `npm test` atteint la qualification Trinity puis échoue car la contre-expertise
  reste partielle, sans reçu indépendant. Cette contre-expertise utilise maintenant
  le runner Docker ; aucune image de test n'est configurée sur cette machine.
  Une comparaison locale chargeant les modules backend de `HEAD` termine la même
  qualification avec succès : le nouveau prérequis d'isolation est donc matériel.
- Docker Desktop est installé mais son moteur reste indisponible et son API
  retourne HTTP 500. Aucune exécution positive de conteneur n'a été validée ici.
  Les refus sans sandbox sont validés ; ils ne constituent pas une preuve
  d'exécution de tests dans un conteneur opérationnel.
- `npm --prefix backend run test:grpc` échoue dans le worker réel avec
  « Mission SYNAPSE publisher has no execution incarnation ». Le même échec est
  reproduit en chargeant les modules backend originaux de `HEAD`.
- `test:validation` reste bloqué après la bannière du test de graphe de vérité
  utilisant la base par défaut ; son processus enfant a été arrêté. Le test seul
  termine avec succès avec une base isolée, aussi bien avec les sources courantes
  qu'avec les modules backend de `HEAD`. Sa bannière seule n'est pas comptée comme
  un succès du runner complet.

Les journaux locaux `daybreak-*.log` restent dans `.genos-agent-worlds/`, ignoré
par Git ; aucun nouvel artefact généré n'est ajouté aux exceptions de versionnage.
Les appels de récupération de mémoire GenOS n'ont pas répondu, et aucun chemin de
checkpoint de session n'a été fourni. Aucun snapshot, diagnostic persisté ou
enforcement GenOS n'est donc présenté comme vérifié pour cette intervention.
