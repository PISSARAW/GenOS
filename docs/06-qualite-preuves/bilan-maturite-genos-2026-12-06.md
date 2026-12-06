# Bilan de maturité de GenOS — 6 décembre 2026

- **Statut** : audit du dépôt et consolidation ; aucune certification ni promotion de capacité.
- **Référence initiale** : branche `v3`, HEAD `a939c29de`, douze commits devant `origin/v3` après fetch, aucun commit distant manquant.
- **Arbre initial** : 461 chemins modifiés ou non suivis ; le HEAD seul ne décrit donc pas les sources auditées.
- **Périmètre** : code et registres Node/Rust, interfaces, concepts, preuves versionnées, modifications en attente et tests locaux Windows.
- **Inventaire individuel** : [registres complets](inventaire-maturite-2026-12-06.md), reproductibles par `node scripts/docs/generate-maturity-review.cjs --date 2026-12-06`.

## 1. Verdict sur le produit

**GenOS est une alpha d'intégration avancée.** Son noyau possède des mécanismes exécutables substantiels : contrats, missions supervisées, capsules, budgets, journaux, preuves, refus, reprises et méthodes déterministes. Plusieurs parcours sont démontrés avec de vrais processus et des fournisseurs locaux. Il existe aussi une grande surface expérimentale, dont les bénéfices généraux et la tenue dans le temps restent à établir.

Le niveau le plus étayé est celui d'un **runtime local gouverné pour tâches bornées**, avec des contrôles de provenance et de résultat. Le dépôt ne suffit pas à qualifier un agent autonome général qui apprend durablement, choisit toujours la bonne organisation et améliore plusieurs projets sans supervision.

**La sécurité de livraison présente une dette prioritaire ouverte** : 55 alertes Dependabot sur `v3`, dont 18 élevées ; npm classe aussi `cross-spawn` critique dans les graphes backend et MCP. Le [relevé détaillé des dépendances](dependances-et-alertes-securite-2026-12-06.md) distingue ces résultats des tests fonctionnels verts.

Trois maturités doivent rester séparées :

| Question | État observé |
| --- | --- |
| Le mécanisme logiciel existe-t-il ? | Oui pour une grande partie du noyau ; couverture hétérogène pour les concepts avancés. |
| Une tâche précise fonctionne-t-elle avec des preuves ? | Oui pour plusieurs missions et méthodes, avec des succès et des refus documentés. |
| Le mécanisme apporte-t-il un bénéfice général, durable et reproductible ? | Non établi à l'échelle de GenOS ; certaines petites campagnes apportent des indications locales. |

Les anciennes notes ne sont pas cumulables en un pourcentage global. Un `C3` worker, un `C3` stewardship, `ready` et `implemented` n'ont pas la même définition. Aucun « GenOS achevé à 95 % » ne peut être déduit de ces registres.

## 2. Méthode et limites de cet audit

L'examen confronte les inventaires exécutables, leurs résolveurs, les services consommateurs, les migrations et routes ajoutées, les tests et les rapports de campagnes. Les résultats d'octobre et novembre restent des **preuves historiques sur leurs sources et leur environnement**, pas des requalifications du checkout du jour.

Le relevé individuel annexe couvre les 712 entrées canoniques, les 187 concepts runtime, les 550 entrées du graphe, les 420 concepts philosophiques, les 51 capacités, 20 workers, 20 organisations, 29 relations, 99 variantes et 95 stratégies. Ces registres se recouvrent : **leurs volumes ne s'additionnent pas**. Le générateur lit des déclarations ; il ne lance ni 712 missions ni une validation indépendante de chaque concept.

Les matrices historiques [1–7](audit-concepts-01-07.md), [8–15](audit-concepts-08-15.md), [16–19](audit-concepts-16-19.md) et [20–23](audit-concepts-20-23.md) conservent leur détail antérieur. Ce bilan les complète avec les développements ultérieurs et signale les limites qui subsistent. Aucune conclusion d'absence de fonctionnalité ou de code inutile ne repose sur un simple compte d'imports.

Vocabulaire de ce rapport : **documentaire**, **primitive locale**, **intégré**, **qualifié sur un périmètre borné**, **terrain longitudinal**. Un domaine peut contenir plusieurs de ces niveaux. « Qualifié borné » porte exclusivement sur le contrat et les cas cités ; il ne signifie pas production générale.

L'audit ne lance aucune nouvelle campagne payante ou longue d'inférence, ne certifie pas Linux, n'effectue pas de pentest externe, inclut finalement la lecture authentifiée de Dependabot après le premier push, puis trois audits npm, et ne déduit pas la vérité d'un contenu de sa signature. Les contrôles exécutés le 6 décembre sont consignés en section 10.

## 3. Taille réelle et couverture déclarée

Les comptes proviennent du [générateur technique](../../scripts/docs/generate-technical-inventory.js), du résolveur canonique, du registre philosophique normalisé et de la matrice d'accès.

| Registre | Compte observé | Sens exact |
| --- | ---: | --- |
| Inventaire humain canonique | 712 entrées, 658 identifiants distincts, 24 domaines | Vocabulaire demandable, avec répétitions entre domaines. |
| Concepts runtime / graphe | 187 / 550 | Déclarations de capacités, méthodes, contraintes et liens ; pas 737 comportements indépendants. |
| Philosophie | 420 | 195 `reference-only`, 222 `bounded-audit`, 3 `runtime-capability`. Aucun droit accordé. |
| Capacités topologiques | 51 | 29 `operationnel`, 20 `partiel`, 2 `conceptuel` selon le câblage déclaré. |
| Topologies / variantes | 8 / 99 | Organisations et profils ; les variantes n'ont pas toutes une campagne propre. |
| Organisations Node | 20 | Politiques de communication/routage, distinctes des huit topologies. |
| Workers / relations | 20 / 29 | Contrats de kind / types d'arêtes persistées. |
| Stratégies | 95 | 263 références à 230 primitives distinctes ; disponibilité déclarée, pas efficacité garantie. |
| Outils backend / catalogues MCP | 185 / 57 + 57 | Dispatch interne / définitions publique partagée et fallback. L'exposition dépend du lease. |
| Services JavaScript | 1 355 directs / 3 909 récursifs | Fichiers `.js`, pas un compte de services actifs. |
| Contrôleurs JavaScript | 77 directs / 93 récursifs | Même réserve. |
| Handlers biomimétiques | 104 clés / 93 fichiers | Un fichier peut porter plusieurs handlers ; un handler peut être une simulation. |
| Workspace Rust | 20 membres | 18 crates sous `crates/` et deux packages ; tests et raccords de portée distincte. |

