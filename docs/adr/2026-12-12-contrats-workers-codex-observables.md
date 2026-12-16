# Contrats de workers contrôlés dans le bridge Codex

## Contexte

Les contrats Node différencient vingt types de workers. Le bridge Codex
transmettait leurs consignes et leurs artefacts sans compter les tours du CLI,
les publications ou les changements de stratégie. Une trace déclarative pouvait
dépasser son plafond. Le hook des outils natifs utilisait des fonctions de
normalisation non importées et échouait avant de produire un refus.

## Décision

Le bridge reconstruit un témoin local à partir du contrat persistant avant tout
lancement. Un contrat absent, invalide ou appartenant à un autre parent est
refusé. Les trois types exclusivement natifs ne sont pas exécutables par le CLI.

Le hook `PreToolUse` contrôle les commandes et éditions natives ainsi que les
appels MCP GenOS. Il réserve les tentatives de publication et de changement de
stratégie dans un compteur protégé par un verrou exclusif. Une tentative échouée
consomme sa réservation ; une contention ou un fichier illisible produit un
refus. La création native d'agents est interdite : seule la délégation GenOS
bornée peut être utilisée. Le sandbox CLI est en lecture seule lorsque la
politique ou le contrat n'autorise pas les éditions.

Le bridge compte les événements `turn.started` comme itérations observables,
déduplique les appels MCP par identifiant et arrête une mission dépassant son
contrat. Ce compteur ne mesure pas les étapes de raisonnement internes au modèle.

Avant toute émission d'un résultat réussi, le bridge contrôle l'artefact du type,
sa liaison au contrat, les stratégies déclarées et leurs plafonds. Les références
doivent appartenir aux entrées scellées (`mission` et `allowedEvidenceRefs`) ou
avoir été observées dans un résultat structuré d'outil GenOS réussi. Une référence
ainsi observée prouve sa présence dans le transport, pas la vérité de son contenu.
Les contrôles métier et les témoins de tests de code restent appliqués ensuite.

Les identifiants `allowedStrategies` sont persistés avec la mission. Sans liste
explicite, le vocabulaire est `controlled_probe`, `bounded_search`,
`causal_bisection`. Leur présence n'implémente pas une stratégie : une méthode
native conserve ses propres préconditions. Une trace cognitive déclarée dépassant
le plafond est refusée ; l'absence de trace ne prouve aucun changement caché.

Un worker Liaison produit un dossier au parent avec `delivery=parent_dossier` et
`recipientAcknowledged=false`. Une livraison externe ou un accusé de réception
ne peuvent être revendiqués par ce dossier. Une restauration déclarative de
Codex ne suffit pas : le worker Recovery doit utiliser la méthode native et ses
contrôles de lease, chemins et hashes. Il peut retourner `unresolved` via Codex.

La consigne du sous-orchestrateur reflète son attribution de délégation effective,
sans lui accorder de changement de topologie globale.

Le changement demandé par `genos_change_strategy` depuis un worker est un choix
local persistant, jamais un changement de stratégie du parent. Le service vérifie
l'identité, la mission active, le contrat et les stratégies attribuées, puis
écrit atomiquement dans `worker_local_strategy_choices`. Chaque choix dispose
d'un reçu hashé, d'une séquence et d'un quota par worker et mission. Le reçu
atteste la sélection, pas l'exécution de l'algorithme choisi (`executesStrategy=false`).
Une répétition consomme également une tentative ; elle ne permet pas de contourner
le plafond en répétant la même stratégie. Le contrôle avant outil reste appliqué.

La clôture du bridge conserve `process.exitCode` et laisse Node drainer ses E/S
avant la sortie naturelle. Les `process.exit()` forcés après des opérations
asynchrones provoquaient une assertion Windows `UV_HANDLE_CLOSING`. Un rapport
`unresolved` conserve son statut d'échec de tâche et ne devient pas un succès
métier parce que le transport se ferme normalement.

Recovery garde son allocation par défaut de 8 000 tokens. Une allocation
explicite peut atteindre 32 768 tokens pour permettre au vrai CLI d'atteindre
le validateur de reçu. Cette allocation ne change pas les préconditions de
restauration ; une méthode native conserve son budget modèle nul.

## Conséquences

Ces contrôles bornent des événements observables et rejettent des succès non
étayés. Ils ne certifient ni expertise, créativité, causalité, véracité médicale,
apprentissage ni cognition interne. Un oracle spécifique reste nécessaire pour
ces propriétés. Un daemon Codex n'est pas un abonnement permanent.

Les hooks doivent être pris en charge et approuvés par le CLI installé. Les tests
du hook et du bridge n'attestent pas à eux seuls cette intégration dans toutes les
versions du CLI. Les homes persistants exigent une nouvelle revue lorsque le
fichier de hooks change ; aucune confiance existante n'est réécrite implicitement.

