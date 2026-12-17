# 0002. Durée de la session

- Date : 2026-12-16
- Statut : acceptée
- Issue : #81

## Contexte

La connexion délivre un jeton JWT. Il n'y a pas de refresh token : à l'expiration du jeton, l'application déconnecte l'utilisateur. Sans `JWT_EXPIRES_IN`, le code fixe la durée à un jour, ce qui oblige à se reconnecter chaque jour.

## Options

| Option | Avantages | Inconvénients | Coût | Risque |
|---|---|---|---|---|
| A. Garder un jour | un jeton volé expire vite | reconnexion chaque jour | nul | gêne pour l'utilisateur |
| B. Jeton de 7 jours | une reconnexion par semaine, réglage sans code | un jeton volé reste valable plus longtemps | faible | vol de jeton |
| C. Jeton court et refresh token | pas de reconnexion pour un utilisateur actif, révocation possible | code à écrire côté API et application | élevé | hors périmètre de cette version |

## Décision

Option B. La durée de validité du jeton est de 7 jours, réglée par `JWT_EXPIRES_IN` sur le service de l'API. L'option C est écartée : elle est hors du périmètre de cette version.

## Conséquences

- Après 7 jours, la session est perdue et l'utilisateur doit se reconnecter.
- Un jeton volé reste valable jusqu'à son expiration, sauf si le mot de passe du compte change entre-temps.
- La valeur par défaut du code reste d'un jour.
