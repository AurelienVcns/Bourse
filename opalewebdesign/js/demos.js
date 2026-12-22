/* Maquettes de démonstration : aucune n'est le site d'un client. */
window.DEMOS = (() => {
  const nav = (n, l) => `<div class="n"><b>${n}</b>${l.map(x => `<span>${x}</span>`).join('')}</div>`;

  const plate = (() => {
    const leaf = (x, y, r, s = 1, c = '#4f8a3c') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C14-26 44-28 66 0 44 28 14 26 0 0z" fill="${c}"/><path d="M4 0H60" stroke="#2f5f2a" stroke-width="2.5"/></g>`;
    const tom = (x, y, r) => `<g transform="translate(${x} ${y})"><circle cx="4" cy="7" r="${r}" fill="#8f1b22" opacity=".35"/><circle r="${r}" fill="#d8342f"/><circle r="${r * .8}" fill="#ec5a41"/>${[0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a})" d="M0 ${-r * .16}C${r * .3} ${-r * .3} ${r * .26} ${-r * .66} 0 ${-r * .68} ${-r * .26} ${-r * .66} ${-r * .3} ${-r * .3} 0 ${-r * .16}z" fill="#f9b04a"/>`).join('')}</g>`;
    return `<svg viewBox="0 0 600 600"><ellipse cx="312" cy="322" rx="282" ry="276" fill="#b9801f" opacity=".45"/><circle cx="300" cy="300" r="280" fill="#fff"/><circle cx="300" cy="300" r="212" fill="#f0ece6"/><circle cx="300" cy="300" r="205" fill="#fbf9f5"/>
    <path d="M150 330c10-90 90-160 180-150s140 90 118 170-110 112-184 98-122-50-114-118z" fill="#fff3d9"/><path d="M182 330c10-70 72-122 146-114s108 70 90 130-84 84-142 74-102-36-94-90z" fill="#ffe3a6"/>
    ${leaf(190, 250, -50, 1.3)}${leaf(410, 420, 30, 1.2, '#3f7a35')}${tom(250, 260, 58)}${tom(372, 286, 66)}${tom(276, 382, 62)}${leaf(296, 306, 20, 1.15, '#5d9c45')}${leaf(330, 210, -30, 1)}${leaf(200, 400, 150, .9)}
    ${[[210, 330], [330, 360], [420, 360], [310, 200], [350, 420]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#3d1020"/>`).join('')}</svg>`;
  })();

  const wood = `<svg viewBox="0 0 640 440" preserveAspectRatio="xMidYMid slice"><path fill="#d9a066" d="M0 0h640v440H0z"/><path fill="#c98a4b" d="M0 300h640v140H0z"/><path fill="#f0c690" d="M400 0h240L520 300H280z" opacity=".55"/>
  <path fill="#8a5426" d="M96 300 80 440h26l20-140zM504 300l30 140h26l-32-140z" /><path fill="#6b3d19" d="M60 196h520v26H60z"/><path fill="#a9692f" d="M60 178h520v20H60z"/><path stroke="#8a5426" stroke-width="3" fill="none" d="M80 186c80-8 160 8 240 0s150 6 240-1M100 192c100-5 200 4 300-1"/>
  <path fill="#7a481f" d="M92 222h28l-14 218H78zM520 222h28l14 218h-28z"/><path fill="#5a3213" d="M112 222h8l-14 218h-8zM540 222h8l14 218h-8z"/>
  <path fill="#f4d9b2" d="M250 178v-14h170v14z"/><path fill="#e0b97f" d="M262 164v-14h170v14z"/><path fill="#f4d9b2" d="M246 150v-14h150v14z"/>
  <path fill="#26180e" d="M150 178v-40c0-16 40-16 40 0v40z"/><path stroke="#7a481f" stroke-width="7" stroke-linecap="round" d="M160 130 148 70M172 128V60M182 130l16-52"/><path fill="#c62a2f" d="m142 72 4-24 9 22zM167 60l5-24 6 24z"/>
  <g fill="none" stroke="#f0c690" stroke-width="6" stroke-linecap="round"><path d="M470 176c-14-22 18-34 22-14 3 14-14 16-15 6M516 177c-10-18 16-26 19-10"/></g></svg>`;

  const pots = [
    ['Vase haut', '#cfe0ff', '#2f5bd0', '#1f3f9b', 'M78 30h44c-4 40 30 62 30 110 0 44-22 72-52 72s-52-28-52-72c0-48 34-70 30-110z'],
    ['Bol', '#ffd9cc', '#f26b4a', '#c24a2e', 'M30 112h140c0 60-34 92-70 92s-70-32-70-92z'],
    ['Pichet', '#fbe9a9', '#1d2433', '#0c111c', 'M66 50h62l-6 34c26 20 32 46 32 66 0 38-24 60-54 60s-54-22-54-60c0-24 8-48 26-66z'],
    ['Tasse', '#d5f0df', '#2f8f63', '#1f6b49', 'M50 96h92v56c0 34-18 54-46 54s-46-20-46-54z']
  ].map(([n, bg, c, s, d], i) => `<div class="i"><div><svg viewBox="0 0 200 250" preserveAspectRatio="xMidYMid slice"><path fill="${bg}" d="M0 0h200v250H0z"/><ellipse cx="112" cy="210" rx="74" ry="11" fill="${s}" opacity=".28"/>${i === 2 ? `<path d="M140 92c40-6 42 62 8 72" fill="none" stroke="${c}" stroke-width="12"/>` : i === 3 ? `<path d="M138 112c36-6 36 52 0 50" fill="none" stroke="${c}" stroke-width="11"/>` : ''}<clipPath id="pt${i}"><path d="${d}"/></clipPath><path fill="${c}" d="${d}"/><g clip-path="url(#pt${i})"><path fill="${s}" d="M118 0c30 90 20 170-30 230h120V0z" opacity=".75"/><path fill="#fff" opacity=".32" d="M62 40c-4 60-22 80-4 140l14-4c-14-56 4-80 6-136z"/></g></svg></div><p>${n}<i></i></p></div>`).join('');

  const hills = (id, sun = 720) => `<svg viewBox="0 0 1120 584" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a6b"/><stop offset=".45" stop-color="#d8587c"/><stop offset=".75" stop-color="#ffb26b"/></linearGradient></defs><path fill="url(#${id})" d="M0 0h1120v584H0z"/><circle cx="${sun}" cy="290" r="74" fill="#ffe7b0"/><path fill="#b8557f" d="M0 360c120-60 220-90 330-40s200-70 330-60 260 90 460 20v304H0z"/><path fill="#7c3a72" d="M0 430c160-70 260 10 400-20s240-90 380-40 220 40 340 0v214H0z"/><path fill="#4a2660" d="M0 500c200-50 330 30 520-10s360-70 600 0v94H0z"/><path fill="#2a1b45" d="M0 548c240-34 460 20 640-4s300-22 480 6v34H0z"/><path fill="#2a1b45" d="M640 536V458c-26-10-30-52 4-84 34 32 30 74 4 84v78zM690 536v-48c-18-8-20-38 3-60 24 22 21 52 4 60v48z"/></svg>`;

  const slots = [['Lun', 'Mar', 'Jeu', 'Ven'], ['9 h', '9 h', '9 h', '9 h'], ['10 h', '10 h', '10 h', '10 h'], ['14 h', '14 h', '14 h', '14 h'], ['16 h', '16 h', '16 h', '16 h']];
  const off = new Set(['1-0', '2-2', '3-3', '4-1', '1-3']);
  const cal = slots.map((r, y) => r.map((t, x) => `<span class="${y === 0 ? 'h' : y === 3 && x === 1 ? 's' : off.has(y + '-' + x) ? 'x' : ''}">${t}</span>`).join('')).join('');

  return [
    { nom: 'Restaurant', alt: 'une page d’accueil jaune avec une grande assiette de tomates et un bouton de réservation', html: `<div class="d d-resto">${nav('Restaurant', ['La carte', 'Le lieu', 'Réserver'])}<div class="t"><h4>La carte suit le marché</h4><p>Une ardoise courte, des produits de saison, et une table qui se réserve en deux gestes.</p><span class="cta">Réserver une table</span></div><div class="pic">${plate}</div></div>` },
    { nom: 'Menuisier', alt: 'une page aux tons bois avec un établi illustré et la liste des réalisations', html: `<div class="d d-bois">${nav('Menuiserie', ['Réalisations', 'Atelier', 'Devis'])}<div class="pic">${wood}</div><div class="t"><h4>Le meuble qui va exactement là</h4><p>Bibliothèques, cuisines, escaliers&nbsp;: dessinés, fabriqués et posés sur mesure.</p><span class="cta">Décrire mon projet</span></div><ul><li>Bibliothèques</li><li>Cuisines</li><li>Escaliers</li><li>Portes</li></ul></div>` },
    { nom: 'Boutique', alt: 'une boutique de céramique blanche avec quatre produits illustrés', html: `<div class="d d-shop">${nav('Céramique', ['Vases', 'Table', 'Panier'])}<div class="t"><h4>Des pièces tournées à la main</h4><span class="f">Tout voir</span></div><div class="g">${pots}</div></div>` },
    { nom: 'Cabinet', alt: 'une page verte pour un cabinet avec un agenda de prise de rendez-vous', html: `<div class="d d-soin">${nav('Cabinet', ['Soins', 'Accès', 'Rendez-vous'])}<div class="t"><h4>Trouvez un créneau, pas un répondeur</h4><p>Les disponibilités sont à jour. Le rappel part tout seul la veille.</p></div><div class="c"><b>Choisir un horaire</b><div class="w">${cal}</div><span class="cta">Confirmer mardi, 14 h</span></div></div>` },
    { nom: 'Photographe', alt: 'une page plein écran avec un paysage de collines au coucher du soleil', html: `<div class="d d-photo">${hills('sk0')}${nav('Photographe', ['Portfolio', 'Séances', 'Contact'])}<div class="t"><h4>La dernière lumière du jour</h4><div class="th">${hills('sk1', 560)}${hills('sk2', 470)}${hills('sk3', 640)}</div></div></div>` }
  ];
})();
