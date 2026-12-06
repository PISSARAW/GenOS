# ADR 0807 — Identité et clôture natives des missions de topologie

Date : 2026-11-25. Statut : accepté.

## Constat

Une équipe réelle A-Team a terminé son WorkGraph et produit deux réponses
arithmétiques acceptées par les oracles natifs. Son reçu utilisait pourtant
l'identifiant du contrôleur et sa mission restait active. Un résultat d'équipe
accepté ne suffisait donc pas à prouver la clôture de la mission demandée.

## Décision

Les TeamRuns conservent leur identifiant historique de contrôleur dans
`missionId`. Leur champ existant `execution.runtimeMissionId` est désormais
renseigné pour toute mission native ; les reçus de clôture et leur lecteur
utilisent cette identité explicite. L'identifiant historique reste le repli
pour les TeamRuns antérieurs, sans modifier les preuves anciennes.

Le dispatch public A-Team synchrone clôt sa mission seulement après vérification
de l'adaptateur canonique et de chaque preuve native requise. Le hash du rapport
audité doit correspondre au rapport effectivement accepté par l'oracle natif.
Le contrôle vérifie également le budget, les signatures, l'appartenance à la
mission et la validité de l'attestation au moment de la complétion du worker.

La clôture passe par l'homéostasie, les threads cellulaires et l'épisode durable.
Elle ne rouvre pas les missions terminales. Un reçu canonique, un retour HTTP
ou un code de processus ne remplace aucun de ces contrôles.

Une reprise d'un TeamRun déjà terminé peut réessayer cette clôture sans relancer
les producteurs, seulement si le run nomme explicitement la mission native.
Le dispatch Trinity synchrone attend la supervision et une promotion native
acceptée avant de demander la même clôture. Le mode détaché reste asynchrone.

Le registre des autres topologies biologiques applique également la clôture
durable lorsque le dispatch public la demande, après validation du dossier
canonique et de chaque reçu natif. Syncytium conserve son refus précoce des
réponses sémantiquement incomplètes et utilise son adaptateur canonique pour
le chemin admissible. Aucune projection de workers ne suffit seule.

La collecte d'homéostasie initialise les stockages d'exécution et de régénération
avant ses chemins spécialisés, puis réinstalle le contrôle SQL complet une fois
ses dépendances présentes. Le contrôle provisoire qui refuse toute complétion
reste actif lorsque ces dépendances manquent ; aucun trigger n'est désactivé.

## Validation

Les tests couvrent l'identité explicite, le refus de l'identifiant du contrôleur
comme mission concurrente et une exécution publique avec fournisseur loopback
contrôlé, deux workers réels et les deux processus d'oracle natif. Ce test
contrôlé ne compte pas comme mission exécutée avec un modèle réel.