La couverture canonique résout 194 entrées vers le registre runtime, 323 vers une capacité, 69 vers une lecture philosophique, 2 vers le graphe, 23 vers un contrat worker, 25 vers son cycle, 33 vers une interface, 17 vers la chaîne centrale et 26 vers un adaptateur. Le résolveur trouve ainsi une référence pour chaque entrée. **Cela ne démontre pas 712 concepts implémentés** : plusieurs alias aboutissent au même contrôle et certaines références sont seulement contractuelles.

Les 187 concepts runtime et les 550 entrées du graphe renvoient tous `ready`. Dans le [graphe de capacités](../../backend/src/services/capabilityGraphService.js), cette valeur appartient notamment à `DEFAULT_META`. Ce drapeau de catalogue ne discrimine donc pas la maturité produit et ne constitue pas un résultat de test. L'annexe le restitue fidèlement ; les niveaux du présent bilan reposent sur les parcours et preuves explicités.

## 4. Les 24 domaines conceptuels

Chaque ligne indique la maturité dominante et ses frontières. L'annexe énumère individuellement tous les termes de chaque domaine, avec leur cible et leur restriction de résolution.

| Domaine | Maturité et acquis | Limite déterminante / prochain niveau |
| --- | --- | --- |
| Principes fondateurs | Intégrés ; missions, autorité, budgets, preuves et refus ont des parcours bornés. Les requalifications [du 4 novembre](requalification-principes-fondateurs-2026-11-04.md) et [du 6 décembre](requalification-principes-fondateurs-2026-12-06.md) portent sur onze preuves et dix-neuf principes dans leur protocole. | Ne pas étendre le résultat à toute surface, tout provider et toute promotion ; maintenir un contrat produit minimal figé. |
| Biologie computationnelle | Primitives Rust et intégrations durables : cellules, expression, différenciation, division, reproduction, régulation, dormance, régénération et reçus. Voir [maturité biologique](../01-concepts/biomimetisme/maturite-biologique.md). | Les mécanismes ne constituent pas une biologie réelle ; multi-instance, bénéfice adaptatif et chaîne Node/Rust ne sont pas universellement qualifiés. |
| AgentDNA / génome | Formats, canonicalisation, empreintes, signatures, sections, migration, héritage et provenance sont implémentés. Hachimoji dispose d'un catalogue et de contrôles de migration/parité. | Une identité signée ne prouve ni une compétence ni un apprentissage ; vérifier compatibilité, confiance et artefacts par version. |
| Épistémologie | Claims, hypothèses, états, falsification, reçus, indépendance déclarée, calibration et gates sont exécutables. EVIDENCE apporte un protocole révisable. | Le contenu et la fiabilité des capteurs/oracles restent des hypothèses explicites ; aucun gate unique ne couvre tout le produit. |
| Cognition / conscience / mental | Attention, perception, réflexion, modèle de soi et métacognition ont des projections et indicateurs logiciels ; AGOW possède des scénarios exécutés. | Une métrique n'établit ni conscience phénoménale, ni qualia, ni compréhension générale ; ces notions restent interprétatives. |
| Mémoire / plasticité | Épisodes, graphes, vecteurs, rappel situationnel, mémoire procédurale, consolidation et transmission ont des services et des preuves locales. | Les extensions installées, la qualité du rappel, la rétention, l'acquisition puis le transfert de compétence se qualifient séparément. |
| Coordination collective | Signal Plane, ACK, maillage, organisations, liens sociaux et obligations sont raccordés. G-CIR, GNS, AGOW et SHEV couvrent des responsabilités différentes. | Un signal livré ou une relation active ne prouve pas sa consommation, l'indépendance des agents ou l'effet collectif. |
| Créativité / recherche | NCE, Natural Search, candidats, expériences discriminantes, méristème/cambium et réparation existent sur des classes bornées. | Originalité, recherche autonome et progrès scientifique général sans oracle explicite restent non établis. |
| Physique computationnelle | Coûts, ressources hôte, pression, seuils, inertie/friction et blast radius servent au contrôle. | Heuristiques de logiciel ; pas des lois physiques, pas une mesure d'énergie sans capteur. |
| Orchestration | Missions, stratégies, workflows, sous-orchestration, capsules, forks, journaux, reprise, bisection et rollback ont des chemins exécutables. | Pas de reprise transparente de toute mémoire de processus ou de tout effet externe ; chaque adaptateur a ses garanties. |
| Topologies | Huit runtimes et adaptateurs ; clôture canonique et identité des preuves renforcées dans le lot consolidé. | L'existence des 99 variantes ne démontre ni leur utilité comparative ni leur capacité à toute mission. Voir section 5. |
| Organisations dynamiques | Vingt profils Node et des algorithmes/routages bornés ; communication, scopes et refus testables. | Pas vingt collectifs autonomes entièrement évalués ; ne pas supposer une parité Rust universelle. |
| Capacités topologiques | Contrat de 51 capacités ; matrice d'accès détaillée en annexe. | Vingt restent partielles et deux conceptuelles ; requérir une capacité ne crée pas son handler, son lease ou son oracle. |
| Workers | Vingt types Node avec méthodes natives et qualification minimale de mission/oracles sur les tâches publiées. | `genos-worker` Rust fournit des contrats et primitives, pas le dispatcher des workers Node ; compétence libre non garantie. |
| Cycle d'un worker | Chargement identité/mission/autorité, action, reçus, revue et terminaison ont des points d'intégration. | Ce n'est pas un automate universel imposant toutes les étapes à tous les workers ; certaines politiques sont propres à la méthode. |
| Biomimétisme sensoriel | Foraging, navigation, fovéation et sens spécialisés disposent de primitives, handlers ou adaptateurs. | Plusieurs sens restent des modèles de signaux ou simulations ; l'incarnation et l'acquisition physique complète ne sont pas établies. |
| AEIS | Antigènes, sélection, mémoire, quorum, reçus, contre-épreuves, obligations et ré-arbitrage implémentés sur périmètres bornés. | L'oracle, son indépendance et son domaine restent essentiels ; pas d'immunité générale à l'hallucination ou à l'attaque. |
| Nosologie | Catalogue de 28 conditions / neuf familles, détection et traitements logiciels autorisés, surveillance et quarantaine. | Analogies de pannes, pas diagnostic médical ; toute thérapie dépend du scope et de l'autorité, sans guérison générale garantie. |
| Mondes possibles | Branches, états, snapshots et replays réels ; ontologie et causalité ont aussi des audits descriptifs. | Rejouer un état ne prouve pas une causalité externe ; l'accessibilité philosophique n'est pas une simulation complète du monde. |
| Philosophie | 420 contrats descriptifs ou audits bornés ; normalisation et dispositions vérifiables. | 195 références sans service métier exécutable ; aucun des 420 contrats n'autorise une promotion ni ne prouve une thèse. |
| Interfaces | REST, gRPC, MCP stdio, CLI, Studio, providers et SQLite sont présents. Des parcours de navigateur et multiprocessus sont documentés. | Couverture différente selon interface, runtime et lease ; une API locale verte ne qualifie pas tous les clients ou providers. |
| Sécurité / gouvernance | Tenancy, scopes, Cedar, authentification, approbations, validation des chemins, SSRF, signatures et audit ont des mécanismes. | Worktree/copie/VFS ne forment pas une sandbox OS universelle ; certification et audit externe non réalisés ; alertes de dépendances ouvertes détaillées dans l’annexe. |
| Exploitation / résilience | Heartbeats, WAL, leases, fencing, retries, dead-letter, restauration, daemon et reprise de plusieurs processus démontrables. | Pas de preuve globale de haute disponibilité, restauration après perte physique de disque ou tolérance à toute partition réseau. |
| Chaîne centrale | Mission → contrat → autorité/lease → exécution → reçus → preuve → décision est une architecture concrète sur plusieurs parcours. | La chaîne n'est pas un pipeline unique qui couvre automatiquement tous les termes et tous les effets ; toute transition garde ses gates. |

