# Cahier de recettes

Squelette. Aucun cas n'a encore été exécuté : les colonnes Résultat, Date et Preuve sont vides. Issue : #71.

## Mode d'emploi

- Un cas se joue sur un environnement de répétition, avec des comptes de test.
- Résultat : OK, KO ou non joué. Un cas KO renvoie vers une issue.
- Preuve : lien vers une capture ou un rapport daté dans `docs/certification/preuves/`.
- Les données de test ne contiennent aucune donnée personnelle réelle.

## Cas

| Id | Domaine | Cas | Résultat attendu | Résultat | Date | Preuve |
|---|---|---|---|---|---|---|
| INS-01 | Inscription | Créer un compte avec un email, un pseudo et un mot de passe valides | le compte est créé, un code est demandé | | | |
| INS-02 | Inscription | Mot de passe de moins de 8 caractères, ou sans chiffre | refus avec un message lisible | | | |
| INS-03 | Inscription | Email déjà utilisé | refus sans révéler d'autre information | | | |
| INS-04 | Inscription | Valider le compte avec le bon code, puis avec un mauvais code | le bon code ouvre la session, le mauvais est refusé | | | |
| CON-01 | Connexion | Connexion avec des identifiants valides | accès à l'accueil | | | |
| CON-02 | Connexion | Mot de passe erroné | message d'erreur identique à celui d'un email inconnu | | | |
| CON-03 | Connexion | Plus de 20 tentatives en 15 minutes | limitation de débit avec un message | | | |
| CON-04 | Connexion | Session expirée | retour à la connexion, données locales conservées | | | |
| MDP-01 | Mot de passe oublié | Demander un code puis définir un nouveau mot de passe | connexion possible avec le nouveau mot de passe | | | |
| MDP-02 | Mot de passe oublié | Code expiré ou erroné | refus, nouveau code possible | | | |
| SEA-01 | Séance | Créer une séance, saisir des séries, la terminer | la séance apparaît dans l'historique | | | |
| SEA-02 | Séance | Séance de moins de 5 minutes | aucun XP accordé | | | |
| SEA-03 | Séance | Quitter l'application en cours de séance puis revenir | le brouillon est repris | | | |
| XP-01 | XP | Terminer une séance valide | l'XP et le niveau augmentent | | | |
| XP-02 | XP | Plus de 2 séances avec XP le même jour | la troisième ne donne pas d'XP | | | |
| XP-03 | XP | Se connecter depuis un nouvel appareil | l'historique et l'XP sont restaurés, sans baisse | | | |
| XP-04 | XP | Supprimer une séance récente | l'XP baisse sans descendre sous l'XP déjà acquise | | | |
| GRA-01 | Graphiques | Afficher la progression d'un exercice | la courbe correspond aux séances saisies | | | |
| GRA-02 | Graphiques | Compte sans séance | état vide lisible, sans erreur | | | |
| AMI-01 | Amis | Envoyer, accepter et refuser une demande | l'état de la relation est cohérent des deux côtés | | | |
| AMI-02 | Amis | Retirer un ami | il disparaît des deux listes | | | |
| LOB-01 | Lobby | Créer un salon et inviter un ami | l'ami voit l'invitation | | | |
| LOB-02 | Lobby | Rejoindre, quitter, quitter deux fois | aucune erreur, état cohérent | | | |
| CLA-01 | Classement | Classement entre amis | l'ordre suit l'XP affichée | | | |
| CLA-02 | Classement | Un utilisateur non ami | n'apparaît pas | | | |
| ROU-01 | Routes de test | Appeler chaque route de test sur l'environnement visé | réponse 404 sur la production et sur la répétition | | | |
| ENT-01 | En-têtes de sécurité | Contrôler les en-têtes de la PWA | en-têtes de sécurité présents sur toutes les pages | | | |
| ENT-02 | En-têtes de sécurité | Contrôler les en-têtes de l'API | en-têtes de sécurité présents, réponses non mises en cache | | | |
| HOR-01 | Hors ligne | Couper le réseau, saisir une séance, rétablir le réseau | la séance est conservée puis synchronisée | | | |
| HOR-02 | Hors ligne | Ouvrir l'application sans réseau | l'application s'ouvre avec les données locales | | | |
| IPH-01 | Installation sur iPhone | Ajouter la PWA à l'écran d'accueil depuis Safari | icône, nom et plein écran corrects | | | |
| IPH-02 | Installation sur iPhone | Lancer l'application installée, se connecter, terminer une séance | parcours complet sans écart avec le navigateur | | | |

## Suivi

| Date | Environnement | Cas joués | OK | KO | Rapport |
|---|---|---|---|---|---|
| | | | | | |
