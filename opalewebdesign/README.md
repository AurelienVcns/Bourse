# Site OpaleWebDesign

`site/` est le site fini : quinze pages, six sites de démonstration, films, images et polices. Rien à installer ni à compiler.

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
| `site/js/site.js` | menu, changement de page, galerie, essai des exemples, formulaire |
| `site/js/film.js` | films en boucle, sans bouton de lecture |
| `site/demos/` | les six sites de démonstration, un fichier chacun |
| `source/3d/` | scènes 3D (Blender en Python, paquet `bpy`) : pierre, taille de la pierre, images des exemples, scènes des prestations (`scenes.py`) |
| `source/bleus.py`, `source/violet.py` | tables de couleurs (`.cube`) : captures et rendus en bleu, pierre en violet et bleu |
| `source/film/` | captures des exemples, montage du film de fond, mur de la page Exemples, écrans animés des scènes 3D, encodage |

## Les films

Tous sont en H.264 à 60 images par seconde, encodés par `source/film/encoder.sh`. `site/js/film.js` les lance de trois façons, dans l'ordre : vidéo normale, décodage dans la page si le téléphone refuse la lecture automatique (mode économie d'énergie, navigateur intégré à une application), puis fichier affiché comme une image. Une vidéo n'est jamais montrée avant d'avoir démarré, donc jamais avec un bouton de lecture. Sans tout cela, l'image fixe reste en place.

N'utilisez pas d'images animées WebP ou GIF à la place : Safari les lit par à-coups sur iPhone.

### Les scènes des prestations

Chaque prestation a une scène 3D fixe dont seuls les écrans bougent, en deux cadrages (ordinateur et téléphone). Pour en refaire une :

1. `source/film/capture.cjs` et `source/film/textures.cjs` filment ce qui s'affiche sur les écrans ;
2. `OPALE_TRAVAIL=<dossier> python source/3d/scenes.py <rendus> 36 1 refonte-l refonte-p` rend la scène, le contour des écrans et leurs coordonnées ;
3. `python source/film/scenes.py <rendus> <dossier> site/media refonte-l refonte-p` pose les images sur les écrans et encode les films `s-….mp4`.

Sur l'accueil, `film.js` arrête le film d'un panneau dès que le suivant le recouvre : un seul film tourne à la fois.

## À savoir

- Les exemples sont fictifs et signalés comme tels. Aucun client, avis ou chiffre n'est inventé.
- Relisez les prestations, les questions et la page Confidentialité : ce sont vos engagements.
- Pour voir le site sur votre ordinateur : `cd site && php -S localhost:8000` (ou `python3 -m http.server 8000`).
- Les exemples restaurant, menuiserie, photographe et massage gardent leurs propres couleurs une fois ouverts. Leurs aperçus sur le site de l'agence sont en bleu.
- Polices sous licence SIL OFL.
