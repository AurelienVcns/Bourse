/* =====================================================================
   OpaleWebDesign : vos informations. C'est le seul fichier à remplir.
   Un champ laissé vide ('') n'est pas affiché sur le site.
   ===================================================================== */
window.OPALE = {
  // Réception du formulaire. Remplissez l'un des deux :
  //  - formEndpoint : adresse d'un service de formulaire qui accepte du JSON
  //    en POST. Le message part directement depuis le site.
  //  - email : à défaut, le bouton ouvre la messagerie du visiteur avec le
  //    message déjà rédigé.
  formEndpoint: '',
  email: '',

  // Coordonnées affichées dans la section Contact et le pied de page
  telephone: '',
  zone: '',            // ex. votre ville ou « Partout en France »
  reseaux: [],         // ex. [{ nom: 'Instagram', url: 'https://…' }]

  // Mentions légales (obligatoires en France avant la mise en ligne)
  legal: {
    responsable: '',   // nom de l'éditeur ou raison sociale
    statut: '',        // forme juridique et, le cas échéant, capital social
    siret: '',
    adresse: '',
    hebergeur: ''      // nom, adresse et téléphone de l'hébergeur
  }
};
