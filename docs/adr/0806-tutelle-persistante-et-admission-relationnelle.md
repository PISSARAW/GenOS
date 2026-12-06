# ADR 0806 — Tutelle persistante et admission relationnelle

**Statut** : accepté.
**Date** : 2026-11-25.
**Domaine** : contrôle backend, relations, communication RPE.

## Contexte

Le noyau RPE sait exiger une approbation de tuteur pour une action, mais aucun hôte persistant ne produit cette approbation. Le type `dependent` n'est pas consommé par ce parcours. Une étiquette relationnelle arbitraire ne doit ni créer une permission ni imposer un veto à un tiers.

## Décision

Une politique de tutelle explicite, installée par le contrôle HTTP `security:manage` dans un projet accessible en écriture, protège le parcours des références typées RPE. Son installation crée atomiquement `guardian` du tuteur vers le dépendant et `dependent` en sens inverse. Les agents doivent appartenir au scope demandé et être opérationnels. Une seule politique est admise par dépendant dans ce scope.

La politique désigne un principal authentifié autorisé à représenter le tuteur. Les décisions ne lisent jamais un `principal`, un `signerId` ou un booléen `validated` fourni dans le corps HTTP. Le middleware d'authentification et la résolution du tenant fournissent l'identité ; seul le principal désigné peut lire une demande et l'approuver ou la refuser. Ce rôle humain délégué ne donne pas de capacité d'exécution supplémentaire à l'agent tuteur.

L'appel de publication passe d'abord les contrôles RPE existants et les grants exacts. Une demande en attente est ensuite persistée séparément du reçu d'admission, avec l'opération, son contenu normalisé et haché, le scope, la politique et sa version, les deux arêtes et leur empreinte, ainsi qu'une échéance calculée par le serveur. La durée maximale d'approbation est de cinq minutes. Le tuteur dispose d'une boîte de demandes consultable, bornée à cent demandes actives, et d'une lecture individuelle.

Le même appel retourne `202 awaiting_guardian`, sans signal ni reçu d'exécution final. Le tuteur transmet `approved` ou `rejected` avec le hash lu. Après approbation, le dépendant réitère exactement la même opération. Le backend recharge la politique et les arêtes, valide le signataire enregistré et construit l'autorisation destinée au noyau ; il vérifie aussi l'arête `dependent` réciproque. Le noyau applique cette contrainte aux communications, en plus des contrôles d'action déjà existants.

L'approbation, les transitions de politique et l'admission utilisent la transaction SQLite `BEGIN IMMEDIATE`. L'identification du destinataire, le reçu RPE et le signal ciblé appartiennent à la même transaction d'admission. Les échéances du grant et de la tutelle sont revérifiées après l'identification, juste avant l'insertion du signal. Une erreur annule l'admission ; une nouvelle tentative exacte peut reprendre sans dupliquer l'effet.

Les décisions de tutelle sont définitives pour l'opération. Leur modification contradictoire est refusée. Une suspension, une reprise ou une modification indépendante de l'une des arêtes invalide les anciennes approbations. Une révocation est terminale et garde la barrière fermée ; elle ne supprime pas silencieusement l'obligation. Une nouvelle opération est nécessaire après expiration ou invalidation. Un résultat déjà exécuté reste consultable par replay après révocation, sans nouvelle publication.

## Interface

Toutes les requêtes portent un Bearer valide et les en-têtes `X-Organization-Id` et `X-Project-Id`.

| Requête | Contrat |
| --- | --- |
| `POST /api/guardianships` | `security:manage` ; corps `{id,guardianId,dependentId,guardianPrincipalId,validUntil,approvalTtlMs}`. Renvoie la politique et ses IDs d'arêtes. |
| `POST /api/guardianships/:id/lifecycle` | `security:manage` ; `{event: suspend\|resume\|revoke,expectedVersion}`. Transition des deux arêtes et événement de politique atomiques. |
| `GET /api/guardianships/requests` | Principal du tuteur ; demandes en attente, non expirées, de sa politique active et de sa version courante. |
| `GET /api/guardianships/requests/:operationId` | Principal du tuteur ; contenu exact, hash, échéance, décision et auteur. |
| `POST /api/guardianships/requests/:operationId/decision` | Principal du tuteur ; `{requestHash,decision: approved\|rejected}`. |
| `POST /api/mcp/execute` | Autorisation MCP existante, outil enregistré et contrat worker conservés ; `genos_worker_publish` ou `genos_signal_publish`, avec `signal_type: ligand`, `signal_data: {}` et `relational: {operationId,receiverId,refs}`. |

## Qualification et limites

Les tests couvrent les services réels, le middleware d'authentification, les routes HTTP existantes de publication, la lecture du signal depuis une livraison effectivement réclamée et terminée par le consommateur, ainsi que l'ACK de transport. Trois processus HTTP indépendants rechargent les demandes en attente, approuvées et refusées, exécutent les opérations approuvées, puis conservent révocation et déduplication.

Ce contrat qualifie le parcours HTTP classique de références typées RPE. Il n'installe pas une tutelle générale sur tous les outils, missions, écritures, transports MCP Node/Rust ou appels munis d'un token de mission actor. La migration ne transforme pas les anciennes étiquettes en politiques. Le renouvellement ou le transfert d'une tutelle révoquée n'a pas d'API dans cette version. Une livraison ou son ACK ne constituent pas un verdict sémantique, une exécution du plan reçu ou une preuve indépendante de sa qualité.

## Alternatives écartées

- Déduire les pouvoirs d'une simple relation : permettrait de fabriquer des droits ou des veto.
- Recevoir une approbation déjà « validée » du client : permettrait l'usurpation du tuteur.
- Finaliser un refus RPE pendant l'attente : empêcherait la reprise idempotente après décision sous le même identifiant.
- Supprimer la politique à la révocation : rouvrirait le parcours sans consentement explicite de l'autorité.

Validation détaillée dans l'[audit des relations](../06-qualite-preuves/audit-relations-inter-agents-2026-11-25.md), section 7.
