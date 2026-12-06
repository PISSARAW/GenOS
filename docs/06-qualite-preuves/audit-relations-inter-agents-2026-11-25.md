# Audit des 29 relations inter agents et priorités de correction

- **Date initiale** : 2026-11-25 ; mise à jour de la revue attestée le 2026-12-03.
- **Statut** : P1 corrigés ; parcours P2 de tutelle, contrats client/fournisseur et revue attestée bornée raccordés et testés ; qualification globale des 29 types toujours partielle.
- **Base Git** : `cdf351c0902b1c54417d5aafb10f69a4efed2b1f`, checkout comportant des modifications préexistantes.
- **Périmètre** : registre Node, consommateurs relationnels, handlers biomimétiques, intégrations de communication et tests ; inspection des raccordements Rust et des scénarios SocialWorld.
- **Livraison** : corrections R1 à R7, tutelle HTTP RPE `guardian`/`dependent`, contrats HTTP `client`/`supplier` et revue HTTP attestée `verifier`/`reviewer`/`adversary`/`rival`, avec tests de non-régression ; [ADR 0805](../adr/0805-cycle-de-vie-et-preuves-relationnelles.md), [ADR 0806](../adr/0806-tutelle-persistante-et-admission-relationnelle.md), [ADR 0808](../adr/0808-contrats-client-fournisseur-et-livraisons.md) et [ADR 0809](../adr/0809-revue-relationnelle-attestee-et-contre-exemples.md).

Les **29 types passent le parcours commun création → SQLite → nouveau processus → relecture et profil de communication** sur des agents existants. Cela démontre la durabilité du registre, sans qualifier les fonctions propres à chaque relation. Aucun des 29 types ne peut être déclaré entièrement qualifié par les preuves inspectées sur le contrat minimal discuté : fonction métier, refus, interruption, révocation, reprise et preuve du résultat sur le même parcours.

Les sept groupes de défauts reproduits ont été corrigés. La lecture historique reste distincte de l'usage opérationnel ; la confiance apprise exige des reçus signés liés à la paire. Plusieurs fonctions restent des simulations ou des contraintes pures sans cycle métier raccordé. Les sections 1 à 5 conservent les observations et résultats **avant correction** ; la section 6 décrit la livraison P1, la section 7 la tutelle, la section 8 les contrats client/fournisseur et la section 9 la revue attestée, avec leur portée et leurs résultats.

## 1. Méthode et portée des preuves

Le statut **partiel** signifie qu'un consommateur existe au-delà des presets, avec une limite précisée. **Socle** signifie que la fonction principale demandée n'a pas de parcours relationnel dédié identifié ; persistance, profil générique et contraintes transversales peuvent néanmoins fonctionner.

Un résultat de service sur SQLite ne prouve pas une mission autonome. Une admission de transport ne prouve ni consommation sémantique ni validité d'une décision. Une provenance hachée ne prouve pas, à elle seule, la vérité du contenu ou l'indépendance de son évaluateur.

Les lectures ont couvert les producteurs et consommateurs de `agent_relations`, les 29 types du catalogue, le noyau RPE, ses frontières de publication et A-Team, la parenté, la reproduction, l'apprentissage, le voisinage, les plasmides et les outils biomimétiques. Les tests existants ont été exécutés sans modifier leurs assertions, avec des bases de test isolées. Des sondes supplémentaires utilisent les services réels et les migrations SQLite ; elles ne passent pas par le transport MCP et ne le qualifient pas.

Les scénarios historiques SocialWorld ont été inspectés, sans nouvelle campagne Qwen. Certains demandent au modèle de recopier un résultat déjà calculé, par exemple [S01](../../benchmarks/social-world/run-s01-qwen.cjs) et [S25](../../benchmarks/social-world/run-s25-qwen.cjs). Leur succès éventuel ne démontre pas une coopération autonome supplémentaire. Le vérificateur signé des expériences V2 existe, mais son calcul de confiance est distinct du service d'apprentissage relationnel audité.

## 2. Matrice exhaustive avant correction

### Filiation et transmission

| Type | État | Fonctionnement observé dans le code et les tests | Limite du parcours métier |
| --- | --- | --- | --- |
| `parent` | Partiel | La lignée projette transactionnellement une arête parent et un événement familial ; le test worker vérifie la parenté biparentale. | Le test remplace `genosCli.runCrossover` par un stub. La protection reproductive ne parcourt pas les générations. |
| `child` | Partiel | Le lecteur de parenté sait interpréter l'arête enfant vers parent ; le registre et son profil survivent au redémarrage. | La naissance produit `parent`, sans créer l'arête `child` inverse. Aucun parcours spécifique `child` complet dans les tests exécutés. |
| `sibling` | Partiel | La projection retrouve les enfants d'un parent commun ; lecture bidirectionnelle et refus reproductif direct testés. | Une seule arête est stockée pour la paire ordonnée. Pas de recette complète de coopération entre frères/sœurs. |
| `twin` | Partiel | Parenté latérale, exclusion de vérificateur apparenté et handler de liaison existent. | Couplage et transfusion explicitement simulés ; séparation incohérente R3 ; split sesquizygotique en échec FK. |
| `ancestor` | Partiel | Le profil de parenté remonte les générations via `parent`/`child` ; le type participe aux contraintes de dépendance RPE. | L'arête explicite `ancestor` n'est ni produite par la naissance ni lue par `socialKinshipService`. Protection reproductive transitive absente. |
| `descendant` | Partiel | Le récit familial retrouve des descendants ; les contraintes RPE reconnaissent ce type comme dépendance de lignée. | Le calcul familial utilise `family_history`, sans projection explicite `descendant` ni test métier complet de ce type. |
| `chimera` | Partiel | Le handler inscrit deux origines et un état de mosaïque ; le test vérifie les arêtes et l'annonce de simulation. | Aucun agent runtime synthétisé ; cohérence calculée par présence de champs, scores fixes ; fusion non atomique R7. |
| `plasmid` | Partiel | Relation et binding écrits ensemble ; tests locaux d'intégrité, installation, rollback et cycle du manifeste réussis. | Réessai identique refusé R4. Manifeste local, binding SQL et assimilation Rust ne constituent pas une seule chaîne relationnelle qualifiée. |
| `graft` | Socle | Type stockable et classé comme dépendance ; des opérations de greffe du génome existent séparément. | Aucun producteur relationnel de greffe identifié. Le handler parasitique annonce une exécution par résultat construit, sans invocation du membre ni mesure du coût. |

