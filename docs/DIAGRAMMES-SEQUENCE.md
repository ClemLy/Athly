# Diagrammes de séquence

Issue : #73. Trois parcours qui font travailler l'application et l'API : la séance Multi, l'XP et les coffres. Établis à partir du code le 2026-12-22. La fin d'une séance seule est dans [ARCHITECTURE.md](ARCHITECTURE.md).

**Légende commune** : colonne, acteur ou composant ; flèche pleine, appel ou action ; flèche pointillée, réponse ou affichage ; `alt`, branches exclusives ; `loop`, répétition. Toutes les routes demandent un jeton : sans jeton valide, l'API répond 401.

## Séance Multi

Code : `back/controllers/workoutLobby.controller.js`, `front/src/components/workouts/MultiLobbyModal.js`, `front/src/screens/Workouts/WorkoutScreen.js`.

### Du salon au départ

```mermaid
sequenceDiagram
  participant H as Hôte
  participant I as Ami invité
  participant S as API
  participant B as MongoDB
  H->>S: POST /api/lobby/create
  S->>B: crée le salon (waiting), hôte membre
  S-->>H: 201, salon
  H->>S: POST /api/lobby/:id/invite
  S->>B: vérifie l'amitié, enregistre l'invitation
  S-->>H: 200, notification envoyée si possible
  loop toutes les 30 s
    I->>S: GET /api/lobby/invites
    S-->>I: invitations de moins de 2 h
  end
  alt refuse
    I->>S: POST /api/lobby/:id/decline
    S-->>I: 200
  else accepte
    I->>S: POST /api/lobby/:id/join
    S->>B: ajoute le membre s'il reste une place
    S-->>I: 200, salon
  end
  loop toutes les 3 s, chaque joueur
    H->>S: GET /api/lobby/:id
    S-->>H: membres et statuts
  end
  I->>S: POST /api/lobby/:id/ready
  H->>S: POST /api/lobby/:id/ready
  S->>B: statut ready, puis salon active si tous sont prêts
  S-->>H: 200, salon active, la séance s'ouvre
```

`POST /api/lobby/:id/unready` annule « Je suis prêt » tant que la séance n'a pas démarré. Fermer le salon appelle `POST /api/lobby/:id/leave` : l'hôte qui part transmet son rôle, un salon vide est supprimé.

### De la séance au bonus

```mermaid
sequenceDiagram
  participant J as Joueur
  participant A as Application
  participant S as API
  participant B as MongoDB
  J->>A: termine sa séance
  A->>S: POST /api/lobby/:id/finish
  S->>B: statut finished
  alt dernier joueur à finir
    S->>B: salon completed, bonus, compteurs, trophées
    S-->>A: completed true, bonus
  else d'autres jouent encore
    S-->>A: completed false
    loop toutes les 3 s
      A->>S: GET /api/lobby/:id
      S-->>A: salon
    end
    Note over J,A: « Enregistrer sans attendre » arrête l'attente, sans bonus
  end
  A->>A: enregistre la séance, ajoute le bonus Multi
  A-->>J: écran de fin
```

Bonus selon le nombre de joueurs présents à la clôture : 15 % à deux, 25 % à trois, 35 % à quatre, 50 % à cinq.

### Erreurs

| Cas | Réponse de l'API | Effet dans l'application |
|---|---|---|
| Identifiant mal formé | 400 | message |
| Salon supprimé | 404 | dans le salon : « Cette séance Multi n'existe plus. » ; pendant l'attente de fin : la séance est enregistrée sans bonus |
| Joueur qui n'est ni membre ni ami d'un membre | 403 | message, ou séance enregistrée sans bonus pendant l'attente de fin |
| Salon complet, ou séance déjà commencée | 422 | message |
| `finish` sur une séance qui n'est pas en cours | 422 | la séance est enregistrée sans bonus |
| Réponse de `finish` perdue | aucune | l'application relit le salon, quatre essais au plus, et garde le bonus |
| Réseau toujours coupé après ces essais | aucune | la séance est enregistrée sans bonus |
| Séance de moins de 5 minutes validée quand même | `leave`, 200 | les autres n'attendent pas ce joueur |

Les actions simultanées sont traitées dans [CONCURRENCE-MULTI.md](CONCURRENCE-MULTI.md).

## XP

Code : `front/src/services/stats.service.js`, `front/src/services/cloudCollection.js`, `back/controllers/cloud.controller.js`, `back/services/user.service.js`. Règles : décisions [0004](decisions/0004-xp-nouveaux-gains-et-plancher.md) et [0005](decisions/0005-xp-des-quetes.md).

