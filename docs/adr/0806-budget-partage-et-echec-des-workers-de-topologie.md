# ADR 0806 — Budget partagé et échec des workers de topologie

Date : 2026-11-25. Statut : accepté.

## Contexte

La campagne réelle du 25 novembre a montré deux refus incompatibles avec
l'orchestration : Trinity persistait un budget racine que le lancement CLI
refusait systématiquement ; l'échec d'un enfant fermait aussi sa mission parente.
Relancer ensuite une mission terminale reste interdit.

## Décision

Un enfant peut hériter d'un budget seulement après résolution de son autorité
persistée : identité du parent, run natif non terminal, liaison GVX authentifiée,
même mission active, mêmes plafonds et même périmètre organisation/projet.
Chaque lancement conserve son propre run de contrôle, enveloppe scellée et
protocoles natifs. Il référence le budget racine existant pour les réservations
modèle ; il ne recrée pas de réserve racine. Un descripteur fourni par l'appelant
ne suffit jamais.

L'échec d'un worker rattaché ne ferme pas la mission parente. Le propriétaire
de la mission reste responsable de sa décision finale. Un lancement direct qui
a lui-même créé sa mission conserve la responsabilité de sa clôture.

La continuité accepte le propriétaire durable d'une mission comme source même
sans ligne redondante dans `mission_agents`. Elle conserve l'absence de cette
ligne dans le checkpoint, et refuse un acteur qui n'est ni membre ni propriétaire.
Un reçu natif d'échec prévaut sur l'état de disponibilité `idle` de l'agent.
Le CLI renvoie également un code non nul pour un worker échoué ou bloqué.

Le lancement transmet le plafond tokens alloué et la politique de fallback
au worker. Le plafond reste borné par les ressources autorisées de son type.
Les vagues biologiques peuvent être limitées explicitement à un worker pour
réduire la pression mémoire ; leur largeur par défaut reste deux. Une erreur
de lancement reste inscrite dans les échecs de dispatch.

Le lecteur spécialisé Metapopulation conserve les candidats JSON et consulte
le résultat natif plutôt que la disponibilité de l'agent. `prompt_defined`
n'impose pas de mentionner son identifiant dans la réponse ; les méthodes
spécifiques conservent leurs contrôles propres.

## Validation et limites

Les tests vérifient le budget partagé dans deux enveloppes natives distinctes,
l'absence de nouvelle réserve racine, le refus des plafonds falsifiés et du
changement de mission, ainsi que la succession native et les générations périmées.
Ces corrections ne prouvent ni la qualité d'une réponse modèle ni la réussite
d'une topologie : leurs oracles et gates de clôture restent obligatoires.

Les nouvelles preuves sont conservées hors dépôt. Le pointeur local ignoré est
`artifacts/qualification/topology-live-fixes-20261125/location.json` ; les échecs
historiques ne sont ni remplacés ni requalifiés.