Avant de lancer un modèle worker, le bridge interroge le vrai `app-server` Codex
avec `hooks/list`. Il exige exactement son hook actif, approuvé, avec le matcher
et la commande attendus. Une absence de confiance bloque le lancement. Le home
persistant conserve uniquement l'état de revue de ce hook ; cette exception
n'autorise aucune autre modification de configuration. L'approbation passe par
le mécanisme de revue Codex, jamais par un drapeau désactivant les protections.

Le bridge lance ensuite la commande du hook dans le shell de la plateforme avec
une requête qui doit être refusée. Sous Windows, l'opérateur PowerShell `&` et
la propagation de `$LASTEXITCODE` sont nécessaires : deux chemins JSON entre
guillemets ne constituent pas une commande PowerShell valide. Un hook approuvé
dont le processus ne produit pas le refus attendu bloque aussi le lancement.
Les applications et plugins Codex sont désactivés pour ces workers ; leurs
outils passent par le serveur MCP GenOS et sa lease.

Le serveur GenOS est déclaré `required=true` avec une disponibilité établie par
connexion réelle, pas seulement par catalogue en cache. Son namespace
`mcp__genos` est exposé pour les appels directs ; cela évite de dépendre d'une
recherche différée parfois absente du contexte du modèle. La lease, les hooks
et la revue des appels restent appliqués. Ces paramètres sont documentés dans
la [référence de configuration Codex](https://learn.chatgpt.com/docs/config-file/config-reference).

## Vérification

`node backend/tests/test_codex_worker_contract.cjs` couvre les vingt types,
les refus avant outil, les plafonds, les traces, les références non observées,
les résultats d'outils en erreur et les consignes de délégation.
`node backend/tests/test_agent_execution_policy.js` vérifie le hook des commandes
et des éditions. `node backend/tests/test_codex_worker_runtime_guards.cjs` lance
le vrai bridge dans un sous-processus avec un CLI et un précontrôle MCP simulés :
il vérifie le sandbox demandé et l'absence de succès émis après un refus.
`node backend/tests/run_codex_worker_contract_suite.cjs` regroupe ces contrôles
dans le profil de validation `workers`. Aucun de ces tests ne lance un modèle.

`test_codex_worker_hook_trust.cjs` vérifie la sélection du hook réellement
découvert, le périmètre de configuration conservé et le lancement de la commande
dans PowerShell ou le shell POSIX. Ce dernier contrôle exerce le processus du
hook, contrairement aux seuls tests qui exécutent directement son script Node.

La campagne manuelle du 12 décembre 2026 utilise Codex CLI 0.153.4 et le modèle
`gpt-6-astra`, avec une base et des workspaces jetables, sans CLI simulé ni
précontrôle MCP remplacé. Les cas de rapports invalides utilisent le véritable
`--output-schema` pour demander au modèle le payload négatif ; le relais ne
fabrique ni réponse ni événement. Les résultats bruts et les limites de cette
campagne sont conservés dans le rapport local de vérification. Il faut distinguer
les refus observés, les essais interrompus par budget et les quotas de tentatives
MCP ; une erreur du backend ne prouve aucune livraison à un destinataire.

`qualify_codex_worker_contracts.cjs` est un banc réel sur opt-in explicite
`GENOS_LIVE_CODEX_QUALIFICATION=1`, avec un binaire `CODEX_EXECUTABLE`, un home
`GENOS_PERSISTENT_CODEX_HOME` préalablement revu et une destination absolue
`GENOS_LIVE_CODEX_EVIDENCE_ROOT`. Il enregistre un vrai parent, une mission et
ses workers dans une base privée. Les sélections sont `liaison`, `strategy`,
`quotas`, `shared`, `boundaries`, `admission`, `recovery` ou `all`. Aucune absence d'outil ou omission
du modèle ne produit un test réussi : les effets SQL et les refus observés
sont exigés. Ces essais ne font pas partie des tests sans modèle par défaut.

Le budget partagé qualifié avec le CLI est le mode explicite
`experimental_tokens_duration` : réservations avant session, somme des reçus
parent et worker, cache inclus, conservation des dépassements et des réservations
incertaines. Le coût USD reste inconnu. Le budget partagé monétaire strict reste
refusé avant lancement avec `CODEX_CLI_SHARED_BUDGET_UNSUPPORTED` ; aucun reçu
USD n'est inventé et aucun budget strict n'est converti silencieusement.
Le bridge vérifie aussi le parent persistant de l'identité : omettre le scope et
le marqueur de mode dans le payload ne suffit pas à supprimer un budget partagé
déjà lié. Cette tentative est refusée par `MISSION_MODEL_BUDGET_SCOPE_REQUIRED`,
avant la création d'une session ou tout appel au modèle.

## Alternatives

Conserver uniquement le prompt laisserait accepter des dépassements déclarés.
Traiter une référence textuelle comme une preuve de restauration confondrait
transport et état du workspace. Une attestation universelle de la cognition
interne serait une garantie que ce bridge ne sait pas établir.
