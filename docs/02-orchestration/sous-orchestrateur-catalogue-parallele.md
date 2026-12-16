# Sous-orchestrateur : catalogue et collaborateurs parallèles

Le parent peut présenter au sous-orchestrateur le catalogue natif produit par
`backend/src/services/agents/workerTypeCatalog.js`. Il décrit les 19 types
autorisés, leurs capacités, leur phénotype, leur politique, leurs ressources,
leurs méthodes natives et les preuves attendues. L'empreinte du catalogue
doit accompagner les demandes.

Cet ADN de type ne prédit pas la réussite d'une mission. Le génome individuel
est sélectionné ou hérité à l'incarnation. Les permissions du catalogue ne
remplacent jamais le contrat effectif, le sandbox ou les leases.

## Demande groupée

```json
{
  "operation": "workers",
  "requestId": "analyse-parallele-1",
  "expectedRevision": 0,
  "catalogHash": "<empreinte SHA-256 du catalogue présenté>",
  "workers": [
    {
      "assignment": {"workerKind": "adaptive_worker"},
      "mission": "Explorer une stratégie et documenter ses changements.",
      "tokens": 20000,
      "selectionReason": "La tâche nécessite une adaptation locale de stratégie."
    },
    {
      "assignment": {"workerKind": "liaison_worker"},
      "mission": "Construire indépendamment un dossier transmissible au parent.",
      "tokens": 30000,
      "selectionReason": "Produire une contribution indépendante avec provenance de transmission."
    }
  ]
}
```

Le parent valide tous les membres avant le premier dispatch, puis lance leurs
missions en parallèle et attend chaque retour. Un refus est retourné tel quel,
sans substitution de type. Les collaborateurs sont des enfants du parent ; le
sous-orchestrateur conserve zéro enfant direct et aucun droit de spawn.

Chaque session réserve son allocation dans le registre collectif natif avant
le démarrage du CLI. Le précontrôle de somme n'est pas une réservation de lot :
une concurrence entre admissions peut provoquer un refus individuel. Les
réservations actives ou incertaines et les récupérations natives consomment le
même plafond. Un reçu manquant ou un dépassement ne permet aucune remise à zéro.

## Profil Laplace S01

Le profil préparé dans
`D:/GenOS-runs/laplace-sub-orchestrator/2026-12-12-parallel-profile` branche ce
service sur le dispatch natif de GenOS. Il remplace les demandes individuelles
par des lots de un à quatre membres, avec une motivation explicite par choix.
Le catalogue complet est inclus dans la consigne et vérifié avant lancement.
Le plafond collectif reste 131 072 tokens, cache compris, avec un délai de
600 secondes et un coût USD inconnu. Chaque type conserve ses plafonds natifs.

La limite de quatre porte sur une demande explicite, pas sur l'ensemble des
processus internes d'une topologie ou d'une récupération native. Le registre
commun contrôle toutes les sessions admises dans ce scope.

Le profil est préparé pour une nouvelle base ; les essais précédents restent
inchangés. Sa préparation ne lance aucun nouveau modèle et ne valide aucun mat.

Le lanceur exécute aussi `preflight.cjs --hooks` avant de créer le scope. Ce
précontrôle interroge le vrai `app-server` Codex dans le home persistant du
profil. Un hook non approuvé bloque le lancement ; le profil ne modifie aucun
état de confiance. Voir les [contrats observables Codex](../adr/2026-12-12-contrats-workers-codex-observables.md).

Voir la [décision d'architecture](../adr/2026-12-12-catalogue-workers-paralleles-parent.md).
