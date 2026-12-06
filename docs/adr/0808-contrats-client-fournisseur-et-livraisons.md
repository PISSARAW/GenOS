# ADR 0808 — Contrats client/fournisseur et livraisons

**Statut** : accepté.
**Date** : 2026-11-25.
**Domaine** : relations, coordination contractuelle, contrôle HTTP backend.

## Contexte

Les types `client` et `supplier` portent des profils et un plancher d'accusé dans le noyau RPE. Le registre ne distingue pas une demande, un livrable reçu, une acceptation du client et une clôture. Les contrats versionnés génériques décrivent d'autres objets de preuve ; ils ne portent pas ce cycle relationnel ni son autorité par partie.

## Décision

Un service de contrats relationnels coordonne deux agents du même scope et deux principaux authentifiés distincts. Chaque mutation requiert la permission HTTP `workspace:write`, un projet accessible en écriture, le principal épinglé pour le rôle et son binding à l'agent représenté. Le contrôle agent existant Cedar et les fences de mission sont consultés. Les lectures requièrent `read` et l'appartenance au tenant ; les artefacts sont privés aux parties.

Le client crée une demande immuable : description, fournisseur et principal fournisseur désignés, échéance serveur comparée à la date fournie, critère d'acceptation et nombre maximal de livraisons. Le serveur épingle l'identité authentifiée du client. Les arêtes propres au contrat sont `client` du client vers le fournisseur et `supplier` en sens inverse. Leur état initial `proposed` les exclut de l'usage opérationnel. L'accord explicite du fournisseur les active atomiquement.

| Action | Partie | État initial → état final |
| --- | --- | --- |
| demande | Client | absent → `requested` |
| `start` | Fournisseur | `requested` → `in_progress` |
| `decline`, avec motif | Fournisseur | `requested` → `rejected` |
| `deliver` | Fournisseur | `in_progress` ou `correction_requested` → `delivered` |
| `request_correction`, avec révision, hash et motif | Client | `delivered` → `correction_requested` |
| `accept`, avec révision et hash | Client | `delivered` → `accepted` |
| `close` | Client | `accepted` → `closed` |
| `cancel`, avec motif | Client | demande ou travail non accepté → `cancelled` |
| `expire` | L'une des parties | travail non accepté et échéance atteinte → `expired` |

Chaque livraison conserve les octets UTF-8, leur SHA-256 calculé et comparé à celui annoncé, le média, la révision et le fournisseur authentifié. Les médias admis sont `text/plain` et `application/json` ; le JSON est parsé. La taille est bornée à 65 536 octets par artefact. Les octets restent dans SQLite avec le contrat, sans ouverture de chemin ni récupération d'URL fourni par le client. Le téléchargement vérifie leur hash et leur liaison au reçu de livraison avant de renvoyer un fichier joint binaire.

Deux critères explicites sont proposés :

- `sha256` : égalité exacte avec le hash attendu épinglé par le client, suivie de son acceptation authentifiée.
- `client_review` : acceptation attribuable au client, sur la révision et le hash exacts. Ce reçu atteste sa décision contractuelle ; il ne crée pas de verdict indépendant ou d'évaluation AEIS.

Un résultat non conforme peut être livré et consulté. Son transport ne satisfait pas le critère `sha256` et ne le fait pas accepter. Le client peut demander une correction motivée, qui reste lisible par le fournisseur. La livraison corrigée reçoit une nouvelle révision ; l'ancienne reste disponible. Une acceptation d'une ancienne révision ou d'un hash substitué est refusée.

## Atomicité, autorité et reprise

Création du contrat et de sa paire, insertion d'artefact, transitions, reçus et retrait des arêtes partagent `BEGIN IMMEDIATE`. La version attendue et le hash de tête font l'objet d'un compare-and-swap. Les arêtes réciproques et les agents sont revérifiés pour toute nouvelle opération métier. Leur suspension, révocation ou disparition bloque cette opération. Les relations arbitraires ne créent pas un contrat ni une permission.

Le journal contient une opération unique par scope et un reçu par version, avec auteur, action, détails utiles, hash de requête, hash de l'état résultant, hash précédent et date serveur. Les octets ne sont pas dupliqués dans le journal. Des triggers SQL refusent modification et suppression des livraisons et des événements. Le chargement vérifie le lien entre termes, projection et reçu de tête ; la lecture historique vérifie la chaîne entière.