## 5. Les huit topologies et les systèmes transversaux

| Topologie | Variantes | Ce qui existe | Ce qui empêche une qualification générale |
| --- | ---: | --- | --- |
| Trinity | 12 | Mondes isolés, comparaison, jury, budgets, reçus et promotion ; clôture synchrone exigeant le verdict natif. | Diversité réelle et supériorité sur un bras unique à coût égal non garanties ; certaines preuves ne couvrent que la procédure testée. |
| A-Team | 11 | WorkGraph, spécialités, étapes, handoffs, acceptations, qualité et reprise. Missions réelles documentées et clôture native multiprocessus. | Indépendance et qualité des spécialistes ne résultent pas de leurs rôles ; multiteam exige un exécuteur explicite. |
| Biocénose | 12 | Délibération, quorum, arguments, contraintes, veto et adaptateurs de mission. | Les refus historiques des missions complexes restent des résultats ; pas de réussite générale obtenue par consensus. |
| Holobionte | 12 | Hôte/symbiontes, contrats d'admission, santé, dysbiose et cycle durable ; [qualification bornée](qualification-holobionte-2026-10-20.md). | Un symbionte disponible n'est pas un solveur correct ; bénéfices à démontrer par ablation et tâche. |
| Syncytium | 13 | État partagé, schémas, opérations, invariants, validation sémantique et preuves de complétion. | Cohérence d'état distincte de vérité métier ; la campagne générale des 53 missions n'est pas attestée par l'index. |
| Biome | 11 | Niches, allocation, foraging, reçus et cycle de clôture ; mécanismes de budget explicites. | Allocation et santé écologique ne démontrent pas le résultat des workers ni un optimum de ressources. |
| Rhizome | 12 | Branches, routage par capacités, traces, politiques de merge et restauration transactionnelle. | Croissance décentralisée et adaptation utiles restent à comparer à des baselines ; compatibilité déclarée insuffisante. |
| Métapopulation | 16 | Dèmes, migration filtrée, évaluations locales, résilience régionale, persistance et recolonisation. | La migration d'une idée exige une validation locale ; pas de généralisation multi-sites acquise par un test local. |

Sources : [contrats topologiques](qualification-contrats-topologies-2026-10-20.md), [clôture biologique](../02-orchestration/cloture-missions-biologiques.md), [topologies](../02-orchestration/topologies/README.md), [registre des variantes](../../backend/src/services/morphogenesis/registry/variantCatalog.js). Les modifications consolidées comprennent `publicTopologyCompletionService`, `topologyLifecycleService`, la vérification des preuves workers et la séparation identité de mission / TeamRun / alias comparatif.

| Système transversal | Maturité observée | Frontière restante |
| --- | --- | --- |
| Garage Fabric | File SQLite, réservation, capacité, leases et douze politiques intégrés ; snapshot/freeze/thaw et refus testables. | Un slot réservé ne signifie ni démarrage réussi ni tâche vérifiée ; exploitation réseau et gains de débit à mesurer. |
| Morphogenèse | Planification et transformations gouvernées ; deux [missions réelles de remplacement automatique](qualification-morphogenese-automatique-sept-protocoles-2026-11-04.md) sur A-Team. | Remplacement d'un membre en attente dans un périmètre éligible ; aucune reconfiguration universelle ni gain causal général établi. |
| Ontogenèse / stewardship | Responsabilités, observations, ACT/OBSERVE/LEARN/NO_CHANGE, délégation, intégration et mémoire persistées. | Boucle longitudinale multi-projets avec apprentissage et effet durable encore non qualifiée globalement. |
| GNS | Signaux scopés, physiologie, graphe, capteurs Garage, politiques signées, régulation et suivi local. | Santé/pression ne prouvent pas diagnostic causal ou gain métier ; [banc synthétique](qualification-gns-2026-11-02.md) distinct de production. |
| G-CIR / obligations | Graphe causal et obligations versionnées utilisables pour organiser les contrôles. | Un graphe explicite ne prouve pas la vérité des dépendances ou la résolution effective des obligations. |
| AGOW | Cycle observation/candidats/arbitrage, prédictions et missions subset-sum avec oracles ; [réfutations natives](refutations-natives-agow-2026-11-02.md). | Ne transforme pas toute observation en gain cognitif ni en crédit GVX. |
| SHEV | Mandat, observation, consentement, effet, révocation et reprise ont des contrats locaux et un protocole terrain. | La tenue longitudinale et l'effet causal sur plusieurs projets restent à établir selon le protocole publié. |
| GVX | Ledger, candidats de développement, expériences, reçus signés, politiques AGOW, consolidation et monitoring. | Amélioration générale et transfert de compétences ne se déduisent pas du stockage de reçus ; domaine de l'évaluateur explicite. |
| GQWF | CAS, racines immuables, overlays, échange, matérialisation et promotion conditionnelle ; opt-in. | Ne capture pas le noyau OS, les sockets ou processus ; ne remplace pas globalement les snapshots historiques. |
| GQEL | V1 heuristique, V2 ancrée et intégrations de génération/relecture réelles ; défauts de citations et reprise ont des tests. | Scores internes et reviewers ne démontrent pas qualité artistique universelle ni gain causal à budget égal. |
| ETT / pensée endogène | Détection, admission, queue, cycles, vérification, apprentissage et reprise sont exécutables sur fixtures. | La campagne scientifique de bénéfice sur corpus réservé n'est pas établie par [la qualification fonctionnelle](qualification-pensee-endogene-2026-10-20.md). |
| NCE / Natural Search | Recherche contrôlée, production/recombinaison de candidats, mémoire culturelle et expériences bornées. | Pas de démonstration générale de créativité émergente ou découverte scientifique autonome. |
| Organisme procédural / mathématique | Graphes, interprètes, calcul exact, preuve et solveurs bornés ; Lean peut être un oracle réel. | Une preuve arithmétique ou une règle typée ne démontre pas raisonnement général ou invention de théorèmes. |
| AgentGit | Histoires, branches, merges, diffs cognitifs, rebase, checkpoints, provenance et opérations gouvernées. | Les états agentiques ne sont pas une capture exhaustive du modèle ou de son fournisseur ; effets et merges exigent leurs preuves. |
| GCI | Exports, résolution, lockfile, adoption/révocation et adaptateurs Linked/Embedded/Managed ; pilote PROMOTION_GATE. | [Pilote externe complet](../03-reference/gci.md) à qualifier ; sandbox et handlers injectés, révocation hors ligne après synchronisation. |

