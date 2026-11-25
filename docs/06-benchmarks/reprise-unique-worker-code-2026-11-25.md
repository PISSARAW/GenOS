# Une reprise guidée par les tests du worker de code — 25 novembre 2026

**Statut : protocole préenregistré, campagne réelle non encore exécutée.**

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