```mermaid
sequenceDiagram
  participant A as Application
  participant L as Stockage local
  participant S as API
  participant B as MongoDB
  A->>L: enregistre la séance et son XP
  A->>L: enregistre l'XP des quêtes validées
  A-->>A: écran de fin, XP enregistrée
  A->>L: ajoute les entrées à la file d'envoi
  alt réseau disponible
    A->>S: POST /api/cloud/logs/sync
    S->>B: écrit ou remplace chaque entrée par son identifiant
    S->>B: max(plancher, entrées couvertes) + nouveaux gains
    S-->>A: 200, XP du compte
    A->>L: retire de la file ce qui est accepté
    A->>S: POST /api/users/me/sync-xp
    S->>B: relit l'historique sauvegardé
    S-->>A: XP, niveau, rang, nouveaux titres
  else hors ligne, ou API en erreur
    Note over A,L: la file reste sur l'appareil
    Note over A,L: nouvel essai au retour du réseau, au premier plan ou à la prochaine écriture
  end
```

`sync-xp` et l'envoi de l'historique partent chacun de leur côté : leur ordre d'arrivée n'est pas fixé. Le diagramme montre l'ordre le plus lisible.

À l'ouverture, l'application récupère la sauvegarde :

```mermaid
sequenceDiagram
  participant A as Application
  participant L as Stockage local
  participant S as API
  participant B as MongoDB
  A->>S: GET /api/cloud/logs
  S->>B: lit l'historique et le plancher
  S-->>A: entrées, suppressions, plancher d'XP
  A->>L: fusionne, un changement local non envoyé gagne
  opt entrées locales inconnues du serveur
    A->>S: POST /api/cloud/logs/sync
    S-->>A: 200, XP du compte
  end
  A-->>A: affiche le total recalculé
```

### Erreurs

| Cas | Réponse de l'API | Effet |
|---|---|---|
| Hors ligne | aucune | l'application garde ses données et affiche un bandeau |
| Réponse perdue après l'écriture | aucune | le lot est renvoyé, l'entrée garde le même identifiant et ne compte qu'une fois |
| Session expirée | 401 | retour à la connexion, la file du compte reste sur l'appareil |
| Entrée trop volumineuse ou sauvegarde pleine | 413 | l'historique local ne change pas |
| Séance de moins de 5 minutes | 200 | enregistrée à 0 XP |
| Troisième séance du jour ou plus | 200 | séance à 0 XP, les quêtes validées gardent leur XP |

## Coffres

Code : `back/services/workout.service.js`, `back/services/chest.service.js`, `back/controllers/inventory.controller.js`, `front/src/screens/Profile/InventoryScreen.js`.

```mermaid
sequenceDiagram
  participant A as Application
  participant S as API
  participant B as MongoDB
  A->>S: POST /api/workouts/:id/finalize
  S->>B: clôt la séance, ajoute les minutes si 5 min ou plus
  alt palier de 120 minutes franchi et niveau 11 ou plus
    S->>B: ajoute un coffre par palier
    S-->>A: chestsAwarded supérieur à 0
  else
    S-->>A: chestsAwarded à 0
  end
  A->>S: POST /api/inventory/chest/open
  S->>S: tire la rareté, puis l'objet
  S->>B: une écriture : retire un coffre, ajoute l'objet, compte l'ouverture
  Note over S,B: seulement si le compte a un coffre et le niveau 11
  alt échange fait
    S->>B: vérifie trophées et titres
    S-->>A: 200, objet et rareté
  else refus
    S-->>A: 400, 403 ou 404
  end
```

Tirage : commun 60 %, rare 25 %, épique 12 %, légendaire 3 %. Dans une rareté, chaque objet a la même chance.

### Erreurs

| Cas | Réponse de l'API | Effet |
|---|---|---|
| Aucun coffre | 400 | « Tu n'as pas de coffre à ouvrir pour le moment. » |
| Niveau inférieur à 11 | 403 | message, le coffre est gardé |
| Compte introuvable | 404 | message |
| Deux ouvertures simultanées avec un seul coffre | 200 pour l'une, 400 pour l'autre | un seul objet donné |
| Réponse perdue | aucune | l'objet est dans l'inventaire au rechargement |
| Panne de la base pendant l'ouverture | 500 | coffre et objet changent ensemble ou pas du tout |
| Palier franchi avant le niveau 11 | 200 | les minutes comptent, aucun coffre n'est donné pour ce palier |
