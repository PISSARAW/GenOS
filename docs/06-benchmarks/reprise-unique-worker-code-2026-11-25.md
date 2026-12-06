# Une reprise guidée par les tests du worker de code — 25 novembre 2026

**Statut : six missions réelles terminées, sources/modèle revérifiés et rejeu portable conforme ; validation npm générale en cours de relance après incidents de ressources.**

La relance précédente avec budget et bail corrigés réussissait 1/3 missions
natives, contre 0/3 appels directs. Les deux échecs proposaient `a % b`, échouaient
au test public pour `a=-16, b=3` (obtenu -1, attendu 2) et ne faisaient qu'un
appel modèle. Ce résultat historique ne sert pas de contrôle à la nouvelle campagne.

## Correctif et contrôles

Le générateur reconnaissait les missions de code activées par l'environnement,
alors que la boucle de réparation ne reconnaissait que l'indicateur explicite.
Le correctif étend la reconnaissance de la réparation aux missions déjà admises
par le générateur. Les permissions d'écriture, commandes et promotions restent
contrôlées par les barrières existantes.

La politique scellée `inferenceLimits.testRepairOnly` réserve les reprises aux
échecs effectifs des tests publics. Les tentatives totales sont plafonnées à un
ou deux appels selon le mode. La calibration avec réponses contrôlées a aussi
révélé un dispatch autonome de récupération après l'échec initial : cette
politique le ferme, afin qu'un autre worker n'ajoute pas des appels hors plafond.
Elle est explicite ; les autres missions conservent leurs politiques existantes.

L'assertion publique donne désormais les valeurs obtenue/attendue. Son prédicat
et ses 264 entrées restent identiques. La boucle reçoit uniquement les diagnostics
réels du test public et le candidat précédent ; aucun solveur du modulo ou
exemple de solution n'est ajouté au prompt de réparation.

## Comparaison préenregistrée

Le [protocole exécutable](../../benchmarks/workers/code-repair/README.md) fixe
Qwen2.5-Coder 7B au même digest, les graines réelles 17, 29, 43, un budget parent
de 16 000 tokens et une allocation worker de 9 600 dans les deux modes. Contexte
8 192, sortie maximale 1 024 par appel, commande `npm test`, seul fichier modifiable
`src/answer.gexpr`. L'ordre des modes alterne par graine.

Le mode `one_shot` fait au plus un appel ; `one_repair` fait au plus deux appels,
le second après échec des tests uniquement. Les consommations du premier appel,
du contexte de réparation et de la correction sont cumulées. Une consommation
inconnue n'est jamais comptée comme nulle. Les essais échoués restent conservés.

Le succès exige le fichier réellement appliqué, les tests exécutés et les deux
oracles natifs acceptés. Un juge externe codé recalcule les postconditions ;
ses résultats ne sont pas du feedback pour le modèle.

Les sources exécutées proviennent d'un export du commit de préenregistrement,
avec le CLI haché et les dépendances installées partagées. Les identités et
chemins du runtime peuvent différer entre modes ; les hashes des requêtes et
les premiers candidats seront rapportés. Cette expérience ne présume donc pas
une identité des prompts ni une supériorité causale générale sur trois graines.

Les métriques prévues sont les succès corrects, faux succès, accord des labels,
consommations cumulées, appels et temps. Aucun réglage, sélection d'essais ou
relancement favorable n'est permis après lancement des six missions réelles.

## Exécution et incidents de prévol

Le correctif et le protocole sont committés dans `eb85b3fa1`. Un premier export
TAR échoue sur un nom accentué, puis l'extracteur PowerShell ZIP trop lent est
arrêté pendant le prévol. Ces deux dossiers n'ont ni protocole de run ni essai
modèle ; leurs journaux sont conservés dans l'annexe avec zéro appel de benchmark.
Les commits `67a852841` puis `1e00fafe6` corrigent uniquement l'extraction.
Le protocole, les budgets, les graines, les prompts et les juges ne sont pas retouchés.

La campagne réelle exporte `1e00fafe6` et termine ses six missions à
**19:05:04 UTC le 25 novembre**. Le hash de la source figée est
`4b97351de982b0b5f28914e8216e805662e29e4feb0c221563fdc9ab1b67c29c`.
Le lanceur vérifie après exécution tous les fichiers figés et le digest du modèle.
Les requêtes confirment les graines 17/29/43, contexte 8 192, sortie maximale
1 024, température 0,45 et top-p 0,9. Chaque contrat porte les mêmes budgets
parent 16 000 et worker 9 600.

## Résultats

| Mode | Succès corrects | Faux succès | Accord label/juge | Appels réels | Tokens cumulés | Temps cumulé |
| --- | --- | --- | --- | --- | --- | --- |
| Sans reprise | 1/3 | 0/3 | 3/3 | 3 | 10 314 | 69,50 s |
| Une reprise autorisée | 2/3 | 0/3 | 3/3 | 4 | 14 479 | 66,95 s |

Tous les usages sont mesurés. Le premier total contient 9 995 tokens d'entrée
et 319 de sortie ; le second, 14 060 d'entrée et 419 de sortie. Aucun essai
n'est retiré. Les temps couvrent le lancement natif, les tests et la promotion,
hors préchauffage partagé et juge externe. L'hôte exécute aussi des validations :
ces petites différences temporelles ne prouvent pas un gain de performance.
Coût monétaire et énergie non mesurés.

