# Workers natifs contre appel direct

**Le juge est codé et ne fait appel à aucun LLM.** [judge.cjs](judge.cjs)
dispatch les contrôles ; [reference.cjs](reference.cjs) recalcule les résultats.
Les cas créatifs comparent des combinaisons classées, les cas forensiques des
arêtes déclarées et leurs références, les passations leurs items et références,
et l'enseignement un témoin de sous-ensemble et le contrôle des indices apprenants.
Ce sont des critères déterministes de fixtures, pas une évaluation de qualité
créative, causale ou pédagogique générale. Les six preuves Lean sont recompilées
et auditées ; trois autres essais formels contrôlent l'arithmétique exacte.

## Relire les preuves publiées

Depuis n'importe quel chemin de checkout, sans Ollama ni GPU :

```sh
node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/2026-11-25-v3/evidence.json.gz --integrity-only
node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/2026-11-25-v3/evidence.json.gz --lean=/chemin/vers/lean
```

La première commande contrôle l'intégrité des 624 fichiers, les déclarations,
usages et agrégats ; elle annonce `trace_integrity_verified` et ne prétend pas
recompiler les preuves. La seconde rejoue tous les juges, exige Lean 4.34.0
(`lean` dans le PATH ou `GENOS_LEAN_EXECUTABLE` conviennent également) et annonce
`trace_and_oracles_verified`. Les chemins C:/ et D:/ présents dans les traces
sont des métadonnées historiques : ils ne sont pas ouverts. Le paquet ancre le
manifeste des sources historiques et les sources des juges sont contrôlées ;
la copie intégrale de l'ancien checkout n'est pas redistribuée ni réattestée.
Une relecture des traces ne constitue pas une attestation distante d'exécution.

L'[annexe](../evidence/2026-11-25-v3/README.md) et le
[rapport](../../../docs/06-benchmarks/workers-natifs-modele-direct-2026-11-25.md)
décrivent les empreintes et les limites. Refaire les inférences est une nouvelle
campagne et exige le modèle local et les dépendances documentées ci-dessous.

Ce runner exécute les **25 cas du catalogue courant, couvrant 20 types**,
avec trois répétitions et un ordre des bras alterné. Le modèle direct local
est `qwen2.5-coder:7b` par défaut, fixé par son digest. Le modèle déjà installé
`qwen2.5-coder:32b` est aussi sélectionnable avec un digest fixé.
Aucune dépendance ni aucun modèle n'est téléchargé.

```powershell
node benchmarks/workers/paired/run.cjs D:/GenOS-Experiments/workers-direct-NOUVEAU --pilot
node benchmarks/workers/paired/run.cjs D:/GenOS-Experiments/workers-direct-CAMPAGNE
node benchmarks/workers/paired/run.cjs D:/GenOS-Experiments/workers-direct-32b-CAMPAGNE --model=qwen2.5-coder:32b
```

Chaque destination doit être nouvelle, hors dépôt. Le runner copie les sources
suivies et son propre code, conserve leurs SHA-256 et vérifie cette copie à la
fin. Les dépendances installées sont partagées ; leurs lockfiles sont inclus
dans l'empreinte. Les éventuelles modifications de départ restent déclarées.
Le protocole, les trois lignes du prompt public et les graines sont enregistrés
avant le premier essai. Une erreur de préparation ne devient pas une réussite.
Le runner vérifie aussi le chargement effectif du modèle avant les essais :
sa présence dans `/api/tags` ne suffit pas. Une erreur de mémoire interrompt
la préparation et conserve `preflight.json`, sans produire de scores de cas.
Ce chargement commun reste séparé du coût par bras. Le contrôle a été ajouté
après l'échec de chargement du 32B ; le passage historique 7B précédait ce garde.
Les pilotes et versions de calibration sont conservés séparément. Le protocole
v3 précise la structure complète des témoins imbriqués et définit explicitement
le label externe comme une déclaration de complétion de la tâche.

## Portée exacte

Le bras GenOS reprend les adaptateurs natifs existants. La plupart exécutent
une méthode déterministe sans modèle ; seuls `bounded-code` et
`subgraph-delegation` exécutent des missions persistées. `bounded-code` utilise
le même modèle configuré que le bras direct, mais son runtime construit son
prompt, ses plafonds et ses reprises. **Ce n'est donc pas une ablation à appels
LLM, prompts internes et budgets identiques.** Le protocole JSON l'indique.
Le modèle direct reçoit le même problème structuré dans un prompt de trois
lignes et doit annoncer son label avant l'évaluation. Aucun appel factice au
modèle n'est ajouté aux méthodes natives pour simuler une égalité des bras.

Le juge commun compare les résultats sans exiger une preuve au format GenOS.
Il accepte notamment tout témoin de sous-ensemble valide et toute expression
équivalente du modulo euclidien dans le langage borné. Les certificats Lean
des deux bras sont recompilés et leurs axiomes contrôlés. Les traces de preuve
GenOS sont vérifiées séparément, sans relabeliser les sorties avec l'oracle.

Les opérations `recovery-state` et `subgraph-delegation` sont aussi exécutées,
mais restent hors des agrégats comparables : un appel texte sans outils ne peut
restaurer un fichier ni créer des enfants persistés. Une assertion textuelle
de ces actions ne vaut pas leur exécution. Cette différence de capacités ne
prouve pas une supériorité de raisonnement.

## Métriques et preuves

- Justesse : sorties correctes / essais, erreurs incluses ; disponibilité du
  juge également affichée.
- Faux succès : label `success` avec sortie réfutée / essais. La précision
  parmi les succès annoncés est rapportée séparément.
- Exactitude du label : label annoncé égal au verdict du juge / essais.
  Un label sans verdict disponible n'est pas compté comme exact.
- Coût : appels et tokens effectivement observés, durée comprenant le juge
  et la vérification de preuve. USD et électricité restent inconnus.

Les labels de l'adaptateur `executed`, `failed` et `unavailable` sont mappés vers
`success`, `failure` et `unresolved` avant le jugement. Ils représentent la
déclaration du bras, pas une preuve de validité. Les requêtes, réponses brutes,
usages fournisseur, sorties natives et erreurs sont conservés par essai.
Les appels de découverte des modèles ne sont pas comptés comme inférences.
Un usage manquant reste inconnu ; il ne devient pas zéro.

Les résultats de campagne restent hors Git. `summary.json` contient tous les
types, les agrégats complets et ceux des cas comparables. Trois répétitions de
fixtures simples ne fondent ni classement général ni garantie de production.

Vérification sans GPU :

```powershell
node --test benchmarks/workers/paired/test.cjs
node benchmarks/workers/paired/audit.cjs
```
