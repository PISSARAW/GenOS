# Morphogenèse avec Codex — générique de Boku o kaeru Katsu tame ni

- **Date de l'essai** : 12 décembre 2026.
- **Statut** : qualification locale d'un remplacement de membre A-Team en attente.
- **Portée du commit** : compte rendu et annexes figées ; aucun changement runtime.
- **Mission** : analyser les paroles d'une chanson, proposer des identités de
  personnages puis un plan de générique pour chacune des dix-sept lignes.

## Résultat observé

Deux workers ont produit le livrable avec Codex : un auteur, puis un dramaturge.
Le moteur a remplacé le dramaturge initial avant son démarrage. Le remplaçant a
ensuite réellement exécuté sa tâche. Le TeamRun a terminé `COMPLETED`, le cycle
public de mission `completed`, et le CLI avec le code de sortie `0`.

| Identifiant | Valeur |
| --- | --- |
| Mission | `mission_5591ef3a-772f-47f8-97e6-bdbb31caba3e` |
| TeamRun | `ateam_7a377674c2919d7d1d0e997768bce6ab` |
| Transition | `tx-ec789ba4` |
| Auteur exécuté | `worker_706b3247f5234873b6213a33b7be584a` |
| Dramaturge initial, jamais exécuté | `worker_49f22e35007351df8e0775d5e1c156d5` |
| Dramaturge remplaçant, exécuté | `worker_f761fd1546a846f76e45175f83b43303` |
| Commit AgentGit | `agent-git-commit-1797058329904-18f50453` |
| Snapshot durable | `mts-462fbf63-da7e-4b6f-a4bd-3092b03e7b5c` |

La [preuve exportée du runtime](receipts/morphogenese-codex-boku-2026-12-12/morphogenesis-proof.json)
contient le plan, son reçu, la décision du coordinateur et les événements MORPH.
La [qualification de la livraison](receipts/morphogenese-codex-boku-2026-12-12/qualification.json)
conserve les identités, les résultats des contrôles et l'empreinte du fichier livré.

## Protocole déclaré avant exécution

L'organisation était une A-Team `pipeline`, avec deux `creative_worker` et une
dépendance auteur → dramaturge. L'exécuteur était `codex` ; auteur et lecteur GQEL
utilisaient la route `codex://default`. Le nom exact du modèle servi par le CLI
n'est pas attesté par cette annexe. Aucun repli vers un autre fournisseur n'était
admis par le profil d'inférence.

La politique était explicitement expérimentale :

```json
{
  "morphogenesis": true,
  "adaptiveMorphogenesis": {
    "version": 2,
    "mode": "automatic",
    "requireTransition": true,
    "budgetPressureRatio": 0.1
  }
}
```

`requireTransition` refusait une clôture sans transition vérifiée. Le seuil de
10 % a été choisi pour qualifier le mécanisme ; il ne constitue pas une
recommandation d'exploitation. Avec deux membres, une seule dépendance était
éligible. Aucun identifiant de remplaçant n'était imposé dans la politique.

Le budget collectif déclaré était de 450 000 jetons et 600 000 ms, en mode
`experimental_tokens_duration`, avec `costUsd: null`. Le contrat GQEL bornait
chaque session à 160 000 jetons. L'autorité Ed25519 était créée pour le processus
de cette mission ; seule sa [clé publique](receipts/morphogenese-codex-boku-2026-12-12/authority-public.json)
est conservée dans les annexes. Aucune clé privée ou base SQLite n'est versionnée.

## Déclencheur réel et application

Le reçu de qualité de l'auteur était
`gqel-e22a111ca581dfc1fc3312eea77235510daabdf01c9d38dffe3952b89897b60c`.
L'observation scellée porte `GQEL_BUDGET_PRESSURE` :

| Mesure | Valeur |
| --- | --- |
| Jetons mesurés | 89 231 |
| Plafond GQEL | 160 000 |
| Rapport observé | 0,55769375, soit 55,77 % |
| Seuil déclaré | 0,1, soit 10 % |
| Défauts artistiques déclencheurs | Aucun : `defects: []` |

