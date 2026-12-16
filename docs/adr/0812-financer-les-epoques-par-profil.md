# ADR 0812 — Financer les époques adaptatives par profil

- **Statut** — Accepté
- **Date** — 2026-12-16
- **Domaine** — Orchestration, budgets et reprise

## Contexte

Le calcul de la continuation multipliait la marge du profil le plus contraint
par le nombre de survivants prévu. Avec un `bounded_worker` et un `formal_worker`,
la marge nulle du second empêchait le premier de poursuivre, même avec un budget
global élevé. Le classement par preuves ignorait aussi la marge de chaque agent.

## Décision

Pour la réduction successive avec `morphogenesisPolicy.adaptive` explicite, le
plan utilise le budget entier des workers après réserve de l'orchestrateur.
Chaque profil doit pouvoir recevoir au moins une tranche, compte tenu de son
plafond cumulé et du plafond par exécution prévu au démarrage. Le nombre de
places respecte la réduction de moitié arrondie au supérieur, la cible de
l'équipe et les tranches finançables.

Les plus grandes marges admissibles bornent l'enveloppe de continuation.
Le solde constitue la réserve de récupération. Le plan annonce la faisabilité
avant le lancement. Il ne désigne aucun gagnant.

À la barrière, seuls les résultats terminés dont l'agent peut recevoir une
tranche entrent dans le classement des survivants. Les autres résultats restent
disponibles pour le diagnostic. Le coordinateur applique les plafonds du contrat
et du profil à chaque financement. Pour une allocation ordinaire, il répartit le
surplus entre les agents qui ont encore de la marge, puis restitue le reliquat
à la continuation. Une allocation négociée ou une contestation autorisée
incompatible avec les plafonds est refusée.

La marge par identifiant est débitée des jetons alloués. Elle accompagne le
budget dans le checkpoint et dans les missions de la file durable. Une nouvelle
cohorte reçoit ses propres plafonds, dans la même enveloppe. Les anciens
checkpoints sans marges gardent leur comportement antérieur.

## Conséquences

Une mission peut être admise au premier tour sans pouvoir financer une époque.
La faisabilité reste conditionnelle aux résultats, aux contrats effectivement
scellés, aux contrôles de repos et aux décisions de la politique. Les mondes
Trinity scellés conservent leur allocation dédiée. Les règles de calibration et
de promotion restent inchangées.

[Contrôle avant lancement](../02-orchestration/politique-morphogenetique-conditionnelle.md#financement-avant-lancement)
et [test de reprise et de financement](../../backend/tests/test_morphogenesis_epoch_capacity.js).
