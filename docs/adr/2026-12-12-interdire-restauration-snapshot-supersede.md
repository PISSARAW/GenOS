# ADR — Refuser la restauration d'un snapshot supplanté

- Date : 12 décembre 2026.
- Statut : accepté pour les snapshots transactionnels locaux de morphogenèse.

## Problème

Une ancienne transition encore préparée pouvait restaurer son workspace après
le commit d'une transition capturée plus tard dans la même portée.
Le statut de l'ancien snapshot ne suffisait pas à autoriser ce rollback.

## Décision

Un journal SQLite monotone et immuable ordonne les captures. Son enregistrement
est atomique avec l'insertion du snapshot, par trigger. La migration des snapshots
anciens conserve l'ordre de stockage disponible ; elle ne reconstitue pas une
chronologie externe qui n'aurait pas été enregistrée.

L'entrée dans `restoring` refuse atomiquement un successeur committé dans la même
organisation, le même projet et la même mission, ainsi qu'une autre application
ou restauration en cours. L'entrée dans `applying` refuse une portée en restauration.
Ces refus précèdent toute restauration du workspace et laissent les reçus intacts.

## Validation et limites

`test_morph_audit_superseded_snapshot.cjs` reproduit le défaut puis vérifie le refus
et les octets du workspace. Le contrôle porte sur le registre local autoritatif ;
il ne crée ni consensus distribué ni compensation d'effets externes.
