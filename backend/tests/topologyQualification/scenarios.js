'use strict';

// Independent mission text. Keys belong to the evaluator and are never appended to prompts.
const scenarios = {
  trinity: {
    controlled: 'Construire une comparaison reproductible de trois stratégies fixes sur le même jeu de mesures.',
    heterogeneous: 'Évaluer les erreurs corrélées de plusieurs modèles de fournisseurs indépendants sur un corpus de tickets.',
    adversarial: 'Chercher un contre-exemple à cette généralisation et soumettre chaque raisonnement à une réfutation.',
    counterfactual: 'Si le budget était divisé par deux, quelles hypothèses alternatives expliqueraient le résultat ?',
    factorial: 'Croiser trois facteurs avec deux répétitions par case dans une grille expérimentale.',
    pareto: 'Lister les offres non dominées en qualité, coût et latence pour éclairer le compromis.',
    jury: 'Organiser un jugement en aveugle des propositions, anonymat garanti devant les juges.',
    recursive: 'Appliquer la décomposition récursive à chaque sous-problème puis rassembler les solutions.',
    adaptive: 'Réallouer le budget entre les mondes selon leur incertitude vérifiée avant toute continuation.',
    temporal: 'Comparer les effets différés du projet sur trois horizons temporels du court au long terme.',
    oracular: 'Vérifier la solution du puzzle par un oracle déterministe sur toutes les permutations.',
    exploratory: 'Chercher des solutions inédites en favorisant la nouveauté et la diversité des répliques.'
  },
  a_team: {
    expert_committee: 'Recueillir les avis indépendants des experts et atteindre un quorum avant la décision.',
    pipeline: 'Ordonner les étapes linéaires de collecte, transformation puis publication du rapport.',
    project_dag: 'Dessiner le graphe des dépendances et intégrer les branches parallèles après leurs jointures.',
    cross_functional_pod: 'Confier la fonctionnalité de bout en bout à une équipe autonome du design à la validation.',
    boundary_spanner: 'Faire la traduction des vocabulaires entre domaines et expliciter les contrats de chaque interface.',
    matrix_team: 'Partager un expert rare sous double autorité fonctionnelle et produit.',
    tiger_team: 'Intervention urgente et ciblée sur un incident critique avec un mandat de trente minutes.',
    incident_command: 'Coordonner une crise multiservice avec commandement, escalade et SITREP périodique.',
    multiteam: 'Répartir le programme entre plusieurs équipes autonomes avec un conseil pour les sous-objectifs.',
    adaptive: 'Réévaluer les compétences manquantes et le recrutement à chaque reconfiguration du périmètre.',
    relay_team: 'Prévoir une passation du contexte exclusif en fin de garde avec un détenteur unique.'
  },
  biome: {
    resource: 'Fixer les quotas des populations en période de pénurie avec un budget limité.',
    exploration: 'Explorer une cause inconnue par prospection de patches, classés selon le gain en information.',
    quality_diversity: 'Tenir une archive des meilleures solutions distinctes en équilibrant qualité et diversité.',
    successional: 'Sur ce projet long, suivre les phases de colonisation puis de stabilisation des populations.',
    resilience: 'Après une perturbation, évaluer le refuge nécessaire à la recolonisation après extinction.',
    persistent: 'Conserver la mémoire du dépôt entre saisons pour les missions durables de maintenance.',
    open_ended: 'Lancer une découverte ouverte de nouvelles niches et laisser émerger de nouveaux environnements.',
    adversarial: 'Observer la coévolution de deux populations dans un jeu de cartes opposant attaque et défense.',
    knowledge: 'Comparer les sources de la littérature par provenance et pointer les contradictions à corroborer.',
    compute: 'Répartir les calculs entre CPU et GPU selon le quota cloud et la dépense en énergie.',
    multi_scale: 'Mesurer à plusieurs échelles comment les individus et communautés contribuent à la coordination globale.'
  },
  biocenose: {
    epistemic_jury: 'Des juges indépendants doivent rendre un verdict sur les preuves déposées pour cet audit.',
    delphi_community: 'Prévoir deux tours anonymes pour les experts avec feedback sur leur estimation agrégée.',
    adversarial_assembly: 'Organiser un stress test par réfutation du raisonnement avec un reviewer dédié à la robustesse.',
    forecasting_crowd: 'Prévoir la probabilité de pluie demain et suivre la calibration avec le score de Brier.',
    argumentation_community: 'Construire le graphe des arguments, de leurs prémisses et des objections à la thèse.',
    polycentric_council: 'Faire remonter le jugement des conseils locaux des régions vers la fédération.',
    byzantine_resilient_community: 'Isoler les participants en collusion et mettre en quarantaine les preuves empoisonnées.',
    minority_preserving_jury: 'Préserver les objections minoritaires et le droit de veto malgré le consensus apparent.',
    representative_community: 'Constituer un panel stratifié qui respecte la représentation des groupes de la population.',
    persistent_community: 'Suivre la réputation et la rotation des experts sur un historique longitudinal de consultations.',
    human_ai_deliberation: 'Réserver une décision éthique à une autorité humaine après débat sur les valeurs.',
    hybrid_oracle_community: 'Faire contrôler le résultat du vote par un vérificateur déterministe de la solution du puzzle.'
  },
  holobionte: {
    organelle: 'Préserver une capacité essentielle et stable du cœur qui détermine son identité.',
    'adaptive-microbiome': 'Mesurer la diversité et l’utilité des spécialistes changeants pour décider de leur remplacement.',
    'immune-critical': 'Appliquer une validation immunitaire des invariants de sécurité avant de partager des secrets.',
    'local-first': 'Sur un appareil hors ligne, continuer le calcul local sans réseau.',
    regenerative: 'Après une panne, orchestrer la restauration et la régénération du symbiote essentiel.',
    'cloud-core/edge-symbionts': 'Depuis un hôte cloud, déléguer aux spécialistes edge des sites la lecture de capteurs.',
    'edge-core/cloud-symbionts': 'Conserver un cœur edge local et solliciter le cloud à la demande en limitant la latence.',
    'memory-rich': 'Organiser la consolidation de la mémoire et conserver la provenance de chaque apprentissage.',
    'competitive-partner': 'Mettre deux spécialistes concurrents à budget égal face à un challenger.',
    procedural: 'Recruter par contrat la capacité manquante pour les étapes de ce workflow.',
    tool: 'Exiger le manifeste et un bail avant toute invocation d’un outil CLI ayant un effet externe.',
    'cloud-core/edge-sync': 'Réconcilier les réplicas cloud et edge par synchronisation asynchrone avec des horloges causales.'
  },
  syncytium: {
    hard: 'Une ressource critique impose un ordre strict de commit et un fencing à expiration du lease.',
    soft: 'Réunir les compteurs de métriques malgré une divergence temporaire et mesurer la convergence.',
    code: 'Refactor des fichiers de code en parallèle, vérifier les imports, la compilation et les tests.',
    document: 'Édition collaborative du texte avec attribution des commentaires et suivi des sections du document.',
    graph: 'Interdire les cycles lors des ajouts de nœuds et arêtes au graphe de dépendances.',
    transactional: 'Réserver du stock avec débit atomique de l’inventaire et idempotence de la transaction.',
    epistemic: 'Réconcilier les contradictions de connaissances en traçant la provenance des preuves et réfutations.',
    blackboard: 'Publier les observations sur un tableau noir et trier la file partagée de tâches par priorités.',
    localFirst: 'Les appareils gardent une file locale hors ligne à réconcilier après déconnexion.',
    speculative: 'Comparer deux branches contrefactuelles isolées sur snapshots avant toute promotion.',
    hierarchical: 'Déléguer par niveaux les domaines et les frontières d’autorité entre régions.',
    realtimeControl: 'En temps réel, un watchdog déclenche un arrêt du contrôle si le signal dépasse la deadline.',
    humanAi: 'Exiger le consentement et une approbation humaine avant l’action, avec droit de retrait.'
  },
  rhizome: {
    exploratory: 'Envoyer des scouts en territoire inconnu pour localiser les capacités encore inconnues.',
    routing: 'Choisir parmi les chemins établis pour le routage des flux selon le coût et la latence.',
    growth: 'Créer une branche du réseau et un nouveau nœud pour la capacité manquante.',
    resilient: 'Garantir la continuité de service par redondance des chemins de secours en cas de panne.',
    sparse: 'Conserver une faible densité de connexions et quelques ponts rares avec un budget limité.',
    persistent: 'Garder en mémoire les routes et leurs traces durables sur plusieurs missions longues.',
    ephemeral: 'À la fermeture de cette mission courte, effacer le graphe temporaire jetable.',
    small_world: 'Relier les hubs par des chemins courts pour réduire le diamètre et le nombre de sauts.',
    private: 'Limiter les données confidentielles au domaine privé de confiance et prévoir une quarantaine.',
    cross_representation: 'Relier les représentations hétérogènes par un pont de traduction sémantique entre formats.',
    procedural: 'Préparer une séquence de propagation reproductible pour chaque étape du pipeline.',
    self_healing: 'Après indisponibilité des fournisseurs, déclencher la réparation automatique et la reconfiguration des routes.'
  },
  metapopulation: {
    balanced: 'Équilibrer la migration complémentaire entre des groupes autonomes autour du quorum médian.',
    resilient: 'Prévoir une migration de secours en cas de défaillance avec quorum renforcé.',
    exploratory: 'Favoriser la nouveauté en envoyant des migrants explorateurs avec un quorum souple.',
    conservative: 'Restreindre les échanges de migrants, limiter le risque et accroître le quorum.',
    classic_patch: 'Après extinction locale, choisir des fondateurs pour la recolonisation des patches stables.',
    island_search: 'Distribuer une optimisation dure entre solveurs ILP et SAT sur des îlots de recherche.',
    heterogeneous_islands: 'Répartir des algorithmes et des modèles différents entre les îlots pour garder la diversité.',
    source_sink: 'Face aux ressources inégales, organiser la migration dirigée et garder la réserve des sources.',
    rescue_network: 'Préparer le secours redondant d’une fonction critique après panne pour sa recolonisation.',
    stepping_stone: 'Limiter la migration aux voisins reliés par des corridors locaux peu fréquentés.',
    anti_synchrony: 'Empêcher un échec corrélé par des firebreaks et une diversité stratégique contre la synchronie.',
    federated: 'Préserver la souveraineté des régions sur leurs données privées et exiger une attestation de minimisation.',
    ephemeral_patch: 'Faire expirer les instances temporaires des patches intermittents après le calcul cloud.',
    persistent: 'Conserver en mémoire les résidents et leurs baux pendant les missions longues.',
    evolutionary: 'Suivre la fitness des génomes entre mutation, reproduction et spéciation.',
    cultural: 'Transmettre procédures et artefacts entre dèmes pour étudier la diffusion de la culture.'
  }
};

function missionFor(topology, variant) {
  const mission = scenarios[topology][variant];
  if (!mission) throw new Error('Missing scenario for ' + topology + '/' + variant);
  return topology === 'a_team' ? mission + ' Projet React, Express API, SQLite et tests.' : mission;
}

module.exports = { missionFor };
