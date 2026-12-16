# Politique morphogénétique conditionnelle

- **Statut** : Implémenté, consultatif
- **Portée** : compilation d'un besoin en représentation, recette, workers, preuves et budget
- **Dernière revue** : 2026-12-16

`compileConditionalMorphogenesisPolicy` compile un diagnostic en politique bornée.
Elle propose une représentation (`task_graph`, `hypothesis_set`, `causal_graph`,
`provenance_graph` ou `constraint_graph`), puis réutilise le générateur et le classeur
des topologies pour comparer la topologie courante, des variants et des compositions
admissibles. Les phases sont associées aux méthodes natives et aux kinds de workers
compatibles avec les affectations et capacités fournies.

La politique lie des obligations de preuve au diagnostic, réserve des parts du budget
à l'exploration, la résolution et la vérification, et pose des conditions de
réévaluation pour la dérive, la stagnation, la provenance contestée ou un reçu de
résolution. Les époques sont bornées : `maxEpochs` est plafonné à 12 (`MAX_EPOCHS`),
même si l'entrée demande davantage, et `stopWhen` inclut `policy_epoch_limit`. `reevaluateConditionalMorphogenesisPolicy` recompile à partir de la
nouvelle observation et du budget restant. Un reçu arrête la boucle seulement s'il
est vérifié et correspond au périmètre demandé.

Le classement reste consultatif : les estimations non calibrées conduisent à conserver
`NO_CHANGE`, et aucune recette n'autorise un dispatch ou une transition. L'appelant
doit faire respecter l'autorité, les leases, la disponibilité, la persistance des
époques et l'exécution des preuves. Voir [ADR 0544](../adr/0544-politique-morphogenetique-conditionnelle.md)
et [la stratégie adaptative](morphogenese-strategie-adaptative.md).

## Attente bornée dans une A-Team parallèle

Dans une A-Team déjà configurée pour la morphogenèse automatique, le champ
`adaptiveMorphogenesis.barrierMs` limite le temps accordé à une branche
indépendante pour terminer avant le lancement d’un consommateur remplaçable.
La valeur par défaut est 2 000 ms. Le maximum est 30 000 ms. La valeur 0
permet de comparer le comportement sans attente.

```json
{
  "adaptiveMorphogenesis": {
    "version": 2,
    "mode": "automatic",
    "barrierMs": 2000,
    "requireTransition": false
  }
}
```

Cette option conserve les prérequis de formation, dont `morphogenesis: true`,
le contrat qualité et l’autorité de transition. Consulter
`execution.morphogenesisBarrier` pour la décision, son motif et l’échéance
absolue en millisecondes. Vérifier séparément le reçu de
`execution.liveMorphogenesis`. Si `requireTransition` vaut `true`, une attente
expirée sans transition vérifiée empêche toujours la qualification stricte.

Voir [ADR 0816](../adr/0816-borner-attente-morphogenetique-a-team.md).
Le test local se lance avec `node backend/tests/test_ateam_parallel_morphogenesis.cjs`.

## Financement avant lancement

Avec `morphogenesisPolicy.adaptive: true` et la réduction successive par profils,
consulter `tokenPolicy.rounds.epochPreflight`. L'événement
`MORPHOGENESIS_EPOCH_PREFLIGHT` reprend ce bilan avant la création des workers,
après ajustement de l'effectif. L'admission du premier tour reste dans
`tokenPolicy.admission`. Voir [ADR 0812](../adr/0812-financer-les-epoques-par-profil.md).

| Champ | Lecture |
|---|---|
| `initialTokens`, `continuationTokens`, `recoveryTokens` | Les trois enveloppes se partagent les jetons des workers. La réserve de l'orchestrateur reste séparée dans `tokenPolicy.orchestratorReserveTokens`. |
| `canFundEpoch`, `reason` | Possibilité budgétaire de financer au moins une époque ou motif de refus. |
| `minimumTokens`, `eligibleWorkers`, `firstEpochWorkers` | Minimum par membre, profils admissibles et nombre de survivants finançables au premier passage. |
| `profiles` | Pour chaque position initiale, marge cumulée `capacity`, plafond estimé de première tranche `firstTrancheLimit` et éligibilité. |

Avec 500 000 jetons, un `bounded_worker` et un `formal_worker`, le plan réserve
31 000 jetons à l'orchestrateur, 8 000 au départ, 12 000 à la continuation et
449 000 à la récupération. Si le premier agent survit et que son contrat limite
chaque appel à 8 000, une continuation ordinaire lui accorde 8 000 jetons. Les
4 000 restants ne suffisent plus pour une nouvelle tranche de 8 000.

Les motifs possibles incluent `no_dispatched_workers`, `initial_budget_not_admitted`,
`epoch_limit_reached`, `no_profile_meets_minimum_tranche` et
`budget_below_minimum_tranche`. À la barrière, `no_fundable_survivors` indique
qu'aucun résultat terminé ne permet de financer une continuation.
`worker_capacity_exceeded` signale une affectation incompatible avec les plafonds.
Le classement et les contrôles d'admission peuvent encore refuser le changement.

## Essai isolé à corpus insuffisant

