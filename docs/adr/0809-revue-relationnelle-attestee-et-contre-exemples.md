# ADR 0809 — Revue relationnelle attestée et contre-exemples

**Statut** : accepté.
**Date** : 2026-12-03.
**Domaine** : relations critiques, sources, vérification native, contrôle HTTP backend.

## Contexte

Les types `verifier`, `reviewer`, `adversary` et `rival` étaient persistés et consommables comme profils, sans parcours relationnel réunissant une source consultable, son accusé de réception, un verdict attesté, une réponse et un contre-exemple rejouable. Les vérificateurs natifs et les reçus AEIS existent déjà ; une nouvelle relation ne doit pas leur substituer un booléen déclaré par l'appelant.

## Décision

Le service `relationReviews` coordonne un producteur et un critique, agents actifs du même projet et principaux authentifiés distincts. La relation critique → producteur porte l'un des quatre types. Elle commence `proposed` ; l'accusé explicite du critique l'active. La révision et le SHA-256 de la source doivent correspondre à chaque accusé et chaque jugement. L'accusé n'exécute aucun oracle, ne crée aucun verdict et ne constitue pas un accusé sémantique RPE.

Le premier domaine disponible est le contrat existant `euclidean_modulo_v1` : une expression du langage borné `genos.integer-expression/v1` satisfait le reste euclidien pour les 264 couples `a=-16..16`, `b=1..8`. L'énoncé attesté est cet énoncé formel fixe, distinct de la description libre de la demande. Aucun programme JavaScript, chemin exécutable ou commande fourni par l'appelant n'est exécuté.

Les sources contiennent les octets UTF-8 et leur SHA-256, avec une origine liée par empreinte. Elles viennent d'un dépôt authentifié ou d'une révision réelle d'un contrat `client`/`supplier` accessible à l'auteur. Dans ce dernier cas, les octets sont relus par le service contractuel et l'origine conserve scope, fournisseur, contrat, révision et hash du reçu de livraison. Chaque révision reste immuable et téléchargeable ; une correction n'écrase pas la source réfutée. Une empreinte annoncée ne remplace jamais les octets consultables.

| Action | Partie | Effet |
| --- | --- | --- |
| demande | Producteur | Source épinglée et relation proposée ; état `requested`. |
| `acknowledge` | Critique | Révision reçue ; état `received`, verdict absent. |
| `attest` | `verifier` ou `reviewer` | Deux calculs natifs, motif attribuable et verdict `supported`, `refuted` ou `inconclusive` ; état `reviewed`. |
| `challenge` | `adversary` | Recherche effective d'un témoin ; réfutation seulement si les deux calculs retrouvent le même témoin. Sans témoin, verdict `inconclusive`. |
| `compare` | `rival` | Vérification de la cible et d'une autre source distincte et épinglée ; quatre calculs et observations comparatives signées. |
| `reproduce` | L'une des parties | Recalcul du témoin exact d'un verdict identifié ; reproduction signée et liée à l'original. |
| `respond` | Producteur | Réponse `acknowledge`, `will_correct` ou `dispute`, avec motif et hash du verdict ; état `followup`. |
| `revise` | Producteur | Nouvelle source ; retour `requested`, nouvel accusé et nouveau verdict requis. |
| `close` | Producteur | Réponse `acknowledge` obligatoire ; reproduction requise pour une réfutation ; résolution explicite et retrait de la seule arête de revue. |
| `cancel`, `expire` | Producteur pour annuler ; l'une des parties pour expirer | Transition terminale, historique conservé et retrait de l'arête. |

Après une contestation ou une promesse de correction, une seconde réponse d'acquiescement sur la même révision exige une reproduction du contre-exemple courant. Le producteur peut aussi proposer une nouvelle révision, qui sera jugée à son tour. Une clôture conserve `supported_acknowledged`, `refuted_acknowledged` ou `inconclusive_acknowledged` ; elle ne transforme pas une revue inconclusive en succès.

## Attestation et reproduction

Les deux stratégies existantes `code_remainder` et `code_quotient` tournent dans de vrais processus Node distincts, via `oracleNativeProcess`, entrée statique, environnement minimal, dossier temporaire et échéance de cinq secondes par processus. Le serveur vérifie la liaison d'entrée, le PID, la sortie, le hash d'artefact, le contrat et la couverture complète avant d'admettre un soutien. Une réfutation exige un même témoin concret dans les deux observations. Les deux stratégies partagent un harnais : leur pluralité ne prouve pas une indépendance statistique.

