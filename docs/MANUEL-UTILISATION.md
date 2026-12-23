# Manuel d'utilisation

Issue : #78. Pour une personne qui découvre Athly. Décrit l'application au 2026-12-23.

## Installer l'application

Athly s'ouvre dans un navigateur et s'installe depuis lui, sans magasin d'applications.

- **Android, Chrome** : menu ⋮, puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».
- **iPhone et iPad, Safari** : bouton Partager, « Sur l'écran d'accueil », puis « Ajouter ».
- **Ordinateur** : la page d'accueil affiche un QR code à scanner avec le téléphone.

Ces étapes sont aussi dans Réglages, « Installer l'application ».

## Créer un compte

1. Toucher « Créer un compte ». Saisir un pseudo, un e-mail et un mot de passe de 8 caractères au moins, avec une lettre et un chiffre. Il faut avoir 15 ans.
2. Saisir le code reçu par e-mail. Il est valable 30 minutes et peut être redemandé une fois par minute.
3. Suivre le tutoriel. Il se relance depuis Réglages, en entier ou par chapitre.

Mot de passe perdu : « Mot de passe oublié ? » sur l'écran de connexion.

L'accord pour les données physiques (poids, taille, âge, sexe) est demandé à part. L'application s'utilise sans.

## Se repérer

| Onglet | Contenu |
|---|---|
| Accueil | séance proposée, semaine en cours, quêtes du jour, récupération active, séances récentes |
| Séances | modèles, séances enregistrées, création, séance Multi |
| Stats | performance, historique, pesées |
| Social | amis, classement, groupe de streak |
| Profil | niveau, rang, trophées, inventaire, réglages |

## Faire une séance

1. Onglet Séances : choisir un modèle ou une séance enregistrée, ou en créer une. On peut la composer par muscles et par durée, ou exercice par exercice.
2. Toucher « Lancer la séance ».
3. Ouvrir un exercice. Pour chaque série, saisir le poids et les répétitions, puis cocher.
4. Toucher « Terminer la séance ». L'écran de fin donne la durée, le volume et l'XP.

Si l'application se ferme pendant la séance, elle propose de la reprendre. Les séries et le chronomètre sont gardés.

La fiche d'un exercice montre le mouvement avec deux dessins qui alternent, ou avec un mannequin animé. Un bouton met en pause. Les autres exercices proposent un lien vidéo, comme certains mouvements d'échauffement. Ouvrir la vidéo pendant l'échauffement met le chrono en pause.

## Comprendre l'XP

- Une séance de moins de 5 minutes s'enregistre sans XP.
- Deux séances par jour rapportent de l'XP. Les suivantes sont enregistrées à 0 XP.
- Trois quêtes changent chaque jour. Chacune rapporte 500 XP une fois par jour, et 1000 XP s'ajoutent quand les trois sont faites. Elles comptent même après la deuxième séance.
- L'XP fait monter le niveau, puis le rang.
- Supprimer une séance de l'historique retire son XP. L'XP gagnée avant la sauvegarde du compte reste acquise.

## Ouvrir des coffres

À partir du niveau 11, un coffre est donné toutes les 120 minutes de séance cumulées. Une séance compte à partir de 5 minutes. Les coffres s'ouvrent dans Profil, Inventaire. Ils donnent des objets : XP, gels de streak, coupons de niveau. Les chances de chaque rareté sont affichées sous le bouton.

## S'entraîner à plusieurs

1. Onglet Social, « Ajouter un ami » : saisir son tag. L'ami accepte la demande.
2. Onglet Séances, « Séance Multi » : inviter un ou plusieurs amis, jusqu'à cinq joueurs.
3. Chacun choisit sa séance et touche « Je suis prêt ». La séance démarre quand tous sont prêts.
4. À la fin, l'application attend les autres. Le bonus d'XP va de 15 % à deux à 50 % à cinq. « Enregistrer sans attendre » enregistre la séance tout de suite, sans bonus.

## Bloquer ou signaler un compte

« Signaler ou bloquer » se trouve en bas du profil d'un ami et sous une demande reçue.

- **Bloquer** retire l'amitié ou la demande. Vous ne pouvez plus vous trouver, vous inviter ni vous secouer. Si vous êtes dans le même groupe, chacun garde sa place.
- **Signaler** demande un motif. Un détail de 300 caractères est facultatif. Cinq signalements par jour au plus.

La personne n'est pas prévenue. Pour débloquer : Profil, Réglages, « Comptes bloqués ». L'amitié ne revient pas, il faut une nouvelle demande.

## Sans réseau

L'application s'ouvre et s'utilise hors ligne après une première ouverture en ligne. Un bandeau l'indique. Les séances restent sur le téléphone et partent au retour du réseau. La connexion, les amis, le classement, les séances Multi et l'ouverture des coffres demandent du réseau.

Ne pas effacer les données du navigateur avant le retour du réseau : les séances non envoyées seraient perdues.

## Mettre à jour

Une fenêtre s'ouvre quand une nouvelle version est disponible, jamais pendant une séance. Toucher « Mettre à jour », ou « Plus tard ». Réglages, « Rechercher une mise à jour » fait la même chose à la demande.

## Gérer ses données

Dans Profil, Réglages :

- « Exporter mes données » télécharge une copie du compte dans un fichier JSON.
- « Effacer mes données physiques » retire l'accord et supprime poids, poids cible, taille, âge, sexe, date de naissance et pesées.
- « Politique de confidentialité » donne les données gardées et leur durée.
- « Supprimer le compte » efface le compte et ses données. L'action est définitive.

## Limites connues

- Le choix des unités dans les réglages n'est pas encore appliqué partout (#79).
- La PWA n'envoie pas de notification (#85) et ne signale pas la fin du repos quand elle est en arrière-plan (#80).
