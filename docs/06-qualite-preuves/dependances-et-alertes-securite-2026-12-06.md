# Dépendances et alertes de sécurité — 6 décembre 2026

- **Périmètre** : `v3`, confirmée comme branche par défaut après le push `c0e6b5c8c`.
- **Sources** : serveur GitHub, API Dependabot authentifiée et trois commandes `npm audit --json`.
- **État** : dette ouverte ; aucun correctif de dépendance ni changement de lockfile effectué par cet audit.

## Résultats distincts des tests fonctionnels

GitHub signale **55 alertes : 18 élevées, 29 modérées et 8 faibles**. L’API confirme 21 alertes dans le lockfile backend, 20 dans celui du MCP et 14 à la racine. Le [tableau Dependabot](https://github.com/PISSARAW/GenOS/security/dependabot) peut évoluer après ce relevé.

Les audits npm terminent chacun avec code **1**, pour vulnérabilités signalées, sans erreur de transport. Ils comptent des paquets ou méta-vulnérabilités par graphe ; Dependabot compte des alertes par manifeste et avis. Ces nombres ne s’additionnent pas comme des failles indépendantes.

| Graphe npm | Critiques | Élevées | Modérées | Faibles | Total annoncé |
| --- | ---: | ---: | ---: | ---: | ---: |
| root | 0 | 6 | 4 | 0 | 10 |
| backend | 1 | 3 | 10 | 0 | 14 |
| mcp | 1 | 3 | 5 | 0 | 9 |

**Priorité : `cross-spawn` est classé critique par npm dans les graphes backend et MCP**, via une dépendance transitive. Les avis décrivent des injections lors de lancements Windows : [fichiers batch](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [arguments et guillemets](https://github.com/advisories/GHSA-m6qr-m48x-3xhh), [chemin ou commande](https://github.com/advisories/GHSA-w3gc-668g-rf8f). npm annonce un correctif disponible. Deux occurrences ne prouvent pas deux vulnérabilités critiques distinctes. L’exploitabilité dans chaque chemin GenOS reste à analyser.

## Paquets visés par Dependabot

Les correctifs ci-dessous sont les premières versions corrigées annoncées par les avis ; leur compatibilité avec tous les parents du graphe n’est pas garantie. Certains passages sont majeurs : `tar` 7 vers 8, `zod` 3 vers 4.

| Manifeste | Paquet | Versions verrouillées | Alertes | Gravités | Premières versions corrigées déclarées |
| --- | --- | --- | ---: | --- | --- |
| `backend/package-lock.json` | `body-parser` | 1.20.8 | 1 | élevée | 1.20.9 |
| `backend/package-lock.json` | `fast-uri` | 3.1.8 | 4 | faible, modérée | 3.1.9 |
| `backend/package-lock.json` | `ip-address` | 10.7.3 | 1 | modérée | 10.7.4 |
| `backend/package-lock.json` | `qs` | 6.16.0 | 1 | modérée | 6.16.1 |
| `backend/package-lock.json` | `tar` | 7.5.22 | 9 | modérée, élevée | 7.5.24, 8.0.0 |
| `backend/package-lock.json` | `undici` | 6.29.0 | 5 | modérée, élevée | 6.29.1 |
| `mcp/package-lock.json` | `@hono/node-server` | 2.1.1 | 3 | modérée | 2.1.3, 2.1.6 |
| `mcp/package-lock.json` | `@modelcontextprotocol/sdk` | 1.31.0 | 4 | modérée, élevée | 1.32.0 |
| `mcp/package-lock.json` | `body-parser` | 2.3.0 | 1 | élevée | 2.4.0 |
| `mcp/package-lock.json` | `fast-uri` | 3.1.8 | 4 | faible, modérée | 3.1.9 |
| `mcp/package-lock.json` | `hono` | 4.13.13 | 5 | faible, modérée | 4.13.16 |
| `mcp/package-lock.json` | `ip-address` | 10.7.3 | 1 | modérée | 10.7.4 |
| `mcp/package-lock.json` | `qs` | 6.16.0 | 1 | modérée | 6.16.1 |
| `mcp/package-lock.json` | `zod` | 4.5.4 | 1 | élevée | 4.6.6 |
| `package-lock.json` | `@vitest/mocker` | 5.0.1 | 2 | modérée | 5.0.3 |
| `package-lock.json` | `@vitest/ui` | 5.0.1 | 1 | modérée | 5.0.5 |
| `package-lock.json` | `fast-uri` | 3.1.8 | 4 | faible, modérée | 3.1.9 |
| `package-lock.json` | `vite` | 8.3.0 | 6 | faible, modérée, élevée | 8.3.3 |
| `package-lock.json` | `zod` | 3.25.76 | 1 | élevée | 4.6.6 |

## Chaque alerte et son avis public

| Alerte | Paquet | Manifeste | Gravité | Avis |
| --- | --- | --- | --- | --- |
| 177 | `tar` | `backend/package-lock.json` | modérée | [GHSA-p96f-8xj2-g85p](https://github.com/advisories/GHSA-p96f-8xj2-g85p) |
| 176 | `tar` | `backend/package-lock.json` | élevée | [GHSA-ph3c-p786-j4rp](https://github.com/advisories/GHSA-ph3c-p786-j4rp) |
| 175 | `tar` | `backend/package-lock.json` | élevée | [GHSA-rgjp-p5j7-w36x](https://github.com/advisories/GHSA-rgjp-p5j7-w36x) |
| 174 | `tar` | `backend/package-lock.json` | élevée | [GHSA-jmj2-9c5q-vw73](https://github.com/advisories/GHSA-jmj2-9c5q-vw73) |
| 173 | `tar` | `backend/package-lock.json` | élevée | [GHSA-3wwj-8j6r-q339](https://github.com/advisories/GHSA-3wwj-8j6r-q339) |
| 172 | `tar` | `backend/package-lock.json` | élevée | [GHSA-4pf9-5fpx-xmr6](https://github.com/advisories/GHSA-4pf9-5fpx-xmr6) |
| 170 | `tar` | `backend/package-lock.json` | élevée | [GHSA-6wwr-g865-f46r](https://github.com/advisories/GHSA-6wwr-g865-f46r) |
| 169 | `tar` | `backend/package-lock.json` | élevée | [GHSA-98v3-7xjr-fg83](https://github.com/advisories/GHSA-98v3-7xjr-fg83) |
| 168 | `tar` | `backend/package-lock.json` | élevée | [GHSA-25mm-r35j-6hgm](https://github.com/advisories/GHSA-25mm-r35j-6hgm) |
| 167 | `hono` | `mcp/package-lock.json` | modérée | [GHSA-46wx-v44x-9hh2](https://github.com/advisories/GHSA-46wx-v44x-9hh2) |
| 166 | `hono` | `mcp/package-lock.json` | modérée | [GHSA-4m76-xfj5-7975](https://github.com/advisories/GHSA-4m76-xfj5-7975) |
| 165 | `hono` | `mcp/package-lock.json` | faible | [GHSA-3gg2-335m-rxc6](https://github.com/advisories/GHSA-3gg2-335m-rxc6) |
| 164 | `hono` | `mcp/package-lock.json` | modérée | [GHSA-h7mg-cq63-vhpq](https://github.com/advisories/GHSA-h7mg-cq63-vhpq) |
| 163 | `hono` | `mcp/package-lock.json` | modérée | [GHSA-4h7h-rv7c-7m2v](https://github.com/advisories/GHSA-4h7h-rv7c-7m2v) |
| 162 | `@hono/node-server` | `mcp/package-lock.json` | modérée | [GHSA-qv5m-9pm6-hqp3](https://github.com/advisories/GHSA-qv5m-9pm6-hqp3) |
| 161 | `@hono/node-server` | `mcp/package-lock.json` | modérée | [GHSA-jpvv-r467-5p4w](https://github.com/advisories/GHSA-jpvv-r467-5p4w) |
| 159 | `@hono/node-server` | `mcp/package-lock.json` | modérée | [GHSA-rmxm-3fg6-px4f](https://github.com/advisories/GHSA-rmxm-3fg6-px4f) |
| 158 | `qs` | `mcp/package-lock.json` | modérée | [GHSA-6pq8-jhm2-2vcw](https://github.com/advisories/GHSA-6pq8-jhm2-2vcw) |
| 157 | `undici` | `backend/package-lock.json` | élevée | [GHSA-2m5v-pch6-74hx](https://github.com/advisories/GHSA-2m5v-pch6-74hx) |
| 156 | `undici` | `backend/package-lock.json` | élevée | [GHSA-qrxm-fqhp-jwvm](https://github.com/advisories/GHSA-qrxm-fqhp-jwvm) |
| 155 | `undici` | `backend/package-lock.json` | modérée | [GHSA-9fm3-97px-rjf6](https://github.com/advisories/GHSA-9fm3-97px-rjf6) |
| 154 | `qs` | `backend/package-lock.json` | modérée | [GHSA-6pq8-jhm2-2vcw](https://github.com/advisories/GHSA-6pq8-jhm2-2vcw) |
| 149 | `fast-uri` | `package-lock.json` | modérée | [GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg) |
| 148 | `fast-uri` | `package-lock.json` | faible | [GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h) |
| 147 | `fast-uri` | `package-lock.json` | modérée | [GHSA-wjr9-j795-jxcr](https://github.com/advisories/GHSA-wjr9-j795-jxcr) |
| 146 | `fast-uri` | `package-lock.json` | faible | [GHSA-333x-w4r6-6crp](https://github.com/advisories/GHSA-333x-w4r6-6crp) |
| 145 | `zod` | `package-lock.json` | élevée | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
| 144 | `@vitest/ui` | `package-lock.json` | modérée | [GHSA-p458-7748-mcp3](https://github.com/advisories/GHSA-p458-7748-mcp3) |
| 143 | `@vitest/mocker` | `package-lock.json` | modérée | [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) |
| 142 | `@vitest/mocker` | `package-lock.json` | modérée | [GHSA-xp26-3454-mjgp](https://github.com/advisories/GHSA-xp26-3454-mjgp) |
| 141 | `vite` | `package-lock.json` | faible | [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw) |
| 140 | `vite` | `package-lock.json` | modérée | [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) |
| 139 | `vite` | `package-lock.json` | modérée | [GHSA-vfpm-58rq-9qcg](https://github.com/advisories/GHSA-vfpm-58rq-9qcg) |
| 138 | `fast-uri` | `mcp/package-lock.json` | modérée | [GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg) |
| 137 | `fast-uri` | `mcp/package-lock.json` | faible | [GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h) |
| 136 | `fast-uri` | `mcp/package-lock.json` | modérée | [GHSA-wjr9-j795-jxcr](https://github.com/advisories/GHSA-wjr9-j795-jxcr) |
| 135 | `fast-uri` | `mcp/package-lock.json` | faible | [GHSA-333x-w4r6-6crp](https://github.com/advisories/GHSA-333x-w4r6-6crp) |
| 134 | `body-parser` | `mcp/package-lock.json` | élevée | [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828) |
| 133 | `zod` | `mcp/package-lock.json` | élevée | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
| 132 | `ip-address` | `mcp/package-lock.json` | modérée | [GHSA-rxp7-6hxx-x8q5](https://github.com/advisories/GHSA-rxp7-6hxx-x8q5) |
| 131 | `undici` | `backend/package-lock.json` | élevée | [GHSA-xjj6-f33q-929c](https://github.com/advisories/GHSA-xjj6-f33q-929c) |
| 130 | `undici` | `backend/package-lock.json` | modérée | [GHSA-4qv8-2p9j-2685](https://github.com/advisories/GHSA-4qv8-2p9j-2685) |
| 129 | `fast-uri` | `backend/package-lock.json` | modérée | [GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg) |
| 128 | `fast-uri` | `backend/package-lock.json` | faible | [GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h) |
| 127 | `fast-uri` | `backend/package-lock.json` | modérée | [GHSA-wjr9-j795-jxcr](https://github.com/advisories/GHSA-wjr9-j795-jxcr) |
| 126 | `fast-uri` | `backend/package-lock.json` | faible | [GHSA-333x-w4r6-6crp](https://github.com/advisories/GHSA-333x-w4r6-6crp) |
| 125 | `body-parser` | `backend/package-lock.json` | élevée | [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828) |
| 124 | `ip-address` | `backend/package-lock.json` | modérée | [GHSA-rxp7-6hxx-x8q5](https://github.com/advisories/GHSA-rxp7-6hxx-x8q5) |
| 123 | `@modelcontextprotocol/sdk` | `mcp/package-lock.json` | élevée | [GHSA-46jr-4wx8-v453](https://github.com/advisories/GHSA-46jr-4wx8-v453) |
| 122 | `@modelcontextprotocol/sdk` | `mcp/package-lock.json` | modérée | [GHSA-rvq5-wwqv-78pq](https://github.com/advisories/GHSA-rvq5-wwqv-78pq) |
| 121 | `@modelcontextprotocol/sdk` | `mcp/package-lock.json` | élevée | [GHSA-22jm-h49p-29qw](https://github.com/advisories/GHSA-22jm-h49p-29qw) |
| 120 | `@modelcontextprotocol/sdk` | `mcp/package-lock.json` | modérée | [GHSA-6prh-2h8m-c8cw](https://github.com/advisories/GHSA-6prh-2h8m-c8cw) |
| 119 | `vite` | `package-lock.json` | modérée | [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw) |
| 118 | `vite` | `package-lock.json` | élevée | [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm) |
| 117 | `vite` | `package-lock.json` | modérée | [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv) |

## Conséquence pour la maturité

Les gates de preuve, scopes, leases et tests de refus apportent des garanties bornées. Ils ne neutralisent pas une dépendance vulnérable. L’arbre Git est propre et les suites fonctionnelles sont vertes ; la sécurité de livraison demeure **incomplète avec dette prioritaire ouverte**.

La prochaine intervention doit tracer les parents de `cross-spawn`, qualifier les mises à jour compatibles, puis traiter les alertes runtime HTTP/MCP et les archives natives. Les changements majeurs exigent une vérification d’API et d’installation, suivie des suites complètes sur les dépendances effectivement installées. Un audit sans alerte devra être constaté après correction.

Les réponses JSON brutes et sorties npm restent locales sous `.genos-agent-worlds/audit-2026-12-06/`. Ce rapport conserve le relevé et ses limites, sans publier de données de session.
