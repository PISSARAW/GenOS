# ADR — GQEL avec Codex en inférence textuelle bornée

- Statut : accepté pour le profil textuel ; qualification locale Codex/A-Team
- Date : 2026-12-12

## Contexte

Le moteur GQEL natif délivre les reçus de qualité consommés par la morphogenèse
automatique. Le runtime Codex généraliste ne possède pas ce cycle et la clôture
collective le refuse avec `GQEL_EXECUTOR_UNSUPPORTED`. Retirer ce refus sans
produire les reçus natifs créerait un succès sans preuve.

## Décision

Un profil explicite `executor: codex` avec contrat GQEL textuel peut utiliser le
moteur natif existant pour générer et revoir ses candidats avec Codex CLI.
Toutes les routes doivent être `codex://<modèle>` (`codex://default` conserve le
choix par défaut de Codex). Aucun repli vers un autre fournisseur n'est permis.

Chaque appel utilise un home isolé et le hook GenOS exact déjà approuvé dans un
home persistant. Une politique d'inférence interdit tout outil, y compris les
lectures et recherches. Le sandbox reste en lecture seule et aucun serveur MCP
n'est ajouté. Un hook absent, modifié ou non approuvé interdit le lancement.

La sortie transportée est une enveloppe JSON contenant le texte complet. Le
schéma métier est ensuite validé localement, sans remplacer une sortie invalide
par une acceptation. Une seule inférence terminée et son reçu réel
`turn.completed.usage` sont requis. Une commande, un outil, une sortie tronquée,
un reçu manquant ou une annulation interdisent l'acceptation.

Ce profil exige le budget expérimental collectif de jetons et durée, avec coût
USD explicitement inconnu. Il réserve avant lancement, conserve les consommations
observées et maintient une réservation incertaine après une perte de reçu.
Il ne prétend pas appliquer un plafond USD ni prédire exactement les jetons cachés
de Codex ; un dépassement observé bloque le collectif.

Les mêmes contrôles natifs de contrat, identité, dossier, revue, calibration,
persistance et signature restent requis. La morphogenèse conserve séparément
ses observations authentifiées, son autorité Rust et sa transaction MORPH.

Le message de transfert distingue le verdict global encore en attente du jugement
du consommateur. Un `validation.passed: false` avant cette évaluation n'est pas,
à lui seul, un rejet du producteur. Le consommateur juge la compatibilité et cite
le reçu transmis ; le runtime vérifie séparément identité, empreinte et version.
Aucun indicateur d'acceptation n'est forcé par cette clarification.

## Limites

Le profil porte uniquement sur des livrables textuels. Il ne rend pas les éditions
de code ou les outils du runtime Codex généraliste équivalents au parcours GQEL.
Des revues utilisant le même modèle ne constituent pas une indépendance entre
familles de modèles. Une réussite de transport ne certifie pas la qualité créative.

## Qualification locale

La mission d'analyse d'une chanson a exécuté un auteur puis un dramaturge avec
des routes exclusivement Codex. La politique automatique a remplacé le second
membre encore en attente ; le reçu Rust `APPLY`, le snapshot, le commit AgentGit
et les décisions durables MORPH `COMMIT` et `FINALIZE` ont été contrôlés.
Le TeamRun et le cycle public de mission ont terminé, le CLI a quitté avec zéro
et le livrable publié contient les dix-sept lignes dans leur ordre.

Les deux reçus natifs portent sur `text_constraints` : bornes de longueur et
présence littérale des paroles déclarées avant formation. Ils ne certifient pas
les identités devinées ou la qualité artistique. Les revues GQEL sont conservées
séparément. Aucun coût USD n'est présenté comme mesuré.

Le test `backend/tests/test_gqel_codex_runtime.cjs` couvre le transport en vrais
processus avec réponses déterministes, la comptabilité SQLite, les refus de
schéma et d'outils, le reçu absent, l'échec avant lancement, le délai d'appel et
l'arrêt collectif. Ces réponses de test ne constituent pas une qualification LLM.
