# Tests instables du back (#88), 2026-12-16

## Symptômes

Sur la suite complète, les échecs changeaient à chaque passage : 401 au lieu de 200, 404 sur un compte qui venait d'être créé, compte introuvable pendant la préparation, délai de 30 s dépassé. Chaque fichier passait seul. Avant correction, j'ai gardé la sortie de deux passages : 594 sur 594, puis 591 sur 594.

## Cause

`supertest` ouvre un serveur par requête avec `listen(0)`, donc sur `::`, puis appelle `127.0.0.1`. Sur macOS, le port choisi peut déjà être tenu sur `127.0.0.1` par un autre programme (éditeur, client Git). Les deux écoutes sont acceptées et la requête part chez l'autre programme.

Une requête égarée explique chaque symptôme : l'inscription ne crée pas le compte, la connexion ne rend pas de jeton, la réponse est un 401 ou un 404, ou elle n'arrive pas.

Ni l'horloge, ni l'ordre des fichiers, ni les données partagées ne sont en cause dans les échecs observés.

## Mesure

20 000 requêtes vers une application qui répond toujours `ok` : 4 réponses 404 venues d'ailleurs. Après correction, trois fois 20 000 requêtes : aucune. Mesure faite avec un fichier de test temporaire, sur mon poste.

## Correction

`back/tests/setupMocks.js` : toutes les requêtes passent par un seul serveur, ouvert sur `127.0.0.1`. `back/tests/serveurDeTest.test.js` vérifie que le port appelé est tenu sur cette adresse ; sans la correction, il échoue.

## Cinq passages de suite

`cd back && npm test`, cinq fois le 2026-12-16 :

| Début | Fichiers | Tests | Durée |
|---|---|---|---|
| 16:08 | 33 sur 33 | 595 sur 595 | 291 s |
| 16:13 | 33 sur 33 | 595 sur 595 | 285 s |
| 16:17 | 33 sur 33 | 595 sur 595 | 287 s |
| 16:22 | 33 sur 33 | 595 sur 595 | 295 s |
| 16:27 | 33 sur 33 | 595 sur 595 | 297 s |

## Non expliqué

L'arrêt avec le code 139 (SIGSEGV) noté le 2026-12-14 avec Node 24 en local n'a pas de lien avec cette cause. Il ne s'est pas reproduit.
