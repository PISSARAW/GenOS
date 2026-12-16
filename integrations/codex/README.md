# GenOS pour Codex

- **Statut** : Profil P0 et hooks de session P1 implémentés ; activation effective dépendante de la confiance Codex.
- **Dernière revue** : 2026-10-01.

Le serveur Node évite de dépendre d'un binaire MCP Rust absent. Le CLI Rust
reste nécessaire pour les snapshots, capsules et replay. Installer les dépendances
avec `npm ci --prefix backend` et `npm ci --prefix mcp`, puis construire
`cargo build -p genos-cli`.

`node integrations/codex/configure.cjs` affiche une configuration avec chemins
absolus et une lease de développement explicite. Le `.mcp.json` du dépôt est
un exemple pour les clients qui lisent ce format ; sa présence ne configure pas
à elle seule Codex. Pour une installation MCP directe, transposer cette configuration
dans les tables `mcp_servers` de la configuration Codex.

Au premier appel d'outil, le serveur MCP valide `GENOS_AGENT_ID` s'il est fourni.
Sinon, le profil Codex crée de façon idempotente un véritable agent GenOS dans la
base locale du projet : un orchestrateur racine limité au workspace, ou un worker
rattaché à `GENOS_ORCHESTRATOR_AGENT_ID` si le runtime a fourni ce parent de confiance.
L'identifiant est stable pour le workspace et le parent ; il est conservé dans
`agents` et réutilisé aux redémarrages. Tous les processus MCP utilisant cette base,
ce workspace et ce parent partagent donc le même principal de service. Il reste
inactif entre les appels et n'a pas de TTL. Retirer l'intégration ne supprime pas
la ligne d'historique ; pour révoquer le principal, désactiver le bootstrap ou le
bail des outils, puis supprimer la ligne si la politique de conservation le permet.
Supprimer seulement la ligne alors que le bootstrap reste actif la recréera au
prochain appel. Un mode worker sans parent échoue fermé.

Cette création est différée jusqu'au premier appel GenOS : charger le plugin ou
énumérer ses outils ne crée aucun agent. Le hook de session continue d'utiliser un
identifiant local distinct pour ses checkpoints ; il n'est pas lui-même une ligne
`agents` et ne sert pas de preuve d'appartenance. Le parent d'un worker est toujours
fourni par le runtime ou la configuration de confiance, jamais par les arguments
du tool call. Sans parent, un client local ne peut accéder qu'à l'organisation de
son propre agent racine.

Pour réparer le plugin GenOS déjà installé :

```powershell
node integrations/codex/configure.cjs --plugin-dir "CHEMIN_DU_PLUGIN_GENOS"
```

Le programme exige un plugin existant, sauvegarde son ancienne configuration
MCP dans `.mcp.json.before-p0`, conserve les autres serveurs et variables,
remplace le serveur GenOS par Node et synchronise les skills versionnés ici.
Recharger le plugin puis ouvrir une nouvelle session : le catalogue de la session
en cours ne se renouvelle pas par cette opération. Une mise à jour du cache du
plugin peut écraser cette réparation locale ; réinstaller depuis cette source.

Les skills de mémoire et diagnostic utilisent leurs handlers existants. Les skills
sans opération directe utilisent une mission `genos_orchestrate` et exigent des
preuves du résultat demandé. Une mission n'est pas une implémentation dédiée
de chaque ancien nom d'outil. Le mode `executor: "codex"` lance un runtime séparé,
tandis que `caller_mcp` nécessite Sampling côté hôte.

La lease n'inclut ni restauration destructive ni fusion automatique. Les opérations
de persistance ne vérifient pas à elles seules les références de preuves et ne
promouvent pas le code. `genos_diagnose` exige des hypothèses formulées par l'hôte
pour éviter une génération implicite par un autre modèle.

Vérifier avec `npm --prefix mcp test` et
`node integrations/codex/test_configuration.cjs` puis
`npm --prefix mcp run test:checkpoint` après construction du CLI. Le gate global et les tests
workspace restent obligatoires ; leurs échecs existants doivent être signalés.

## Contrôles P1

