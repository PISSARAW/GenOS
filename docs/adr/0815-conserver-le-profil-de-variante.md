# ADR 0815 — Conserver le profil de variante au fil de la mission

Date du 16 décembre 2026. Décision acceptée.

## Contexte

Le runtime préparait la variante puis l’adaptateur de mission recréait un profil
limité à la topologie. La résolution du profil primait sur l’identifiant de
variante. Les 99 variantes nommées du catalogue revenaient à `default`.
Les politiques dédiées de Trinity et A-Team pouvaient ensuite choisir une autre
variante en fonction du texte ou des membres déjà recrutés.

## Décision

La préparation et les deux passages du planificateur réutilisent le profil
structurel et la provenance du choix pour la même topologie. Le registre
recalcule les paramètres effectifs. Un profil de base sans variante peut être
complété par un identifiant. Les contradictions entre une variante déclarée,
un profil, une expression simple et une politique active sont bloquantes.

La première sélection reste attachée à sa topologie. Si une mission sans
contrainte explicite change de topologie lors de l’organisation du travail,
la seconde planification utilise la politique de l’équipe effectivement
activée et conserve le motif de son éventuel repli. Elle n’importe aucune
variante de la topologie précédente.

La préparation relaie les entrées de configuration et les préconditions
spécialisées. Seuls les indicateurs de compatibilité prévus pour Holobionte
sont retenus dans `fitContext`. Ils ne constituent ni une autorisation, ni
une preuve d’admission ou d’exécution.

## Conséquences et vérification

Une politique incompatible ou une variante inconnue peut désormais arrêter
une mission qui aurait auparavant changé de politique en silence.

- `node backend/tests/test_morphogenesis_variant_propagation.js` vérifie les
  99 profils, leurs paramètres, la provenance, la réévaluation automatique et
  le rejet des conflits.
- `node backend/tests/test_morphogenesis_selection_chain.js` vérifie le passage
  par les planificateurs avec le catalogue AgentDNA local.

Ces tests couvrent la planification. La qualification des comportements de
chaque variante et la preuve de clôture restent indépendantes.