### Les sept protocoles ne sont pas sept produits autonomes

Leurs [références](../03-reference/protocoles-des-missions-runtime.md) et [preuves multiprocessus](protocoles-missions-runtime-2026-11-02.md) décrivent des garanties distinctes. Les missions Rust hiérarchiques ont aussi des [qualifications d'inférence réelle](missions-llm-hierarchiques-rust-2026-11-04.md), qui ne remplacent pas le dispatcher Node.

| Protocole | Mécanisme concret | Limite à conserver |
| --- | --- | --- |
| EVIDENCE | Claim lié à artefact/base/environnement/prédicat, contestation, réfutation et invalidation des dépendants. | Les démonstrateurs IPC ne qualifient pas une fédération réseau ni tous les anciens gates. |
| CONTINUITY | Identité, propriétaire, succession, fence, transfert et effets durables. | Une opération à effet inconnu ne doit pas être rejouée aveuglément ; pas de capture de tout état OS. |
| MORPH | Admission, participants, conservation, coordination 2PC et mutation de graphe sous autorité. | Transaction gouvernée distincte de l'utilité de la nouvelle organisation. |
| OMEGA | Programme admis, READ/SELECT/INFER/CHECK/EMIT, sorties durables et reprise. | Références installées et autorité requises ; pas exécution arbitraire de tout outil. |
| GQWF Exchange | Échange de racines, preuves du récepteur, intention de publication et CAS de tête. | Recevoir des octets ne prouve pas leur qualité ni une promotion autorisée. |
| SYNAPSE | Déclaration de contexte, delta, application, accusés, conversations et dictionnaires. | Accusé d'application différent d'accord sémantique ou preuve de vérité. |
| ALLOSTASIS | Allocation, consommation, exposition inconnue, libération et refus de dépassement. | Adapter l'admission ne prouve pas un bénéfice de survie ou d'efficacité. |

## 6. Workers et daemons

Les vingt kinds sont tous présents dans l'annexe avec famille, artefact et capacités. La [qualification minimale du 25 novembre](qualification-workers.md) rapporte vingt missions natives persistées et deux processus d'oracle par tâche ; les contrôles de fautes conservent les refus attendus. Le 6 décembre, `test_worker_compliance_native_missions.js` rejoue notamment vingt missions natives : **20/20 clôturées et acceptées, chacune avec deux processus d’oracle**, avec Lean disponible. Il ne faut pas lire ce résultat comme vingt agents spécialistes généraux.

| Worker | Capacité réellement bornée | Limite de compétence |
| --- | --- | --- |
| `scout_cell` | Scanner des littéraux et publier observation/provenance. | Lire une occurrence ne vérifie pas son interprétation. |
| `resident_daemon` | Surveiller échantillons/territoire et produire un dossier. | Kind worker distinct de l'ensemble du service daemon résident. |
| `bounded_worker` | Exécuter un sous-problème avec scope, artefact et preuve. | Le résultat dépend de la méthode et de l'oracle installés. |
| `adaptive_worker` | Modifier sa stratégie de recherche dans le problème testé ; LPT sept → optimum six documenté. | Adaptation déterministe locale, pas apprentissage général. |
| `specialist` | Procédure ou proposition liée à une niche et son contrat. | Un nom de niche ne confère pas d'expertise. |
| `procedural_executor` | Procédures déterministes, dont subset-sum. | Classe d'entrées et limites algorithmiques explicites. |
| `symbiotic_worker` | Contribution sous contrat hôte. | Symbiose et gain mutuel ne sont pas déduits du rattachement. |
| `verifier_worker` | Vérification de procédures/résultats sous contrat. | L'indépendance de l'implémentation doit être démontrée. |
| `red_worker` | Chercher un contre-exemple dans un domaine borné. | Aucun certificat d'absence de défaut général. |
| `experimental_worker` | Expérience structurée et mesure de méthode. | Une mesure ne prouve pas optimum ni causalité générale. |
| `formal_worker` | Recompiler une preuve admissible avec prouveur configuré. | Le théorème formel et l'environnement de confiance bornent la conclusion. |
| `math_worker` | Calcul exact / certificat selon méthode enregistrée. | Pas un mathématicien universel ; forme et valeur contrôlées séparément. |
| `synthesis_worker` | Réunir claims avec provenance et conserver désaccords. | La synthèse ne tranche pas automatiquement la vérité. |
| `creative_worker` | Produire un candidat sous grille et contrat. | Originalité et valeur artistique indépendantes du format. |
| `medical_worker` | Rapport sur cas synthétiques et contrôles logiciels. | Aucune validation clinique réelle. |
| `recovery_worker` | Restaurer l'état autorisé et vérifier le résultat borné. | Ne garantit pas toute reprise de service ou perte physique. |
| `forensic_worker` | Structurer traces et causes déclarées. | Déclarer une cause n'établit pas sa causalité réelle. |
| `liaison_worker` | Préparer une passation et ses références. | `recipientAcknowledged: false` reste distinct d'une réception effective. |
| `teaching_worker` | Paquet pédagogique / transfert de procédure testable. | Pas un mentorat général mesuré sur plusieurs agents. |
| `sub_orchestrator` | Décomposer/déléguer sous quotas et réunir les enfants. | Profondeur, méthodes, baux et preuves limitent la délégation. |

Pour les daemons, **un seul archétype ResidentDaemon** porte dix familles : security, contract, dependency, documentation, historian, chaperone, metabolic, cross_repo, repair et deep_research. Le résident observe ; l'orchestrateur décide ; le worker intervient. L'auto-réparation historique ne doit pas contourner RepairEpisode et les gates.

La [campagne historique d'endurance](qualification-recherche-et-endurance-daemons-2026-11-25.md) rapporte trente minutes sur deux territoires, 362 observations et une reprise après arrêt réel et expiration normale du bail. La collecte HTTPS vérifie un littéral par deux processus et conserve `HYPOTHESIZED` / `mayPromote: false`. Deux domaines officiels d'un même projet ne deviennent pas deux sources éditoriales indépendantes. Cette preuve courte et bornée maintient **EXPERIMENTAL**, sans garantie 24/7.

## 7. Les 29 relations : état après les corrections consolidées

Le [rapport relationnel](audit-relations-inter-agents-2026-11-25.md) donne les sources et les tests. Sa section 2 est le constat **avant** correction ; ses sections 6–9 décrivent l'état livré. Le socle commun crée, persiste, relit et applique les contraintes de cycle de vie. Il ne suffit pas à qualifier la fonction métier propre à chaque arête.

| Type | État actuel du parcours | Limite restante |
| --- | --- | --- |
| `parent` | Projection de lignée et filtrage de dépendance ; parenté transitive renforcée. | L'intégration reproductive complète doit être qualifiée selon le chemin Node/Rust. |
| `child` | Lecture de filiation et contraintes historiques. | Pas de parcours d'éducation autonome dérivé de cette seule arête. |
| `sibling` | Parenté, coopération générique et interdiction reproductive. | Coopération spécifique entre apparentés non mesurée globalement. |
| `twin` | Liaison/séparation cohérentes et persistées après correction. | Couplage/transfusion ne constituent pas deux agents cognitivement fusionnés. |
| `ancestor` | Dépendance historique et calcul transgénérationnel borné. | La création de toute arête explicite d'ascendance n'est pas automatique. |
| `descendant` | Historique et contraintes de lignée. | Pas de qualification métier autonome propre à ce type. |
| `chimera` | Écriture atomique d'origines et relation. | Le handler reste une simulation, sans nouvel agent runtime synthétisé. |
| `plasmid` | Inscription/binding atomiques et réessai idempotent. | Chaîne d'assimilation runtime complète à qualifier par parcours. |
| `graft` | Socle et contrôle de dépendance ; refus de faux effet du handler. | Greffe relationnelle exécutée réellement non déduite d'un résultat construit. |
| `manager` | Projection organisationnelle et contrôle d'autorité séparé. | L'arête n'accorde aucun pouvoir autonome. |
| `subordinate` | Projection et profil inverse. | Une direction de lien n'est pas une délégation de mission. |
| `colleague` | Profil/routage et apprentissage par résultats attestés liés à la paire. | Travail commun complet avec assemblage distinct à qualifier. |
| `coworker` | Socle organisationnel et admission à l'apprentissage social. | Parcours métier spécifique non distinct du profil générique. |
| `collaborator` | Producteurs et consommateurs relationnels présents. | Répartir/assembler un résultat accepté ne découle pas de la création du lien. |
| `mentor` | Socle, profil et restrictions communes. | Enseignement → exercice → évaluation distincte → compétence durable reste un prochain P2. |
| `stranger` | Profil initial et réserves d'indépendance. | Les presets ne sont pas des mesures d'indépendance épistémique. |
| `friend` | Promotion fondée sur résultats signés de la paire, origines dédupliquées, révision possible. | L'amitié n'est pas une preuve de vérité ou un privilège. |
| `partner` | Sélection reproductive active, vérifications de parenté et d'identité. | Engagement de partenariat entre missions non qualifié globalement. |
| `bonded_partner` | Sélection prioritaire sous mêmes refus. | Maintien et dissolution d'engagements métier à compléter. |
| `neighbor` | Voisinage scopé ; déplacement préserve confiance, preuves et révocation. | Dynamique autonome et effet utile du voisinage non établis. |
| `temporary_ally` | Transitions persistées, validité temporelle et filtrage opérationnel. | Alliance métier de bout en bout à qualifier. |
| `guardian` | Tutelle HTTP, politique, demande, décision bornée, admission, révocation et reprise. | Qualification limitée à l'opération et au scope ; aucun pouvoir implicite. |
| `dependent` | Paire inverse persistée et admission sous tutelle. | Pas de délégation générale hors des opérations approuvées. |
| `client` | Demande, livraison versionnée, correction, acceptation, clôture, refus et reprise HTTP. | Artefacts UTF-8 bornés ; acceptation client différente de validation sémantique indépendante. |
| `supplier` | Partie fournisseur du même protocole transactionnel. | Pas de paiement ou livraison externe universelle. |
| `verifier` | Revue attestée, deux calculs natifs, source exacte, suivi et reproduction. | Contrat fini `euclidean_modulo_v1`, reçus `independent: false`, aucune promotion. |
| `reviewer` | Même cycle avec remarques et révision de source. | Pas de revue générale de texte/code qualifiée par ce seul protocole. |
| `adversary` | Challenge ne réfutant que sur témoin reproduit. | L'absence de témoin n'établit pas l'absence de défaut. |
| `rival` | Deux sources différentes évaluées, comparaison attestée. | Aucun gagnant ni avantage général déduit de la comparaison. |

Les correctifs P1 couvrent notamment relations révoquées/expirées, parenté transitive, atomicité/rejeu des opérations composées, confiance par preuves propres à la paire et préservation de l'historique lors des déplacements. Les trois parcours P2 sont **intégrés et qualifiables sur leurs contrats bornés** ; les 29 fonctions métier ne sont pas toutes qualifiées.

## 8. Ce que montrent réellement les expériences

| Expérience conservée | Résultat rapporté | Conclusion admissible |
| --- | --- | --- |
| [Workers natifs contre modèle direct, 25 novembre](../06-benchmarks/workers-natifs-modele-direct-2026-11-25.md) | 150 essais, 20 types ; sur les 69 essais comparables par bras : 66 corrects côté exécuteurs, 26 côté 7B direct ; faux succès 0 contre 36. | Les méthodes équipées et contrôlées sont utiles sur ce corpus. La plupart ne font pas d'inférence ; ce n'est pas un effet isolé de l'orchestration à appels identiques. |
| [Reprise de code, 25 novembre](../06-benchmarks/reprise-unique-worker-code-2026-11-25.md) | 1/3 sans reprise, 2/3 avec reprise autorisée ; aucune réussite récupérée par l'unique correction exécutée. | Chemin de réparation borné fonctionnel ; bénéfice causal de la réparation non démontré. |
| [Compétence, autopsie du 4 novembre](autopsie-competence-et-couverture-genos-2026-11-04.md) | Scores finaux 0/48 sans mémoire, 0/48 historique, 1/48 rappel, 18/48 synthèse, 18/48 hybride. | Les contrastes primaires ne sont pas soutenus ; le banc n'exécute pas tout le runtime autonome. |
| [GQEL V1 réel](experience-mission-scenario-gqel-2026-11-02.md) et [V2](experience-mission-scenario-gqel-v2-2026-11-02.md) | V1 : score interne 20 → 75, seuil 80 non atteint ; V2 : refus de plan, 12 appels, pas de scénario promu. | Génération/révision et refus observés ; le score interne et un essai ne prouvent pas un gain artistique causal général. |
| [Morphogenèse automatique, 4 novembre](qualification-morphogenese-automatique-sept-protocoles-2026-11-04.md) | Deux missions, remplacement de membre en attente, transition native et clôture sous sept protocoles. | Reconfiguration autorisée et réelle sur ce cas ; pas de supériorité statistique sur une organisation fixe. |
| [Allostasie, morphogenèse, ontogenèse](benefice-operationnel-adaptatif-2026-11-02.md) | Mécanismes rejoués, protocole comparatif encore borné/non confirmatoire. | Bénéfice général toujours non établi ; préserver les résultats défavorables. |
| [Daemons, 25 novembre](qualification-recherche-et-endurance-daemons-2026-11-25.md) | Trente minutes, deux territoires, reprise réelle et observations littérales. | Faisabilité opérationnelle locale, sans démonstration de service durable en production. |

Les annexes figées workers sont les exceptions déjà autorisées dans `.gitignore` et [l'index benchmarks](../06-benchmarks/README.md). L’audit ajoute uniquement le nouveau reçu de requalification des principes du 6 décembre, directement référencé par son rapport et explicitement admis par la politique de conservation et `.gitignore`. Aucun journal brut, base, secret ou binaire n’est ajouté au dépôt.

## 9. État de la préparation à une bêta

Le dossier [Core du 27 octobre](qualification-genos-core-2026-10-27.md) est historique. Ses erreurs de compilation, défauts de qualité et reprises ne doivent pas être présentés comme encore actuels sans réexécution. Inversement, leur correction locale ne suffit pas à déclarer une bêta.

| Critère de sortie | Évaluation du 6 décembre |
| --- | --- |
| Installation propre Windows/Linux | Environnement Windows existant contrôlé ; aucune nouvelle installation propre ni campagne Linux/Docker réalisée ici. |
| Gates complets sur la livraison | Résultats exacts de cette intervention en section 10 ; aucun passage ciblé ne remplace une suite globale. |
| Sécurité | Contrôles de refus et isolation testés ; 55 alertes Dependabot ouvertes et `cross-spawn` critique selon npm dans backend/MCP. Dette à traiter avant une livraison qualifiée ; aucun pentest externe. |
| Reprise réelle | Plusieurs scénarios à vrais processus et une campagne daemon courte sont documentés ; panne disque/OS et HA générales non qualifiées. |
| Utilisateurs extérieurs | Aucune campagne extérieure suffisante identifiée dans les sources examinées pour qualifier le produit complet. |
| Apprentissage / effet durable | Critères, mécanismes et petites expériences présents ; bénéfice longitudinal multi-projets non établi. |

Les instructions du dépôt évoquaient `.githooks/`, absent de ce checkout ; `AGENTS.md` et `.genos.md` sont corrigés. Des hooks locaux existent sous `.git/hooks/` ; leur pré-commit contrôle la taille des fichiers stagés. Le gate complet de complexité et de paramètres est donc lancé explicitement ici. Ces hooks locaux ne sont pas livrés par un clone ; une installation reproductible reste à prévoir. Ce bilan n'attribue pas à Git une protection qui n'a pas été constatée.

**La décision produit demeure alpha.** Une bêta peut viser un sous-ensemble explicite et vérifié du Core, avec capacités expérimentales identifiées et contrats de support/exploitation précis. Elle ne doit pas dépendre de la qualification de toutes les métaphores ou des 420 concepts philosophiques.

## 10. Vérifications exécutées le 6 décembre

Les journaux bruts restent locaux sous `.genos-agent-worlds/audit-2026-12-06/`, ignorés par Git. Les commandes sont précisées ci-dessous ; leurs sorties et codes de sortie sont conservés dans ce dossier. Leur présence n'est pas une attestation indépendante de cet hôte. Tous les résultats ci-dessous ont été relevés après terminaison des processus concernés.

Environnement observé : Windows, Node.js `v24.18.0`, Rust `1.97.1`, Python `3.12.10` ; Lean `4.34.0` utilisé par le rejeu des annexes formelles. Ce poste équipé ne remplace pas une installation propre de ces dépendances.


| Vérification terminale | Résultat | Portée |
| --- | --- | --- |
| `python scripts/ci/check_code_quality.py` | Code 0 ; 9 381 fichiers, zéro violation | Checkout consolidé, sans extension de baseline. |
| `npm test` | Code 0 | Suite racine intégrale, jusqu’aux 28 programmes de composition. |
| `npm --prefix backend run test:validation` | Code 0 ; 304 suites | Validation étendue distincte de la suite racine. |
| `cargo test --workspace` | Code 0 ; 1 249 tests réussis, zéro ignoré | Workspace complet, tests et doctests. |
| Qualification officielle des principes et contrôle du reçu | Codes 0 ; 11 programmes, 44 références stables | Dix-neuf principes dans le contrat borné ; aucune promotion. |
| Rejeu portable workers | Cinq codes 0 | Archives et oracles publiés ; aucune nouvelle comparaison causale. |
| Index ADR | Code 0 ; 987 fichiers / 987 lignes | Cohérence de l’index. |
| Inventaires et liens | Deux `--check` réussis ; 33 documents, 2 295 liens locaux valides | Cohérence documentaire, sans qualification automatique des concepts. |
| `npm audit --json` sur racine, backend et MCP | Codes 1 / 1 / 1 ; vulnérabilités signalées | Respectivement 10, 14 et 9 paquets ou méta-vulnérabilités ; un critique `cross-spawn` dans chacun des deux derniers graphes. |

Les profils anticipés des dernières étapes ont également terminé avec code 0.
Ils ont permis de détecter les attentes contradictoires avant leur passage dans
la suite racine ; ils ne sont pas substitués à son résultat intégral.

### Qualité et cohérence documentaire

Le premier gate complet a contrôlé **9 465 fichiers source, zéro violation**, code 0. L'index ADR a initialement contrôlé **986 fichiers, 986 lignes, zéro problème**, puis **987 fichiers, 987 lignes, zéro problème** après l'ADR Trinity, code 0. L'inventaire technique et le relevé exhaustif ont été régénérés depuis les modules.

Après retrait des copies et scripts locaux et ajout du générateur : **9 378 fichiers source, zéro violation**, puis **9 380 fichiers source, zéro violation** avec le résolveur Trinity et son test, code 0. Après le correctif du montage de concurrence : **9 381 fichiers source, zéro violation**, code 0. Le contrôle ciblé des fichiers corrigés et du générateur confirme aussi zéro violation. Les six documents/index initialement vérifiés totalisent 948 liens locaux sans cible manquante. À la clôture, les **33 documents modifiés ou nouveaux totalisent 2 295 liens locaux, zéro cible manquante** ; les deux inventaires passent leur mode `--check` et les diffs passent `git diff --check`.

### Suite npm racine

Le premier `npm test` a terminé avec code 1 dans `test_ateam_public_native_closure.cjs`. La reproduction isolée a conservé sa base et ses sorties. Le fournisseur contrôlé émettait `output`, `artifacts`, `tests`, `integrationConstraints` et `handoffEvaluations`, absents du schéma arithmétique fermé utilisé pour cette mission. Le premier refus de forme déclenchait une nouvelle tentative ensuite refusée par le budget partagé.

La fixture produit maintenant uniquement les champs du contrat. **Même candidat, mêmes plafonds et mêmes assertions** : le test isolé termine avec code 0, deux preuves workers natives, identité réelle, homéostasie et cycle A-Team clôturés. Aucun schéma de production ni gate de preuve n'a été assoupli.

Le deuxième passage global a ensuite révélé le périmètre Trinity décrit ci-dessous ; le parcours réel isolé passe après correction, puis la suite globale est relancée intégralement.

Le troisième passage franchit ce scénario Trinity, puis refuse la fixture unitaire de dispatch Syncytium : ses reçus simulés ne satisfont pas la clôture native nouvellement exigée. Le test distingue désormais explicitement le câblage unitaire avec finalisation simulée et un cas négatif conservant la vraie frontière native ; ce dernier exige le refus des reçus fictifs. Les quatre tests isolés passent sans changer la production. Le **quatrième `npm test` intégral termine avec code 0**, jusqu’au dernier profil : composition des inventaires, **28/28 programmes réussis**. Les deux utilisateurs du probe de réservation corrigé sont rejoués dans cette suite complète, avec leurs contre-épreuves.

Les probes anticipés des profils restants ont aussi détecté une ancienne assertion de `test_product_power_difference_oracle.cjs` qui exigeait la priorité à un alias Trinity non activé. Elle exige désormais la mission canonique `root`, en accord avec le test d’identité dédié et le résolveur authentifié. Les deux vrais processus d’oracle, les prémisses étrangères, le texte forgé et les cas arithmétiques sont conservés ; le rejeu isolé passe, code 0. Le probe statistique `test_workspace_oracle_runtime.js` attendait aussi un code nul pour une réponse volontairement fausse. Il exige désormais `0` pour le positif et `2` pour les refus, avec toutes les assertions de résultat, de source changée et d’oracle conservées ; les trois cas isolés passent.

Le probe anticipé de concurrence mémoire présente ensuite une attente prolongée entre une connexion de production synchrone et une connexion de test asynchrone dans la même boucle Node. Sa base est sauvegardée de manière cohérente en lecture seule et seul ce probe identifié est arrêté. Le concurrent est déplacé dans un vrai processus avec driver canonique, handshake avant `BEGIN IMMEDIATE`, délai borné et refus de seconde allocation. La première exécution, ses deux oracles, le rejeu dans un processus frais, l’approbation et les contre-épreuves mémoire passent alors, code 0, sans modification des budgets ni du journal de production. Ce changement est un correctif du montage de test, pas une preuve de performance multi-instance générale.

La qualification des principes refuse ensuite correctement le reçu de novembre, dont le `sourceDigest` ne correspond plus au registre de confiance des vérifieurs. La commande officielle rejoue les onze programmes avec code zéro ; les 44 références restent identiques avant/après et concordent avec le nouveau reçu daté du 6 décembre. Le test exige ce nouveau reçu exact et la quarantaine des deux anciens reçus, sans modifier leurs fichiers historiques. Cette requalification demeure bornée et n’autorise aucune promotion.

### Validation backend étendue

Le premier `npm --prefix backend run test:validation`, sur base isolée, a terminé avec code 1 dans `test_truth_graph_mission_identity.cjs`. `workerEvidenceTruthGate` donnait priorité à l'alias comparatif Trinity au lieu de `normalizedMission.missionId`. Le test existant retrouve le claim réel et refuse toujours l'identité étrangère. Le deuxième `npm test` a cependant montré qu'une comparaison Trinity réelle possède sa propre sous-mission, liée au run parent. Le [résolveur de l'ADR 0810](../adr/0810-perimetre-probant-des-sous-missions-trinity.md) exige maintenant l'expérience persistée, le run GVX authentifié, la mission parente et les propriétaires concordants avant d'utiliser ce scope, tant pour le graphe que pour la clôture. Les tests de scope et d'identité refusent les faux alias et bindings étrangers. Le scénario réel `test_gqwf_trinity_mission_qualification.js` passe avec trois workers, contrôle indépendant des claims, refus comparatifs et restart. Aucun reçu enfant n'est réétiqueté en preuve parente. La relance étendue reste distincte de la suite racine.

Le deuxième passage a atteint `run_quality_suite.js`, puis refusé l'ancienne attente `exit 0` du cas JavaScript volontairement faux. Le CLI renvoie désormais `2` pour un worker bloqué. Le test exige maintenant `0` pour le candidat positif et `2` pour le négatif, en conservant toutes les assertions de preuve, de quorum, de graphe et de refus de promotion. Le rejeu isolé des deux cas passe avec code 0 ; le troisième passage dépasse les parcours relationnels, gRPC et MCP, puis atteint la sécurité. Son probe de télémétrie échoue sur `event_type = "HIGH_LOAD_BURST"`, traité comme un identifiant par SQLite strict. La requête est maintenant paramétrée : le rejeu isolé conserve les 200 réponses HTTP et **200/200 événements persistés**, code 0. Le **quatrième passage complet termine avec code 0 : 304 suites réussies en 1 310 794 ms** (environ 21 min 51 s). Il couvre notamment gRPC, MCP, sécurité, tenancy, migrations, reprise, continuité, providers, concurrence, relations, workers et ordonnanceur épistémique. Les résultats rouges antérieurs restent conservés. Les vingt missions natives du contrôle de conformité ont toutes été clôturées et acceptées avec deux processus d’oracle chacune ; ce sont des tâches déterministes et bornées, pas une mesure de compétence libre.

### Workspace Rust

`cargo test --workspace` termine avec code 0 : **1 249 tests réussis, zéro échec, zéro ignoré**, sur 152 sorties de cibles de tests et doctests, y compris les cibles sans test. Les qualifications historiques de NASM ou de mémoire ne remplacent pas ce résultat du jour.

### Rejeu des preuves publiées

Les cinq commandes `node benchmarks/workers/paired/verify.cjs benchmarks/workers/evidence/<annexe>/evidence.json.gz` terminent avec code 0 pour `2026-11-25-v3`, `2026-11-25-budget-8000`, `2026-11-25-code-lease-8000`, `2026-11-25-label-abc` et `2026-11-25-code-repair`. Les nombres de lignes relues sont respectivement **150, 6, 6, 360 et 6**. Le résultat est `trace_and_oracles_verified` ; Lean réel recompile les cas formels concernés. Cela vérifie les traces publiées et les oracles dont les sources concordent, sans réattester l'honnêteté d'une exécution distante ni rehacher toute la source historique complète.

### Dépendances : signal constaté après le premier push

Le serveur GitHub signale 55 alertes. `git ls-remote --symref origin HEAD` confirme que sa branche par défaut est `v3` ; l’API Dependabot confirme 18 alertes élevées, 29 modérées et 8 faibles, réparties entre les trois lockfiles npm. Les trois audits npm terminent chacun avec code 1 et signalent aussi `cross-spawn` critique dans backend et MCP. Les compteurs et leur unité diffèrent ; ils ne sont pas cumulés. Aucun lockfile n’a été changé et les alertes restent ouvertes. Leur inventaire individuel, les versions verrouillées et les premiers correctifs déclarés figurent dans [l’annexe de sécurité](dependances-et-alertes-securite-2026-12-06.md).

### Workflow GenOS de l'audit

Les premiers appels de recherche et snapshot n'ont pas répondu dans leur fenêtre d'attente ; aucun succès n'en a été inféré. L'accès a ensuite répondu : recherche de cinq mémoires d'échec, snapshot `snap-64edebcef31e45ab846202ba0a401dbb` écrit et relu, diagnostics des deux échecs et décisions persistées. Ce checkpoint porte sur l'agent, pas sur une sauvegarde de tous les fichiers. Les tests restent les probes locaux explicités ci-dessus ; l'audit ne revendique pas l'activation automatique des hooks hôte.

## 11. Nettoyage et consolidation Git

Le tri initial a conservé les évolutions de production avec leurs migrations, routes, tests et ADR : recherche/endurance daemon, cycle de vie relationnel, confiance attestée, tutelle, contrat client/fournisseur, revue attestée et clôture native des topologies. Les petites corrections de hash de l'exécutable en flux conservent le digest tout en évitant les lectures mémoire intégrales.

Les copies et sorties de missions sous `workspace/` et `local-code-temp-native-20261104/`, les fichiers accidentels `0` et `1`, les dix scripts de diagnostic à identités de workers figées, ainsi que deux scripts d'administration à identités de base locales fixes, sont retirés de l'arbre de travail et conservés dans le dossier local ignoré de cet audit. Il s'agit de seize chemins de tête, sans suppression de source de production sur un seul critère d'import. Aucun de ces fichiers locaux n'est publié. Les dossiers de travail générés sont désormais ignorés à la racine.

La synthèse canonique, l'inventaire technique et les index renvoient à ce bilan. Les preuves historiques ne sont pas réécrites comme si elles avaient été produites aujourd'hui. Les évolutions et leur requalification exécutable sont commitées ensemble ; la synthèse de maturité et les registres sont livrés séparément ; les commits déjà en avance sont conservés sans réécriture d'historique. La publication porte sur `origin/v3`, sans force push. Le code et sa requalification sont consolidés par `e3285b54c` ; les consignes sont alignées par `78b18f387`. Le présent bilan et son inventaire forment le troisième commit de cette intervention, en complément des douze commits déjà en avance au début de l’audit. Un quatrième commit documentaire intègre le signal de dépendances reçu après ce premier push ; il ne prétend pas résoudre ces alertes.

## 12. Priorités pour progresser

1. **Traiter la dette de dépendances.** Priorité aux occurrences critiques de `cross-spawn` et aux alertes runtime HTTP/MCP ; vérifier les chaînes de dépendances, qualifier les mises à jour et migrations majeures, puis rejouer les audits et suites sur les versions réellement installées.
2. **Figer un Core supporté.** Définir les missions, interfaces, OS et providers officiellement couverts ; installation propre et CI complète sur une même révision. Réduire les ambiguïtés entre modèle Rust, runtime Node et preuves historiques.
3. **Fermer les parcours d'autorité et de résultat.** Garder identité mission/run/worker, coûts connus/inconnus, révocation et reprise liés jusqu'à la clôture ; préserver les tests négatifs avant d'ajouter des noms de capacités.
4. **Mesurer l'effet des topologies.** Corpus réservé, tâches faisables pour chaque bras, budget total comparable, mêmes outils disponibles, coûts de vérification inclus et publication des échecs. Qualifier les variantes utilisées, pas seulement leur catalogue.
5. **Prouver l'apprentissage durable.** Acquisition d'une procédure, conservation après restart, réutilisation et transfert sur tâches réservées ; comparaison contre une boucle autonome sans apprentissage et mesure des interventions humaines.
6. **Qualifier la durée et les pannes.** Plusieurs projets réels et fenêtres indépendantes, durée dépassant largement trente minutes, révocations, effets inconnus, restauration et suivi d'incidents. Séparer disponibilité de la qualité cognitive.
7. **Compléter les relations métier.** Collaboration et mentorat évalués, engagements de partenaires puis transmission runtime ; étendre la revue attestée uniquement avec des domaines d'oracle explicites.
8. **Valider les évaluateurs créatifs et sémantiques.** Panels ou oracles indépendants, répétitions, contrôles et budgets appariés ; conserver les désaccords et éviter de transformer un score de structure en qualité réelle.

Le prochain progrès de maturité doit être un parcours complet assorti d'une preuve utile et reproductible.