| Graine | Sans reprise | Une reprise autorisée | Reprise effectivement exécutée |
| --- | --- | --- | --- |
| 17 | Échec, 1 appel, 3 434 tokens | Échec, 2 appels, 7 608 tokens | Oui, échec |
| 29 | Échec, 1 appel, 3 446 tokens | Succès, 1 appel, 3 419 tokens | Non |
| 43 | Succès, 1 appel, 3 434 tokens | Succès, 1 appel, 3 452 tokens | Non |

**Aucun succès n'est récupéré par la réparation : 0/1 tentative corrective.**
Les deux succès du mode `one_repair` surviennent dès le premier appel. Les
succès sont des fichiers appliqués, testés et acceptés par les deux oracles
natifs, pas des propositions simplement correctes.

### Ce qui échoue

La graine 17 propose initialement, dans les deux modes, une fonction
`euclideanMod` suivie de son invocation. Le contrat attend une seule expression.
Le test public rejette ce contenu. La correction retire l'invocation, mais
conserve la déclaration de fonction : elle reste hors contrat et échoue.
Le candidat de la graine 29 sans reprise ajoute également une fonction et
`module.exports`. Les expressions seules des trois succès passent les 264 entrées.

La boucle a donc bien reçu l'erreur réelle et généré une correction, sans
réparer ce défaut de format. Le texte hérité de demande de réparation affiche
encore son plafond générique « 1 of 25 » ; le plafond scellé de deux appels totaux
est celui réellement exécuté et vérifié. Ce libellé n'est pas retouché après
mesure pour préserver le protocole. Aucun worker de récupération supplémentaire
ne contourne les plafonds.

### Portée de l'écart observé

Les premières requêtes diffèrent entre modes pour les trois graines, notamment
par les identités et chemins natifs. Le premier candidat est identique pour
la seule graine 17 ; il diffère pour 29 et 43. Le succès supplémentaire de 29
vient d'un **premier candidat différent**, sans réparation.

**Le score brut passe de 1/3 à 2/3, mais aucun bénéfice causal de la reprise
n'est démontré.** Cette comparaison ne prouve ni une amélioration générale du
worker, ni un gain de compétence du modèle. Elle établit que le chemin borné
fonctionne et mesure son résultat, y compris son échec effectif à corriger.

## Preuves et rejeu portable

L'[annexe figée](../../benchmarks/workers/evidence/2026-11-25-code-repair/README.md)
contient 66 fichiers originaux/relectures, sans base, secret ou binaire.
SHA-256 du paquet :
`1482dc683e6aee472446c3708610048d8522fa0e9deabd9f4f89da0df64bb52f`.

```sh
node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/2026-11-25-code-repair/evidence.json.gz
```

Le rejeu contrôle les graines réellement envoyées, plafonds de sortie, usages
cumulés, budgets, absence d'appel excédentaire, diagnostic public dans la seconde
requête, octets/hashes du fichier appliqué, enregistrements de promotion et oracle
externe des 264 entrées. Il ne demande ni GPU, modèle, CLI ou Lean. Les signatures
privées du runtime ne sont pas une attestation publique indépendante de l'hôte.
Il passe depuis une extraction propre de `a939c29de`, en interdisant les lectures
de l'ancien dépôt et des dossiers de campagne, le réseau et les sous-processus.
Les dépendances installées sont reliées à cette extraction ; aucune nouvelle
installation `npm ci` ni validation sur un autre système n'est revendiquée.

Une erreur de projection de télémétrie est découverte à la relecture : le premier
candidat enregistré est `null`, car la projection lisait le dernier fragment vide
du flux Ollama. **Les résultats et résumés originaux ne sont pas réécrits.**
L'auditeur concatène les fragments `message.content` des traces brutes ; le fichier
`derived-analysis.json` conserve cette reconstruction et est vérifié à chaque
rejeu. Cela corrige la comparaison des premiers candidats, sans changer les
labels, jugements, budgets ou coûts observés.

## Validation du code

Les tests ciblés avant inférence passent : 31 tests des benchmarks, plus les
régressions des limites, de la réparation et du lancement du worker. Le test
ajouté après capture valide aussi la reconstruction des réponses streamées.
Le contrôle de qualité final vérifie 9 446 fichiers sources sans violation
(19:29:20 UTC) et `cargo test --workspace` termine avec code 0 (19:11:05 UTC).

La première suite npm générale échoue par manque d'allocation mémoire
(`VirtualAlloc`, heap Node et limite de commit Windows), pendant les validations
parallèles. La seconde tentative est refusée par le prévol du dépôt : 254 Mio
libres sur C:, sous le seuil de 512 Mio. Ces échecs de validation sont conservés
séparément des six essais du benchmark. Une nouvelle exécution standard est en
cours après retour de la marge mémoire/disque, sans abaisser les gardes.

Les contrôles généraux portent sur le workspace partagé, avec des modifications
concurrentes hors de cette tâche. Le rejeu de l'annexe depuis le commit propre
est un contrôle distinct. Les journaux des validations restent séparés du paquet
de données expérimentales.
