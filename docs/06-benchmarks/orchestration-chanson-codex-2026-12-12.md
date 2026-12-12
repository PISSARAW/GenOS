# Chanson avec et sans GenOS — essai du 12 décembre 2026

- **Type** : preuve d'exécution / retour d'expérience exploratoire.
- **Statut** : orchestration locale exécutée, clôture acceptée ; aucune supériorité artistique démontrée.
- **Portée** : CLI Node GenOS, trois workers Codex, DAG séquentiel et comparaison descriptive avec un agent seul.
- **Dernière revue** : 2026-12-12.

## Question et mission

L'utilisateur demandait deux bras pour écrire une chanson originale en français :
un avec GenOS et un sans GenOS. Le chanteur raconte une femme connue dans sa ville.
Elle désirait être mère et découvre un fils de trois ans, qu'elle croit caché.
La révélation progressive est une perte de souvenirs de quatre années, comprenant
la grossesse et les trois premières années de l'enfant. Sa silhouette inchangée
s'explique par les kilos de grossesse perdus. Ni diagnostic précis ni guérison
miraculeuse ne sont demandés. Le récit reste celui du témoin.

Cet essai établit l'exécution d'une orchestration avec dépendances. Il ne constitue
pas une expérience causale appariée sur la qualité des chansons.

## Protocole réellement exécuté

Le bras sans GenOS est un sous-agent Codex seul, sans outil ni délégation selon
la trace de session. Son texte, **Les quatre années**, est conservé dans l'annexe.
Ce bras n'a pas de reçus runtime équivalents à ceux du bras GenOS.

Le bras GenOS utilise `backend/bin/genos-orchestrate.cjs`, action `dispatch_team`,
`executor: codex`, avec une base isolée. Les outils MCP ont servi à la mémoire ;
la réussite d'une mission lancée par transport MCP n'est pas revendiquée.

```mermaid
flowchart LR
    E[Écriture] --> D[Dramaturgie]
    E --> R[Révision finale]
    D --> R
```

Les rôles sont `literary_author`, `dramaturg`, puis `literary_author`, dans les
domaines `ecriture`, `dramaturgie`, `revision_finale`. Chaque worker livre une
chanson complète, documente ses choix et limites et évalue les dossiers reçus.
Le coordinateur n'a pas réécrit le candidat final. Le témoin n'est pas fourni aux
workers GenOS. Les transmissions sont médiées par le runtime.

Le contrat natif explicite `text_constraints` exige 400 à 650 unités de texte
selon son comptage et les occurrences déclarées : couplet, refrain, pont,
trois ans, quatre années, grossesse, mémoire, kilos, mère, caché et ville,
avec les alternatives littérales enregistrées dans la requête. Le prompt vise
450 à 550 mots. Ce contrôle ne juge pas la cohérence du récit ni l'esthétique.

Le budget parent est de 180 000 tokens, 540 000 ms et 800 événements, en mode
`experimental_tokens_duration`. Le coût USD reste inconnu. Les écritures source
sont interdites aux workers. Le hook Codex de politique est resté actif et a été
approuvé après accord explicite de l'utilisateur, sans désactivation des gates.

## Identité et chronologie de la relance acceptée

| Élément | Valeur |
| --- | --- |
| Mission | `chanson-genos-corrige-20261212-09` |
| Orchestrateur | `mcp_orchestrator_372fc867-6750-46b3-809c-2aa2fcf0066e` |
| TeamRun | `ateam_38d80a890203fd0482a40f3542ee2dcb` |
| WorkGraph | `workgraph_6786a09c8d4dafdfdb7f6ba75679ac4b` |
| Durée du processus parent | 356 341 ms, soit environ 5 min 56 s |
| Fin du processus parent | 2026-12-12 à 07:47:30, Europe/Paris |
| Sortie réelle | `exit_code: 0` |

Les horaires suivants proviennent des événements runtime, convertis d'UTC en
heure de Paris. Les numéros désignent les lignes `telemetry_events.id` de la base
source : démarrage, complétion, puis sortie observée par le superviseur.

