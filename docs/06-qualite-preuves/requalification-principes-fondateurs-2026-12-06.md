# Requalification des principes fondateurs — 6 décembre 2026

- **Périmètre** : les dix-neuf principes et les onze programmes du manifeste existant.
- **Commande** : `node backend/bin/qualify-foundational-principles.cjs`.
- **Résultat** : onze programmes réellement réexécutés avec code zéro.
- **Reçu figé** : [principes-fondateurs-2026-12-06.json](receipts/principes-fondateurs-2026-12-06.json).

## Motif et sources

Le contrôle de qualification a correctement refusé le reçu
`principes-fondateurs-2026-11-04-autorite.json` comme périmé. Les sorties des
onze preuves concordent encore, mais les contenus sources ont changé,
notamment l'admission du type `relational_review` dans `verifierTrustRegistry.js`.
Le reçu historique est conservé intact ; aucun hash n'est remplacé pour masquer
ce refus.

L'exécution officielle porte sur le checkout `v3` à `a939c29de74454ed3957cb22029b3c678dffa0c3`
avec les évolutions locales consolidées par cet audit. Les 44 références du
manifeste ont été hachées avant et après la commande : leurs contenus canoniques
sont identiques entre ces deux mesures. Leur empreinte agrégée concorde avec le
`sourceDigest` du nouveau reçu. Les listes avant/après et sorties de commande
restent locales sous `.genos-agent-worlds/audit-2026-12-06/`.

Les champs historiques `baselineRevision` et `qualificationRevision` restent
des ancrages d'ascendance du manifeste. L'identité des sources effectivement
testées est portée par `sourceDigest`, et non par l'affirmation que toutes les
modifications locales figuraient déjà dans ce HEAD.

- Empreinte des sources : `27d1563178897532a27f562a1491a500f29e33b145c86c3fc619069abd7a2e22`.
- Empreinte du reçu : `259e369ecf54c33763faeb5efd15443f00b05965aed2778d99180bbe15a56f39`.

## Contrôles conservés et portée

Le test de qualification référence ce nouveau reçu, rejoue les onze programmes
et exige l'égalité exacte du résultat. Il vérifie également la quarantaine des
deux anciens reçus, ainsi que le refus d'une preuve absente ou en échec. Les
contrôles de fraîcheur, intégrité, révocation et non-promotion sont conservés.

Le résultat est **19/19, score 4 dans le périmètre déclaré**. Il conserve
`universalClaim: false` et `authorizesPromotion: false`. Ce score ne qualifie ni
le produit entier, ni la nouvelle revue relationnelle dans tous les domaines,
ni une exploitation durable en production.

Cette seule annexe JSON est explicitement admise dans `.gitignore` et dans
[la politique de conservation](../06-benchmarks/README.md). L'exception n'autorise
aucun journal brut, base, secret ou run ultérieur. Le [bilan général](bilan-maturite-genos-2026-12-06.md)
sépare cette requalification des autres niveaux de maturité.
