# ADR 0810 — Périmètre probant des sous-missions Trinity

- **Date** : 2026-12-06
- **Statut** : accepté

## Contexte

La mission normalisée et l'expérience Trinity sont deux identités distinctes.
Le dispatch autonome crée une sous-mission comparative et y réincarne ses
workers. Donner priorité à un alias libre peut sélectionner les mauvaises
preuves ; imposer systématiquement la mission parente masque les reçus de
cette sous-mission réellement exécutée.

## Décision

La mission normalisée reste l'identité canonique demandée au gate. Si une
comparaison Trinity activée annonce une autre mission, la résolution exige :

1. Identité de mission et d'expérience concordantes, avec le format lié au
   propriétaire et au run parent.
2. Expérience persistée sous cette identité et propriétaire exact dans son design.
3. Run GVX parent authentifié dans le scope courant de l'orchestrateur,
   mission du binding égale à la mission normalisée et identité du run fournie
   par le contexte concordante lorsqu'elle existe.
4. Propriétaire courant identique pour la mission parente et la sous-mission.

La lecture du graphe et le contrôle de clôture ciblent alors uniquement cette sous-mission. Les contrôles
des événements, bindings et reçus restent inchangés. Aucun fallback après un
échec de scope ou un graphe vide ne transforme l'incertitude en preuve.

## Conséquences

Le cas simple conserve la mission normalisée. Les faux alias, expériences
absentes, propriétaires étrangers et liaisons parentales discordantes sont
refusés. Le parcours Trinity historique peut compiler ses vrais reçus sans
mélanger les missions par simple appartenance au même orchestrateur.

Les tests ciblés sont `test_trinity_truth_graph_scope.cjs`,
`test_truth_graph_mission_identity.cjs` et le parcours
réel `test_gqwf_trinity_mission_qualification.js`. La qualification ne confère
aucune indépendance supplémentaire aux preuves et ne change aucun verdict.

## Alternatives

- Priorité inconditionnelle à Trinity : un alias peut modifier la sélection.
- Priorité inconditionnelle au parent : les reçus de la sous-mission disparaissent.
- Recherche d'une mission quelconque du même propriétaire : corrélation insuffisante
  pour lier une preuve au run et à la mission demandés.
