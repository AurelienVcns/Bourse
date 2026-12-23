# Site OpaleWebDesign

`site/` est le site fini : seize pages, six démos, vidéos, images et polices. Rien à installer ni à compiler.

## Mettre en ligne

1. **`site/js/config.js`** : e-mail, téléphone, zone, réseaux et informations légales. Un champ vide n'est pas affiché, sauf dans les mentions légales, qui signalent ce qui manque.
2. **Recevoir les demandes**, au choix :
   - hébergement avec PHP : indiquez votre adresse en haut de `site/contact.php`, puis `formEndpoint: 'contact.php'` dans `config.js` ;
   - service de formulaire qui accepte du JSON en POST : mettez son adresse dans `formEndpoint` ;
   - sinon remplissez `email` : le bouton ouvre la messagerie du visiteur, message déjà rédigé.
3. Envoyez le **contenu** de `site/` à la racine de l'hébergement. Réglez la page d'erreur 404 sur `404.html`.

### Sur une adresse en .web.app (Firebase Hosting)

`firebase.json` est prêt et `.github/workflows/opalewebdesign.yml` met le site en ligne à chaque modification. Il faut une fois :

1. un projet sur console.firebase.google.com ; son identifiant donne l'adresse (`identifiant.web.app`) ;
2. sur console.cloud.google.com, dans IAM > Comptes de service, un compte avec les rôles « Administrateur Firebase Hosting », « Lecteur de clés API » et « Consommateur Service Usage », puis une clé JSON pour ce compte ;
3. le contenu de cette clé dans un secret GitHub nommé `FIREBASE_OPALE` (Settings > Secrets and variables > Actions).

`contact.php` ne fonctionne pas chez Firebase : utilisez un service de formulaire ou `email`.

Tant que rien n'est réglé, le formulaire le dit et n'affiche jamais « envoyé ».

## Modifier

Les pages sont générées par `source/build.mjs`, qui contient tous les textes. Après une modification :

    node source/build.mjs

Avec un domaine, remplissez `DOMAINE` en haut de ce fichier : adresses canoniques, image de partage et `sitemap.xml` sont alors créés.

| Fichier | Rôle |
| --- | --- |
| `site/css/site.css` | tout le style ; la palette de bleus est au début |
| `site/js/site.js` | transitions entre pages, galerie, pierre, film, formulaire |
| `site/js/composer.js` | le composeur de site |
| `site/demos/` | les six sites de démonstration, un fichier chacun |
| `source/3d/` | scènes 3D (Blender en Python, paquet `bpy`) : opale, taille de la pierre, images des démos |
| `source/film/` | montage du film, rendu image par image avec Playwright ; l'option `fond` donne la version sans titres qui tourne en boucle derrière l'accueil |
| `source/bleus.py` | crée les deux tables de couleurs (`.cube`) qui passent les rendus 3D et les captures en bleu |

## À savoir

- Les démos sont fictives et signalées comme telles. Aucun client, avis ou chiffre n'est inventé.
- Relisez les prestations, la FAQ et la page Confidentialité : ce sont vos engagements.
- Pour voir le site sur votre ordinateur : `cd site && php -S localhost:8000` (ou `python3 -m http.server 8000`). En ouvrant les fichiers directement, tout marche sauf les transitions entre pages.
- Les démos restaurant, menuiserie, photographe et bien-être gardent leurs propres couleurs une fois ouvertes : ce sont des exemples de sites de clients. Leurs aperçus sur le site de l'agence sont en bleu.
- Le défilement est celui du navigateur, et une vidéo ne joue que lorsqu'elle est à l'écran.
- Sur téléphone et tablette, aucune vidéo d'ambiance : `media/*-anime.webp` sont des images animées, comme des gifs. Un iPhone peut bloquer une vidéo et lui coller un bouton de lecture, jamais une image. La seule vraie vidéo y est « Voir le film ». Si une vidéo change, refaire son image avec `ffmpeg -i x.mp4 -vf fps=12,scale=640:-2 -c:v libwebp_anim -q:v 38 -loop 0 x-anime.webp`.
- Polices sous licence SIL OFL.
