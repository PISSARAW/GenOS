# ADR 0816 — Borner l’attente morphogénétique dans une A-Team parallèle

- **Statut** — Accepté
- **Date** — 2026-12-16
- **Domaine** — A-Team, ordonnancement et morphogenèse automatique

## Contexte

Le consommateur B attend le dossier de A. Une branche indépendante C travaille
encore lorsque A termine. La surveillance doit attendre le repos des agents pour
remplacer B. L’ordonnanceur peut pourtant lancer B immédiatement. Dès ce départ,
le remplacement de B devient inadmissible.

## Décision

En mode automatique v2, l’ordonnanceur peut différer un seul consommateur
par exécution collective. Son producteur doit avoir terminé avec un dossier
promu et un signal GQEL authentifié. Le consommateur doit être encore à lancer,
propriétaire de nœuds prêts, sans processus, exécution passée ou réservation.
Un autre agent doit être actif. Les branches indépendantes restent exécutables.

La politique formée accepte `barrierMs`, un entier de 0 à 30 000 ms. La valeur
par défaut est 2 000 ms. Zéro désactive l’attente. Le délai est plafonné par
l’échéance de la mission. Ce choix borne le temps volontairement passé à attendre
un autre agent. Les durées des accès SQLite, du contrôle natif et de la transition
restent distinctes.

Le contrôleur conserve le producteur, le reçu déclencheur, le consommateur et
l’échéance dans `execution.morphogenesisBarrier` du TeamRun. Les écritures
utilisent le bail du responsable et la révision courante. Une reprise réutilise
l’échéance enregistrée.

| Décision | Conséquence |
|---|---|
| `DEFERRED` | L’ordonnanceur laisse le consommateur en attente. Aucun remplaçant réservé. |
| `RESELECTED` | Au repos, le contrôleur a revérifié la même paire et le même reçu. Il persiste la sélection et poursuit la procédure MORPH. |
| `RELEASED` | L’attente est désactivée, expirée ou devenue injustifiée. Le membre initial reste soumis aux contrôles ordinaires de lancement. |

Une libération ne permet pas de rouvrir l’attente. Une sélection ne prouve
aucun changement effectif. La clôture vérifie toujours le reçu de la transition
si elle est requise. Une transition engagée conserve ses règles de reprise
et l’interdiction d’une seconde exécution.

## Conséquences

L’attente peut augmenter la durée de la mission sans améliorer la réponse.
Le délai de deux secondes est un choix initial configurable. Le banc local
ne permet pas d’en déduire une valeur optimale pour une charge réelle.

Le [test comparatif](../../backend/tests/test_ateam_parallel_morphogenesis.cjs)
exécute quatre processus Node par condition. A et C produisent deux sommes,
B double celle de A, puis D intègre B et C. Le test retarde volontairement C,
utilise un évaluateur GQEL synthétique et vérifie le résultat arithmétique,
les preuves de fin d’exécution, les transmissions et la décision Rust/MORPH.
Le temps CPU mesuré couvre uniquement les enfants. Les jetons sont simulés.
Ces mesures ne permettent pas d’estimer une facture de fournisseur.
