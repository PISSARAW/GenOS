# Catalogue des types et demandes parallèles appliquées par le parent

## Contexte

Le bras Laplace S01 présentait au sous-orchestrateur des noms de types sans
leurs politiques détaillées. Les demandes individuelles étaient séquentielles.
Le sous-orchestrateur ne doit toujours pas recevoir de droits directs de spawn,
de délégation ou de modification de topologie.

## Décision

`agents/workerTypeCatalog` construit un catalogue des 19 types délégables à
partir des registres natifs : phénotype, capacités, consigne, politique,
ressources, méthodes enregistrées et preuves attendues. Une empreinte lie les
demandes au catalogue présenté. Cet ADN de type ne désigne pas le génome d'un
individu : celui-ci dépend de l'incarnation. Aucun succès antérieur ou score de
compétence n'est inventé.

`agents/parentWorkerBatch` valide intégralement une demande `workers`, avec une
mission, une allocation et une motivation par membre. Le parent authentifié
reste propriétaire de tous les collaborateurs. Une affectation ne peut pas
modifier les identités, le budget collectif ou les droits. Les sous-orchestrateurs
supplémentaires sont refusés.

Le précontrôle compare la somme au solde du scope expérimental natif. Il ne
réserve pas cette somme et ne garantit pas une admission groupée indivisible.
Chaque session CLI doit ensuite réserver atomiquement son allocation dans le
registre existant avant son démarrage. Une consommation concurrente, notamment
une récupération native, peut entraîner un refus individuel ; il est conservé
dans le résultat. Les sessions actives ou incertaines restent imputées.

Les appels du lot sont lancés concurremment et tous leurs retours sont attendus,
y compris si un appel échoue immédiatement. Aucune réussite scientifique n'est
déduite d'un transport terminé. Aucun plafond, délai ou coût USD n'est réinitialisé.

Le service est un composant interne appelé par un parent de confiance ; il ne
crée aucun endpoint MCP public. Le callback de dispatch fourni par l'adaptateur
S01 utilise les services natifs de persistance, d'autorité, de dispatch et
d'admission budgétaire. Il ne constitue pas un nouvel exécuteur.

## Application et limites

Le profil Laplace version 6 présente le catalogue entier et accepte jusqu'à
quatre membres par demande. Cette largeur concerne le lot explicite ; les
topologies et récupérations restent soumises à leurs propres contrôles natifs
et au même plafond collectif. Le profil antérieur et ses résultats sont conservés.

Le contrôle du CLI est fondé sur les reçus observés : un dépassement peut être
constaté après consommation. Il reste enregistré et bloque le collectif.
Le catalogue informe ; les contrats d'incarnation et les leases décident des
capacités réellement autorisées. Une méthode enregistrée nécessite toujours
des paramètres et un environnement valides.

## Vérification

`test_parent_worker_batch.cjs` contrôle le catalogue, les champs protégés, les
préconditions, les plafonds, l'autorité du parent et la jonction de tous les
retours. Deux processus réels du bridge CLI avec fournisseurs déterministes
doivent se chevaucher, observer leurs réservations avant démarrage et régler
leurs reçus dans le même scope. Ces fixtures ne lancent aucun modèle et ne
constituent pas une preuve de résolution échiquéenne.
