# Recherche externe et endurance des daemons — 2026-11-25

- **Statut** : qualification bornée ; aucune promotion STABLE accordée.
- **Portée** : recherche documentaire externe sous bail, territoires GenOS et GenOSWork, reprise et refus.
- **Base de travail** : commit `4893755d7`, avec modifications de travail et corrections workers concurrentes.
- **Contrat** : [ADR 0804](../adr/0804-recherche-externe-bornee-et-endurance-daemon.md).

## Corrections et parcours

Le correctif d'adaptation bornée présent dans le checkout passe
`test_worker_adaptation.cjs` et une mission native `adaptive_worker` avec
acceptation par ses oracles. Les changements workers en cours ont été conservés.
Le résultat global est enregistré séparément ci-dessous.

La conformité native intégrée à la suite globale a ensuite terminé **20 missions
sur 20**. Pour `adaptive_worker`, le reçu `c2-a9c9b4c5a0c4` constate `completed`,
un artefact validé et l'acceptation des deux stratégies indépendantes
`adaptive_trial_map` et `adaptive_trial_replay`. Leurs postconditions sont
`verified`, avec décision acceptée au moment de la clôture ; le refus historique
`adaptive_trials_recomputed` n'est pas contourné, son calcul est désormais satisfait.

Une observation `knowledge-gap` crée maintenant une proposition persistée. Le
plan de contrôle autorise les URL, le littéral falsifiable, la durée et les
réservations réseau. Deux processus distincts collectent et relisent les sources,
comparent leurs empreintes puis publient les observations dans une transaction.
Les sources et empreintes apparaissent aussi dans le brief.

Les tests couvrent l'absence d'autorisation, les URL privées, les budgets,
l'expiration avant départ et avant publication, le HEAD périmé, les claims
concurrents, les résultats contradictoires, la reprise au checkpoint et le refus
de redispatch d'une opération dont le résultat est inconnu. Le parcours HTTP
vérifie l'authentification et le refus de l'écriture pour un lecteur.

L'observateur Git filtre désormais les changements de worktree et les deltas de
commits selon le `scopePath` enregistré. Les lectures Git désactivent les verrous
optionnels. Le runner utilise le pilote SQLite canonique du backend. Ses hosts
bornés possèdent un délai d'arrêt et terminent si leur superviseur disparaît.

L'autofix historique reste désactivé : les réparations passent par
`RepairEpisode`, worker isolé et preuves contrôlées, déjà qualifiés par la suite.

## Essai externe réel

Commande : `node backend/tests/qualify_daemon_external_research.cjs`.

Littéral vérifié : `AbortController`.

| Source publique | Taille lue par processus | SHA-256 observé |
| --- | --- | --- |
| [Documentation Node.js](https://nodejs.org/api/globals.html) | 147 805 octets | `cbca723cb6a6219da4259611551cde7bc594bee93a9b110a4464a34a3b240b3a` |
| [Source officielle de la documentation](https://raw.githubusercontent.com/nodejs/node/main/doc/api/globals.md) | 53 475 octets | `c23c90fbd6ba1bf27a40fef4149cdb28fef03ad9c87532cc9e6f3a85a7dc311a` |

Résultat : `SOURCED`, quatre requêtes HTTPS, 402 560 octets au total, processus
de collecte et de vérification distincts, empreintes concordantes, code de sortie 0.
Le finding dérivé reste `HYPOTHESIZED`, ses preuves `observational` et
`mayPromote: false`.

Les deux sources sont officielles et appartiennent au même projet éditorial.
Deux hôtes ne constituent pas ici deux confirmations éditoriales indépendantes.
Cet essai vérifie la collecte externe et la présence du littéral, sans conclusion
générale sur la vérité de propositions ou une recherche sémantique autonome.

## Campagne réelle de trente minutes

Périmètres autorisés en lecture seule :

| Projet | Territoire observé | HEAD initial constaté |
| --- | --- | --- |
| GenOS | `/backend/src/services/daemon/` | `4893755d7` |
| GenOSWork | `/app/` | `f56b37458c94755cf98b8b0231afd8c76443611c` |

La campagne emploie deux hosts réels, une base SQLite partagée dédiée et des
échantillons toutes les dix secondes. Le premier host a subi un arrêt brutal
planifié, puis a été relancé après l'expiration réelle de son bail d'identité.
La reprise saine et fraîche a été observée ; aucun bail n'a été modifié pour
accélérer le test.

Résultat : **QUALIFIED_BOUNDED**, code de sortie 0. Durée mesurée :
**1 800 003 ms** ; départ `2026-11-25T14:58:16.374Z`, clôture
`2026-11-25T15:28:16.410Z`. Les deux hosts ont été arrêtés à la fin.

| Projet | Observations | Contrôles hors démarrage et arrêt planifié | État final |
| --- | --- | --- | --- |
| GenOS | 181 | 156/156 sains et frais | sain, frais, DORMANT |
| GenOSWork | 181 | 175/175 sains et frais | sain, frais, DORMANT |

Total : **362 observations**, aucune erreur de host et aucun échantillon en
échec hors des fenêtres explicites de démarrage et d'arrêt planifié. L'arrêt
brutal a eu lieu à `15:13:17.502Z`, la relance à `15:15:27.641Z`, soit environ
130 secondes d'attente réelle. La reprise est constatée saine et fraîche.
Les 13 observations du host arrêté pendant cette attente sont conservées
comme `plannedDown`, sans être présentées comme de la disponibilité.

Les écritures du runner concernent uniquement ses preuves locales ignorées par
Git. Le checkout a évolué pendant la campagne : il s'agit d'une observation de
territoires de travail, pas d'une certification d'une release figée. Le runner
a été durci pendant le travail ; sa version finale est aussi exécutée par le
smoke test de processus, qui reste explicitement `SMOKE_ONLY`.

## Vérifications

- `npm run test:daemon` : **57/57**, code 0 ; recherche, routes HTTP, territoire borné et campagne inclus.
- Contrôles ciblés après le durcissement final du pilote et de l'expiration : code 0.
- `cargo test --workspace` : code 0, tests unitaires, intégration et documentation terminés.
- Qualité complète finale : **9 343 fichiers**, aucune nouvelle violation, code 0.
- Index des ADR : **980 fichiers, 980 lignes, aucun problème**, code 0.
- `npm test` : **code 0**, chaîne racine complète terminée, dont **20/20 missions natives workers**, **57/57 suites daemon**, **8 suites Garage** et **28/28 suites de composition d'inventaire**. Le refus historique du worker adaptatif est levé avec ses deux oracles conservés.

À la clôture, le HEAD est `daa69272b4f74c01cef3aed6011225b0e276b50f` ;
les changements daemon de cette intervention sont encore dans le checkout.
Les empreintes SHA-256 des 19 fichiers de code concernés sont conservées dans
l'expérience GenOS, avec les références aux journaux locaux. Elles sont restées
identiques pendant les vérifications finales.

Le premier lancement global a respecté le verrou d'une autre suite. Un lancement
suivant a identifié l'import direct de SQLite dans le runner ; il a été remplacé
par `db/sqliteDriver` et `test_sqlite_driver.js` passe. Ces échecs intermédiaires
ne sont pas comptés comme des réussites.

Les journaux et la base de campagne restent sous `.genos-agent-worlds/`, ignorés
par Git. Aucun artefact généré n'est ajouté comme annexe figée et aucune exception
de `.gitignore` n'est étendue.
