# Lighthouse, page de connexion (#68), 2026-12-22

Le premier relevé, celui des trois écarts notés dans l'issue, n'a pas été conservé. J'ai refait une mesure de départ avant toute correction.

## Méthode

Build local (`cd front && npm run build:web`) servi sur mon poste avec gzip et les en-têtes de `vercel.json`, sauf la CSP et HSTS, prévus pour HTTPS. Lighthouse 13.9.1, page `/connexion` :

```
lighthouse http://127.0.0.1:4021/connexion --quiet --chrome-flags="--headless=new" --output=json --output=html --only-categories=performance,accessibility,best-practices,seo
```

La mesure sur ordinateur ajoute `--preset=desktop`. Départ : commit 7d247ef.

## Scores

| Catégorie | Mobile avant | Mobile après | Ordinateur avant | Ordinateur après |
|---|---|---|---|---|
| Accessibilité | 85 | 100 | 98 | 100 |
| Bonnes pratiques | 96 | 100 | 100 | 100 |
| SEO | 66 | 66 | 66 | 66 |
| Performance | voir plus bas | voir plus bas | 100 | 100 |

Rapports : [mobile avant](2026-12-22-lighthouse-connexion-avant-mobile.html), [mobile après](2026-12-22-lighthouse-connexion-apres-mobile.html), [ordinateur avant](2026-12-22-lighthouse-connexion-avant-desktop.html), [ordinateur après](2026-12-22-lighthouse-connexion-apres-desktop.html).

## Écarts corrigés

| Écart | Correction |
|---|---|
| La case « Rester connecté » n'annonce pas si elle est cochée | `aria-checked` |
| Bouton « Se connecter » : contraste de 2,7 pour 4,5 attendus | texte sombre sur l'orange |
| Bouton « Afficher le mot de passe » : 20 × 23 px pour 24 attendus | zone de 44 × 44 px |
| Pas de zone principale dans la page | `role="main"` sur la racine de l'application |
| Logo affiché avec de mauvaises proportions | largeur alignée sur le format de l'image |

Les écrans d'inscription, de vérification et de mot de passe oublié ont reçu les mêmes corrections de contraste, et la case de l'inscription celle de l'état.

## Écarts gardés

- SEO, page exclue de l'indexation : voulu. `robots.txt` n'ouvre que l'accueil et les pages légales.
- Source maps absentes : le build n'en produit pas, le code source est public.
- Performance mobile : les deux rapports donnent 54 puis 93, mais ce n'est pas un gain. J'ai relancé cinq mesures de performance par version, en alternance :

| Version | Scores |
|---|---|
| Avant | 67, 67, 67, 66, 94 |
| Après | 94, 67, 66, 66, 93 |

Le score saute entre deux valeurs selon que Lighthouse place l'affichage principal avant ou après le chargement du JavaScript (0,8 s ou 8,2 s). La cause est le poids du fichier unique, 1,1 Mo compressé. Le découper touche toute l'application : #217.

## Limites

Mesure sur un poste local, sans le réseau ni l'hébergement réels. La connexion Google était masquée, faute de configuration. Lighthouse ne remplace pas un essai au clavier et au lecteur d'écran (#67).