Sources : [projection worker](../../backend/src/services/workerRelationProjectionService.js), [écriture de lignée](../../backend/src/services/agentEvolutionService.js#L210), [parenté](../../backend/src/services/socialKinshipService.js), [récit familial](../../backend/src/services/familyHistoryService.js), [test worker](../../backend/tests/test_worker_relations_e2e.cjs), [jumeaux](../../backend/src/services/mcpBioTools/handlers/conjoinedTwinBind.js), [chimère](../../backend/src/services/mcpBioTools/handlers/chimericMerge.js), [greffe parasitique](../../backend/src/services/mcpBioTools/handlers/parasiticGraft.js), [assimilation Rust](../../crates/genos-cli/src/commands/reproduction.rs#L93).

### Organisation et coopération

| Type | État | Fonctionnement observé dans le code et les tests | Limite du parcours métier |
| --- | --- | --- | --- |
| `manager` | Partiel | Projeté quand `parent_agent_id` désigne le responsable ; le pont d'autorité refuse de donner du contrôle par simple relation. | Les pouvoirs restent portés par les contrats et autorités existantes ; pas de recette mission/arrêt/reprise déclenchée par cette relation. |
| `subordinate` | Partiel | Projection inverse vers le responsable ; profil de communication adapté aux rôles des agents. | Même limite de qualification de mission ; la direction seule ne constitue pas une délégation. |
| `colleague` | Partiel | Les évaluations persistées modifient le classement ultérieur des destinataires. Boucle sociale et mémoire après reprise testées. | Transport et modèle sont simulés dans plusieurs tests ; promotion vers l'amitié affectée par R5. |
| `coworker` | Partiel | Profil organisationnel générique ; origine autorisée de promotion vers `friend`. | Presets identiques à `colleague` ; pas de cycle distinct de travail commun, coordination de modifications et assemblage qualifié pour ce type. |
| `collaborator` | Partiel | Des services de décision collective écrivent ce type ; le profil est consommable par la boucle sociale. | Écrire le lien ne répartit pas une mission ; aucun test d'assemblage accepté d'un résultat attribuable à ce type. |
| `mentor` | Socle | Registre, preset, profil organisationnel et participation générique à la boucle sociale. | Aucun cycle relationnel enseignement → exercice → évaluation distincte → compétence démontrée identifié. |
| `client` | Partiel | Le noyau RPE impose un plancher d'accusé d'action lors de la communication. | Aucun contrat relationnel demande/livrable/acceptation/rejet/clôture raccordé et testé. |
| `supplier` | Partiel | Même contrainte d'accusé d'action dans le noyau RPE. | Aucun cycle fournisseur avec refus de demande, livraison et correction qualifié. |

Sources : [profils](../../backend/src/services/communication/relationshipCommunicationProfileService.js), [pont d'autorité](../../backend/src/services/relationAuthorityBridge.js), [routage causal testé](../../backend/tests/test_social_v2_causal_routing.js), [boucle sociale](../../backend/src/services/socialDevelopmentLoopService.js), [collaboration déclarée](../../backend/src/services/agentCollaborativeDecisionMakingService.js#L98), [plancher d'accusé RPE](../../backend/src/services/relationalPhysiology/communication.js#L26).

### Relations sociales

| Type | État | Fonctionnement observé dans le code et les tests | Limite du parcours métier |
| --- | --- | --- | --- |
| `stranger` | Partiel | Sans relation, le profil indique une indépendance inconnue et refuse une demande d'indépendance ; chemin testé. | Une arête explicite `stranger` retrouve le preset d'indépendance à 1 ; cette valeur ne constitue pas une mesure. Premier contact complet non qualifié. |
| `friend` | Partiel | Création sans historique synthétique ; promotion depuis une collaboration ; propagation de références de provenance implémentée. | R5 permet une amitié sans trois interactions indépendantes de la paire. La propagation sociale ne filtre pas l'état révoqué/expiré. |
| `partner` | Partiel | Sélection réelle d'un partenaire reproductif, puis filiation dans le test de services worker. | Partenaire révoqué sélectionné R1, parenté transitive ignorée R2 ; aucun contrat général de partenariat avec clôture. |
| `bonded_partner` | Partiel | Sélection reproductive prioritaire et contrainte RPE d'absence de privilèges implicites. | Ni maintien d'engagements entre missions ni dissolution durable qualifiés ; même défaut R1. |
| `neighbor` | Partiel | Calcul spatial scopé et transactionnel, déplacement, ajout et retrait d'arêtes ; propagation sociale implémentée. | R6 efface confiance, preuves et révocation ; le RPE relit ensuite le lien comme actif. Services appelés par des scénarios de benchmark, sans cycle autonome de voisinage identifié. |
| `rival` | Partiel | Le noyau RPE masque conclusions, plans et contexte dans un échange aveugle. | Aucun protocole relationnel de compétition avec résultats comparables et arbitrage qualifié. |
| `temporary_ally` | Partiel | Automate pur de suspension, expiration, révocation et conflits de version testé. | Aucun appelant de production de cet automate identifié ; pas de transition persistée ni de fermeture automatique des accès démontrée. |
| `guardian` | Partiel | Règles de tutelle et approbation bornée à une opération dans le noyau RPE ; absence de droit implicite testée. | Aucune chaîne d'approbation de tutelle réelle raccordée et qualifiée avec persistance, expiration et reprise. |
| `dependent` | Socle | Registre et profil social générique ; ne confère aucun droit. | Aucun consommateur spécifique du type raccordé à une demande de tutelle. Le noyau recherche une arête `guardian`, pas `dependent`. |

Sources : [régressions relationnelles](../../backend/tests/test_agent_relation_regressions.js), [partenaires](../../backend/src/services/breedingRelationshipService.js), [apprentissage](../../backend/src/services/relationOutcomeLearningService.js), [voisinage](../../backend/src/services/socialNeighborService.js), [propagation](../../backend/src/services/socialKnowledgePropagationService.js), [cycle de vie pur](../../backend/src/services/relationalPhysiology/lifecycle.js), [tutelle](../../backend/src/services/relationalPhysiology/authority.js#L45).

### Évaluation et contradiction

| Type | État | Fonctionnement observé dans le code et les tests | Limite du parcours métier |
| --- | --- | --- | --- |
| `verifier` | Partiel | Filtrage de parenté ; plan aveugle ; publication SQL ciblée, refus, rollback et déduplication testés ; A-Team refuse un handoff incompatible. | La projection SQL fournit `origins: []`. Le routage ordinaire filtre une dépendance connue sans certifier les candidats. Admission et `action_ack` ne sont pas un verdict vérifié. |
| `reviewer` | Partiel | Profil épistémique et plancher d'accusé RPE. | `hideOwnConclusions` n'est consommé nulle part hors déclaration du profil ; `reviewer` n'appartient pas à `BLIND_TYPES`. Aucun cycle de remarques/corrections/résolution propre au lien qualifié. |
| `adversary` | Partiel | Masquage aveugle dans le noyau et profil à divulgation limitée. | `signedEvidence` reste un champ de profil sans consommateur identifié ; aucune chaîne relationnelle recherche → contre-exemple exécuté → vérification indépendante qualifiée. |

Sources : [noyau épistémique](../../backend/src/services/relationalPhysiology/epistemics.js), [projection SQL](../../backend/src/services/relationalPhysiology/executionProjection.js), [publication transactionnelle](../../backend/src/services/relationalPhysiology/executionBoundary.js), [tests SQL de publication](../../backend/tests/relationalPhysiology/execution-boundary.test.cjs), [test A-Team natif](../../backend/tests/test_ateam_relational_handoffs.cjs), [catalogue aveugle](../../backend/src/services/relationalPhysiology/catalog.js#L18).

## 3. Défauts reproduits et corrections prioritaires avant intervention

Les priorités **P1** concernent la cohérence, l'évidence et les reprises des fonctions existantes. Elles précèdent l'extension du catalogue métier. Aucun contournement de permission runtime n'a été démontré par ces sondes.

### P1 R1 Appliquer un cycle de vie commun aux consommateurs opérationnels

Une relation `partner` avec `metadata.state = 'revoked'` et `validUntil = 1` reste sélectionnée par `selectPartner`, satisfait `requirePartnerRelation` et figure dans le profil de communication. `listRelations` retourne l'historique sans filtrage, puis ces consommateurs ne vérifient pas sa validité. La propagation `friend`/`neighbor` et les candidats de la boucle sociale ont le même défaut de lecture par inspection.

**Correction** : conserver la lecture historique, ajouter une sélection opérationnelle commune avec état, dates, périmètre et version, puis une transition persistée atomique. La dépendance historique de lignée doit rester consultable après révocation d'un usage.

**Recette** : une révocation ou expiration empêche toute nouvelle sélection et tout nouvel usage du lien, y compris après reprise ; les droits et baux indépendants restent contrôlés par leurs autorités canoniques.

Sources : [sélection](../../backend/src/services/breedingRelationshipService.js#L35), [profil](../../backend/src/services/communication/relationshipCommunicationProfileService.js), [automate sans écriture](../../backend/src/services/relationalPhysiology/lifecycle.js#L13).

### P1 R5 Lier l'amitié à des preuves indépendantes de la paire

Trois évaluations de même cible, domaine, prompt, configuration et `oracleRef`, avec seulement des IDs différents, suffisent à promouvoir `colleague` en `friend`. Les mêmes évaluations promeuvent immédiatement une autre paire nouvellement créée avec cette cible. Le service agrège toutes les évaluations de la cible et du domaine ; il ne vérifie ni évaluateur indépendant ni interaction entre les deux agents. Il accepte `verified: true` et une référence textuelle sans vérifier le reçu correspondant.

Une ligne non vérifiée dans cet agrégat bloque aussi une mise à jour demandée à partir d'une évaluation valide. Le noyau RPE possède un autre estimateur exigeant des observations validées avec évaluateur distinct ; ce contrat n'est pas raccordé à la promotion persistée.

**Correction** : séparer fiabilité de la cible et historique de la paire ; rattacher les observations à des événements et reçus attestés, dédupliquer leur origine, vérifier l'évaluateur et tracer les observations rejetées. Définir aussi la révision de l'amitié après échecs.

**Recette** : dupliquer une preuve ou créer une nouvelle relation ne fabrique aucune interaction ; une preuve non vérifiée ne modifie pas le classement et ne bloque pas indéfiniment le traitement des preuves valides.

Sources : [agrégation](../../backend/src/services/relationOutcomeLearningService.js#L44), [promotion](../../backend/src/services/relationOutcomeLearningService.js#L55), [estimateur RPE séparé](../../backend/src/services/relationalPhysiology/learning.js).

### P1 R2 Refuser les paires reproductives invalides sur la lignée transitive

Avec `grand → parent → young`, `assertCompatible(grand, young)` accepte la paire sans dérogation. `assertCompatible(a, a)` l'accepte également. Le contrôle ne regarde que les arêtes directement inscrites entre les deux agents. La primitive de reproduction charge deux agents du même workspace, mais ne vérifie pas leur distinction avant ce contrôle.

**Correction** : vérifier les identités distinctes et la parenté transitive depuis les sources canoniques, avec périmètre strict et borne de parcours. Tracer toute dérogation explicite. La sélection automatique doit chercher un candidat admissible, plutôt que s'arrêter sur le premier candidat finalement refusé.

**Recette** : refus de soi-même, parent/enfant, grand-parent/descendant et fratrie ; acceptation d'une paire admissible ; comportement explicite si la provenance est incomplète.

Sources : [compatibilité](../../backend/src/services/breedingRelationshipService.js#L22), [chargement des parents](../../backend/src/services/primitiveHandlers/evolutionBreed.js#L29).

### P1 R3 R4 R7 Rendre les opérations composées atomiques et rejouables

- **R3** : lier puis séparer de force des jumeaux réutilise le même ID avec un nouvel `INSERT`. SQLite lève `UNIQUE constraint failed`. Le registre en mémoire indique déjà `surgically_separated`, tandis que la relation SQL reste `active`.
- **R4** : répéter exactement `recordPlasmid` échoue sur l'ID déterministe existant, malgré l'upsert du binding. La transaction protège l'atomicité du premier appel, pas sa reprise.
- **R7** : une fusion avec une origine valide et une origine inexistante échoue sur une FK mais laisse la première arête `chimera` en base. Les deux créations sont lancées par `Promise.all`, sans transaction englobante.

**Correction** : opérations identifiées, vérification du propriétaire de l'ID et du scope avant réutilisation, transitions conditionnelles, transaction englobant toutes les écritures et synchronisation du registre après commit. Un contenu différent sous le même ID doit produire un conflit explicite.

**Recette** : un retry identique restitue le même résultat, une panne intermédiaire laisse zéro écriture partielle, et SQL/registre restent identiques après séparation et redémarrage.

Sources : [séparation](../../backend/src/services/mcpBioTools/handlers/conjoinedTwinBind.js#L205), [plasmide](../../backend/src/services/crossAgentRelationalService.js#L226), [fusion](../../backend/src/services/mcpBioTools/handlers/chimericMerge.js#L122).

### P1 R6 Préserver la révocation et les preuves lors du recalcul spatial

Après création d'un voisinage, ajout d'une confiance et de références de preuve valides, puis recalcul sans déplacement, `metadata_json` ne contient plus que `spatiallyDerived`, `distance`, `radius`. La confiance, l'historique de preuve et les champs du profil disparaissent. Une seconde sonde ajoute aussi `state: 'revoked'` et `validUntil: 1` avant recalcul : ces champs disparaissent, puis `executionProjection.loadProjection` retourne effectivement `state: 'active'`, `validUntil: null`. Les colonnes scalaires ne sont pas synchronisées avec ce remplacement. Cette perte de révocation justifie de traiter R6 avec R1, avant l'ajout de fonctions métier.

**Correction** : ne modifier que les champs spatiaux, conserver les autres métadonnées et maintenir les projections SQL cohérentes. Préserver séparément une amitié établie et un voisinage géométrique.

**Recette** : déplacer ou recalculer ne change ni révocation, ni expiration, ni confiance, ni références de preuve, ni restrictions ; le routage ultérieur conserve le même score hors changement spatial pertinent.

Source : [réconciliation](../../backend/src/services/socialNeighborService.js#L79).

### P1 Assainir les déclarations de réussite biomimétique

La greffe parasitique retourne `limb_invoked`, un résultat construit à partir du payload et un coût constant de cinq tokens. Aucun appel de capacité correspondant n'est effectué dans ce handler. À l'inverse, chimère et liaison de jumeaux déclarent déjà `metadata_simulation` et l'absence d'effet runtime.

Le split sesquizygotique génère des IDs de jumeaux sans insérer d'agents avant de créer leur relation : son test échoue sur une FK. Le proxy marmoset rencontre aussi une FK dans son test ; sa branche de descendance construit un nouvel ID sans créer l'agent référencé.

**Correction** : exposer honnêtement le statut de simulation ou d'indisponibilité ; réserver le succès d'exécution aux effets confirmés. Pour une implémentation réelle, créer les agents et leurs liens dans la même transaction avec contrats et preuves associés.

**Recette** : aucune exécution ou économie de tokens affirmée sans invocation ni mesure ; les scénarios de naissance ne désactivent pas les FK pour passer.

Sources : [résultat de greffe](../../backend/src/services/mcpBioTools/handlers/parasiticGraft.js#L151), [split](../../backend/src/services/mcpBioTools/handlers/sesquizygoticSplit.js#L61), [proxy](../../backend/src/services/mcpBioTools/handlers/marmosetGermlineChimerism.js).

### P2 Raccorder les fonctions métier manquantes et leur qualification

1. Tutelle : demande, approbation réelle, expiration, refus et reprise pour `guardian`/`dependent`.
2. Livraisons contractuelles : demande, résultat, acceptation, correction et clôture pour `client`/`supplier` ; engagements et dissolution pour les partenaires et alliances temporaires.
3. Évaluation : sources attestées dans la projection, distinction accusé/verdict, revue suivie et contre-exemple reproductible pour `verifier`/`reviewer`/`adversary`/`rival`.
4. Travail commun : attribution, dépendances, coordination et assemblage vérifié pour `coworker`/`collaborator` ; exercice évalué pour `mentor`.
5. Transmission : chaîne unique de registre, binding, manifeste, expression runtime, révocation et rollback pour `plasmid`/`graft`/`chimera`/`twin`.

Chaque raccordement doit couvrir succès, refus, interruption, expiration, idempotence et redémarrage. Le RPE est une contrainte supplémentaire : les relations ne doivent pas créer de permissions.

### P2 Rendre la couverture de tests explicite et continue

Le profil `relationalPhysiology` omet `execution-boundary.test.cjs`. Ce fichier contient pourtant huit tests de publication SQL, grants, rollback, concurrence et réutilisation d'ID ; ils passent lors de l'audit. A-Team possède une suite d'inventaire séparée. Ajouter une matrice de couverture par type et niveau de preuve, sans confondre sélection, transport et acceptation métier.

Les cinq échecs ciblés doivent être traités selon leur cause : deux tests MCP sans bail autonome, deux scénarios biomimétiques en échec FK, et une assertion de statut périmée. Réparer seulement leur environnement ne suffit pas à qualifier les fonctions métier.

### P3 Réaligner la documentation

La fiche [relations inter-agents](../02-orchestration/relations-inter-agents.md), revue en septembre, décrit encore un tri sur `created_at` et l'absence de validation de classe dans les métadonnées. Le code actuel trie sur `updated_at, id` et valide cette classe. La projection worker et l'apprentissage relationnel ont également évolué depuis cette fiche. Actualiser les faits et lier chaque revendication à sa preuve, sans présenter les simulations comme fonctions runtime.

## 4. Exécutions et résultats de l'audit initial

Environnement : Windows, Node `v24.18.0`, Python `3.12.10`, Cargo `1.97.1`.

| Vérification | Résultat | Portée |
| --- | --- | --- |
| `node backend/tests/run_validation_suite.js relationalPhysiology` | PASS, 9 fichiers, 96 cas `node:test` | Régressions, projection worker, isolation, noyau pur, routage et ports d'exécution. |
| Batterie complémentaire principale | 17 PASS / 22 fichiers | Inclut la frontière SQL RPE (8 cas), profils, autorité, routage causal, boucle sociale, mémoire après reprise, outils et plasmides. |
| Quatre fichiers sociaux/gating supplémentaires | 4 PASS / 4 | Transitions de topologie, composition causale, invariants d'autorité et gating. |
| `node backend/tests/test_ateam_relational_handoffs.cjs` | PASS | Source native acceptée, admission et consommation de transport ; l'acceptation sémantique reste fausse sans accusé du consommateur. |
| Sondes supplémentaires | 7 groupes de défauts reproduits et 29 types relus après nouveau processus | Services et SQLite réels ; transport MCP et bénéfice LLM non qualifiés. |
| `python scripts/ci/check_code_quality.py` | PASS, 9 377 fichiers, 0 nouvelle violation | Gate du checkout avant ajout de ce rapport documentaire. |
| `npm test` | Bloqué au préflight, code 1 | Verrou d'une autre suite, PID 3452 ; aucun verrou contourné. |
| `cargo test --workspace` | PASS, code de sortie 0 | Vérification globale, distincte de la qualification des relations. |

Les **36 fichiers de tests ciblés existants donnent 31 PASS et 5 échecs**. Ce décompte inclut des contrôles transversaux et des analyses sociales descriptives ; il ne mesure pas un taux de couverture métier des 29 types. Les cinq échecs sont :

| Fichier | Observation |
| --- | --- |
| `test_conjoined_twin_bind.js` | Refus `MCP_TOOL_LEASE_DENIED` avec l'environnement de test isolé ; ne qualifie pas le handler. R3 est reproduit séparément au niveau service. |
| `test_parasitic_graft.js` | Même refus de bail. La lecture du handler établit la limite de simulation décrite plus haut. |
| `test_sesquizygotic_split.js` | `SQLITE_CONSTRAINT_FOREIGNKEY` à la création de la relation entre nouveaux IDs. |
| `test_marmoset_germline_chimerism.js` | `SQLITE_CONSTRAINT_FOREIGNKEY` lors de l'échange avec les identifiants du scénario. |
| `test_plasmid_divergence.js` | Attend `implemented`, reçoit `ready` dès la ligne 24 ; les branches suivantes ne sont pas exécutées par ce test. |

Les sondes se terminent avec un code zéro parce qu'elles **affirment les défauts attendus**, pas parce que le produit respecte les invariants souhaités. Elles conservent la distinction entre témoin de reproduction et test de non-régression à écrire lors des corrections.

## 5. Conservation locale des preuves et limites

Les scripts de sondes, sorties et résultats JSON sont conservés hors dépôt dans le répertoire temporaire `genos-relations-audit-20261125` : `probes.cjs`, `probe-results.json`, `run-targets.cjs`, `target-results.json`, `supplemental-results.json`, `audit-summary.json`, `source-manifest.json`, `evidence-manifest.json` et journaux associés. Le manifeste des sources enregistre les empreintes SHA-256 de 84 fichiers sources et de tests concernés ; celui des preuves lie les scripts, résultats et journaux. Les bases de test et sorties générées ne sont pas ajoutées au dépôt.

La recherche `genos_search_failures` a été tentée mais n'a rendu aucun résultat avant l'arrêt de l'attente. Aucun état de hook GenOS correspondant à cette session Codex n'a été trouvé. Aucun checkpoint, aucune mémoire persistée et aucune application des hooks GenOS ne sont revendiqués. Les preuves présentées ici proviennent des commandes locales exécutées et de leurs journaux.

L'audit ne démontre ni absence générale de bugs ni indépendance statistique. Il identifie les parcours couverts, les défauts reproductibles et l'ordre de correction nécessaire avant une qualification complète des 29 relations.

## 6. Corrections appliquées et validation du 25 novembre 2026

### Comportements corrigés

| Référence | Changement livré | Régression correspondante |
| --- | --- | --- |
| R1 | Sélection active commune : état, dates, présence spatiale et métadonnées historiques valides. Profils, choix de partenaire, boucle sociale, propagation et feedback excluent les liens inactifs. Transition persistée sous contrôle runtime/Cedar de la source, version attendue et heure serveur. | `test_agent_relation_lifecycle.cjs` : refus des états inactifs, futur, métadonnées invalides ; contrôle d'autorité ; conflits de version concurrents ; retrait de propagation et de feedback. |
| R6 | Le recalcul ne remplace plus les propriétés non spatiales. Il synchronise les projections scalaires et marque une sortie par `spatialPresent: false` ; le RPE la projette comme suspension. Une rentrée conserve une révocation antérieure. Si une ancienne arête est devenue une amitié, une nouvelle arête spatiale reçoit un ID distinct, sans remplacer l'amitié. | Préservation de la confiance, des preuves, de la révocation et de l'expiration ; sortie puis retour sans recréation active ; promotion d'un voisinage en amitié suivie d'un recalcul sans collision d'identifiant. |
| R2 | Refus de la même identité, de l'ascendance transitive et de la fratrie connue ; lecture scopée et bornée des relations historiques et des identités du DAG canonique, y compris les racines `core` liées à un agent. Les transitions entre checkpoints de tâche ne deviennent pas des liens génétiques. La sélection cherche le prochain partenaire admissible et la naissance revérifie la paire dans sa transaction après le croisement natif. | `test_breeding_relation_safety.cjs` : six cas, dont lignée sans projection sociale, checkpoint non génétique et révocation pendant le croisement. |
| R3 | Séparation sur la relation existante, avec état révoqué, version et origine historique conservée. Le registre vivant n'est modifié qu'après succès SQL et peut se reconstruire depuis la relation. Réessai identique accepté ; reliaison de l'ancien engagement refusée. | Séparation, répétition, perte du registre et panne SQL injectée dans `test_agent_relation_atomicity.cjs` ; processus indépendant dans `test_agent_relation_restart.cjs`. |
| R4 | Admission de plasmide transactionnelle et idempotente. Même ID avec contenu ou périmètre différent refusé ; une ancienne opération ne reprend pas le binding après un transfert ultérieur. | Deux admissions concurrentes donnent une relation et un binding ; contenu différent et ancienne reprise après transfert refusés. |
| R5 | Reçu AEIS signé par un vérificateur du registre existant, lié à la relation, aux deux agents, au scope, domaine, score, évaluation, événement et origine. Évaluateur distinct et attestation d'indépendance requis. Événements et racines partagés transitivement comptent une seule fois ; contradictions et autres rejets sont tracés. Les preuves d'une paire ne promeuvent pas une autre paire. La baisse de confiance dans le domaine fondateur peut annuler une amitié apprise ; un autre domaine conserve son historique propre. | Neuf cas dans `test_relation_outcome_evidence.cjs` : booléen non signé, signature/binding altérés, racines dupliquées, contradiction, nouvelle paire, ancien rejet, dégradation et isolation des domaines. |
| R7 | Les deux origines d'une chimère sont écrites dans une transaction. Le hash de l'opération couvre les entrées de fusion ; reprise identique admise et contenu modifié refusé. | Une origine inexistante laisse zéro arête ; une reprise réussie conserve exactement deux origines et un changement de contenu est rejeté. |

Les transitions relationnelles n'ajoutent aucun droit, bail ni budget. La dépendance historique de lignée reste distincte de la validité opérationnelle. Une relation future peut être révoquée avant activation.

Sources principales : [état commun](../../backend/src/services/relationState.js), [transition persistée](../../backend/src/services/relationLifecycleService.js), [persistance et contrôle de reprise](../../backend/src/services/relationPersistenceService.js), [parenté reproductive](../../backend/src/services/breedingKinshipService.js), [validation des reçus](../../backend/src/services/relationOutcomeReceipt.js), [agrégation des origines](../../backend/src/services/relationOutcomeAggregation.js), [apprentissage corrigé](../../backend/src/services/relationOutcomeLearningService.js).

### Limites biomimétiques rendues explicites

La greffe parasitique renvoie `graft_metadata_recorded`, `metadata_simulation`, `runtime_graft_applied: false` et aucun nombre de tokens réellement récoltés. Une invocation de membre non raccordée renvoie `success: false`, `unsupported_runtime_operation`, sans résultat ni coût inventé.

Le split sesquizygotique et la naissance par proxy sont également refusés comme opérations runtime non implémentées. Ils ne créent plus de faux identifiants d'agents ni d'arêtes parentales invalides. L'échange marmoset reste une opération de métadonnées entre agents existants, sans transfert génétique runtime.

Les quatre tests historiques concernés ont été rendus autonomes : ils distinguent le refus du transport MCP sans bail de la vérification du handler de simulation. Les anciens tests qui annonçaient des agents, une hérédité ou un coût exécuté à partir de métadonnées ne servent plus de preuve de ces capacités.

### Validation après correction

Les fichiers de régression ont été exercés sur SQLite réel. Avant leurs corrections, les huit premiers cas de cycle de vie/parenté échouaient tous, les six premiers cas de preuve échouaient tous, et les trois cas jumeaux/chimère échouaient. Les deux cas plasmide de cette première exécution étaient déjà corrigés ; le défaut initial R4 reste documenté dans les sondes de l'audit. Un cas croisé supplémentaire a reproduit une collision `UNIQUE` après promotion d'un voisinage en amitié ; son correctif préserve les preuves de l'amitié et recrée seulement le lien géométrique. Les quatre nouveaux fichiers contiennent au total **30 cas de non-régression**.

| Commande ou batterie | Résultat après correction | Portée et réserve |
| --- | --- | --- |
| `node backend/tests/run_validation_suite.js relationalPhysiology` | PASS, 19 fichiers, 134 cas `node:test`, aucun échec ni cas ignoré | Profil élargi de 9 à 19 fichiers : régressions, reprise, frontières de simulation et huit cas SQL RPE auparavant omis. |
| Batterie complémentaire de 20 fichiers | 20 PASS après relance native ; premier passage 19 PASS et un refus disque | Routage causal, profils, autorité, feedback, boucle sociale, mesh, plasmides, communication et transitions. |
| A-Team natif relancé avec `TEMP`/`TMP` sur `D:` | PASS, code 0 | Le premier refus préservait la réserve de 256 Mio : 234 872 832 octets disponibles sur `C:`. Aucun seuil n'a été réduit. Source native acceptée et admission de transport testées ; aucun accusé sémantique inventé. |
| `python scripts/ci/check_code_quality.py` | PASS, 9 396 fichiers, 0 nouvelle violation | Aucun contournement du gate ni ajout de dette. |
| `npm --prefix backend run test:mcp` | PASS, 9 fichiers | Permissions, isolation, transports HTTP/explicite, parité des serveurs, archives et restauration bornées. Tests locaux distincts des appels au MCP GenOS connecté. |
| `python scripts/ci/check_adr_index.py` | PASS, 981 fichiers, 981 lignes d'index, 0 problème | ADR 0805 et index cohérents. |
| `npm test` | Préflight refusé, code 1 | Une autre suite détient le verrou, PID 9944 ; verrou conservé. |
| `cargo test --workspace` | PASS, code 0 | Vérification globale, distincte des régressions backend. Aucun source Rust modifié. |

Le test de reprise vérifie dans un processus distinct la relecture des **29 types**, les profils associés, la révocation persistée, l'absence spatiale et la séparation idempotente de jumeaux. Les nouveaux tests de reproduction emploient un croisement natif simulé pour injecter la révocation au bon instant ; ils démontrent le contrôle transactionnel, pas une nouvelle qualification du moteur Rust de reproduction.

### Fonctions qui restent à qualifier

À l'issue de la livraison P1, les chantiers P2 de tutelle complète, contrats client/fournisseur, mentorat évalué, revue suivie, partenariat durable et transmission runtime restent ouverts ; la première qualification de tutelle est décrite en section 7. La liaison de jumeaux, la chimère et la greffe ne deviennent pas des exécutions runtime par ce correctif. Le test historique de divergence de plasmide et ses branches métier ne sont pas requalifiés par les seuls tests de binding et d'installation.

Les anciennes évaluations non signées sont désormais refusées pour l'apprentissage. Les fixtures positives fournissent des reçus signés de test ; le service d'apprentissage ne signe jamais une déclaration à leur place. L'attestation d'indépendance du reçu ne constitue pas une preuve statistique. Les anciennes amitiés déclarées ne font pas l'objet d'une migration automatique ni d'une certification rétroactive.

Les preuves de correction, sorties initialement rouges, résultats finaux et empreintes sont conservés hors dépôt dans `genos-relations-fixes-20261125`, sous le répertoire temporaire local. La relance native utilise un répertoire de test distinct sur `D:`. Aucun artefact généré ni base SQLite n'est ajouté au dépôt. Les appels GenOS de recherche et diagnostic n'ont pas rendu de réponse ; aucun checkpoint ou enregistrement MCP de cette correction n'est revendiqué.

## 7. Premier P2 — Parcours guardian/dependent persistant

### Fonctionnement livré

Le parcours **HTTP classique des références typées RPE** dispose maintenant d'une tutelle complète sur son périmètre : installation → demande persistée → consultation par le tuteur → approbation ou refus authentifié → reprise de la même opération → admission SQL → livraison ciblée → lecture et ACK de transport. Le type `dependent` devient un consommateur obligatoire de ce parcours, avec une arête réciproque exacte ; il ne sert plus uniquement de preset de profil.

| Étape | Contrat vérifié |
| --- | --- |
| Installation | Permission HTTP `security:manage`, accès au projet, agents actifs du même scope ; création atomique de la politique et des deux arêtes. Une défaillance de la seconde arête annule la première. |
| Demande | Le grant et le RPE existants passent d'abord. Réponse `202 awaiting_guardian`, sans signal et sans reçu d'exécution final ; contenu, hash, scope, version et empreinte de paire persistés. |
| Consultation | Boîte de demandes actives bornée à 100 et lecture individuelle ; principal du tuteur issu du Bearer authentifié, accès limité au scope. |
| Décision | Seul le principal désigné approuve ou refuse le hash exact. Auteur et date serveur sont enregistrés ; le corps HTTP ne peut pas usurper un signataire avec `principal`, `signerId` ou `validated`. Un refus ne peut pas être remplacé par une approbation. |
| Reprise | Même ID et même contenu ; nouvelle vérification du grant, des deux arêtes, de la politique, de son signataire et de toutes les échéances. Une approbation n'élargit pas les références ni les destinataires autorisés. |
| Admission et interruption | Même transaction SQLite que le reçu RPE, la reconnaissance du destinataire et le signal ciblé. Une erreur d'insertion annule le reçu et l'effet, puis permet la reprise exacte. Deux appels concurrents ne créent qu'un signal. |
| Suspension et révocation | Versions comparées, transitions des deux arêtes et journal de politique atomiques. Suspension/reprise invalident les anciennes approbations ; révocation terminale et expiration bloquent l'effet. La révocation indépendante de chacune des deux arêtes est également refusante. |
| Redémarrage | Trois processus HTTP distincts conservent demandes en attente, approbations, refus et révocation ; les replays d'admissions déjà réalisées ne republient rien. |
| Livraison | Consommateur réel utilisant claim et clôture de livraison, lecture HTTP de l'enveloppe intègre et des références exactes, puis ACK. Le niveau de grounding n'est pas transformé en accusé sémantique par cet ACK. |

Implémentation : [politique et paire](../../backend/src/services/guardianship/policy.js), [demandes et décisions](../../backend/src/services/guardianship/requests.js), [routes authentifiées](../../backend/src/routes/guardianRoutes.js), [admission transactionnelle](../../backend/src/services/relationalPhysiology/executionBoundary.js), [migration](../../backend/src/db/migrations/migrateGuardianships.js). L'[ADR 0806](../adr/0806-tutelle-persistante-et-admission-relationnelle.md) détaille les interfaces et les choix.

### Validation P2

Les quatre fichiers ajoutés fournissent **21 cas** : 16 cas SQLite/lifecycle, deux cas HTTP authentifiés, un scénario de reprise à trois processus et deux cas du noyau de communication. Ils sont intégrés au profil continu `relationalPhysiology`.

| Commande | Résultat | Portée |
| --- | --- | --- |
| `node --test backend/tests/test_guardian_dependent.cjs backend/tests/test_guardian_dependent_http.cjs backend/tests/test_guardian_dependent_restart.cjs backend/tests/relationalPhysiology/guardian-communication.test.cjs` | PASS, 21/21, aucun cas ignoré | Services et migrations réels, auth Bearer, contrôles de tenant et de contrat worker, routes HTTP, livraison réelle et trois processus. |
| `node backend/tests/run_validation_suite.js relationalPhysiology` | PASS, 23 fichiers, 155 cas `node:test`, aucun échec ni cas ignoré | 134 cas précédents et 21 nouveaux ; reprise historique des 29 types toujours incluse. |
| `python scripts/ci/check_code_quality.py` | PASS, 9 423 fichiers, aucune violation | Contrôle de clôture, après les vérifications globales. Les deux violations constatées dans des fichiers hors périmètre lors du premier passage ne figurent plus au passage final. Aucun contournement du gate. |
| `python scripts/ci/check_adr_index.py` | PASS, 983 fichiers, 983 lignes, aucun problème | ADR 0806 indexé ; le checkout contient aussi d'autres travaux préexistants/concurrents. |
| `cargo test --workspace` | PASS, code 0 | Workspace complet, tests d'intégration et documentation. Aucun source Rust modifié par cette livraison. |
| `npm test` | Précontrôle refusé, code 1 | Une autre suite détient le verrou, PID 4408 encore actif ; verrou conservé. La suite npm globale n'est donc pas revalidée par ce résultat. |

Les tests utilisent des bases isolées et `TEMP`/`TMP` sur `D:`. La reprise emploie le mode SQLite supporté `NORMAL` : elle démontre la réouverture après arrêt de processus, sans simuler une perte d'alimentation. Le premier essai sur fichier en mode `FULL` a dépassé la borne de 60 secondes pendant l'initialisation ; ce dépassement n'est pas compté comme preuve de reprise. Les premières sondes ont aussi révélé des erreurs de fixture (outil worker absent de la palette SQL initiale et statut non admis par le CHECK), corrigées sans retirer les contrôles de contrat ou d'authentification.

Les premières tentatives globales se sont interrompues sans code final exploitable ; leurs journaux ne valent pas validation. La relance Rust suivie séparément s'est terminée avec le code 0. Une sonde PowerShell de suivi a levé `System.OutOfMemoryException`, sans interrompre cette relance Cargo. Les consultations de modèles du test historique de stress sémantique expliquent aussi une partie de sa durée ; elles ne qualifient pas la tutelle autonome d'un LLM.

Les journaux, commandes, résultats et empreintes de cette livraison sont conservés hors dépôt dans `D:\Temp\genos-guardian-p2-20261125`. La recherche de défaillances et le diagnostic GenOS connecté n'ont pas répondu dans la borne de douze secondes ; aucune exécution, checkpoint ou mémoire MCP n'est revendiquée.

### État de maturité et suite des P2

`guardian` et `dependent` passent de « contrainte pure / socle » à **parcours métier intégré et qualifié sur les références typées HTTP RPE**. La matrice de la section 2 reste le constat historique avant correction. Les autorisations de base restent obligatoires et les étiquettes seules ne créent ni droit ni veto.

Cette qualification ne couvre pas une tutelle universelle de toutes les écritures, missions et outils, les transports MCP Node/Rust ou la branche HTTP munie d'un token de mission actor. Une seule politique est admise par dépendant dans un scope ; le transfert ou renouvellement après révocation n'a pas encore d'API. La boîte est consultable par polling, sans notification poussée. L'exécution du plan reçu, un verdict sémantique et l'efficacité autonome d'un tuteur LLM ne sont pas démontrés par les tests de transport.

À l'issue de cette première étape, le prochain P2 était **`client`/`supplier` : demande, livraison, acceptation, correction et clôture** ; il est traité en section 8. Restent ensuite revue attestée, collaboration/mentorat évalués et transmission runtime. L'extension de la tutelle aux autres frontières d'exécution doit conserver les baux, plafonds et preuves propres à chacune.

## 8. P2 suivant — Contrats client/supplier et artefacts livrés

### Fonctionnement livré

Le cycle HTTP **demande → accord du fournisseur → livraison → correction éventuelle → acceptation du client → clôture** est raccordé à SQLite, aux relations et aux contrôles d'autorité existants. Deux agents du même scope et deux principaux distincts sont épinglés. Le rôle est tiré des comptes authentifiés ; le corps de requête ne peut pas usurper un client, un fournisseur ou un vérificateur.

| Étape | Fonction réelle et preuve |
| --- | --- |
| Demande | Description, parties, critère d'acceptation, échéance et budget de livraisons sont immuables. Le client requiert `workspace:write`, le bon tenant et le contrôle de son agent. Les arêtes `client` et `supplier` propres au contrat sont créées atomiquement dans l'état `proposed`. |
| Accord ou refus | Le fournisseur désigné peut démarrer la demande, ce qui active les deux arêtes, ou la refuser avec un motif persistant. Une simple demande ne crée pas de relation opérationnelle ni de droit d'exécuter un outil. |
| Livraison | Les octets UTF-8 réels sont stockés en BLOB, avec SHA-256 calculé, média validé, auteur et révision. Une livraison ne vaut pas acceptation ; une empreinte annoncée incorrecte ou un JSON invalide est refusé avant persistance. |
| Consultation | Les parties listent leurs contrats, lisent leurs reçus et téléchargent la révision exacte. Les octets sont revérifiés contre leur hash et le reçu de livraison ; les tiers et autres tenants sont refusés. |
| Correction | Le client désigne la révision et son hash, puis enregistre un motif lisible par le fournisseur. La correction produit une nouvelle révision ; l'ancienne reste immuable et consultable. Le budget de 1–32 livraisons reste obligatoire. |
| Acceptation | Seul le client accepte la révision courante et son hash exact. En mode `sha256`, l'égalité avec l'empreinte attendue est aussi vérifiée. En mode `client_review`, le reçu atteste la décision du client, sans verdict indépendant. |
| Clôture | Réservée au travail accepté ; vérification des octets et de l'acceptation puis retrait des deux seules arêtes du contrat. Les autres relations de la paire restent opérationnelles. Une clôture historique reste possible après l'échéance d'un travail déjà accepté. |
| Refus, révocation et expiration | Refus de demande, annulation motivée et expiration explicite sont terminaux et tracés. La suspension/révocation indépendante d'une arête bloque la nouvelle opération métier. Une échéance franchie après l'insertion SQL de l'artefact mais avant le commit annule aussi livraison et reçu. |
| Concurrence et interruption | Version attendue et hash de tête comparés ; écritures et reçus dans la même transaction. Livraison concurrente dédupliquée, décisions concurrentes départagées, rollback de paire/journal/clôture et reprise exacte testés. |
| Redémarrage | Quatre processus HTTP rechargent la première livraison incorrecte, son motif de correction, la seconde livraison, l'acceptation, la clôture et leurs replays. Deux artefacts et sept événements subsistent exactement ; aucune republication ni livraison supplémentaire. |

Le test HTTP fait réellement calculer et écrire par un processus fournisseur une somme de **41**, puis une correction de **42**. Le client télécharge les deux fichiers ; le premier reste livré mais ne satisfait pas l'empreinte attendue. Seule la bonne révision est acceptée et clôturée. Ce calcul de fixture et l'égalité d'octets vérifient le protocole ; ils ne constituent pas une évaluation sémantique générale ou une campagne autonome SocialWorld.

Sources : [service](../../backend/src/services/relationContracts/service.js), [machine d'états](../../backend/src/services/relationContracts/workflow.js), [artefacts et reçus](../../backend/src/services/relationContracts/store.js), [paire et autorité](../../backend/src/services/relationContracts/relations.js), [routes](../../backend/src/routes/relationContractRoutes.js), [migration](../../backend/src/db/migrations/migrateRelationContracts.js). L'[ADR 0808](../adr/0808-contrats-client-fournisseur-et-livraisons.md) décrit l'API et les invariants.

### Validation P2 client/fournisseur

Les trois fichiers ajoutés couvrent **28 cas** : 24 tests SQLite/lifecycle, trois parcours HTTP authentifiés et un scénario à quatre processus indépendants. Le profil continu `relationalPhysiology` les inclut, en complément des 155 cas précédents.

| Commande | Résultat | Portée |
| --- | --- | --- |
| `node --test backend/tests/test_client_supplier_contract.cjs backend/tests/test_client_supplier_http.cjs backend/tests/test_client_supplier_restart.cjs` | PASS, 28/28, aucun cas ignoré | Migrations, autorité Cedar, authentification Bearer et tenant réels ; processus producteur, récupération des octets, corrections, acceptation, clôture, concurrence, pannes et reprise. |
| `node backend/tests/run_validation_suite.js relationalPhysiology` | PASS, 26 fichiers, 183 cas `node:test`, aucun échec ni cas ignoré | 155 cas précédents et 28 nouveaux ; tutelle et corrections P1 toujours couvertes. |
| Contrôle strict du périmètre avec `check_file` du gate | PASS, 16 fichiers de code, aucune violation | Services, migration, routes, raccordements et tests de cette livraison ; aucun ajout de dette ni contournement du gate. |
| `python scripts/ci/check_code_quality.py` | Premier passage PASS sur 9 446 fichiers ; clôture code 1 sur 9 448 fichiers | Une violation hors périmètre apparue pendant les travaux concurrents : `syncytiumCoordinationService.js`, complexité 11 > 10, ligne 69. Ce fichier n'a pas été modifié dans cette livraison. |
| `python scripts/ci/check_adr_index.py` | PASS, 985 fichiers, 985 lignes, aucun problème | ADR 0808 et index synchronisés. |
| `npm test` | Précontrôle refusé, code 1 | Une autre suite détient le verrou, PID 20108 actif ; verrou conservé. Ce résultat ne revalide pas la suite npm globale. |
| `cargo test --workspace` | Code 1 à l'étape des doctests ; 1 248 cas exécutables réussis, aucun cas échoué dans le journal | `genos-orchestrator` : E0786 puis E0463. La cause indiquée est l'échec de mapping d'une dépendance `serde`, avec mémoire de pagination insuffisante, erreur OS 1455. Aucun source Rust modifié. |
| `cargo test --workspace --doc` | PASS après relance, code 0 | Les doctests du workspace sont revalidés séparément ; le premier résultat global reste enregistré avec son code 1. |

Une sonde a reproduit une fenêtre d'expiration entre l'écriture du reçu et le commit : une des deux sondes temporelles échouait avant le dernier contrôle d'échéance. La correction revérifie l'horloge après persistance du reçu, dans la même transaction ; les deux sondes passent désormais, avec annulation de la livraison et du reçu lorsqu'il est trop tard. Le log rouge est conservé avec les résultats finaux.

Les preuves sont conservées hors dépôt dans `D:\Temp\genos-client-supplier-p2-20261125`. Les tests utilisent des bases isolées ; les quatre processus de reprise utilisent le mode SQLite supporté `NORMAL` et conservent leurs journaux. Ils prouvent des réouvertures après arrêt de processus, sans prétendre simuler une perte d'alimentation. Les appels de recherche et diagnostic MCP GenOS n'ont pas répondu en douze secondes et l'état de hook du chat n'est pas disponible ; aucun checkpoint ou enregistrement MCP n'est revendiqué.

### Maturité et priorités restantes

`client` et `supplier` disposent désormais d'un **parcours contractuel HTTP intégré et qualifié pour des artefacts UTF-8 bornés**. La matrice de la section 2 demeure le constat avant correction. Les profils et leur plancher d'accusé RPE restent distincts de cette acceptation contractuelle ; aucun signal, accusé sémantique ou reçu de vérificateur n'est créé par ce protocole.

La taille maximale est de 65 536 octets par livraison, avec médias `text/plain` ou `application/json`. Les termes et parties restent figés ; une renégociation crée un autre contrat. L'échéance bloque immédiatement le travail non accepté ; la transition terminale d'expiration est explicitement demandée, sans ordonnanceur ajouté. La consultation est disponible par polling. Le service n'exécute pas de commande fournie par l'appelant ; les outils et exécuteurs conservent leurs contrats, baux et gates habituels. Paiements, livraisons externes, garantie sémantique générale et autonomie LLM restent hors de cette qualification.

Le P2 suivant annoncé était la revue attestée `verifier`/`reviewer`/`adversary`/`rival`, traitée en section 9. Restent collaboration/mentorat évalués, engagements de partenariat et transmission runtime.

## 9. P2 revue attestée — livraison du 2026-12-03

### Fonctionnement livré

Le parcours HTTP réunit maintenant **demande → source vérifiable → accusé authentifié → verdict natif attesté → réponse → reproduction ou correction → nouvel accusé et verdict → clôture**. Les quatre types utilisent la même machine persistante avec des actions critiques distinctes. Le domaine livré est le contrat existant `euclidean_modulo_v1`, soit 264 couples d'entiers sur un langage d'expressions arithmétiques borné. Le verdict soutient ou réfute cet énoncé formel ; la description libre d'une demande n'acquiert pas de preuve générale par proximité.

| Étape | Contrat vérifié |
| --- | --- |
| Demande et autorité | Deux principaux distincts, agents actifs du même scope, Bearer, permissions et contrôle de projet ; principal lié à son agent, Cedar/fences existants consultés. Création atomique de la demande, des octets et de sa relation critique → producteur `proposed`. |
| Sources | Octets UTF-8 conservés et SHA-256 recalculé ; origine attribuable à l'import authentifié, ou relecture d'une vraie livraison `client`/`supplier` avec fournisseur, scope, révision et reçu. La source est consultable après correction et clôture. Un hash sans octets ou une origine contractuelle inaccessible est refusé. |
| Accusé | Seul le critique désigné reçoit la révision et le hash exacts. L'arête est activée ; `verdict` reste nul, aucun oracle, verdict ou signal de livraison créé. Une nouvelle révision exige un nouvel accusé. |
| `verifier`, `reviewer` | `attest` calcule le contrat via deux processus Node réels, stratégies `code_remainder` et `code_quotient`. Le serveur produit `supported`, `refuted` ou `inconclusive`, avec motif du critique, couverture et observations d'exécution. |
| `adversary` | `challenge` ne réfute que si les deux calculs retrouvent le même témoin concret. Une expression conforme mène à `inconclusive`, sans contre-exemple inventé. |
| `rival` | `compare` épingle aussi une source concurrente différente et vérifie les deux sources, quatre processus au total. La comparaison et ses observations entrent dans la preuve signée ; aucune sélection de gagnant ou promotion implicite. |
| Attestation | Reçu HMAC serveur `relational_review`, liant parties, relation, opération, scope, source, origine, révision, domaine, observations et verdict. Clé requise d'au moins 32 octets ; substitutions et dérive du manifeste d'implémentation refusées. PID, code de sortie, digest d'entrée et couverture sont contrôlés avant soutien. |
| Suivi | Le producteur répond `acknowledge`, `will_correct` ou `dispute` au hash exact du verdict. Une correction ajoute une source immuable et remet le parcours en attente de réception ; les anciennes preuves subsistent. Une contestation ne devient acquiescement sur la même révision qu'après reproduction réelle du témoin. |
| Contre-exemple | Recette exportable : octets et origine, domaine, vérificateur, preuve HMAC et témoin. L'API et la CLI séparée relancent les deux calculs et exigent les mêmes entrée, résultat attendu et résultat observé. Le rejeu HTTP ajoute une attestation liée au verdict original ; la CLI fonctionne sans base et ne crée aucun droit. |
| Clôture | Réponse d'acquiescement obligatoire et, pour une source réfutée, reproduction préalable. Résolution explicite `supported_acknowledged`, `refuted_acknowledged` ou `inconclusive_acknowledged` ; retrait de la seule arête propre à cette revue. |
| Atomicité et refus | Version et tête comparées, opérations dédupliquées, journal chaîné, sources/verdicts/événements non modifiables par SQL ordinaire. Les erreurs d'insertion annulent source, relation, preuve et journal préparés. Expiration vérifiée jusque juste avant commit ; révocation, rôle, tenant et budget bloquent le nouveau travail. |
| Reprise | Quatre serveurs HTTP successifs retrouvent une réfutation signée, sa reproduction, la correction et sa preuve positive, puis la clôture. Rejouer les anciennes opérations rend leurs preuves originales ; deux verdicts, dix événements et six lancements natifs engagés restent exactement. |

Le scénario négatif utilise réellement `a % b`, qui retourne un reste négatif pour certains couples ; le scénario corrigé utilise `((a % b) + b) % b`. Les processus calculent eux-mêmes les résultats et le témoin. Le test HTTP exporte ce témoin, lance la CLI dans un autre processus, puis suit la correction et le nouveau verdict jusqu'à la clôture. Les bases isolées utilisent les migrations et le même chemin d'authentification et de tenant que les routes de production.

Implémentation : [routes](../../backend/src/routes/relationReviewRoutes.js), [service](../../backend/src/services/relationReviews/service.js), [cycle et suivi](../../backend/src/services/relationReviews/workflow.js), [sources](../../backend/src/services/relationReviews/sources.js), [preuves et reproduction natives](../../backend/src/services/relationReviews/native.js), [journal](../../backend/src/services/relationReviews/store.js), [migration 158](../../backend/src/db/migrations/migrateRelationReviews.js) et [CLI](../../backend/bin/genos-review-reproduce.cjs). L'[ADR 0809](../adr/0809-revue-relationnelle-attestee-et-contre-exemples.md) décrit API, choix et limites.

### Validation P2 revue attestée

Les trois nouveaux fichiers fournissent **30 cas** : 23 cas de cycle/intégrité, six cas HTTP avec CLI et un cas de reprise à quatre processus. Ils sont inscrits au profil `relationalPhysiology`, avec les 183 cas précédents. Les résultats exécutés de clôture sont consignés ci-dessous.

| Commande | Résultat | Portée |
| --- | --- | --- |
| `node --test backend/tests/test_attested_relation_review.cjs backend/tests/test_attested_relation_review_http.cjs backend/tests/test_attested_relation_review_restart.cjs` | PASS, 30/30, aucun échec ni cas ignoré | Quatre rôles, source contractuelle, suivi, preuve et recette altérées, retrait d'autorité, concurrence, rollback, clé absente, budgets, échéance et reprise. |
| `node backend/tests/run_validation_suite.js relationalPhysiology` | PASS, 29 fichiers, 213 cas `node:test`, aucun échec ni cas ignoré | Tutelle, client/fournisseur, registre des 29 types et revue attestée ; 183 cas précédents et 30 nouveaux. |
| `node --test` sur les sept fichiers de régression listés ci-dessous | PASS, 7/7 fichiers, aucun échec ni cas ignoré | Registre et manifeste communs, isolement, coûts de panne, filiation, quorum et promotion. |
| Contrôle strict du périmètre avec `check_file` du gate | PASS, 20 fichiers de code, aucune violation | Services, migration, route, CLI, raccordements et tests ; aucun ajout de dette ni contournement du gate. |
| `python scripts/ci/check_adr_index.py` | PASS, 986 fichiers, 986 lignes, aucun problème | ADR 0809 et index synchronisés. |
| `python scripts/ci/check_code_quality.py` | PASS de clôture, 9 465 fichiers, aucune violation | Le premier passage avait lu la signature à quatre paramètres du helper avant sa correction ; le passage final complet et le contrôle strict des 20 fichiers passent. |
| `npm test` | ÉCHEC, code 1, dans `test_ateam_public_native_closure.cjs:49` | Un worker de topologie termine avec le code 2. La relance isolée avec archive reproduit l'échec ; les reçus persistés indiquent `Model token reservation exceeds the remaining shared budget`, puis refus de promotion indépendante. Ce parcours n'a pas été modifié dans ce P2 ; la suite globale npm n'est pas déclarée verte. |
| `cargo test --workspace` | PASS, code 0 ; 1 249 cas réussis, aucun échec ni cas ignoré ; doctests inclus | Workspace complet exécuté jusqu'à son terme. Sources Rust non modifiées par cette livraison ; les changements préexistants du checkout sont conservés. |

Les sept régressions exécutées sont `test_aeis_verifier_lineage.js`, `test_aeis_process_isolation.js`, `test_aeis_cross_provider_verification.js`, `test_native_oracle_completion.js`, `test_native_oracle_failure_costs.js`, `test_promotion_verifier_nonces.js` et `test_oracle_scientific_validity.js`, sous `backend/tests/`. Les oracles et leurs coûts de panne sont réellement exécutés ; les journaux distinguent leurs fixtures de modèle et leurs processus natifs.

Les essais intermédiaires ont conduit à séparer par copie la liaison exportée de la preuve en mémoire, à corriger un réemploi d'identifiant d'opération dans une fixture et à ramener un helper à deux paramètres. Le contrôle strict du périmètre et les 30 cas ont ensuite été réexécutés avec succès. Les journaux intermédiaires sont conservés avec les résultats finaux.

Les preuves locales sont conservées hors dépôt dans `D:\Temp\genos-relational-review-p2-20261203`, avec les journaux des essais intermédiaires et finaux, les vingt sources de code figées et leur manifeste `source-snapshot.json`. Le manifeste `attestor-deployment.json` fige les 271 sources du vérificateur et sa version Node ; son digest correspond au reçu signé du scénario final de reprise. `validation-final.json` récapitule les codes de sortie et comptes observés, y compris l'échec npm et son diagnostic A-Team archivé.

Les données de test et clés synthétiques ne sont pas des preuves de mission en production. La recherche de mémoires d'échec et le diagnostic MCP GenOS n'ont pas répondu dans leur fenêtre de douze secondes ; le fichier d'état du hook de cette session manque. Aucun checkpoint ou enregistrement MCP n'est présenté comme exécuté ; les preuves de validation sont locales.

### Maturité et priorités restantes

Les quatre types disposent d'un **parcours HTTP de revue attestée et de reproduction qualifié pour le contrat fini enregistré**. Les deux stratégies natives partagent un harnais ; les reçus restent `independent: false` et les objets métier `promotionAllowed: false`. Ni l'accusé, ni la réponse, ni la clôture, ni l'import d'une source contractuelle ne valent indépendance, vérité universelle, confiance apprise ou promotion AEIS.

Les limites sont explicites : langage restreint, 264 cas, source de 4 096 octets au maximum et parser existant limité à 1 000 caractères/180 tokens, 1–8 révisions, 2–64 lancements natifs dans les opérations commitées avec 24 par défaut. Les listes sont paginées par cent et le journal vérifié à 128 événements. L'implémentation retient une transaction d'écriture pendant le calcul borné. Un arrêt ou une panne SQL avant commit peut relancer le calcul pur au réessai ; seuls les résultats engagés sont dédupliqués. Ce compteur n'est pas une comptabilité durable des coûts des tentatives annulées. L'expiration terminale est demandée explicitement, sans nouvel ordonnanceur.

La CLI vérifie une preuve HMAC : elle requiert le trousseau autorisé et le même digest d'implémentation/Node ; une clé publique universelle de vérification n'est pas ajoutée. Une évolution du contrat ou du déploiement ne requalifie pas automatiquement les preuves historiques. Revue générale de code ou de texte, récupération d'URL, exécution de commande libre, indépendance de modèles et mission autonome LLM restent à qualifier séparément. La matrice historique de la section 2 reste inchangée.

Le prochain P2 porte sur les parcours de **collaboration et mentorat évalués**, puis les engagements de partenariat et la transmission runtime. L'extension de la revue à d'autres domaines nécessite un contrat d'oracle explicite, des sources admissibles et ses propres tests.
