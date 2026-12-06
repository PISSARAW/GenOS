# 0804 — Recherche externe bornée et endurance des daemons

- **Statut** : implémenté, qualification locale et campagne bornée distinctes de la promotion STABLE.
- **Date** : 2026-11-25.
- **Lié à** : ADR 0034, 0290, 0336, 0712.

## Contexte

Le phénotype `deep_research` savait signaler une lacune et proposer une hypothèse,
mais aucun parcours daemon ne reliait cette proposition à une collecte externe,
une vérification séparée et une restitution persistée. Une suite de fixtures
ne démontre pas non plus une durée d'exploitation réelle.

## Décision

Le cycle résident crée une proposition durable pour chaque finding vivant
`knowledge-gap`, dédupliquée par finding et HEAD. Le résident ne lance aucun
processus de recherche et ne s'accorde aucune autorité réseau.

Le plan de contrôle autorise explicitement une recherche depuis les routes
`/api/daemon/territories/:id/research`, sous permission `workspace:write` pour
l'autorisation et l'exécution. Un bail fixe deux à huit URL HTTPS sur au moins
deux noms d'hôtes, un littéral falsifiable, une durée maximale de 120 secondes,
un budget maximal de 4 Mio et les réservations de deux collectes par source.
Il n'autorise ni écriture projet ni promotion.

Un processus de collecte lit les sources. Un second processus les relit
indépendamment et vérifie l'empreinte et la présence du littéral avec une autre
opération. Les URL privées et réservées sont refusées par la politique réseau
existante ; les connexions sont épinglées à l'adresse DNS validée, sans suivi
de redirection. Les processus ne reçoivent pas les secrets d'environnement du
plan de contrôle. Les textes restent des données non fiables, jamais des commandes.

Les phases sont persistées : `PROPOSED`, `OPEN`, `RUNNING`, `VERIFY_READY`,
`VERIFYING`, `VERIFIED`, puis verdict. Après perte du propriétaire, une phase
`VERIFY_READY` peut reprendre la vérification ; une phase `VERIFIED` peut
publier sans réseau. Une collecte ou vérification interrompue sans reçu devient
`UNKNOWN` et n'est jamais redispatchée automatiquement. Les réservations restent
consommées. Les claims sont sérialisés par la transaction SQLite existante.

Les verdicts `SOURCED`, `CONTESTED`, `INSUFFICIENT` et `SOURCE_CHANGED` décrivent
des observations littérales. Le finding dérivé reste `HYPOTHESIZED` et ses
preuves `observational` sont reliées à `provenance_records`. Deux hôtes ne
démontrent ni indépendance éditoriale ni vérité sémantique. Les gates causaux,
de réparation et de promotion sont conservés.

Le runner `genos-daemon-soak.cjs` observe de vrais hosts sur les territoires
explicitement configurés, dans une même base de campagne partagée. Il mesure
heartbeats, santé, fraîcheur, durée réelle et erreurs ; un arrêt brutal planifié
attend l'expiration réelle du bail d'identité de 120 secondes avant reprise.
Il ne modifie pas les dépôts observés. Une durée inférieure à 30 minutes reste
`SMOKE_ONLY` ; une reprise absente ou une durée incomplète ne qualifie pas la
campagne. Le verdict borné n'autorise jamais une promotion STABLE.

## Conséquences

- Le service minimal de recherche externe est exécutable sous mandat explicite.
- Les contradictions, sources modifiées et issues inconnues restent visibles.
- Les résultats de recherche rejoignent les findings et les briefs durables.
- L'observateur Git respecte maintenant le `scopePath` enregistré, y compris
  pour les changements entre commits et les changements de worktree.
- Le runner d'endurance conserve ses rapports locaux ignorés par Git et permet
  une campagne réelle sans manipuler artificiellement les horloges ou les baux.

## Alternatives

Une navigation générale avec interprétation sémantique par LLM ajouterait des
questions d'autorité, de coût et de validation non résolues. Le premier contrat
se limite donc aux observations littérales vérifiables. Réactiver l'autofix
historique contournerait le parcours de réparation gouverné existant ; il reste
déprécié. Réduire le temps d'un test ne constitue pas une preuve d'endurance.
