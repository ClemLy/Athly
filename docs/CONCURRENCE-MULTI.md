# Concurrence des séances Multi

Issue : #74. Code : `back/controllers/workoutLobby.controller.js`. Tests : `back/tests/lobbyConcurrence.test.js`.

## Contexte

De deux à cinq joueurs agissent sur le même document `WorkoutLobby`. Chaque téléphone envoie ses requêtes sans attendre les autres, et l'API peut en traiter plusieurs à la fois. Il n'y a pas de websocket : l'application relit l'état du salon à intervalle régulier.

Le code lisait le salon, le modifiait en mémoire, puis l'enregistrait. Deux requêtes parties du même état pouvaient donc se fonder sur une lecture périmée.

## Écritures concurrentes

| Action | Route | Champs modifiés |
|---|---|---|
| Inviter | `POST /api/lobby/:id/invite` | invitations |
| Refuser une invitation | `POST /api/lobby/:id/decline` | invitations |
| Rejoindre | `POST /api/lobby/:id/join` | membres, nombre de membres, invitations |
| Se déclarer prêt | `POST /api/lobby/:id/ready` | membres, statut du membre, statut du salon |
| Se rétracter | `POST /api/lobby/:id/unready` | statut du membre |
| Terminer | `POST /api/lobby/:id/finish` | statut du membre, statut du salon, bonus, compteurs des joueurs |
| Partir | `POST /api/lobby/:id/leave` | membres, nombre de membres, hôte, statut ou suppression du salon |

La création ne concerne qu'un joueur. Refuser une invitation est un retrait en une écriture, sans lecture avant.

## Cas testés

Chaque cas lance les requêtes ensemble sur une base en mémoire, huit fois de suite, puis relit le salon.

| Cas | Situation | Résultat attendu | Ancien code |
|---|---|---|---|
| C1 | deux amis rejoignent ensemble | les deux sont membres et comptés | échec |
| C2 | deux amis visent la dernière place | un seul entre | échec |
| C3 | double appui sur « Rejoindre » | le joueur n'entre qu'une fois | échec |
| C4 | les deux derniers se déclarent prêts ensemble | la séance démarre | échec |
| C5 | un ami rejoint pendant le démarrage | aucun membre en attente dans une séance démarrée | échec |
| C6 | un joueur se rétracte pendant que l'autre se déclare prêt | pas de démarrage sans lui | échec |
| C7 | un joueur part pendant qu'un autre se déclare prêt | le bon membre est mis à jour | réussi |
| C8 | l'hôte et le suivant partent ensemble | l'hôte est un membre présent | échec |
| C9 | le dernier membre part pendant qu'un ami rejoint | salon supprimé, ou salon valide | réussi |
| C10 | tous terminent ensemble | une clôture, un compteur par joueur | réussi |
| C11 | un joueur abandonne pendant que le dernier termine | bonus calculé sur les présents à la clôture | réussi |
| C12 | deux invitations pour le même ami | une seule est gardée | échec |

La colonne « Ancien code » vient d'un passage. Le résultat dépend de l'ordre d'arrivée : un autre passage comptait neuf échecs au lieu de huit. Un cas réussi n'écarte donc pas le défaut.

Effets possibles avant correction : une séance qui ne démarre pas alors que tous sont prêts, un sixième membre, un nombre de membres faux, un hôte absent.

## Correction

- Chaque écriture porte ses conditions dans son filtre : statut du salon, présence du joueur, place libre. MongoDB applique une seule écriture à la fois sur un document.
- Entrée dans le salon : ajout du membre, compteur et retrait de l'invitation dans la même écriture.
- Départ : retrait, compteur et changement d'hôte dans la même écriture.
- Démarrage : une écriture séparée, qui ne passe que si deux membres au moins sont là et tous prêts.
- Clôture : le passage de `active` à `completed` ne peut réussir qu'une fois. Les compteurs et les trophées sont donnés par la requête qui l'a réussi.
- Refus : le salon est relu pour choisir le message (disparu, commencé, complet).

Les routes, les réponses et le schéma ne changent pas. Aucune migration.

## Limites

- Les compteurs et les trophées sont écrits après la clôture, dans d'autres documents, sans transaction. Une panne entre les deux les fait perdre pour cette séance.
- Si la réponse de `finish` se perd, l'application relit le salon, quatre essais au plus (#226). Réseau toujours coupé après ces essais : la séance est enregistrée sans le bonus d'équipe.
- Les tests utilisent un seul processus Node et une base en mémoire. La charge et plusieurs serveurs ne sont pas testés.

## Relancer

```bash
cd back
npx jest --runInBand --forceExit tests/lobbyConcurrence.test.js
```

La CI lance ce fichier avec toute la suite du back.
