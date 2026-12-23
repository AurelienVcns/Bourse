/* OpaleWebDesign : navigation, exemples, formulaire.
   Tout est facultatif : sans JavaScript, chaque page reste une page HTML normale. */
(() => {
  const D = document, R = D.documentElement, $ = (s, p = D) => p.querySelector(s), $$ = (s, p = D) => [...p.querySelectorAll(s)];
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, petit = matchMedia('(max-width: 820px)'), cfg = window.OPALE || {};
  const borne = (v, a, b) => Math.min(b, Math.max(a, v)), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
  const mem = { get(k) { try { return JSON.parse(sessionStorage.getItem('opale-' + k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem('opale-' + k, JSON.stringify(v)); } catch { /* stockage coupé */ } } };

  /* ---------- menu ---------- */
  const tete = $('.tete'), burger = $('.burger');
  const menu = o => { tete.classList.toggle('ouvert', o); R.classList.toggle('fige', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu'); };
  burger.onclick = () => menu(!tete.classList.contains('ouvert'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && tete.classList.contains('ouvert')) { menu(false); burger.focus(); } });

  /* ---------- changement de page sans rechargement ---------- */
  const cache = new Map(), nomPage = u => u.pathname.split('/').pop() || 'index.html'; let ici = nomPage(location), numero = 0, fermer;
  const lire = u => { const k = nomPage(u); if (!cache.has(k)) cache.set(k, fetch(u.href.split('#')[0]).then(r => { if (!r.ok) throw r.status; return r.text(); }).then(t => { const d = new DOMParser().parseFromString(t, 'text/html'); if (!$('main', d)) throw 'page'; return d; }).catch(e => { cache.delete(k); throw e; })); return cache.get(k); };
  const interne = a => a && a.origin === location.origin && !a.target && /^[\w-]*(\.html)?$/.test((a.getAttribute('href') || '').split('#')[0]);
  const aller = async (u, retour) => {
    const n = ++numero, but = nomPage(u); menu(false);
    try {
      const d = await lire(u); if (n !== numero) return; // un autre lien a été touché entre-temps
      fermer?.abort(); const neuf = D.importNode($('main', d), true); $('main').replaceWith(neuf); D.title = d.title; ici = but;
      if (!retour) try { history.pushState({}, '', u.href); } catch { /* aperçu isolé : l'adresse ne change pas */ }
      scrollTo({ top: 0, behavior: 'instant' }); demarrer(); neuf.tabIndex = -1; neuf.focus({ preventScroll: true }); if (!calme) neuf.animate({ opacity: [0, 1] }, { duration: 180, easing: 'ease-out' });
    } catch { location.href = u.href; }
  };
  addEventListener('popstate', () => { if (nomPage(location) !== ici) aller(new URL(location.href), true); });
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.dataset.projet) mem.set('projet', a.dataset.projet);
    if (a.dataset.demo) { e.preventDefault(); ouvrirDemo(a.dataset.demo, a.dataset.nom); return; }
    if (!interne(a) || a.hash || location.protocol === 'file:') return; const u = new URL(a.href); e.preventDefault();
    if (nomPage(u) === ici) { menu(false); scrollTo({ top: 0, behavior: calme ? 'instant' : 'smooth' }); } else aller(u);
  });
  if (location.protocol !== 'file:') for (const ev of ['pointerover', 'focusin', 'touchstart']) addEventListener(ev, e => { const a = e.target.closest?.('a[href]'); if (interne(a) && !a.dataset.demo && nomPage(new URL(a.href)) !== ici) lire(new URL(a.href)).catch(() => {}); }, { passive: true });

  /* ---------- exemples en plein écran ---------- */
  const ap = $('.apercu'), cadre = $('iframe', ap);
  const ouvrirDemo = (id, nom) => { $('b', ap).textContent = nom; cadre.title = 'Exemple : ' + nom; cadre.src = `demos/${id}.html`; ap.showModal(); R.classList.add('fige'); };
  ap.addEventListener('close', () => { cadre.removeAttribute('src'); R.classList.remove('fige'); });
  ap.addEventListener('click', e => { if (e.target.closest('[data-ferme]')) ap.close(); });

  /* ---------- éléments de page : sélecteur, puis fonction (le signal s'arrête quand on quitte la page) ---------- */
  const Modules = {
    // galerie : défilement natif, flèches pour la souris ; l'inclinaison des écrans suit le défilement (en CSS quand le navigateur sait le faire)
    '.gal'(g) {
      const piste = $('.piste', g), K = $$('.vue', piste), B = $$('[data-sens]', g); let att = false;
      const incliner = calme || CSS.supports('animation-timeline', 'view()') ? () => {} : () => { const m = piste.scrollLeft + piste.clientWidth / 2; for (const k of K) { const d = borne((k.offsetLeft - piste.offsetLeft + k.offsetWidth / 2 - m) / ((piste.clientWidth + k.offsetWidth) / 2), -1, 1); k.firstElementChild.style.transform = `perspective(1500px) translateX(${-d * 34}%) rotateY(${-d * 52}deg) scale(${1 - Math.abs(d) * .2})`; } };
      const maj = () => { att = false; incliner(); B[0].disabled = piste.scrollLeft < 4; B[1].disabled = piste.scrollLeft > piste.scrollWidth - piste.clientWidth - 4; };
      piste.addEventListener('scroll', () => { if (!att) { att = true; requestAnimationFrame(maj); } }, { passive: true });
      for (const b of B) b.addEventListener('click', () => piste.scrollBy({ left: b.dataset.sens * (K[1].offsetLeft - K[0].offsetLeft), behavior: calme ? 'instant' : 'smooth' }));
      piste.scrollLeft = K[1].offsetLeft - K[0].offsetLeft; maj(); // on arrive sur le deuxième : un voisin de chaque côté
    },
    '.aa'(a) { const i = $('input', a), maj = () => a.style.setProperty('--x', i.value + '%'); i.addEventListener('input', maj); maj(); },
    // un site dans une fenêtre que l'on peut rétrécir
    '.essai'(z, sig) {
      const pl = $('.plateau', z), ec = $('.ecran', z), f = $('iframe', z), pg = $('.poignee', z), B = $$('[data-l]', z), sel = $('select', z);
      // l'exemple ne capte le doigt et la molette qu'une fois touché : sinon la page se bloquerait en passant dessus
      const actif = o => ec.classList.toggle('actif', o); $('.toucher', z).addEventListener('click', () => { actif(true); f.focus(); });
      pl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') actif(false); }); D.addEventListener('pointerdown', e => { if (!pl.contains(e.target)) actif(false); }, { signal: sig });
      let w = petit.matches ? 300 : 0, plein = !petit.matches; const max = () => pl.clientWidth, min = () => Math.min(300, max());
      const poser = v => { w = borne(v, min(), max()); plein = w > max() - 3; const virt = Math.round(borne(320 + (w - 300) / Math.max(1, max() - 300) * 1080, 320, 1400)), k = w / virt; ec.style.width = w + 'px'; f.style.cssText = `width:${virt}px;height:${pl.clientHeight / k}px;transform:scale(${k})`; const nom = virt < 560 ? 'Téléphone' : virt < 980 ? 'Tablette' : 'Ordinateur'; pg.setAttribute('aria-valuenow', virt); pg.setAttribute('aria-valuetext', nom); for (const b of B) b.setAttribute('aria-pressed', b.textContent === nom); };
      pg.addEventListener('pointerdown', e => { pg.setPointerCapture(e.pointerId); ec.classList.add('bouge'); const x = e.clientX, d = w, mv = v => poser(d + (v.clientX - x) * 2), up = () => { ec.classList.remove('bouge'); pg.removeEventListener('pointermove', mv); }; pg.addEventListener('pointermove', mv); pg.addEventListener('pointerup', up, { once: true }); pg.addEventListener('pointercancel', up, { once: true }); });
      pg.addEventListener('keydown', e => { const s = { ArrowLeft: -50, ArrowRight: 50 }[e.key]; if (s) { e.preventDefault(); poser(w + s); } });
      for (const b of B) b.addEventListener('click', () => poser({ t: min(), m: Math.min(max(), 300 + (max() - 300) * .42), o: max() }[b.dataset.l]));
      sel?.addEventListener('change', () => { f.src = `demos/${sel.value}.html`; });
      const ro = new ResizeObserver(() => poser(plein ? max() : w)); ro.observe(pl); const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { if (!f.src) f.src = f.dataset.src; } else actif(false); }, { rootMargin: '30%' }); io.observe(z); sig.addEventListener('abort', () => { ro.disconnect(); io.disconnect(); });
    },
    // aperçu d'un résultat Google
    '.extrait'(e) {
      const [n, v, d] = $$('input', e), coupe = (t, k) => t.length > k ? t.slice(0, k - 1) + '…' : t;
      const maj = () => { const a = n.value.trim() || 'Votre activité', b = v.value.trim() || 'votre ville', x = d.value.trim() || `${a} à ${b} : services, horaires et prise de rendez-vous en ligne.`; $('.gu', e).textContent = 'www.votre-site.fr'; $('.gt', e).textContent = coupe(`${a} à ${b}`, 58); $('.gd', e).textContent = coupe(x, 155); $('.gc', e).textContent = `Description : ${x.length} caractères. ${x.length > 155 ? 'Google coupera la fin.' : x.length < 70 ? 'Vous pouvez en écrire un peu plus.' : 'La longueur est bonne.'}`; };
      e.addEventListener('input', maj); $('form', e).addEventListener('submit', x => x.preventDefault()); maj();
    },
    '.faq'(f) {
      const c = $('input', f), T = $$('.theme', f), vide = $('.vide', f), nu = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      c.addEventListener('input', () => { const m = nu(c.value).split(/\s+/).filter(x => x.length > 1); let n = 0; for (const t of T) { let k = 0; for (const d of $$('details', t)) { d.hidden = !m.every(x => nu(d.textContent).includes(x)); k += !d.hidden; } t.hidden = !k; n += k; } vide.hidden = n > 0; }); $('form', f).addEventListener('submit', e => e.preventDefault());
    },
    '#contact-form'(f) {
      const st = $('.statut', f.parentElement), el = f.elements, garde = mem.get('contact') || {}, choix = mem.get('projet');
      for (const [k, v] of Object.entries(garde)) if (k === 'options') for (const c of el.options) c.checked = v.includes(c.value); else if (el[k]) el[k].value = v; if (choix) { el.projet.value = choix; mem.set('projet', null); }
      const E = { message: 'Décrivez votre projet en une phrase au moins.', nom: 'Indiquez votre nom.', email: 'Indiquez une adresse e-mail complète, comme nom@exemple.fr.', accord: 'Cochez cette case pour que nous puissions vous répondre.' };
      const juge = c => { const ok = c.type === 'checkbox' ? c.checked : c.checkValidity() && (c.name !== 'message' || c.value.trim().length > 9); c.setAttribute('aria-invalid', !ok); D.getElementById('e-' + c.name).textContent = ok ? '' : E[c.name]; return ok; };
      const valeurs = () => { const d = new FormData(f), o = Object.fromEntries(d); o.options = d.getAll('options'); return o; };
      f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') juge(e.target); const { site, accord, ...v } = valeurs(); mem.set('contact', v); });
      const dire = (h, copie) => { st.innerHTML = `<p>${h}</p>${copie ? '<button class="btn clair petit" type="button">Copier ma demande</button>' : ''}`; if (copie) $('button', st).onclick = async e => { try { await navigator.clipboard.writeText(copie); e.target.textContent = 'Demande copiée'; } catch { const t = D.createElement('textarea'); t.value = copie; t.rows = 8; t.setAttribute('aria-label', 'Votre demande, à copier'); e.target.replaceWith(t); t.select(); } }; st.scrollIntoView({ block: 'nearest' }); };
      f.addEventListener('submit', async e => {
        e.preventDefault(); const faux = Object.keys(E).map(n => el[n]).filter(c => !juge(c)); if (faux.length) { faux[0].focus(); return; }
        const d = valeurs(), b = $('[type=submit]', f), texte = [['Projet', d.projet], ['Site actuel', d.actuel], ['Besoins', d.options.join(', ')], ['Délai', d.delai], ['Budget', d.budget], ['Nom', d.nom], ['E-mail', d.email], ['Téléphone', d.telephone]].filter(x => x[1]).map(x => x.join(' : ')).join('\n') + '\n\n' + d.message;
        if (cfg.formEndpoint) {
          b.disabled = true; b.textContent = 'Envoi en cours…';
          try { const r = await fetch(cfg.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...d, options: d.options.join(', ') }) }); if (!r.ok) throw r.status; f.reset(); mem.set('contact', null); dire('Votre demande a bien été envoyée. Nous vous répondrons par e-mail.'); }
          catch { dire('La demande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez, ou copiez-la pour nous l’envoyer autrement.', texte); }
          b.disabled = false; b.textContent = 'Envoyer la demande';
        } else if (cfg.email) { location.href = `mailto:${cfg.email}?subject=${encodeURIComponent('Demande de devis : ' + d.projet)}&body=${encodeURIComponent(texte)}`; dire(`Votre messagerie va s’ouvrir avec la demande déjà écrite. Si rien ne s’ouvre, copiez-la et envoyez-la à ${esc(cfg.email)}.`, texte); }
        else dire('Le formulaire n’est pas encore relié à une adresse e-mail : rien n’a été envoyé. Vous pouvez copier votre demande.', texte);
      });
    },
    '[data-legal]'(z) { const l = cfg.legal || {}, L = [['Nom du site', 'OpaleWebDesign'], ['Éditeur', l.responsable], ['Statut', l.statut], ['SIRET', l.siret], ['Adresse', l.adresse], ['Contact', [cfg.email, cfg.telephone].filter(Boolean).join(', ')], ['Hébergeur', l.hebergeur]]; z.innerHTML = L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b ? esc(b) : 'À compléter dans js/config.js avant la mise en ligne'}</dd></div>`).join(''); }
  };
  const coordonnees = () => { const L = []; if (cfg.telephone) L.push(['Téléphone', `<a href="tel:${esc(cfg.telephone.replace(/[^+\d]/g, ''))}">${esc(cfg.telephone)}</a>`]); if (cfg.email) L.push(['E-mail', `<a href="mailto:${esc(cfg.email)}">${esc(cfg.email)}</a>`]); if (cfg.zone) L.push(['Zone', esc(cfg.zone)]); for (const r of cfg.reseaux || []) if (/^https:\/\//.test(r.url)) L.push([esc(r.nom), `<a href="${esc(r.url)}" target="_blank" rel="noopener">Voir la page</a>`]); for (const z of $$('[data-coord]')) { z.innerHTML = L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); z.hidden = !L.length; } };

  const demarrer = () => {
    fermer = new AbortController(); const sig = fermer.signal, m = $('main');
    for (const a of $$('.nav a, .pied nav a')) if (a.getAttribute('href') === ici) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    window.Films?.(m, sig); coordonnees(); for (const [s, f] of Object.entries(Modules)) for (const e of $$(s, m)) try { f(e, sig); } catch (x) { console.error(s, x); }
  };
  demarrer();
})();
