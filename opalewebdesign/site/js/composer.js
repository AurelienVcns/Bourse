/* Composeur : chaque choix redessine l'aperçu, puis remplit la demande de devis. */
(() => {
  const M = {
    restaurant: { n: 'Restaurant', i: ['resto-table', 'resto-citrons', 'pot-assiette'], h: 'La carte suit le marché', p: 'Une cuisine de saison, une table à réserver en ligne.', a: 'Réserver une table', s: ['La carte', 'Le menu du midi', 'Les groupes'], d: ['services', 'galerie', 'horaires'] },
    menuiserie: { n: 'Artisan', i: ['bois-atelier', 'bois-chaise', 'bois-detail'], h: 'Du sur-mesure, au millimètre', p: 'On mesure, on dessine, on fabrique, on pose.', a: 'Décrire mon projet', s: ['Meubles', 'Agencement', 'Rénovation'], d: ['services', 'galerie', 'apropos'] },
    ceramique: { n: 'Boutique', i: ['ceramique-hero', 'pot-vase', 'pot-pichet'], h: 'Des pièces faites pour servir', p: 'La collection complète, livrée ou à retirer sur place.', a: 'Voir la collection', s: ['Nouveautés', 'Cadeaux', 'Sur commande'], d: ['boutique', 'apropos', 'horaires'] },
    photographe: { n: 'Photographe', i: ['photo-mer', 'photo-dunes', 'photo-monts'], h: 'La dernière lumière du jour', p: 'Portraits, mariages et paysages, en lumière naturelle.', a: 'Demander une date', s: ['Portrait', 'Mariage', 'Tirages'], d: ['galerie', 'services', 'apropos'] },
    architecte: { n: 'Architecte', i: ['archi-1', 'archi-2', 'archi-3'], h: 'Des maisons posées sur leur lumière', p: 'Construction, extension et rénovation.', a: 'Parler d’un terrain', s: ['Maisons', 'Extensions', 'Rénovations'], d: ['galerie', 'services', 'apropos'] },
    'bien-etre': { n: 'Bien-être', i: ['zen-galets', 'zen-salle', 'pot-bol'], h: 'Une heure rien que pour vous', p: 'Massages et relaxation, sur rendez-vous.', a: 'Choisir un créneau', s: ['Massage', 'Réflexologie', 'Relaxation'], d: ['services', 'horaires', 'apropos'] },
    autre: { n: 'Autre activité', i: ['hero', 'gemme-podium', 'archi-3'], h: 'Ce que vous faites, dit simplement', p: 'Une phrase qui explique votre métier et donne envie d’en savoir plus.', a: 'Nous contacter', s: ['Offre principale', 'Accompagnement', 'Sur mesure'], d: ['services', 'apropos', 'horaires'] }
  };
  const STYLES = { franc: 'Franc', doux: 'Doux', classique: 'Classique', affiche: 'Affiche' };
  const COUL = { lagon: ['Lagon', '#ffffff', '#07303a', '#0fb9b1', '#062a30', '#dff7f4'], nuit: ['Nuit bleue', '#0f1a4a', '#ffffff', '#ffc93d', '#0f1a4a', '#1c2a6b'], corail: ['Corail', '#fff', '#2a1140', '#ff6a4a', '#2a1140', '#ffe5de'], citron: ['Citron', '#ffd84a', '#2b1a05', '#d3260f', '#ffffff', '#ffe78f'], foret: ['Forêt', '#f3f1e6', '#16352c', '#1f5a49', '#ffffff', '#dfe5d3'], lilas: ['Lilas', '#e8dcff', '#28135e', '#5b35d5', '#ffffff', '#d6c4ff'], ciel: ['Ciel', '#cfe4ff', '#0b1f57', '#1a3cf0', '#ffffff', '#b4d3ff'], encre: ['Encre', '#ffffff', '#111318', '#111318', '#ffffff', '#ececee'] };
  const RUB = { services: 'Services', galerie: 'Galerie', boutique: 'Boutique', apropos: 'À propos', horaires: 'Horaires et accès', actus: 'Actualités' };
  const FON = { resa: 'Réservation en ligne', paie: 'Paiement en ligne', langues: 'Deux langues', edition: 'Modifier le site moi-même', lettre: 'Lettre d’information' };
  const FDEF = { restaurant: ['resa'], 'bien-etre': ['resa'], ceramique: ['paie'] };
  const { mem, esc } = Opale, au = a => a[Math.random() * a.length | 0];

  Opale.module('#atelier', function (z) {
    const veut = mem.get('metier'); mem.set('metier', null);
    let e = mem.get('compo') || { m: 'restaurant', st: 'affiche', c: 'citron', r: [...M.restaurant.d], f: ['resa'], v: 'pc' };
    const ACC = { restaurant: ['affiche', 'citron'], menuiserie: ['classique', 'foret'], ceramique: ['doux', 'corail'], photographe: ['classique', 'encre'], architecte: ['franc', 'encre'], 'bien-etre': ['doux', 'lilas'], autre: ['franc', 'ciel'] };
    if (M[veut]) e = { ...e, m: veut, st: ACC[veut][0], c: ACC[veut][1], r: [...M[veut].d], f: [...FDEF[veut] || []] }; if (!M[e.m]) e.m = 'autre';
    e.nom = mem.get('nom') || '';
    const radio = (n, o, f) => Object.entries(o).map(([k, v]) => `<label><input type="radio" name="${n}" value="${k}"><span class="cut">${f(k, v)}</span></label>`).join('');
    const check = (n, o) => Object.entries(o).map(([k, v]) => `<label><input type="checkbox" name="${n}" value="${k}"><span class="cut">${v}</span></label>`).join('');
    z.innerHTML = `<form class="reglages"><div><label for="c-nom"><h3>Votre nom</h3></label><input class="champ" id="c-nom" maxlength="40" placeholder="Le nom de votre activité" autocomplete="organization"></div>
      <fieldset><legend><h3>Votre métier</h3></legend><div class="puces">${radio('m', M, (k, v) => v.n)}</div></fieldset>
      <fieldset><legend><h3>Le style</h3></legend><div class="puces styles">${radio('st', STYLES, (k, v) => `<b class="s-${k}">Aa</b>${v}`)}</div></fieldset>
      <fieldset><legend><h3>Les couleurs</h3></legend><div class="puces tons">${radio('c', COUL, (k, v) => `<i style="background:linear-gradient(100deg,${v[1]} 0 34%,${v[3]} 34% 67%,${v[2]} 67%)"></i>${v[0]}`)}</div></fieldset>
      <fieldset><legend><h3>Les rubriques</h3></legend><div class="puces">${check('r', RUB)}</div></fieldset>
      <fieldset><legend><h3>Les fonctions</h3></legend><div class="puces">${check('f', FON)}</div></fieldset></form>
      <div class="vue"><div class="barre"><div class="puces">${radio('v', { pc: 'Ordinateur', tel: 'Téléphone' }, (k, v) => v)}</div><button class="btn clair petit" type="button" id="hasard">Mélanger</button></div><div class="scene"><div class="mini" id="mini" role="img"></div></div><div class="fin"><p id="bilan"></p><button class="btn" type="button" id="envoi">Demander un devis pour ce site</button></div></div>`;
    const f = z.querySelector('form'), mini = z.querySelector('#mini'), nom = z.querySelector('#c-nom'), $ = s => z.querySelector(s); nom.value = e.nom;
    const poser = () => { for (const i of z.querySelectorAll('.puces input')) i.checked = i.type === 'radio' ? e[i.name] === i.value : e[i.name].includes(i.value); };
    const im = (n, k = '') => `<img class="${k}" src="media/${n}.webp" alt="">`;
    const BLOC = {
      services: m => `<div class="b serv"><h4>Ce que je propose</h4><ul>${m.s.map((s, i) => `<li>${im(m.i[i])}<b>${s}</b></li>`).join('')}</ul></div>`,
      galerie: m => `<div class="b gale">${m.i.map(i => im(i)).join('')}</div>`,
      boutique: () => `<div class="b bout"><h4>La boutique</h4><ul>${['vase', 'bol', 'tasse', 'bouteille'].map(i => `<li>${im('pot-' + i)}<b>Produit</b><span>${e.f.includes('paie') ? 'Ajouter au panier' : 'Demander'}</span></li>`).join('')}</ul></div>`,
      apropos: m => `<div class="b prop">${im(m.i[1])}<div><h4>À propos</h4><p>Votre histoire, votre façon de travailler et ce que vos clients retiennent de vous.</p></div></div>`,
      horaires: () => `<div class="b hora"><div><h4>Horaires et accès</h4><p>Vos jours d’ouverture, votre adresse, un itinéraire en un geste.</p></div><div class="plan"><i></i></div></div>`,
      actus: m => `<div class="b actu"><h4>Actualités</h4><p>Une nouveauté, un événement, une fermeture exceptionnelle.</p></div>`
    };
    const maj = anim => {
      const m = M[e.m], c = COUL[e.c], N = esc(nom.value.trim() || 'Votre nom'), ordre = Object.keys(RUB).filter(r => e.r.includes(r)), action = e.f.includes('resa') ? (e.m === 'restaurant' || e.m === 'bien-etre' ? m.a : 'Prendre rendez-vous') : m.a;
      const dessin = () => { mini.className = `mini s-${e.st} v-${e.v}`; mini.setAttribute('aria-label', `Aperçu du site ${nom.value.trim() || 'Votre nom'}, style ${STYLES[e.st]}, couleurs ${c[0]}`); mini.style.cssText = `--mb:${c[1]};--mt:${c[2]};--ma:${c[3]};--mo:${c[4]};--ms:${c[5]}`;
        mini.innerHTML = `<div class="page-m"><div class="nav-m"><b>${N}</b>${ordre.slice(0, 4).map(r => `<span>${RUB[r].split(' et ')[0]}</span>`).join('')}${e.f.includes('langues') ? '<span class="l">FR / EN</span>' : ''}${e.f.includes('paie') ? '<span class="p">Panier</span>' : ''}</div><div class="hero-m">${im(m.i[0])}<div><h4>${m.h}</h4><p>${m.p}</p><em>${action}</em></div></div>${ordre.map(r => BLOC[r](m)).join('')}${e.f.includes('lettre') ? '<div class="b lettre"><h4>Une lettre par mois</h4><div><span>Votre e-mail</span><em>S’inscrire</em></div></div>' : ''}<div class="pied-m"><b>${N}</b><span>Contact</span><span>Mentions légales</span></div></div>`; };
      // l'ancien aperçu reste posé par-dessus et se retire en biais
      if (anim && !Opale.calm) { const sc = $('.scene'), a = mini.cloneNode(true); sc.querySelector('.ancien')?.remove(); a.removeAttribute('id'); a.setAttribute('aria-hidden', 'true'); a.classList.add('ancien'); a.style.cssText += `;left:${mini.offsetLeft}px;top:${mini.offsetTop}px;width:${mini.offsetWidth}px;height:${mini.offsetHeight}px`; const y = mini.scrollTop; dessin(); mini.scrollTop = y; sc.append(a); a.scrollTop = y; a.animate([{ clipPath: 'polygon(0 0,135% 0,100% 100%,0 100%)' }, { clipPath: 'polygon(0 0,0 0,-35% 100%,0 100%)' }], { duration: 520, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).onfinish = () => a.remove(); } else dessin();
      const n = 2 + ordre.length; $('#bilan').textContent = `${m.n}, style ${STYLES[e.st].toLowerCase()}, couleurs ${c[0].toLowerCase()} : ${n} pages${e.f.length ? ` et ${e.f.length} fonction${e.f.length > 1 ? 's' : ''}` : ''}.`; mem.set('compo', e);
    };
    z.addEventListener('change', x => { const i = x.target; if (!i.closest('.puces')) return; if (i.type === 'radio') { e[i.name] = i.value; if (i.name === 'm') { e.r = [...M[i.value].d]; e.f = [...FDEF[i.value] || []]; poser(); } } else e[i.name] = i.checked ? [...e[i.name], i.value] : e[i.name].filter(v => v !== i.value); maj(true); if (i.name === 'r' && i.checked) mini.querySelector('.' + { services: 'serv', galerie: 'gale', boutique: 'bout', apropos: 'prop', horaires: 'hora', actus: 'actu' }[i.value])?.scrollIntoView({ block: 'nearest', behavior: Opale.calm ? 'auto' : 'smooth' }); });
    nom.addEventListener('input', () => { mem.set('nom', nom.value.trim()); maj(); }); f.addEventListener('submit', x => x.preventDefault());
    $('#hasard').onclick = () => { e.st = au(Object.keys(STYLES).filter(k => k !== e.st)); e.c = au(Object.keys(COUL).filter(k => k !== e.c)); poser(); maj(true); };
    $('#envoi').onclick = () => { const n = nom.value.trim(); mem.set('demande', { type: e.f.includes('paie') || e.r.includes('boutique') ? 'Boutique en ligne' : 'Site vitrine', texte: `Bonjour,\n\nJ’ai composé un premier aperçu${n ? ` pour ${n}` : ''}.\n\nMétier : ${M[e.m].n}\nStyle : ${STYLES[e.st]}\nCouleurs : ${COUL[e.c][0]}\nRubriques : ${Object.keys(RUB).filter(r => e.r.includes(r)).map(r => RUB[r]).join(', ') || 'à définir'}\nFonctions : ${Object.keys(FON).filter(r => e.f.includes(r)).map(r => FON[r]).join(', ') || 'aucune pour l’instant'}\n\nÀ préciser : ` }); location.protocol === 'file:' ? location.href = 'contact.html' : Opale.naviguer('contact.html'); };
    poser(); maj();
  });
})();
