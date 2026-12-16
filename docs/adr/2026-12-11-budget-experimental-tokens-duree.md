# Budget expérimental commun en tokens et durée

**Statut** : Expérimental

**Date** : 2026-12-11

**Domaine** : orchestration, comptabilité et runtime Codex

## Contexte

Le CLI Codex fournit des compteurs de tokens à la fin de ses tours mais pas un
montant USD facturé ni une réservation de chaque appel interne. Le refus
`CODEX_CLI_SHARED_BUDGET_UNSUPPORTED` reste nécessaire pour un collectif soumis
à un plafond monétaire. Laplace a besoin d'un protocole explicitement différent
pour mesurer une coordination collective avec ce CLI.

## Décision

Le mode optionnel `accountingMode: "experimental_tokens_duration"` exige
`costUsd: null`, un plafond entier de tokens et une durée entière en millisecondes.
Le coût monétaire est **inconnu**. Ce mode ne certifie aucun plafond USD.
Les budgets monétaires existants et leurs refus restent inchangés.
Une autorité parent déjà liée à un budget ne peut pas changer de régime ni
ouvrir un second registre pour échapper à son enveloppe. Les vérifications
des deux régimes et leurs liaisons partagent le verrou transactionnel SQLite.
Un changement de régime exige un nouveau collectif avec un nouveau parent.

Un registre SQLite distinct conserve le scope du collectif et les réservations
de ses sessions. Il est lié au vrai parent, à la mission active et au tenant du
workspace. L'autorité native des agents, les leases et les portes de preuve
restent applicables. Un scope demandé doit correspondre exactement à son
autorité persistée. Les workers héritent du scope de leur mission ; ils ne
peuvent pas en créer un nouveau pour réinitialiser leurs ressources.

La durée du collectif est un délai absolu fixé à sa première liaison. Une
relance conserve ce délai. Le registre refuse une modification du plafond de
tokens d'une mission déjà liée. La création d'un autre collectif requiert une
autre mission, avec comptabilisation explicite dans le protocole de campagne.

Avant le démarrage du sous-processus Codex, GenOS réserve atomiquement
l'enveloppe entière de sa session. La réservation porte sur une **session CLI**,
pas sur chaque requête modèle interne, dont le CLI ne fournit pas le contrôle.
Les sessions du parent, des workers et des reprises utilisent le même scope.
Les réservations actives ou incertaines occupent au moins leur enveloppe
initiale, et davantage si la consommation observée la dépasse.

Chaque événement `turn.completed` ajoute ses tokens d'entrée et de sortie au
total. Le cache d'entrée est conservé séparément et reste inclus dans le
plafond expérimental de ressources. Les tokens hors cache sont une autre
mesure, jamais un substitut à un montant facturé. Un bilan terminal cumulatif
est rapproché des métriques déjà reçues pour éviter un double comptage.

Une session clôturée avec des reçus complets restitue sa réservation inutilisée.
Un échec connu avant démarrage peut libérer sa réservation. Une interruption,
un reçu absent ou malformé conserve la réservation et arrête l'admission du
collectif pour réconciliation. Aucun délai automatique ne libère les sessions
perdues. Les consommations déjà mesurées restent conservées.

## Limites d'application

Le CLI ne permet pas de borner strictement chaque appel avant consommation.
Une réponse peut dépasser son allocation avant que GenOS reçoive le compteur.
GenOS arrête alors la session, conserve le dépassement réel et interdit la
poursuite du collectif si sa limite globale est dépassée. Les autres sessions
consultent le registre toutes les 250 ms ; les arrêts restent soumis à la
livraison des événements et aux délais du système. Ce protocole est un contrôle
expérimental observable, pas une garantie de non-dépassement côté fournisseur.

Une réservation active après la mort du superviseur reste occupée. La
réconciliation manuelle d'une session perdue nécessite des preuves externes ;
aucun mécanisme de libération sans preuve n'est fourni par cette version.

L'intégration de cette version concerne la route CLI Codex. Les routes de
génération locales et les autres fournisseurs gardent leurs propres contrats
budgétaires ; un scope expérimental ne leur donne aucune exemption implicite.
La sélection d'une topologie ne prouve ni son application ni le respect de ses
autres prérequis. Le mode budgétaire n'active pas le dispatcher Laplace encore
désactivé et ne constitue pas un résultat d'échecs.

## Vérification

`backend/tests/test_experimental_model_budget.cjs` couvre les réservations
atomiques, la concurrence entre processus, les identités natives, le cache,
les délais, l'héritage, les dépassements et les reçus incertains.
`backend/tests/test_codex_experimental_runtime.cjs` vérifie le comptage de
plusieurs tours et le chemin de sous-processus de production avec un CLI de
test déterministe, sans appel modèle. Le garde USD historique reste couvert
par `backend/tests/test_codex_cli_shared_budget.js`.
