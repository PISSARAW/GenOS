# ADR 0813 — Lier AgentDNA aux rôles composés

Statut accepté le 16 décembre 2026.

## Contexte

Les capacités de topologie décrivent le fonctionnement du collectif. Le planificateur
estimait un recrutement par capacité manquante, puis exigeait de chaque recrue
toutes les autres capacités. Le catalogue AgentDNA exprime des traits de rôles dans
ses manifestes. Le rapprochement direct avec les identifiants de services ne donnait
aucune correspondance pour les huit topologies de référence.

## Décision

Dans les missions avec portefeuille AgentDNA actif, le plan conserve séparément
les services internes et les exigences collectives de la matrice d'accès. Les
estimations de recrutement servent toujours au calcul de coût. Elles n'identifient
aucun worker. La présence d'un service au catalogue ne garantit ni une autorisation
MCP ni une exécution.

Le plan reste en attente des rôles jusqu'à la composition. Le registre associe à
chaque responsabilité structurelle un manifeste revu. L'admission exige un parent
actif du portefeuille vérifié, l'origine exacte du manifeste, le rôle phénotypique
et la totalité des traits déclarés. Le choix dépend de la topologie, du rôle et,
pour Trinity, de la chambre ou du traitement factoriel. L'ordre des workers ne
détermine jamais la sélection. Les rôles sans contrat et les références explicites
incompatibles bloquent la composition avant toute affectation partielle.

Le spécialiste générique fournit le contrat d'exécution bornée d'un sous-domaine.
Son admission ne certifie pas une expertise métier. Les compétences demandées
explicitement sont contrôlées sur la composition et les contraintes de méthode
restent applicables. Les obligations de preuve et les leases restent inchangés.

Le recrutement revalide l'identifiant exact, la portée, le statut actif, la
confiance et les empreintes du contenu et du phénotype. Une incarnation rejouée
doit toujours correspondre à la liaison demandée. Les transformations génomiques
hors composition continuent de suivre l'[ADR 0606](0606-lier-morphogenese-et-agentdna.md).
Une absence de parent, un portefeuille indisponible et un candidat non promu sont
trois motifs distincts de refus.

## Conséquences et vérifications

Chaque nouveau rôle requiert une correspondance justifiée dans le registre. Les
tests `test_morphogenesis_genome_roles.js` contrôlent l'indépendance à l'ordre, les
rôles spécialisés, la révocation et les refus. `test_morphogenesis_selection_chain.js`
vérifie les affectations après la seconde planification. La qualification des
résultats reste une étape indépendante de l'admission.