Un retry exact restitue le reçu historique avec `replayed: true`, sans réexécution. Changer le contenu, le contrat, la partie ou la version sous le même identifiant d'opération provoque un conflit. Une erreur de journal ou de retrait d'une arête annule aussi le livrable ou la transition déjà préparés. L'échéance est revérifiée avant le commit, y compris si elle est franchie après l'écriture de l'artefact dans la transaction.

Le budget de livraisons est borné à 1–32, avec 3 par défaut. Une correction ne le contourne pas. Le journal est ainsi borné et sa lecture refuse une histoire incohérente ou excessive. Les contrats sont listés par pages de cent IDs avec curseur.

Clôture, refus, annulation et expiration retirent uniquement les arêtes de ce contrat, en conservant leur historique et les autres relations entre la paire. Une clôture peut enregistrer après l'échéance l'achèvement d'un travail déjà accepté : elle vérifie encore les octets et leur acceptation, puis retire les arêtes. Elle n'admet aucune nouvelle livraison ni acceptation tardive. L'archivage du projet et les contrôles d'autorité HTTP restent applicables. L'expiration d'un travail non accepté est refusante immédiatement ; l'action `expire` matérialise sa transition terminale, sans ordonnanceur automatique.

## API

Les requêtes utilisent un Bearer valide et `X-Organization-Id` / `X-Project-Id`.

| Requête | Corps ou résultat |
| --- | --- |
| `POST /api/relation-contracts` | `{id,operationId,clientAgentId,supplierAgentId,supplierPrincipalId,description,acceptance,validUntil,maxDeliveries?}`. `acceptance` vaut `{kind: sha256,hash}` ou `{kind: client_review}`. |
| `POST /api/relation-contracts/:id/actions/:action` | `{operationId,expectedVersion,...}` ; champs complémentaires selon le tableau des actions. `deliver` reçoit `artifact: {content,sha256,mediaType}`. |
| `GET /api/relation-contracts?after=:id` | Liste privée bornée, curseur suivant. |
| `GET /api/relation-contracts/:id` | État contractuel, échéance passée ou non et historique vérifié des reçus et états. |
| `GET /api/relation-contracts/:id/artifacts/:revision` | Octets, téléchargement joint, en-tête `X-Artifact-SHA256`. |

Les champs inconnus sont refusés. Le serveur prend l'identité et le scope du middleware ; des champs de corps `principal`, `signerId` ou `verified` ne peuvent pas installer une autorité. Les erreurs d'authentification, de rôle, de tenant, de version, d'intégrité et d'admissibilité sont distinguées.

## Qualification et limites

Les tests HTTP utilisent deux clés réelles, les middlewares existants et un fournisseur exécuté dans un processus Node séparé qui calcule puis écrit des fichiers. Le premier résultat produit est incorrect, livré mais refusé à l'acceptation. Le fournisseur lit le motif de correction, produit un nouveau fichier, puis le client récupère les octets, accepte la bonne révision et clôture. Quatre processus HTTP indépendants reprennent les étapes livraison, correction, acceptation/clôture et replay historique.

Le service qualifie un protocole HTTP de coordination d'artefacts UTF-8 bornés. Les exécuteurs et leurs baux gardent la responsabilité de produire les résultats. Le service ne lance pas de commande fournie par un utilisateur. L'autonomie d'un fournisseur LLM, la qualité sémantique générale, les paiements, pénalités et livraisons externes ne sont pas qualifiés. Les notifications sont consultables par polling ; aucun accusé de signal ni verdict sémantique n'est fabriqué à partir d'une livraison ou d'une acceptation client.

Les reçus hachés et triggers assurent intégrité et discipline du journal local ; une provenance hachée n'atteste pas la vérité générale du contenu. Les termes restent figés pendant le cycle ; changer les parties ou le critère nécessite un nouveau contrat. Les transports MCP Node/Rust ne reçoivent aucun nouveau droit par les étiquettes relationnelles.

Validation détaillée dans l'[audit](../06-qualite-preuves/audit-relations-inter-agents-2026-11-25.md), section 8.
