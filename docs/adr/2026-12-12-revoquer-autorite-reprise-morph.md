# ADR — Révoquer une autorité de reprise MORPH

- Date : 12 décembre 2026.
- Statut : accepté pour le parcours natif local.

## Problème

La reprise vérifiait l'expiration de l'autorité persistée, mais acceptait encore
sa clé après son retrait du registre de confiance du processus.

## Décision

Chaque admission native et chaque reprise exigent une autorité non expirée dont
la clé Ed25519 reste épinglée. L'identifiant de clé est recalculé depuis les octets
publics du registre. Un registre absent, invalide ou une clé retirée refuse la
reprise avant toute application ou finalisation.

Une décision COMMIT reste irrévocable. Le refus n'autorise ni rollback ni nouveau
dispatch : la transition reste à réconcilier par l'opérateur. La lecture historique
d'un reçu reste distincte d'une autorisation fraîche ; son vérificateur de lecture
n'exige pas que l'autorité historique soit toujours exploitable.

## Validation

`test_morph_audit_recovery_authority.cjs` effectue un vrai commit Rust/MORPH puis
simule la perte d'ACK. Il vérifie l'expiration, le retrait de clé, la conservation
du commit et la finalisation unique après rétablissement de la confiance.
Les réponses du modèle sont synthétiques ; aucune indépendance de fournisseur
ou récupération d'une inférence Codex active n'est revendiquée.
