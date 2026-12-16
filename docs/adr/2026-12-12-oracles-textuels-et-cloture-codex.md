# Clôture des workers Codex et oracle de contraintes textuelles

- **Statut** : Implémenté, qualification bornée par les tests et les reçus de chaque mission.
- **Date** : 2026-12-12.

## Contexte

Le superviseur des runtimes externes recevait `EVIDENCE_REPORT`, puis
`AGENT_COMPLETED`, sans préparer l'oracle indépendant avant la clôture. Le
protocole EVIDENCE refusait donc la fin d'un worker Codex, contrairement au
parcours natif qui prépare déjà cet oracle. Un refus pouvait aussi laisser un
statut terminal pré-calculé réussir malgré une erreur de traitement.

L'oracle `worker_artifact` contrôle un contrat typé et sa provenance. Il reste
exclu des preuves sémantiques des reçus biologiques : ce contrôle structurel
ne démontre pas la réalisation d'une tâche métier.

## Décision

Le superviseur prépare l'oracle d'un worker externe après la persistance de son
rapport et avant l'application de sa fin d'exécution. Il utilise l'identité et
le run du contexte de confiance. Les références déjà présentes restent soumises
aux contrôles existants. Un refus ne supprime aucun gate ; il produit un échec
terminal et ne peut pas conserver une mise à jour `completed` en attente.

Le rapport externe brut est encapsulé dans `payload.evidenceReport` avant l'ajout
des métadonnées de transport : son empreinte reste identique entre observation
et clôture. Les statuts terminaux sont réglés dans un `finally`, après les mises
à jour non terminales déjà en attente. Un contrôle interrompant le traitement
ne doit ni sauter cette étape ni laisser une mise à jour `running` tardive
remplacer un échec.

Le domaine explicite `text_constraints` vérifie uniquement un contrat textuel
borné et scellé dans `methodContract.evaluator` :

```json
{
  "domain": "text_constraints",
  "version": 1,
  "minWords": 400,
  "maxWords": 650,
  "requiredTerms": [["couplet"], ["refrain"], ["trois ans", "3 ans"]]
}
```

Chaque groupe doit avoir au moins une alternative présente dans le texte,
après normalisation de la casse et des accents. Le texte doit appartenir à un
artefact `creative_candidate` valide. Deux processus natifs vérifient les
contraintes en plus des stratégies de contrat typé et de provenance. Le budget,
les signatures, la liaison au contenu et les contrôles d'autorité restent ceux
des oracles natifs. Les expressions régulières fournies par le client ne sont
pas acceptées ; les dimensions et tailles sont plafonnées.

## Conséquences

Une attestation positive prouve les bornes et occurrences déclarées, pas la
vérité d'un récit, sa cohérence sémantique complète, son originalité, son émotion
ou sa musicalité. Un texte contradictoire peut contenir tous les termes : il
doit encore être relu. Les critères de mission et les rapports doivent conserver
cette portée, et les contributions de relecture restent séparées de la preuve
déterministe. Aucun changement ne rend `worker_artifact` admissible à lui seul.

Les rapports et le texte vérifiés sont liés par empreinte. Une modification
après attestation reste refusée. Les bornes d'exécution et les contrôles de
promotion ne sont pas désactivés pour faire réussir une mission créative.

Le scope expérimental en tokens et durée est lié avant la formation canonique
A-Team, transmis dans les membres et validé par le lancement direct contre le
registre de la mission. Son coût USD reste inconnu : le reçu biologique n'exige
pas une mesure USD dans ce seul régime explicite, mais exige toujours les
mesures de tokens et de durée. Le régime monétaire conserve ses contrôles.

Le superviseur transmet également `GENOS_PERSISTENT_CODEX_HOME`, un chemin de
configuration de confiance de l'hôte, afin que le runtime puisse retrouver un
hook effectivement examiné et approuvé. Il ne crée ni approbation ni hash de
confiance. Les secrets non autorisés restent filtrés. Les champs de prose
`error`, `title` et `decision` du workflow de développement acceptent les espaces ;
les champs d'identité conservent leur validation.

Les affectations explicites A-Team sont indexées par rôle. Une clé inconnue est
refusée avant lancement, au lieu de perdre silencieusement un contrat demandé.
Pour les reçus de consommation marqués `execution_run_measured_total`, la
dernière observation cumulative remplace les précédentes ; elle n'est pas
additionnée une seconde fois lors de la clôture. Les observations additives
sans ce marqueur conservent leur traitement antérieur.

## Alternatives

Le contrat de rapport A-Team distingue les tests exécutés des vérifications
futures : ces dernières sont décrites dans les incertitudes. Un test déclaré
échoué ou indéterminé reste bloquant pour la promotion du membre. Cette
clarification ne convertit aucune vérification absente en succès.

- Accepter tout contrat typé comme preuve métier : refusé, car cela confondrait
  structure et résultat.
- Supprimer le gate EVIDENCE pour Codex : refusé, car l'exécuteur ne doit pas
  changer les exigences de preuve.
- Déduire une qualité littéraire objective des mots-clés : refusé ; la portée
  de l'oracle reste textuelle et ses limites sont explicites.
- Ajouter immédiatement un moteur de jugement littéraire : hors de cette
  correction. Les parcours GQEL existants restent distincts et ne sont pas
  implicitement activés ni assimilés à cet oracle.
