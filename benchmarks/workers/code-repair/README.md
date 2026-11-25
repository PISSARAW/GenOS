# Code : une tentative ou une seule réparation

Le [protocole](protocol.json) est commité avant les appels réels : trois graines,
deux modes, six missions natives persistées. Le modèle est Qwen2.5-Coder 7B,
avec digest fixé, et la graine parvient effectivement au fournisseur.

| Paramètre | Une tentative | Une réparation maximale |
| --- | --- | --- |
| Budget total parent | 16 000 tokens | 16 000 tokens |
| Allocation effective worker | 9 600 tokens | 9 600 tokens |
| Appels modèle maximum | 1 | 2 |
| Sortie par appel | 1 024 tokens | 1 024 tokens |
| Contexte | 8 192 tokens | 8 192 tokens |
| Commande et écriture | `npm test`, `src/answer.gexpr` | Identiques |

La réparation est la boucle de production existante : elle reçoit le candidat
précédent et les véritables stdout/stderr du test public. Le changement corrige
sa détection des missions de code autorisées par l'environnement, déjà reconnues
par le générateur. `testRepairOnly: true`, dans les limites d'inférence scellées,
interdit la reprise sur les erreurs de schéma, d'environnement ou de fournisseur
et ferme le dispatch d'autres workers de récupération après les tentatives locales.
Cette option borne cette expérience ; les politiques existantes sans cette option
ne changent pas de plafond. Aucun appel supplémentaire n'est forcé après réussite.

La même fixture du modulo comporte 264 tests immuables. Son assertion expose
maintenant la valeur réelle et la valeur attendue, sans changer les entrées ou
la condition de succès. Aucune règle de réparation spécifique au modulo n'est
ajoutée. Les deux oracles natifs et le [juge externe codé](../paired/judge.cjs)
restent nécessaires ; le juge externe n'est jamais donné au modèle comme feedback.

Le lancement exporte les **sources commitées**, sans les modifications concurrentes
du workspace, copie et hache le CLI, et partage les dépendances installées par
liens. Ce n'est pas un conteneur hermétique. Les identités et chemins natifs peuvent
varier : les requêtes et premiers candidats sont conservés, sans affirmer que
les prompts sont identiques octet pour octet. Le résultat reste exploratoire,
sur trois graines d'une seule tâche.

```sh
cargo build -p genos-cli
node benchmarks/workers/code-repair/run.cjs D:/nouveau-repertoire-court
node benchmarks/workers/code-repair/pack.cjs D:/campagne-terminee /annexe/evidence.json.gz
node benchmarks/workers/paired/verify.cjs /annexe/evidence.json.gz
```

Le lanceur utilise actuellement le CLI Windows `target/debug/genos.exe`.
Le **rejeu portable**, lui, ne nécessite ni ce CLI, ni GPU, modèle ou Lean :
il vérifie les graines, plafonds, coûts cumulés, diagnostics réinjectés,
contenus appliqués et jugements des traces publiées. Les octets UTF-8 du fichier
final sont conservés avec son hash. Les bases, secrets, snapshot intégral et
binaire ne sont pas redistribués. Le scellement ne constitue pas une attestation
indépendante de l'hôte ou du fournisseur. `--integrity-only` omet les oracles et
produit un statut distinct.
