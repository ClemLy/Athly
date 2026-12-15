# Plancher d'XP : calcul corrigé et maximum avec l'historique

Date : 2026-12-15. Issue : #109. Décision : [0001](../../decisions/0001-xp-a-la-synchronisation.md).

## Changement

- `xpFloor` retranche uniquement le dernier ajout du serveur, au lieu de la somme de tous les ajouts.
- L'XP du compte vaut `min(max(somme de l'historique, xpFloor), plafond d'ancienneté)`.
- L'application n'a plus de seuil sur l'entrée de complément.

## Mesures

Données fictives, `back/scripts/xp-restauration.js` (compte de 3684 XP : 12 séances à 2784 XP et 6 quêtes à 900 XP) :

| Cas | Avant la correction | Après la correction |
|---|---|---|
| historique complet | 3684 | 3684 |
| historique partiel | 2784 | 3684 |
| nouvel appareil | 2784 | 3684 |
| `xpFloor` calculé | 2364 | 3684 |

Commande : `cd back && node scripts/xp-restauration.js`.

Tests :

- `cd back && npm test -- --reporters=default` : 543 sur 543. Un premier passage lancé en parallèle de la suite du front a eu 2 échecs dans `lobbyOnline.test.js` (initialisation du salon), suivi dans #88 ; le fichier passe seul (12 sur 12) et la suite complète repasse.
- `cd front && npm test` : 252 sur 252.
- `cd back && npm run lint` : aucune erreur.

Scripts `mongosh` ajoutés dans `back/scripts/mongo/` : `plancher-xp.js` (comptage), `reparer-plancher-option1.js` et `reparer-plancher-option2.js` (simulations sans écriture). Essayés sur un `mongod` local avec des données fictives : les compteurs correspondent au calcul à la main et les `xpFloor` sont identiques avant et après.

## Limites

- `xpFloor` reste une estimation : l'écart possible est de l'ordre d'une séance.
- Un `xpFloor` déjà enregistré n'est pas recalculé.
- Les scripts de réparation ne sont pas lancés sur des données réelles.
