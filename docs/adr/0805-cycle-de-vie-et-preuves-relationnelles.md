# ADR 0805 — Cycle de vie et preuves des relations

- **Date** : 2026-11-25.
- **Statut** : Accepté.
- **Domaine** : relations inter-agents, preuves, persistance, reproduction.
- **Lié à** : ADR 0298, ADR 0758, ADR 0800 et [audit des relations](../06-qualite-preuves/audit-relations-inter-agents-2026-11-25.md).

## Contexte

L'audit a reproduit sept groupes de défauts : usages de relations révoquées,
perte de métadonnées lors du recalcul spatial, parenté transitive ignorée,
promotion d'amitié sans preuve indépendante de la paire, séparation de jumeaux
incohérente, reprise de plasmide refusée et fusion partiellement persistée.
Certains handlers affirmaient également une exécution sans effet runtime.

## Décision

Le registre historique reste lisible. Une sélection opérationnelle commune
contrôle l'état, les dates et la présence spatiale. Les nouvelles métadonnées de
cycle de vie sont validées à la création. Une transition persistée utilise le
contrôle runtime/Cedar de l'agent source, l'automate RPE existant et une version
attendue ; l'heure est fournie par le serveur. Aucun outil MCP supplémentaire
n'accepte un booléen d'autorisation déclaré par un worker.

Le recalcul géométrique conserve les champs non spatiaux et les projections
scalaires. Une sortie du rayon marque `spatialPresent: false` sans effacer une
révocation. Une rentrée ne réactive donc pas un engagement terminé. La projection
RPE traite l'absence spatiale comme suspension opérationnelle ; l'origine
historique de lignée reste indépendante de cet état.

Lorsqu'une ancienne arête de voisinage a été promue en amitié, le recalcul crée
une nouvelle arête spatiale sous un identifiant distinct et déterministe, sans
remplacer l'amitié ni ses preuves. La recherche de génération est bornée et
refuse un identifiant occupé par une autre paire ou un autre périmètre.

L'apprentissage exige un reçu AEIS signé par un vérificateur du registre existant.
Le digest couvre un payload `social_relation_outcome` : organisation, projet,
relation, source, cible, domaine, évaluation, score, événement, racine de preuve
et évaluateur distinct des deux agents. Le résultat et le statut du reçu doivent
correspondre au score binaire enregistré. Le service n'émet pas lui-même ces reçus.
Le champ signé `independent` est une attestation de l'autorité de vérification ;
il ne démontre pas une indépendance statistique.

Les événements et racines sont dédupliqués. Les contradictions d'une même origine
sont exclues et tracées, avec les autres rejets, dans les métadonnées d'apprentissage.
Une évaluation non vérifiée n'entre pas dans le posterior et ne bloque pas les
évaluations valides ultérieures. La confiance et l'amitié apprises restent liées
à la paire ; une baisse sous le seuil rend à une amitié apprise son type d'origine.
Les anciennes lignes `verified: true` dépourvues de reçu restent non recevables.

La reproduction consulte les arêtes sociales historiques et le DAG canonique,
dans un périmètre exact et avec une borne de taille. Elle refuse une paire
identique, l'ascendance transitive et la fratrie connue, sauf dérogation explicite
de parenté. La sélection essaie le prochain candidat admissible. La paire est
revérifiée dans la transaction de naissance après le croisement natif.

Les opérations composées utilisent les transactions SQLite existantes. Une reprise
de création vérifie l'identité de l'arête, le périmètre, la provenance et le contenu.
Une reprise de plasmide ne peut reprendre la propriété après un transfert ultérieur.
La séparation de jumeaux met à jour le lien existant puis le registre vivant, et
peut se reconstruire depuis SQL. Les deux origines d'une chimère sont atomiques.

La greffe parasitique conserve seulement une simulation explicitement nommée ;
l'invocation réelle non raccordée est refusée et aucun coût n'est inventé.
Le split sesquizygotique et la naissance par proxy sont déclarés indisponibles
plutôt que d'inscrire des relations vers des agents inexistants.

## Conséquences

Les consommateurs opérationnels n'utilisent plus les liens révoqués ou expirés
dans les chemins corrigés. Les bases existantes ne nécessitent aucune migration :
les extensions restent dans `metadata_json`. L'absence d'état conserve le sens
historique `active`, tandis que les nouveaux champs présents sont validés.

Les producteurs d'évaluations doivent fournir des reçus attestés. Les fixtures
positives de tests signent des données de test avec l'autorité AEIS ; ces signatures
ne qualifient aucune expérience scientifique ou mission LLM réelle.

Les droits, baux, budgets et gates d'évidence gardent leurs autorités existantes.
Les fonctions métier manquantes du catalogue ne sont pas créées par cette correction.

## Alternatives

- Supprimer les liens révoqués : perte de provenance et de dépendance historique.
- Utiliser `INSERT OR REPLACE` : risque de remplacer une autre arête et de masquer
  un conflit de périmètre ou de contenu.
- Signer automatiquement un booléen `verified` dans le service d'apprentissage :
  transformerait une déclaration en preuve et est refusé.
- Créer des agents fictifs pour satisfaire les FK : masquerait l'absence de
  contrats et d'exécution runtime.

## Validation

Le profil backend `relationalPhysiology` inclut les nouvelles régressions, la
frontière SQL RPE précédemment omise, les refus biomimétiques et une reprise dans
un processus indépendant. Le rapport d'audit conserve le résultat initial et
précise les commandes et résultats de la correction.
