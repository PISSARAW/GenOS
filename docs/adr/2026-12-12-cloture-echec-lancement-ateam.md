# Clôture d'un échec de lancement initial A-Team

- Statut : accepté.
- Date : 2026-12-12.

## Contexte

Un rejet de `Promise.all` pendant le lancement initial quittait le dispatch
avant la finalisation collective. Le bail était libéré, mais le TeamRun restait
`RUNNING`. Les autres workers pouvaient encore terminer après la fermeture
de la mission par le CLI et rencontrer des refus d'autorité.

## Décision

Chaque vague initiale attend tous ses lancements avec `Promise.allSettled`, y
compris les exceptions synchrones. Les rejets sont conservés avec leur identité.
Une vague suivante n'est pas lancée après l'échec d'une vague précédente.

L'échec du dispatch passe par une clôture possédant le bail courant. Le graphe
et le TeamRun sont mis à jour dans la même transaction : contributions rejetées
en échec, autres nœuds non validés bloqués, clôture collective non acceptée.
Les contributions déjà promues et les runs déjà terminaux restent préservés.
Le bail est libéré après cette tentative de clôture.

## Conséquences

L'erreur initiale est propagée après la fin des workers de la vague, avant que
le CLI ne ferme l'autorité de mission. Un échec de persistance est exposé
séparément sans inventer une clôture réussie. Un appelant avec un bail étranger
ne peut ni terminer le run ni libérer le bail du propriétaire courant.
Le chemin de lancement réussi conserve le bail nécessaire au runner.

## Alternatives

- Fermer immédiatement la mission au premier rejet : rejeté, car les frères
  encore actifs continueraient sous une autorité déjà fermée.
- Forcer le TeamRun en échec sans vérifier le bail : rejeté, car un ancien runner
  pourrait écraser une exécution reprise par un autre propriétaire.