| Étape | Worker | Début | Sortie observée | Événements |
| --- | --- | --- | --- | --- |
| Écriture | `worker_94d8545d650216202b76b50c6713f848` | 07:41:47 | 07:43:40 | 10, 67, 77 |
| Dramaturgie | `worker_02a87ba5ac1764190a0f98d371ecc711` | 07:43:48 | 07:45:30 | 88, 154, 164 |
| Révision finale | `worker_f8e417a9801939ba0587600c9dc997b5` | 07:45:39 | 07:47:29 | 175, 265, 272 |

Les trois runs sont distincts : `strategy_run_1797057704099_53e50c45`,
`strategy_run_1797057826223_68a8673d`, `strategy_run_1797057936984_c9407345`.
Chaque étape suivante démarre après la sortie observée de son prédécesseur.

## Preuves de transmission et de clôture

Le graphe persistant enregistre trois transmissions `ACCEPTED` : écriture vers
dramaturgie, écriture vers révision finale, dramaturgie vers révision finale.
Pour chacune, l'annexe conserve l'identifiant complet, le producteur, le destinataire,
la version et l'empreinte. Le texte transmis est identique au candidat du producteur.
Le rapport du destinataire évalue ce même identifiant, cette version et cette
empreinte avec `passed: true`. Cela relie les contributions au-delà d'une simple
liste de noms d'agents ou d'une déclaration finale de succès.

| Dossier transmis | Empreinte du dossier, distincte du hash du texte seul |
| --- | --- |
| Écriture, envoyé aux deux consommateurs | `5deccd5d969c8225d49365139e4320efdaf4bccd18ef98b8fe20ad77c930f89d` |
| Dramaturgie, envoyé au réviseur final | `7f4660f19b084f5988801b4da74bf1c2b06ab1dcf1555ff9735a20888afae1d4` |

Les trois reçus biologiques indiquent `completed: true`, `verified: true` et un
budget satisfait. Chaque contrôle natif `text_constraints` est accepté avec deux
processus de vérification, soit six au total. Le TeamRun est `COMPLETED`, l'intégration
est acceptée et le verdict collectif est `succeeded`. Les contrôles `requiredWorkers`,
`invariants`, `independentOracle` et `evidence` sont vrais. L'observateur d'intégration
du runtime n'est pas un jury artistique externe.

## Livrables et lecture descriptive

L'annexe contient les trois candidats GenOS et le texte du témoin. Le dernier
candidat est **La place à côté**, 539 unités séparées par espaces, titres inclus.
Les étapes précédentes en comptent 536 puis 531 selon cette même mesure descriptive.
L'empreinte SHA-256 du candidat final UTF-8, sans ajout de saut de ligne terminal,
est `93c86859a1038e4d09450c23fdb876750154edf6b520f5525d72af5e21453d4c`.

La dramaturgie situe explicitement le soupçon dans la perception de la femme et
maintient sa maternité au présent. La dernière révision précise le repère des
vêtements et les gestes du pont et de la fin. Les textes et les rapports permettent
de constater ces reprises. À la lecture du coordinateur, le refrain du témoin
exprime plus directement le paradoxe, tandis que le texte GenOS développe les
objets récurrents : veste, feuille, chaise et ticket de prénoms. Cette lecture
n'est ni une mesure indépendante ni une note objective.

## Refus conservés et corrections de protocole

Les huit relances échouées précèdent la neuvième ; elles ne sont pas retirées de
l'historique pour présenter le succès final comme une réussite au premier essai.
Les codes de sortie des neuf relances sont figés dans l'annexe.