Le moteur a sélectionné le membre en attente à partir de cette observation.
Le rôle logique `dramaturg` a été conservé ; le worker propriétaire du travail
a changé. Le plan conserve des empreintes distinctes de roster et de graphe
avant et après application, ainsi que les passations invalidées.

La décision Rust est `APPLY`, avec gouvernance autorisée. Le snapshot chargé
depuis la base est `committed`. Le reçu contient aussi une vue de snapshot
`prepared`, prise avant le commit : cette vue embarquée ne remplace pas le
contrôle de l'état durable effectué par le vérificateur.

Le coordinateur conserve une décision `COMMIT` et la séquence :

```text
QUIESCE → CHECKPOINT → PREPARE → READY → COMMIT → FINALIZE
```

Les identifiants `tx-ec789ba4` et
`sha256:98cc4cd5c919f503db5b9fd0229c6d75fcb2785214159ed1a21d42f8f4fed928`
désignent respectivement la transition applicative et celle du protocole.
Le reçu les relie explicitement.

## Chronologie conservée

| Événement | UTC | Europe/Paris |
| --- | --- | --- |
| Transition commise | 06:52:09.982 | 07:52:09.982 |
| Démarrage du remplaçant | 06:52:16.025 | 07:52:16.025 |
| Fin du remplaçant | 06:54:40.911 | 07:54:40.911 |

Le dramaturge initial ne possède aucun run. Le nouveau possède le run terminé
`strategy_run_1797058334976_7cadb10c`. Son démarrage suit le commit de la transition.
Il s'agit donc d'un remplacement appliqué à l'équipe, avec exécution du nouveau
membre, et non de la seule présence d'une option dans une requête.

## Qualité, preuve native et livraison

Les deux productions ont passé GQEL. Les reçus natifs des workers sont vérifiés,
avec domaine `text_constraints` : entre 400 et 4 500 mots, et présence littérale
des lignes anglaises déclarées avant formation. La revue GQEL et le contrôle
des dix-sept lignes du tableau complètent cette preuve bornée.

Le fichier `GENERIQUE.md` contient dix-sept correspondances phrase/image dans
l'ordre. Son SHA-256 est
`5e6de64c2b1e68f22d8c6a936c167a35d94cb66509e09117b4531e1c8ea7f35c`.
Le livrable créatif et les paroles restent dans le dossier local ; le présent
commit conserve leurs résultats de contrôle, pas leur contenu.

La consommation collective observée est de 184 674 jetons, avec zéro session
incertaine. Le coût USD reste inconnu. Les contrôles natifs n'attestent ni les
identités de personnages devinées, ni la qualité artistique du générique.

## Refus et corrections précédant le run retenu

Les essais de mise au point ont été conservés localement et ne sont pas comptés
comme réussites de la mission retenue. Ils ont notamment rencontré :

- un workspace sans portée tenant enregistrée ;
- un nom de modèle non accessible au CLI et une consommation restée incertaine ;
- une incohérence de modules en cache pendant les modifications du runtime ;
- des critères de clôture libres ne correspondant pas aux identifiants GQEL ;
- une validation structurelle `worker_artifact`, insuffisante pour la clôture publique ;
- un consommateur interprétant l'indicateur d'acceptation encore en attente comme
  un rejet du dossier, puis refusant la passation.

La requête finale utilise des identifiants de critères concordants et un contrat
textuel scellé. Le message de passation explique l'état en attente ; le consommateur
reste responsable de son verdict. Aucun drapeau d'acceptation n'est forcé.

## Vérification et provenance

Le contrôle local a appelé le vérificateur natif
`backend/src/services/aTeam/adaptation/liveMorphogenesisReceipt.js` : reçu et MAC,
portée de mission, snapshot durable, commit AgentGit, projection appliquée et
preuves `COMMIT`/`FINALIZE` du coordinateur. Le résultat était `passed: true` et
le processus de vérification a terminé avec le code `0`.

