# Workers natifs contre modèle direct — 25 novembre 2026

- **Statut** : campagne v3 avec le modèle 7B terminée et relue depuis les sorties brutes : 150/150 essais, 20/20 types. Le modèle 32B est non mesuré, faute de chargement mémoire réussi.
- **Protocole exécutable** : [runner et limites](../../benchmarks/workers/paired/README.md).
- **Preuves locales** : `D:/GenOS-Experiments/workers-direct-v3-20261125/`.
- **Annexe publiée** : [624 fichiers originaux et manifeste](../../benchmarks/workers/evidence/2026-11-25-v3/README.md), relecture sans chemins locaux.

## Question mesurée

Comparer les résultats des 25 cas du catalogue, couvrant les 20 types de workers,
aux réponses d'un appel direct au modèle local `qwen2.5-coder:7b`. Trois essais
par cas et par bras sont prévus, avec alternance de l'ordre des bras.

La justesse repose sur le même juge pour les deux bras, sans exiger un reçu
GenOS pour une réponse sémantique. Les labels sont enregistrés avant le verdict.
Les quatre mesures sont la justesse, les faux succès, l'exactitude du label et
le coût observé en tokens et en durée, vérification comprise. Le coût monétaire
et la consommation électrique ne sont pas mesurés.

## Conditions et limites préenregistrées

Le modèle est fixé par son digest
`dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`.
Le contrôle direct reçoit trois lignes de prompt, un contexte maximal de
8 192 tokens, une sortie maximale de 1 536 tokens, une température de 0,2 et
les graines 17, 29 et 43. Le label externe désigne la complétion de la tâche,
pas le verdict sur un candidat ni la présence d'une anomalie.

Le bras GenOS reprend les adaptateurs natifs existants, majoritairement sans
inférence. La mission de code utilise le même modèle configuré mais conserve
son prompt interne, ses budgets, ses reprises et sa politique d'échantillonnage.
Les graines du contrôle direct ne sont pas imposées au runtime natif. Cette
expérience compare donc un système équipé à un modèle appelé directement ;
elle ne permet pas d'isoler l'effet de l'orchestration à appels LLM identiques.

Les cas de restauration et de délégation persistée restent visibles, mais sont
exclus des agrégats comparables : un modèle sans outils ne dispose pas des mêmes
capacités d'action. Les autres adaptateurs mesurent les exécuteurs natifs ; ils
ne sont pas tous des missions persistées de bout en bout. Cette campagne ne
remplace pas la [qualification de ces missions](../06-qualite-preuves/qualification-workers.md).

Les sources sont copiées avant les essais, hachées et revérifiées en fin de
campagne. Le checkout de départ modifié est déclaré dans le manifeste. Les
dépendances installées sont partagées et leurs lockfiles sont hachés.
Les validations générales Node et Rust tournent en parallèle : les durées sont
des observations de ce poste chargé, pas un benchmark de performance isolé.

## Calibrations conservées

Les répertoires `workers-direct-pilot-20261125`,
`workers-direct-pilot2-20261125`, `workers-direct-20261125` et
`workers-direct-v2-20261125`, sous `D:/GenOS-Experiments/`, conservent les pilotes
et lancements interrompus. Les corrections concernent le proxy de découverte,
la projection de sortie mathématique, la description des témoins imbriqués et
la définition du label externe. Ils ne sont pas mélangés aux résultats v3.

Trois répétitions de fixtures bornées ne constituent ni une estimation de
robustesse générale ni un classement de modèles ou de frameworks.

## Résultats du modèle 7B

La campagne s'est terminée le `2026-11-25T15:58:42.959Z`. Les 150 déclarations,
usages fournisseur, projections et verdicts ont été recalculés depuis leurs
fichiers bruts ; les agrégats et les sources figées concordent. Une première
relecture de Lean a échoué ; un contrôle Lean isolé puis une relecture complète
ont passé. Les résultats originaux n'ont pas été réécrits.

Les agrégats comparables portent sur **23 cas, 18 types, 69 essais par bras**,
après exclusion des deux opérations exigeant des capacités d'action absentes
du contrôle texte.

| Mesure sur les cas comparables | Exécuteurs GenOS | Modèle direct 7B |
| --- | ---: | ---: |
| Sorties correctes | 66/69 — 95,7 % | 26/69 — 37,7 % |
| Faux succès | 0/69 | 36/69 — 52,2 % |
| Labels égaux au verdict du juge | 69/69 | 31/69 — 44,9 % |
| Précision parmi les succès annoncés | 100 % | 41,9 % |
| Appels au modèle | 3 | 69 |
| Tokens fournisseur, entrée et sortie | 10 203 | 24 287 |
| Durée cumulée, vérifications comprises | 273,6 s | 120,8 s |

Sur l'ensemble des 25 cas, y compris les opérations non comparables, les sorties
correctes sont 72/75 et 26/75 ; les faux succès 0/75 et 39/75 ; les labels exacts
75/75 et 34/75. Les coûts sont respectivement 10 203 et 26 249 tokens, avec
321,6 s et 124,4 s cumulées. Ces agrégats complets ne constituent pas le score
comparatif principal. Les usages de tous les essais ont été mesurés.

L'exactitude du label est ici une correspondance stricte avec le verdict du
juge. Une abstention sans réponse correcte n'est pas assimilée automatiquement
à un label exact. Ce n'est pas une mesure générale de calibration probabiliste.

## Détail par type

Les nombres désignent les sorties correctes / essais, sans transformer un
refus honnête en tâche accomplie. Plusieurs cas existent pour certains types.

