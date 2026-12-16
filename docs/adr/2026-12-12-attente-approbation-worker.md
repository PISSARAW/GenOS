# Attente d'approbation et événements de cycle du worker

- Statut : accepté.
- Date : 2026-12-12.

## Contexte

Une complétion peut placer le run en `awaiting_approval`. L'événement d'attente
suivant ne retrouvait plus ce run, car seules les exécutions `planned` et
`running` étaient sélectionnées. La couche biologique refusait alors l'observation
non appliquée et arrêtait le runtime.

## Décision

Une liste explicite d'événements de cycle et de comptabilité peut encore viser
un run en attente, uniquement avec son identifiant exact et son propriétaire.
Les gardes de mission et d'autorité restent appliquées. Une recherche implicite
du dernier run ne récupère pas un run en attente. Aucun événement de travail
ordinaire ni nouvelle complétion ne peut reprendre l'exécution par ce chemin.

## Conséquences

L'attente peut être enregistrée et dédupliquée sans reçu biologique final ni
promotion. Un arrêt explicite reste enregistrable. L'approbation exige toujours
la preuve et les contrôles du parcours de promotion existant. Les mesures
de consommation et la deadline ne sont pas réinitialisées.

## Alternatives

- Accepter tout événement en attente : rejeté, car cela autoriserait du travail
  supplémentaire pendant la suspension.
- Finaliser l'attente comme un succès : rejeté, car l'approbation manquerait.
