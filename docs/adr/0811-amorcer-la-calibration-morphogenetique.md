# ADR 0811 — Amorcer la calibration morphogénétique par essais isolés

- **Statut** — Accepté
- **Date** — 2026-12-16
- **Domaine** — Orchestration, calibration, budget et preuves

## Contexte

La sélection par époques exige des résultats appariés par candidat. À corpus vide,
la politique conserve `NO_CHANGE` et le coordinateur s'arrête sur
`selector_no_change`. L'expérience consultative historique exigeait déjà une
proposition du classement. Un remplacement A-Team enregistré seul ne fournit
aucune mesure du gain par rapport à un témoin.

## Décision

Lors d'une abstention pour `selector_no_change`, après réservation et contrôle
du repos des workers, l'hôte peut autoriser un essai pour une mission et un tenant
précis. La proposition expérimentale `MEASURE` porte sur une topologie ou une
variante admissible et distincte de la forme de départ. Le classement de production,
ses veto et ses seuils restent inchangés. Une calibration déjà concluante ou un
échec sur le gain ou le coût exclut le candidat de cet amorçage.

Le runtime utilise deux artefacts Node épinglés par empreinte, dans cinq appels
bornés. Le vérificateur scelle une prédiction, les deux bras exécutent la tâche
dans des répertoires distincts, puis le vérificateur note les deux productions
et certifie la paire. L'hôte doit approuver les programmes et leurs dépendances.
Les permissions Node réduisent les accès au système de fichiers et empêchent la
création de sous-processus. Elles ne constituent pas une isolation réseau ou une
machine virtuelle.

SQLite réserve une seule tentative par mission. Une seconde contrainte déduplique
le même candidat sur la même tâche, le même modèle, la même graine et la même
réplication dans le tenant. Les jetons engagés restent imputés en cas d'échec.
L'insertion du résultat vérifié et la clôture du journal partagent une transaction.
Les résultats négatifs sont conservés. Une interruption laissant une ligne
`claimed` interdit la réexécution automatique et demande une réconciliation.

## Conséquences

La mission courante conserve sa décision et son équipe. Les missions suivantes
de la même portée relisent le corpus au moyen du chargeur existant. Les bras ne
publient aucun livrable dans le workspace de production. Une campagne de test
en mémoire ne crée aucune observation dans la base opérationnelle.

Activer la sélection sur la seule confiance heuristique aurait confondu mesure et
promotion. Alimenter le corpus avec des reçus non appariés aurait supprimé le
témoin nécessaire à l'estimation du gain. Ces deux possibilités sont écartées.

[Contrat opérateur et vérifications](../02-orchestration/politique-morphogenetique-conditionnelle.md#essai-isolé-à-corpus-insuffisant)