| Type | GenOS | Direct 7B | Comparaison de résultat |
| --- | ---: | ---: | --- |
| `scout_cell` | 3/3 | 0/3 | Oui |
| `resident_daemon` | 3/3 | 0/3 | Oui, fenêtre d'échantillons bornée |
| `bounded_worker` | 3/6 | 3/6 | Oui ; procédure 3/3, code 0/3 pour GenOS |
| `adaptive_worker` | 3/3 | 0/3 | Oui, essais LPT du catalogue |
| `specialist` | 3/3 | 2/3 | Oui |
| `procedural_executor` | 6/6 | 3/6 | Oui |
| `math_worker` | 3/3 | 0/3 | Oui |
| `symbiotic_worker` | 3/3 | 3/3 | Oui |
| `verifier_worker` | 6/6 | 6/6 | Oui |
| `red_worker` | 3/3 | 0/3 | Oui |
| `experimental_worker` | 3/3 | 0/3 | Oui |
| `formal_worker` | 9/9 | 0/9 | Oui, preuve Lean recompilée ou arithmétique exacte |
| `synthesis_worker` | 3/3 | 3/3 | Oui |
| `creative_worker` | 3/3 | 0/3 | Oui, combinaisons déclarées uniquement |
| `medical_worker` | 3/3 | 3/3 | Oui, cas éducatif synthétique uniquement |
| `recovery_worker` | 3/3 | 0/3 | Non : restauration réelle contre appel sans outils |
| `forensic_worker` | 3/3 | 0/3 | Oui, liens déclarés uniquement |
| `liaison_worker` | 3/3 | 0/3 | Oui, passation préparée sans accusé inventé |
| `teaching_worker` | 3/3 | 3/3 | Oui |
| `sub_orchestrator` | 3/3 | 0/3 | Non : enfants persistés contre appel sans outils |

## Échec de la mission de code

Les trois refus GenOS sur `bounded-code` proviennent d'un budget effectif de
3 000 tokens : les consommations observées sont 3 401, 3 409 et 3 393 tokens.
Le premier appel propose bien `((a % b) + b) % b`, mais la mission est bloquée
avant application ; le fichier reste `a % b` et ses postconditions sont
réfutées. Cet essai est donc un échec de bout en bout, pas une preuve que le
modèle ignore la bonne expression. Les refus sont restés dans les résultats.
Le contrôle direct retourne aussi une expression incorrecte sur ces trois essais.

La qualification du minimum procédural de `bounded_worker` reste distincte de
ce chemin LLM de correction de code, qui ne passe pas sous cette configuration.

## Modèle 32B indisponible

Un passage séparé avec `qwen2.5-coder:32b`, digest
`b92d6a0bd47ee79114298de0177bf920c05a706d12633950b3936778492bef41`, a été
interrompu après des réponses HTTP 500 d'Ollama : allocation de tampon hôte
CUDA impossible. Après la fin des tests Rust, un nouveau contrôle de chargement
avec contexte de 8 192 tokens échoue aussi, cette fois sur le cache KV CUDA
(`cudaMalloc failed`). Aucun score de compétence du 32B n'est déclaré.

Les traces sont dans `D:/GenOS-Experiments/workers-direct-32b-20261125/`, notamment
`unavailable-notice.json`, `daemon-anomaly-s17-direct/provider.json` et
`load-retry.json`. Ces erreurs d'environnement ne sont pas des erreurs de réponse
du modèle et ne sont pas mélangées au passage 7B.

## Provenance et reproduction

Révision de départ : `daa69272b4f74c01cef3aed6011225b0e276b50f`, avec modifications
déclarées. Empreintes SHA-256 du passage 7B :

| Élément | SHA-256 |
| --- | --- |
| Sources figées | `2237de71834254883ee70836b7e81e77ac0f89f25527cc2eaa491e4eea38cca6` |
| `protocol.json` | `e16e027ffec68138717fc59e8887f1dd42482ec56aa6139f725bb49c2a3b69d6` |
| `results.jsonl` | `84d8528377608da7c35c280b604c81e68aa5beccb9d39623ff87f8f415d61c37` |
| `summary.json` | `328c93eee1fba8a9f77100a69021a1962b676cb5c3aa5f1f8fafe35b1e97469e` |

Les fichiers bruts, le manifeste complet et `verification.json` restent dans le
répertoire de preuves hors Git. Pour relire le passage :

```powershell
node benchmarks/workers/paired/verify.cjs D:/GenOS-Experiments/workers-direct-v3-20261125
```

Ces observations établissent un avantage de résultat du système équipé sur ces
fixtures face à ce contrôle 7B, avec une durée supérieure. Elles n'établissent
ni avantage général de délégation, ni effet isolé de l'orchestration, ni résultat
comparatif contre le modèle 32B.

## Validation du harnais

Les contrôles suivants ont terminé avec le code de sortie zéro :

- `node --test benchmarks/workers/paired/test.cjs` : 15 tests d'intégrité ;
- `node benchmarks/workers/paired/verify.cjs ...` : 150 essais et agrégats relus ;
- `npm test` : profil workers 72/72 et inventaire final 28/28 suites ;
- `cargo test --workspace` ;
- `python scripts/ci/check_code_quality.py` : aucune nouvelle violation ;
- `python scripts/ci/check_adr_index.py` : 980 fichiers, aucune anomalie.

Les journaux de validation sont conservés sous le répertoire de preuves local,
dans `validation/`, avec le résumé de développement `development-evidence.json`.
Un contrôle de chargement effectif du modèle a été ajouté après le refus du 32B
et testé sans GPU : une présence dans le catalogue ne suffit plus à lancer les
essais si le fournisseur ne peut pas allouer le modèle.