L'installateur ajoute `hooks/hooks.json` au plugin existant, avec des chemins absolus
vers les scripts versionnés du dépôt. Activer `[features] hooks = true` dans Codex,
recharger le plugin, puis **examiner et approuver ses hooks**. Codex ignore les hooks
non approuvés ; l'installateur ne modifie jamais cette confiance. Le manifeste source
est un gabarit d'installation : lancer `configure.cjs` pour produire les commandes.
Voir la [documentation officielle des hooks](https://learn.chatgpt.com/docs/hooks).

Ces hooks s'appliquent au workspace GenOS configuré, pas aux autres projets. Ils
créent une identité d'agent par session et fournissent ses chemins à Codex. Avant
Bash ou apply_patch, un appel MCP `genos_snapshot` doit réussir et produire un
artefact contenant l'identité attendue. Le snapshot est cognitif, sans sauvegarde
des fichiers. Les appels MCP restent accessibles pour amorcer ce checkpoint.

Le journal local ignoré `.genos-agent-worlds/codex-sessions/` conserve le checkpoint,
les empreintes SHA-256 des fichiers Git suivis et non ignorés, les commandes de
validation et leurs codes de sortie explicites. Stop demande une validation réussie
et un appel MCP `genos_record_experience` réussi sur l'empreinte courante lorsqu'elle
diffère du début de session. Une nouvelle modification invalide ces preuves.
SessionStart et les hooks de compaction réinjectent les chemins et l'état conservé.
L'expérience persistée ne déclenche aucune promotion.

Les commandes reconnues commencent par `npm test`, `npm run test...`,
`npm --prefix backend test/run test...`, `cargo test`, `node ...test....js/cjs/mjs`
ou le contrôle qualité Python. Le résultat doit exposer `exit_code` entier ou une
ligne exacte `Process exited with code N`. Les formats inconnus ne prouvent rien.
Ce filtre identifie une commande de validation ; il ne garantit ni sa pertinence
ni la couverture des tests. Les effets hors Git, fichiers ignorés, outils non couverts
par les hooks et détournements du journal local restent hors de cette garantie.
Le serveur MCP est lié au dépôt configuré ; les sous-répertoires et autres workspaces
nécessitent un profil adapté. Plusieurs appels simultanés d'une même session ne
sont pas pris en charge. Ne pas annoncer une gouvernance universelle de Codex.

Vérifier les gates avec `node integrations/codex/test_session_hooks.cjs`.

Sous Windows, la configuration générée utilise `commandWindows` et lance `node`
depuis le `PATH`. Après une mise à jour du hook, relancer `configure.cjs` sur le
plugin installé, recharger le plugin, puis approuver la définition mise à jour dans
Codex : l'ancienne commande citait `node.exe` comme chemin d'expression, ce qui
empêchait PowerShell de démarrer le script.

## Qualité native avec Codex

Le profil textuel GQEL peut employer exclusivement Codex pour l'auteur et les
lecteurs. Il conserve le moteur natif de revue et ses reçus ; il ne rend pas les
outils ou les modifications de code du runtime Codex généraliste équivalents à
ce parcours. Déclarer explicitement `executor: "codex"`, un contrat
`qualityElevation` textuel et les routes suivantes :

```json
{
  "executionBudget": {
    "accountingMode": "experimental_tokens_duration",
    "tokens": 300000,
    "costUsd": null,
    "latencyMs": 600000
  },
  "qualityRuntime": {
    "generatorModel": "codex://default",
    "reviewers": [{ "id": "reader", "model": "codex://default" }]
  }
}
```

`default` laisse Codex choisir son modèle autorisé. Une route nommée est transmise
au CLI et peut être refusée par le catalogue du compte. Aucun repli vers Ollama
ou un autre fournisseur n'est effectué.

Les critères de clôture A-Team doivent reprendre les identifiants exacts du
contrat GQEL (`brief_coverage` et les `id` des critères personnalisés). Une
description libre n'est pas assimilée à une preuve portant un autre identifiant.

La clôture publique exige aussi une preuve native portant sur une propriété du
livrable. Pour une création textuelle, déclarer avant la formation un
`methodContract` de méthode `prompt_defined` avec un évaluateur
`{ "domain": "text_constraints", "version": 1, "minWords": 400,
"maxWords": 4500, "requiredTerms": [["expression requise"]] }`.
Les groupes de termes sont des alternatives littérales ; ils ne prouvent ni
l'exactitude d'une interprétation ni sa qualité artistique. Une validation de
la seule structure du dossier (`worker_artifact`) ne suffit pas à clore la mission.

Configurer `GENOS_PERSISTENT_CODEX_HOME` avec le home contenant le hook GenOS exact
déjà approuvé. Le précontrôle vérifie sa confiance et son refus effectif des
commandes ; le profil d'inférence interdit ensuite tous les outils. Les reçus
`turn.completed.usage` alimentent le budget collectif. Un coût USD reste inconnu,
et une consommation sans reçu complet bloque le collectif.

Ce profil peut produire les reçus requis par la morphogenèse automatique A-Team.
Une transition dépend toujours des observations authentifiées, de l'autorité Rust
épinglée et du commit MORPH. Voir l'[ADR GQEL Codex](../../docs/adr/2026-12-12-gqel-codex-inference-bornee.md).