L'archive conserve cinq exports inchangés et leur
[manifeste SHA-256](receipts/morphogenese-codex-boku-2026-12-12/manifest.json).
Le [manifeste des sources exécutées](receipts/morphogenese-codex-boku-2026-12-12/source-manifest.json)
identifie onze fichiers du runtime. L'essai a utilisé un arbre local modifié :
la révision Git exacte et le diff intégral au lancement n'ont pas été figés.
Ce commit documentaire ne rend donc pas, à lui seul, le parcours exécutable
depuis un checkout propre. Les modifications runtime restent hors de son périmètre.

Les exports permettent d'inspecter les liens et la chronologie. Rejouer la
vérification complète des MAC, des snapshots et du journal requiert la base
et les clés locales non versionnées. Les empreintes de l'archive permettent
de détecter une altération des copies ; elles ne sont pas une attestation tierce.
Une règle `.gitattributes` limitée à cette annexe désactive la conversion des
fins de ligne, afin de préserver les octets et les empreintes après checkout.

Depuis la racine du dépôt, contrôler les copies figées :

```powershell
@'
import hashlib, json, pathlib
p = pathlib.Path('docs/06-qualite-preuves/receipts/morphogenese-codex-boku-2026-12-12')
m = json.loads((p / 'manifest.json').read_text(encoding='utf-8'))
for item in m['files']:
    data = (p / item['path']).read_bytes()
    assert len(data) == item['bytes']
    assert hashlib.sha256(data).hexdigest() == item['sha256']
print('5 exports intacts')
'@ | python -
```

Sur l'installation locale d'origine, la commande de relecture est :

```powershell
node D:/GenOS-runs/boku-codex-morph-20261212-1797058156918/verify-morphogenesis.cjs
```

Cette relecture contrôle une transition passée ; elle ne lance pas une nouvelle
mission et ne renouvelle aucune autorité expirée.

## Validation logicielle observée pendant le développement

| Contrôle | Résultat conservé |
| --- | --- |
| 30 fichiers de tests GQEL et 2 de passation | 32 codes de sortie `0` dans les [résultats ciblés](receipts/morphogenese-codex-boku-2026-12-12/targeted-tests.json) |
| Gate de qualité du code | 9 436 fichiers, zéro violation nouvelle, code `0` |
| `cargo test --workspace` | Code `0` |
| `npm test` | Code `1` : GQWF/Trinity, `partial` au lieu de `complete` |
| Suite qualité complète | Code `1` : assertion sur le plafond ordinaire de workers |

Les réponses des tests du driver sont des fixtures déterministes annoncées comme
telles ; la mission documentée emploie le vrai CLI Codex. Ces validations ne
rendent pas les suites globales vertes. Les sorties exhaustives restent locales ;
les annexes figent le bilan disponible au moment de la qualification.

Lors de la préparation du présent commit documentaire, le gate complet a de
nouveau terminé avec le code `0` (9 437 fichiers, aucune violation nouvelle).
Le contrôle des annexes et de leurs liens a également réussi. La relance de
`cargo test --workspace` a terminé avec le code `101` sur
`same_initial_state_and_seed_reproduce_identical_lineage_after_cli_restarts`
dans `biological_ecology_reproduction_campaign`. Ce nouvel échec est distinct
du passage réussi antérieur conservé dans la qualification ; aucun fichier Rust
n'est inclus dans ce commit. La relance de `npm test` a terminé avec le code `1` :
`test_gqwf_trinity_mission_qualification.js:210` reçoit encore `partial` au lieu
de `complete`. Les journaux de ces relances restent sous
`D:/GenOS-runs/boku-codex-morph-20261212-1797058156918/documentation-commit/`.

## Limites de conclusion

La preuve concerne un remplacement d'un membre encore en attente dans une seule
petite A-Team. Elle ne démontre ni préemption d'un acteur actif, ni réorganisation
arbitraire, ni généralité sur toutes les topologies. Le seuil de qualification
était explicite et une transition était exigée. Aucun bras sans morphogenèse
n'a été exécuté ; aucun gain artistique causal ou gain d'efficacité n'est mesuré.
Les lecteurs Codex du même groupe ne fournissent pas une indépendance entre
familles de modèles. Le verdict artistique et la reconnaissance des personnages
restent à l'utilisateur.
