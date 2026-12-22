# OpaleWebDesign

Site statique, sans dépendance ni étape de build : HTML, CSS et JavaScript.
La 3D est du WebGL2 écrit à la main (`js/gem.js`).

## Voir le site en local

Ouvrir `index.html`, ou lancer `python3 -m http.server` dans ce dossier.

## Avant la mise en ligne

Tout se remplit dans `js/config.js` :

- `formEndpoint` ou `email` : tant que les deux sont vides, le formulaire
  prépare le message et indique clairement qu'il n'est pas envoyé ;
- téléphone, zone, réseaux : un champ vide n'est pas affiché ;
- `legal` : mentions légales. Un champ vide affiche « À compléter ».

Relire aussi les prestations et la méthode dans `index.html`.

## Mettre en ligne

Déposer le contenu du dossier chez n'importe quel hébergeur de fichiers.

## Fichiers

- `js/gem.js` : la gemme (logo en 3D) et son trajet entre les `data-gem`
- `js/main.js` : navigation, démos, composition, formulaire, teintes (`TINTS`)
- `js/demos.js`, `css/demos.css` : les cinq maquettes de démonstration
- `img/logo.svg` : logo vectorisé d'après l'image d'origine

Police Mona Sans, licence dans `fonts/`.
