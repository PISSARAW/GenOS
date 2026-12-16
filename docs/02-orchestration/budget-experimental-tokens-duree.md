# Budget expérimental en tokens et durée

Ce mode est destiné aux campagnes où le coût USD réellement facturé est
indisponible. Il ne remplace pas un protocole exigeant un plafond monétaire.

```json
{
  "executor": "codex",
  "executionBudget": {
    "accountingMode": "experimental_tokens_duration",
    "tokens": 131072,
    "latencyMs": 600000,
    "events": 300,
    "costUsd": null
  }
}
```

La requête doit aussi fournir les champs habituels de mission et de workspace.
Le parent lie le scope persistant à la mission. Les workers héritent du scope
commun ; leurs enveloppes individuelles sont réservées avant chaque session
CLI. L'API native `missionModelBudgetScope.bindTeamScope` accepte également ce
mode avec les identités réelles du parent et de la mission.

Le registre `experimental_model_budget_scopes` conserve le plafond et le délai
absolu. `experimental_model_budget_sessions` conserve les réservations, les
tokens observés, le cache et le statut `active`, `settled`, `uncertain` ou
`released`. Aucun champ de coût facturé n'y est calculé. Le service
`experimentalBudgetStore.status(db, scopeId)` renvoie notamment
`observedTokens`, `chargedTokens`, `remainingTokens`, `overrunTokens`,
`uncertainSessions`, `deadlineAt`, `haltedReason`, `costUsd: null` et
`costStatus: "unknown"`.

`chargedTokens` comprend les réservations encore actives ou incertaines : il
ne doit pas être présenté comme une consommation mesurée. `observedTokens`
est la somme des reçus connus ; des sessions incertaines peuvent avoir consommé
davantage. Les tokens d'entrée incluent les tokens en cache, enregistrés
séparément. Les entrées et sorties de plusieurs tours sont additionnées.

Les événements `EXPERIMENTAL_BUDGET_RESERVED` et
`EXPERIMENTAL_BUDGET_RECONCILED` exposent les reçus du contrôleur. Ils ne sont
pas une preuve de correction de la réponse du worker. Un coût inconnu ne doit
jamais être publié comme un coût nul.

Le contrôle intervient aux compteurs reçus et par surveillance du délai : un
dépassement avant réception peut se produire et reste enregistré. Un reçu
absent conserve la réservation et bloque le collectif pour réconciliation.
Une relance ou une nouvelle topologie ne réinitialise pas le délai du scope.

Pour une comparaison scientifique, les bras doivent utiliser ce même protocole,
inclure le parent et tous les assistants et conserver les dépassements dans les
résultats. Les campagnes antérieures comptant seulement les tokens hors cache
ou exigeant un plafond USD ne sont pas directement comparables sans retraitement
ou nouvel essai. Les workers déterministes natifs peuvent conserver un budget
modèle nul ; cela ne donne pas une session CLI gratuite.

Voir la [décision d'architecture](../adr/2026-12-11-budget-experimental-tokens-duree.md).

Pour les sessions modèle des types `sub_orchestrator` et `specialist`, une
allocation explicite `workerTokenLimit` peut atteindre 32 768 tokens. Sans
allocation explicite, le plafond par défaut reste 8 000 tokens. Le plafond de
délégation directe du sous-orchestrateur reste 10 000 tokens : relever son
allocation de raisonnement ne lui accorde aucune autorité supplémentaire.
Le parent doit borner chaque allocation au solde du scope collectif ; le
registre commun réserve cette allocation avant le démarrage du CLI. Ce
paramétrage ne relève ni le plafond collectif ni son délai et ne change pas
la comptabilisation du cache.
