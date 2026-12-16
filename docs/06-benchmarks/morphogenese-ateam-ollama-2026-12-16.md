# Le remplacement adaptatif améliore-t-il les réponses d’une A-Team ?

**Pilote du 16 décembre 2026 · GenOS V3 · Révision `2830e8c57374c6d01a318459813000fdf4c92801`**

Sur les douze problèmes testés, **aucune paire ne montre de gain d’exactitude**
après activation du remplacement automatique. Avec un format de réponse imposé,
les 24 remplacements aboutissent. L’équipe fixe donne 10 réponses exactes et
l’équipe adaptative 9. Cette dernière consomme 12,9 % de jetons supplémentaires.

Une seule paire départage les équipes. Ce résultat ne permet de conclure ni à
une dégradation générale ni à l’équivalence des deux politiques.

## Résultats

Chaque colonne couvre 24 missions. Les deux protocoles réutilisent les mêmes
tâches et les mêmes modèles. Le complément répond aux erreurs de format
observées dans le premier protocole. Il est exploratoire.

| Mesure | JSON libre, fixe | JSON libre, adaptatif | JSON contraint, fixe | JSON contraint, adaptatif |
|---|---:|---:|---:|---:|
| Réponses exactes | 1 | 1 | 10 | 9 |
| Missions acceptées par GenOS | 8 | 7 | 24 | 24 |
| Remplacements appliqués | 0 | 11 | 0 | 24 |
| Remplaçants ayant terminé avec preuve | 0 | 7 | 0 | 24 |
| Appels aux modèles | 35 | 35 | 48 | 48 |
| Jetons en entrée | 20 629 | 22 728 | 27 036 | 31 172 |
| Jetons en entrée et sortie | 26 455 | 28 662 | 32 280 | 36 443 |
| Durée médiane par mission en secondes | 2,894 | 2,890 | 3,319 | 3,959 |
| Durée cumulée en secondes | 94,252 | 101,528 | 93,964 | 108,806 |

Le critère principal exige une mission acceptée, deux agents terminés, le
contrôle final satisfait et une solution exacte selon le
[vérificateur indépendant](../../benchmarks/topology-morphogenesis/holdout-oracles/regime-change-oracles.cjs).
Les refus, troncatures et interruptions de génération comptent comme des échecs.
Le contrôle de structure seul ne démontre jamais l’exactitude de la réponse.

### Pourquoi le premier protocole discrimine peu

Le modèle doit proposer une solution JSON et reçoit aussi les instructions de
compte rendu du worker. Dans les deux conditions, Llama inclut ce compte rendu
dans ses douze premières réponses. Huit omettent le champ de solution demandé.
Les quatre autres ont des champs excédentaires, pénalisés par le contrôleur du
banc. Les douze tentatives s’arrêtent avant le second agent.

Qwen fournit l’unique réponse exacte de chaque condition sur `rc-dag-04`.
Parmi les sept paires où les deux missions aboutissent, le remplacement ne
change l’objet JSON final qu’une fois et ne corrige pas l’erreur. Les 1 330
jetons supplémentaires de ces sept paires sont tous des jetons d’entrée.

### Complément avec grammaire JSON imposée

Ollama contraint les types, les identifiants visibles dans la consigne et les
dimensions publiques des tableaux. Il ne reçoit aucune réponse de référence.
Les deux conditions ont chacune neuf succès communs et quatorze échecs communs.

| Sous-ensemble | Paires | Réponses exactes fixes | Réponses exactes adaptatives |
|---|---:|---:|---:|
| Qwen 3.5 9B | 12 | 5 | 4 |
| Llama 3.1 8B | 12 | 5 | 5 |
| Ordonnancement | 8 | 6 | 6 |
| Répartition sous plafond | 8 | 2 | 2 |
| Triplets | 8 | 2 | 1 |

Sur `rc-enum-05`, Qwen propose le même brouillon dans les deux conditions.
Le second agent fixe élimine le triplet `[2, 8, 8]`. Le remplaçant le conserve
malgré la contrainte d’ordre strict. C’est le seul écart de réussite.
Le test de signe bilatéral exact, regroupé par problème, donne p = 1 avec
un seul problème sans égalité. Les brouillons sont identiques dans 20 paires
sur 24. Exiger en plus l’ordre interne strict des triplets lors de la
contre-vérification ne change aucun total de réussite.

Sur `rc-cap-03`, le premier agent Qwen respecte le plafond de 13 avec des
groupes de charges 13, 12 et 9. Les deux seconds agents proposent ensuite
un groupe de charge 16. Un contrôle des contraintes avant de remplacer
un candidat déjà valide serait pertinent à tester sur de nouvelles tâches.

