# Phases pilotées par le parent et preuve organisationnelle

## Contexte

Le bras Laplace S01 v6 tentait de clôturer une phase de proposition comme une
mission complète, puis de redispatcher un coordinateur resté en erreur. Son
lanceur isolé omettait aussi le secret AEIS. Les consignes proposaient
`outcome: unresolved`, mais le classificateur le traitait comme un statut inconnu.

## Décision

Le domaine natif explicite `parent_worker_request` vérifie uniquement une
proposition organisationnelle d'un `sub_orchestrator`. Son évaluateur scellé
contient la révision, l'empreinte du catalogue et les plafonds du lot. Les deux
stratégies natives vérifient le contrat typé, la provenance et les contraintes
de la proposition. Les demandes de workers passent par le planificateur natif
de lots ; les sélections de topologie doivent être enregistrées. Les candidats
finaux portent explicitement le statut `unverified`.

La déclaration formelle de cet oracle exclut la correction du problème traité
et l'application de la demande. Le parent applique toujours ses contrôles
d'autorité, de paramètres et de budget. La preuve échiquéenne reste une
vérification exhaustive indépendante. Le domaine générique `worker_artifact`
reste insuffisant pour prouver un résultat sémantique.

`agents/parentWorkerPhase` permet au parent interne de lire le rapport attesté
du dernier run terminé, puis de remettre ce worker en `idle` par le service
central du garage. Il exige la mission active du parent, le reçu biologique
vérifié, une vérification sémantique acceptée et un budget respecté. Il refuse
les erreurs, résultats non vérifiés, anciens runs, processus encore actifs,
récupérations en attente et réservations incompatibles. Les runs et reçus
restent conservés. Aucun endpoint ni droit de spawn du sous-orchestrateur
n'est ajouté.

Le garage peut déjà avoir remis en `idle` un worker dont le reçu est accepté.
La lecture et la libération d'une phase admettent cet état après les mêmes
contrôles du dernier run et de son reçu ; la libération est alors idempotente.
L'adaptateur attend la clôture de la réservation durable avant de consommer
le rapport. Un état `idle` sans reçu valide ne suffit jamais à valider une phase.

`unresolved` devient une absence de preuve reconnue, classée `unresolved_task`
avec les incertitudes conservées dans le motif. Elle reste un échec au sens du
contrôle de réussite et entre dans la récupération bornée existante. Elle ne
prouve ni une réussite ni l'absence de solution.

Le nouveau profil local Laplace v7 provisionne une clé AEIS par lancement,
protégée avec les autres secrets par DPAPI. Il refuse le démarrage avant tout
appel modèle si cette clé manque. Il consomme uniquement le rapport attesté
du coordinateur et ne poursuit pas une phase refusée. Le profil v6 et ses
résultats restent conservés. Le plafond collectif et sa comptabilité ne sont
pas modifiés.

## Vérification

`test_parent_worker_phase.cjs` exécute deux véritables processus de vérification
natifs sans modèle, contrôle les refus, conserve le run terminé et réserve la
phase suivante après la transition centrale. Les tests de récupération
contrôlent que `unresolved` ne peut devenir une réussite. Les régressions du
profil v7 contrôlent la clé manquante, le refus d'une phase rejetée et les
plafonds inchangés. Ces vérifications ne constituent pas un nouvel essai du mat.