Le reçu HMAC existant lie le scope, les parties, le type, l'opération, la révision, l'origine et le hash des octets, le domaine, les observations natives, le verdict et le motif. Le type de vérificateur `relational_review` est enregistré et son digest dépend du manifeste réel d'implémentation et de la version de Node. La clé serveur doit être configurée et contenir au moins 32 octets ; son absence bloque le jugement. Une modification de l'implémentation depuis le chargement du registre bloque un nouveau jugement, y compris si elle est détectée après les calculs. Une substitution de contenu ou de reçu échoue à la validation HMAC.

Le reçu porte toujours `independent: false` et les objets métier `promotionAllowed: false`. Les sources d'une livraison contractuelle ne deviennent pas des familles d'origine indépendantes par import. Le protocole ne modifie ni confiance apprise, ni gate de promotion, ni autorité de commande d'un agent.

Une recette exportée contient source, origine, domaine, preuve originale, témoin et digest du vérificateur. `node backend/bin/genos-review-reproduce.cjs <recette.json>` vérifie cette preuve puis relance les deux calculs, sans serveur ni base de données. Le résultat doit retrouver exactement entrée, valeur attendue et valeur observée du témoin signé. La CLI nécessite le même déploiement et le trousseau autorisé pour valider la preuve HMAC ; elle ne délivre aucune permission ou promotion. Le rejeu HTTP ajoute, lui, un reçu de reproduction au journal de suivi.

## Atomicité, accès et budgets

La migration 158 crée projection, sources, verdicts et événements. Les trois derniers objets disposent de triggers interdisant modification et suppression. Chaque opération utilise `BEGIN IMMEDIATE`, une version attendue, un hash de tête et un identifiant unique dans le scope. Les sources, la projection relationnelle, le verdict et le journal sont validés ensemble. Un réessai strictement identique retourne le résultat historique, sans relancer les oracles ; un changement de corps ou d'acteur sous le même ID est refusé. Un arrêt avant commit peut relancer un calcul pur au réessai : aucune garantie d'exécution CPU unique n'est annoncée.

L'accès HTTP exige `read` ou `workspace:write`, le contrôle du tenant et l'identité de la partie épinglée liée à son agent. Le contrôle Cedar/fences existant est consulté pour l'agent actif. L'état opérationnel de l'arête exacte et des agents est vérifié avant et après le travail natif. L'échéance est revérifiée après persistance et hydratation du reçu, avant commit. Le suivi administratif de clôture reste possible après l'échéance, sans autoriser de nouveau calcul tardif. Les autres liens de la paire restent intacts.

Les limites sont explicites : source de 4 096 octets, parser existant limité à 1 000 caractères et 180 étapes/tokens, 1–8 révisions, 2–64 lancements natifs dans les opérations commitées, 24 par défaut. Une comparaison en enregistre quatre, un jugement ou rejeu deux. Ce compteur n'est pas une comptabilité durable des coûts des tentatives annulées : une panne SQL ou un arrêt avant commit peut provoquer de nouveaux calculs au réessai. Le journal est contrôlé à 128 événements et les listes paginées par cent IDs. La transaction retient le verrou d'écriture pendant le calcul borné ; une future file de travaux nécessiterait un protocole de réservation et de reprise distinct.

## API

- `POST /api/relation-reviews` crée une demande ; `GET` liste les revues des parties, avec curseur `after`.
- `GET /api/relation-reviews/:id` renvoie projection, verdict et historique vérifiés.
- `GET /api/relation-reviews/:id/sources/:revision` renvoie les octets UTF-8, le SHA-256 et l'origine.
- `GET /api/relation-reviews/:id/counterexamples/:revision` exporte la recette du verdict réfuté.
- `POST /api/relation-reviews/:id/actions/:action` exige `operationId`, `expectedVersion` et les champs propres à l'action. Le principal vient de l'authentification ; les champs étrangers comme `verified` ou `principal` sont refusés.

## Qualification et limites

Les tests utilisent les migrations et services réels, Bearer et tenant, HMAC, processus natifs, CLI séparée et quatre redémarrages de serveur sur une même base. Ils vérifient les quatre types, les sources contractuelles, les refus d'usurpation, les conflits, l'expiration après écriture, les pannes SQL, le retrait d'autorité et les preuves altérées. Le [rapport relationnel, section 9](../06-qualite-preuves/audit-relations-inter-agents-2026-11-25.md#9-p2-revue-attestée--livraison-du-2026-12-03) consigne les résultats exécutés.

La qualification porte sur ce contrat fini et ce déploiement. Elle ne démontre ni correction générale du projet, ni revue LLM autonome, ni arbitre indépendant. Une évolution de Node, du manifeste ou du contrat change le digest ; les anciennes attestations ne sont pas automatiquement approuvées par une nouvelle implémentation. Une nouvelle famille de sources ou de contrats doit fournir ses propres validations et tests avant enregistrement.