| Relance | Sortie | Cause observée et correction suivante |
| --- | --- | --- |
| 01 | 1 | Scope collectif absent ; liaison avant formation canonique. |
| 02 | 1 | Budget expérimental traité comme monétaire ; validation du régime explicite. |
| 03 | 1 | Hook non approuvé ; revue et accord utilisateur, puis confiance enregistrée. |
| 04 | 1 | Affectations indexées par domaine au lieu du rôle ; rejet des clés inconnues. |
| 05 | 1 | Rapport brut mêlé aux métadonnées de transport ; normalisation de l'enveloppe. |
| 06 | 1 | Provenance différente entre observation et clôture ; enrichissement cohérent. |
| 07 | 2 | Tests non exécutés déclarés indéterminés dans `tests` ; clarification du contrat. |
| 08 | 2 | Trois workers vérifiés, mais critère collectif non attesté sur le comptage. |
| 09 | 0 | Livraison/documentation locales séparées des contrôles natifs obligatoires. |

Pour la relance 07, un test déclaré échoué ou indéterminé reste bloquant. Les
vérifications futures doivent figurer dans les incertitudes ; aucun résultat
antérieur n'a été changé en succès. Pour la relance 08, le dramaturge n'avait pas
compté les mots lui-même et laissait `localPassed: false`, malgré le contrôle natif
effectué ensuite. La relance 09 distingue donc le critère local de livraison et
documentation du contrôle quantifié effectué par le runtime. Le brief, les rôles,
les dépendances, le budget et les affectations natives restent identiques entre
08 et 09 ; cette comparaison est également figée dans l'annexe.

Les corrections runtime comprennent aussi l'attente de la file d'événements avant
la mise à jour terminale et la non-addition des observations cumulatives de tokens.
Elles ont été testées dans l'arbre de travail, qui comportait d'autres modifications.
**Le commit de ce rapport est documentaire : il ne contient pas ces corrections
runtime.** L'annexe conserve 24 empreintes de sources concernées ; elle ne constitue
pas un snapshot exhaustif permettant de reconstruire les binaires exécutés.

## Vérification et limites de reproduction

L'[annexe figée](../../benchmarks/orchestration-chanson/evidence/2026-12-12/README.md)
contient la requête, le TeamRun, le WorkGraph, les trois reçus, neuf événements
runtime projetés, les textes et les résultats de vérification observés.
Le [manifeste](../../benchmarks/orchestration-chanson/evidence/2026-12-12/evidence.json.gz.manifest.json)
donne les empreintes des octets compressés et décompressés et les omissions.
Les bases SQLite, leurs clés et les profils d'authentification ne sont pas versionnés.

Depuis la racine du dépôt, sans modèle ni serveur :

```bash
python benchmarks/orchestration-chanson/verifier-preuves.py
```

Cette relecture contrôle les hashes de l'annexe, les trois runs, l'ordre temporel,
les textes transmis, les évaluations des destinataires et la clôture. Elle ne
réexécute pas les modèles ou les oracles et ne revérifie pas les signatures/HMAC
avec les secrets locaux. L'empreinte et le manifeste versionnés rendent le paquet
traçable dans Git ; ils ne sont pas une attestation indépendante de l'hôte.
La base source a aussi été interrogée directement en lecture seule pendant la
session, avant cet export. Le paquet conserve une projection, pas son intégralité.

Lors des corrections, six tests ciblés et le contrôle complet de qualité ont
réussi. `npm test` a échoué sur la qualification Trinity (`partial` au lieu de
`complete`, ligne 210 de `test_gqwf_trinity_mission_qualification.js`).
`cargo test --workspace` a échoué sur
`same_initial_state_and_seed_reproduce_identical_lineage_after_cli_restarts`.
Ces résultats sont conservés sans déclarer le dépôt globalement vert.

L'essai comporte un seul témoin et plusieurs tentatives GenOS, sans appariement
établi des modèles, budgets et consommations. La durée publiée ne couvre que la
relance 09. Aucun gain causal de qualité, coût ou vitesse n'est démontré. Aucune
interprétation chantée n'a été exécutée. Le succès observé porte sur cette chaîne
locale GenOS/Codex et sa clôture, avec les contraintes textuelles déclarées.