La consommation augmente de 4 163 jetons, dont 4 136 en entrée.
Le surcoût provient donc presque entièrement du contexte supplémentaire.
L’écart médian au sein des paires est de 189 jetons et 550,5 ms.

## Protocole et portée

- 96 missions dans des bases SQLite isolées, avec autorité Rust et identités
  de test éphémères. Les appels Ollama sont réels. Aucun résultat n’alimente
  le corpus opérationnel.
- Deux `bounded_worker` se succèdent dans une A-Team. Le premier propose une
  solution et un contrôle. Le second examine le dossier transmis. Le témoin
  omet la politique adaptative. L’autre bras active le mode automatique v2
  avec `budgetPressureRatio=0.1` et `requireTransition=false`. Ce seuil
  expérimental bas facilite l’observation des remplacements.
- Le déclencheur s’appuie sur la consommation mesurée du premier agent.
  Le remplaçant conserve le rôle et le modèle et reçoit les observations
  du moteur. Une transition exige le reçu contrôlé dans la base, la décision
  Rust `APPLY` et la finalisation du protocole. Le second agent peut encore échouer.
- Quatre cas par famille du [jeu de changement de régime](../../benchmarks/topology-morphogenesis/regime-change-task-set.json),
  sélectionnés par empreinte avec la graine 104729. Les contraintes des deux
  phases sont visibles dès le départ. Les deux modèles reçoivent les mêmes
  douze cas. L’ordre des bras alterne et s’inverse entre modèles.
- Node 24.18.0, Ollama 0.40.22, RTX A4500, température zéro, graine 104729,
  contexte de 4 096 et sortie limitée à 512 jetons. Qwen fonctionne sans
  réflexion explicite. Le contrat qualité prévoit 4 200 jetons par agent,
  une seule génération et une revue locale déterministe du format.
- Les durées incluent la formation de l’équipe, l’inférence et le protocole.
  Elles excluent la création et la suppression des bases, les préchauffages
  et la relecture. Le complément a repris à la paire 11 après interruption,
  après contrôle des empreintes. La pause et le travail non enregistré sont
  exclus. Les vingt premières exécutions enregistrées ont été conservées.
- Les jetons proviennent des compteurs Ollama. Aucune estimation de coût
  électrique ou de facturation. Une mission refusée tôt peut coûter moins.
  Ce pilote ne mesure ni la barrière parallèle, ni les changements de topologie,
  ni l’apprentissage entre missions.

## Reproduction et contrôle

Installer les prérequis du dépôt et démarrer Ollama sur la boucle locale avec
`qwen3.5:9b` et `llama3.1:8b`. Depuis la racine du dépôt, utiliser deux
dossiers de sortie neufs. Le [lanceur](../../benchmarks/topology-morphogenesis/ateam-ollama/campaign.cjs)
regroupe les deux scripts de campagne originaux. Chaque invocation programme
48 missions, soit au plus 96 générations et deux préchauffages.

```powershell
$bench = 'benchmarks/topology-morphogenesis/ateam-ollama'
$sortie = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $sortie | Out-Null
node "$bench/campaign.cjs" json "$sortie/libre"
node "$bench/campaign.cjs" structured "$sortie/structure"
node "$bench/audit.cjs" "$sortie/libre"
node "$bench/audit.cjs" "$sortie/structure"
```

La [relecture hors ligne](../../benchmarks/topology-morphogenesis/ateam-ollama/audit.cjs)
vérifie l’ordre des bras, les empreintes des traces, les compteurs d’usage,
les liens de remplacement et le verdict externe. Pour l’archive originale
décompressée, lui passer la racine de l’archive puis son sous-dossier
`structure`. La vérification cryptographique en base a eu lieu pendant
l’exécution. Les clés privées éphémères ne sont pas conservées.

Les traces brutes et les sorties générées restent hors du dépôt. Les empreintes
SHA-256 ci-dessous permettent d’identifier la campagne d’origine. Une nouvelle
exécution peut produire d’autres textes, durées et identifiants de reçus.

| Élément | SHA-256 |
|---|---|
| Modèle Qwen | `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90` |
| Modèle Llama | `46e0c10c039e019119339687c3c1757cc81b9da49709a3b3924863ba87ca666e` |
| Plan principal | `8efb42407fe88f9d663461b173d550a820b1ed92cca9dfd680e225931821b536` |
| Plan complémentaire | `ae0a7a748a1e744c68776814abd8ab96a2f279f40754590087c724f3d9d26d62` |
| Archive locale `campagne-genos.zip` | `179ef9c71930e9aa7292340a9fd4f158e48a94df17c82e36526a9513b71db5d3` |