L'[ADR 0811](../adr/0811-amorcer-la-calibration-morphogenetique.md) introduit
une voie expérimentale optionnelle. Elle intervient dans le coordinateur des
époques autonomes quand une réorganisation serait utile et que le sélecteur
s'abstient. Elle demande une continuation financée et des workers au repos.
Elle ne s'applique ni à l'A-Team dédiée ni à la Trinity dédiée. Le premier
candidat admissible visible du classement peut être mesuré. Un `candidateId`
épinglé limite la mesure à cette variante, sans repli sur une autre.

### Autorisation

L'hôte peut appeler `registerShadowTrial(db, scope, config)` dans
[`morphogenesisShadowTrial.js`](../../backend/src/services/morphogenesis/morphogenesisShadowTrial.js)
avec la connexion de la mission. La fonction renvoie une fonction de retrait
de l'autorisation. Pour le CLI au premier plan, charger le module opérateur
avant l'orchestration avec les variables de processus `GENOS_SHADOW_MANIFEST`
(chemin absolu du contrat approuvé) et `GENOS_SHADOW_MANIFEST_SHA256`
(`sha256:` suivi des 64 chiffres hexadécimaux minuscules validés au préalable).
Le contrat doit viser la mission lancée et la portée du workspace de l'orchestrateur.

```powershell
node --require ./backend/bin/genos-shadow-host.cjs ./backend/bin/genos-orchestrate.cjs $requete
```

Le manifeste JSON contient `schema: "genos.morphogenesis.shadow-host/v1"`,
`scope` avec `organizationId`, `projectId`, `missionId` et `config` avec les
quatre objets suivants.

| Objet | Champs |
|---|---|
| `task` | `taskId`, `taskFamily`, `modelId`, `toolPolicyHash`, `seed` entier et `split` fixé à `train` ou `validation`. `evaluationDomain` et `replicationId` sont facultatifs. |
| `limits` | `maxTokens`, `minimumArmTokens`, `verifierTokens` (au moins 3), `latencyBudgetMs` par appel et éventuellement `candidateId`. |
| `runtime` | Adaptateur Node des deux bras avec le contrat décrit ci-dessous. |
| `verifier` | Adaptateur Node indépendant, d'empreinte différente, relié au vérificateur de confiance. |

Chaque adaptateur suit `process-v1` avec `driver: "process-v1"`,
`provenance: "local-runtime"`, `evidenceScope: "native-runtime"`, `command`
égal au chemin absolu de Node utilisé par le parent, `args: []`,
`artifactPath` absolu, `commandSha256`, `artifactSha256`, `framework` et
`adapterVersion`. Le manifeste ne contient aucun secret ni variable
d'environnement. Les programmes de l'opérateur doivent disposer de leur
propre accès aux services de calcul et de vérification. La mission ne peut
pas fournir ces programmes. Le répertoire de travail est imposé à chaque bras.

### Échange avec les adaptateurs

Chaque appel reçoit une ligne JSON sur l'entrée standard. L'enveloppe
`genos.morphogenesis.shadow-request/v1` lie la mission, le modèle, la graine,
la politique d'outils, le budget, le workspace et la phase. La sortie suit le
[contrat de processus P3](../../backend/src/services/morphogenesis/synthesis/processCampaignAdapter.js)
avec le même `attemptId`, `idempotencyKey` égal à cet identifiant, `inputHash`,
`executionKind: "native-runtime"`, les identités de l'adaptateur et
`metrics` avec `tokens`, `latencyMs`, `cost`. Le champ `candidate` dépend de la phase.

| Phase | Résultat requis |
|---|---|
| `predict` | Prédiction liée à `spec` avec méthode, horodatage, gain, coût et reçu indépendant. Le runtime la persiste avant les bras. |
| `control` | `completed: true`, `output` du témoin inchangé, aucune transition. |
| `candidate` | `completed: true`, `output`, `workerResults` et reçu de transition scellé et mis en file pour la mission expérimentale `workspaceId`, avec `admissionBasis: "isolated_shadow_trial"`. |
| `assess` | Objets `control` et `candidate` portant chacun une qualité dans [0,1] et un `oracleReceipt` sur la tentative mesurée. |
| `certify` | Reçu indépendant vérifiable sur la ligne appariée complète après contrôle de ses preuves. |

Les deux bras ont un plafond identique. Le vérificateur partage sa réserve entre
ses trois appels. Le parent contrôle le temps réel et refuse les dépassements
déclarés. L'adaptateur doit imposer les plafonds au fournisseur pendant le calcul.
Les cinq processus ont chacun le délai `latencyBudgetMs`. Le contrôle de temps
ne garantit pas l'annulation d'un calcul distant déjà soumis.

Le résultat est visible dans `morphogenesisEpochStatus.shadowTrial`.
Un enregistrement `recorded` alimente automatiquement
`morphogenesis_verified_outcomes`. Le seuil minimal reste de 30 paires
d'entraînement et 10 de validation pour le même candidat, avec séparation
des tâches, familles et modèles. Les deux erreurs de prédiction doivent
battre la référence neutre, et la marge de gain doit dépasser le coût et
les incertitudes. Un gain observé sur le banc ne prouve aucune supériorité générale.

### Tests sans fournisseur

```powershell
node backend/tests/test_morphogenesis_shadow_trial.js
node backend/tests/test_morphogenesis_shadow_trial.js --campaign
```

Ces tests utilisent une base SQLite en mémoire, des programmes déterministes,
des métriques synthétiques et une clé éphémère. Le second contrôle le passage
du corpus vide à une sélection calibrée dans une nouvelle mission.
