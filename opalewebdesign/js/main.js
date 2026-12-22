(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, cfg = window.OPALE || {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem('opale-' + k)); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem('opale-' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } }
  };

  /* ---------- Teintes : sept paliers, du plus clair au plus profond ---------- */
  const TINTS = {
    Opale:     { c: ['#ffffff', '#cdf4f1', '#2bcad0', '#0f63d2', '#0b38ad', '#08256f', '#041340'], flash: '#46f0e0' },
    Rubis:     { c: ['#ffffff', '#fde0da', '#f59a88', '#bf2f33', '#93202b', '#651522', '#390a16'], flash: '#ffb09a' },
    Émeraude:  { c: ['#ffffff', '#d3f5dc', '#48d08c', '#0a7a56', '#075f49', '#06443a', '#04272a'], flash: '#a6ffb4' },
    Améthyste: { c: ['#ffffff', '#ecdffc', '#bd97f2', '#7440cc', '#552ba6', '#371c74', '#1d0e45'], flash: '#ff9fe8' },
    Topaze:    { c: ['#ffffff', '#ffeec2', '#fdba3b', '#a8540c', '#83390d', '#5a260f', '#30140c'], flash: '#fff08a' }
  };
  function setTint(n) {
    const t = TINTS[n];
    t.c.forEach((c, i) => root.style.setProperty('--c' + i, c));
    window.Gem.setPalette({ uDeep: t.c[5], uMid: t.c[3], uLight: t.c[1], uFlash: t.flash, uLine: t.c[1] });
    paintTop(true);
  }

  /* ---------- Strates de facettes entre deux sections ---------- */
  (() => {
    let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    all('main > section').forEach((sec, i) => {
      if (!i) return;
      const cols = innerWidth < 760 ? 6 : 13, rows = 3, W = 1300, H = 240, P = [];
      for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
        const ex = x === 0 || x === cols, ey = y === 0 || y === rows;
        P.push([(x + (ex ? 0 : (rnd() - .5) * .75)) * W / cols, (y + (ey ? 0 : (rnd() - .5) * .8)) * H / rows]);
      }
      let d = '';
      const tri = (a, b, c) => {
        const cy = (P[a][1] + P[b][1] + P[c][1]) / 3 / H, m = Math.round(clamp((cy - .12) / .76 + (rnd() - .5) * .5, 0, 1) * 100);
        const col = `color-mix(in oklab,var(--c${i}) ${m}%,var(--c${i - 1}))`;
        d += `<path style="fill:${col};stroke:${col}" d="M${[a, b, c].map(k => P[k].map(v => v.toFixed(1)).join(' ')).join('L')}z"/>`;
      };
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const a = y * (cols + 1) + x, b = a + 1, c = a + cols + 1, e = c + 1;
        rnd() > .5 ? (tri(a, b, c), tri(b, e, c)) : (tri(a, b, e), tri(a, e, c));
      }
      sec.insertAdjacentHTML('afterbegin', `<svg class="facets" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${d}</svg>`);
    });
  })();

  /* ---------- En-tête ---------- */
  const top = $('top'), secs = all('main > section'), links = all('#nav a');
  let cur = -1;
  function paintTop(force) {
    // la bande de facettes appartient encore visuellement à la section précédente
    let i = 0;
    secs.forEach((s, k) => { const f = s.querySelector('.facets'); if (s.getBoundingClientRect().top + (f ? f.clientHeight * .6 : 0) <= 60) i = k; });
    if (i === cur && !force) return;
    cur = i;
    top.style.setProperty('--hb', `var(--c${i})`);
    top.classList.toggle('dark', i > 2);
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--c' + i).trim();
    links.forEach(a => a.getAttribute('href') === '#' + secs[i].id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }
  const menu = open => { top.classList.toggle('open', open); $('burger').setAttribute('aria-expanded', open); };
  $('burger').onclick = () => menu(!top.classList.contains('open'));
  $('nav').addEventListener('click', e => e.target.closest('a') && menu(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { menu(false); $('burger').focus(); } });

  /* ---------- Méthode : le défilement taille la pierre ---------- */
  const pin = $('pin'), steps = all('#steps li');
  function method() {
    const r = pin.getBoundingClientRect();
    let v;
    if (matchMedia('(max-width:760px)').matches) v = clamp(-r.top / (r.height - innerHeight), 0, 1) * steps.length - .5;
    else {
      const mid = innerHeight / 2, c = steps.map(s => { const b = s.getBoundingClientRect(); return b.top + b.height / 2; });
      let i = 0; while (i < c.length - 2 && c[i + 1] < mid) i++;
      v = i + (mid - c[i]) / (c[i + 1] - c[i]);
    }
    v = clamp(v, 0, steps.length - 1);
    window.Gem.step = v;
    const on = Math.round(v);
    steps.forEach((s, k) => s.classList.toggle('on', k === on));
  }
  let tick = 0;
  const onScroll = () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; paintTop(); method(); }); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  /* ---------- Prestations : chaque ligne montre une autre face ---------- */
  const FACES = [[-.75, .1], [.7, .25], [0, -.7], [3.14, .1], [-.5, .75], [1.25, 0]];
  all('#offers a').forEach((a, i) => {
    const on = () => { window.Gem.look = { yaw: FACES[i][0], pitch: FACES[i][1] }; window.Gem.kick(); };
    const out = () => { window.Gem.look = null; };
    a.addEventListener('pointerenter', on); a.addEventListener('focus', on);
    a.addEventListener('pointerleave', out); a.addEventListener('blur', out);
    a.addEventListener('click', () => {
      if (a.dataset.type) { state.type = a.dataset.type; sync(); }
      if (a.dataset.sujet) $('sujet').value = a.dataset.sujet;
    });
  });

  /* ---------- Démos ---------- */
  const D = window.DEMOS, stage = $('stage'), win = $('win'), flip = $('flip'), range = $('width');
  let W = 1120, demo = -1;
  $('tabs').innerHTML = D.map((d, i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="win" aria-selected="false" tabindex="-1">${d.nom}</button>`).join('');
  const tabs = all('#tabs button');
  function fill(i) {
    $('screen').innerHTML = D[i].html;
    $('screen').setAttribute('role', 'img'); $('screen').setAttribute('aria-label', `Maquette ${D[i].nom.toLowerCase()} : ${D[i].alt}`);
    $('barname').textContent = 'Démo ' + D[i].nom.toLowerCase();
  }
  let turning = null;
  function show(i) {
    if (i === demo) return;
    const dir = i > demo ? 1 : -1, first = demo < 0; demo = i;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
    win.setAttribute('aria-labelledby', 'tab-' + i);
    if (first || calm.matches || !flip.animate) return fill(i);
    turning?.cancel();
    const a = turning = flip.animate([{ transform: 'rotateY(0)' }, { transform: `translateZ(-160px) rotateY(${90 * dir}deg)` }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => { fill(demo); a.cancel(); turning = flip.animate([{ transform: `translateZ(-160px) rotateY(${-90 * dir}deg)` }, { transform: 'rotateY(0)' }], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' }); };
  }
  tabs.forEach((t, i) => t.onclick = () => show(i));
  $('tabs').addEventListener('keydown', e => {
    const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!s) return;
    e.preventDefault(); const n = (demo + s + D.length) % D.length; show(n); tabs[n].focus();
  });
  function size(w) {
    W = clamp(Math.round(w), 340, 1120);
    const room = stage.clientWidth, wide = room >= 1000;
    const k = Math.min(1, (wide ? room - 60 : room) / W);
    stage.classList.toggle('narrow', !wide);
    stage.style.setProperty('--sh', (wide ? 660 : 640) + 'px');
    win.style.width = W + 'px'; win.style.setProperty('--k', k);
    range.value = W; $('widthout').textContent = W + ' px';
    const near = W > 900 ? '1120' : W > 600 ? '760' : '380';
    all('#sizes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === near));
  }
  range.oninput = () => size(+range.value);
  let anim = 0;
  function glide(to) {
    cancelAnimationFrame(anim);
    if (calm.matches) return size(to);
    const from = W, t0 = performance.now();
    const f = t => { const u = clamp((t - t0) / 650, 0, 1); size(from + (to - from) * (1 - Math.pow(1 - u, 4))); if (u < 1) anim = requestAnimationFrame(f); };
    anim = requestAnimationFrame(f);
  }
  all('#sizes button').forEach(b => b.onclick = () => glide(+b.dataset.w));
  $('grip').addEventListener('pointerdown', e => {
    const g = e.currentTarget; g.setPointerCapture(e.pointerId); e.preventDefault(); cancelAnimationFrame(anim);
    win.classList.add('live'); tilt(0, 0);
    const r = stage.getBoundingClientRect(), mid = r.left + r.width / 2, off = e.clientX - (mid + W / 2);
    const mv = ev => size((ev.clientX - off - mid) * 2);
    const up = () => { g.removeEventListener('pointermove', mv); win.classList.remove('live'); };
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up, { once: true }); g.addEventListener('pointercancel', up, { once: true });
  });
  const tilt = (x, y) => { win.style.setProperty('--ry', x + 'deg'); win.style.setProperty('--rx', y + 'deg'); };
  if (matchMedia('(hover:hover)').matches && !calm.matches) {
    tilt(-9, 4);
    stage.addEventListener('pointermove', e => {
      if (win.classList.contains('live')) return;
      const r = stage.getBoundingClientRect();
      tilt(((e.clientX - r.left) / r.width - .5) * 12, -((e.clientY - r.top) / r.height - .5) * 9);
    });
    stage.addEventListener('pointerleave', () => tilt(-9, 4));
  }
  show(0); size(stage.clientWidth < 600 ? 380 : 1120);
  new ResizeObserver(() => size(W)).observe(stage);

  /* ---------- Composer ---------- */
  const TYPES = { vitrine: 'Site vitrine', boutique: 'Boutique en ligne', page: 'Page de vente', refonte: 'Refonte' };
  const MODS = ['Prise de rendez-vous', 'Paiement en ligne', 'Blog', 'Galerie photo', 'Espace client', 'Plusieurs langues', 'Formulaire de devis', 'Plan d’accès'];
  const state = Object.assign({ type: 'vitrine', pages: 4, mods: ['Prise de rendez-vous', 'Galerie photo', 'Plan d’accès'], tint: 'Opale' }, store.get('site'));
  if (!TINTS[state.tint]) state.tint = 'Opale';

  $('types').innerHTML = Object.entries(TYPES).map(([k, n]) => `<label><input type="radio" name="type" value="${k}"><span>${n}</span></label>`).join('');
  $('mods').innerHTML = MODS.map((n, i) => `<label><input type="checkbox" name="mod" value="${i}"><span>${n}</span></label>`).join('');
  $('tints').innerHTML = Object.entries(TINTS).map(([n, t]) => `<label><input type="radio" name="tint" value="${n}"><span><i style="background:linear-gradient(135deg,${t.c[2]} 50%,${t.c[3]} 50%)"></i>${n}</span></label>`).join('');

  const HERO = {
    vitrine: '<path fill="var(--c2)" d="M0 0h276v112H0z"/><path fill="var(--c3)" d="m120 112 60-74 40 46 22-24 34 52z"/><circle cx="238" cy="26" r="12" fill="#fff"/><path fill="var(--c6)" d="M18 26h84v11H18zM18 43h58v11H18z"/><path fill="#fff" d="M18 70h46v18H18z"/>',
    boutique: '<path fill="var(--c1)" d="M0 0h276v112H0z"/>' + [0, 1, 2].map(i => `<path fill="#fff" d="M${14 + i * 86} 14h76v84h-76z"/><path fill="var(--c${2 + i})" d="M${34 + i * 86} 30h36l6 36h-48z"/><path fill="var(--c6)" d="M${24 + i * 86} 78h36v7h-36z"/>`).join(''),
    page: '<path fill="var(--c3)" d="M0 0h276v112H0z"/><path fill="#fff" d="M58 22h160v13H58zM86 42h104v13H86z"/><path fill="var(--c2)" d="M98 70h80v24H98z"/>',
    refonte: '<path fill="var(--c1)" d="M0 0h276v112H0z"/><path fill="var(--c3)" d="M150 0h126v112h-76z"/><path fill="#9aa3b5" d="M18 24h92v9H18zM18 40h92v5H18zM18 51h92v5H18zM18 62h60v5H18z"/><path fill="#fff" d="M196 24h62v13h-62zM206 44h40v10h-40zM212 66h40v18h-36z"/>'
  };
  const MAXP = 15;
  $('isoscene').innerHTML =
    Array.from({ length: MAXP - 1 }, (_, i) => `<div class="plate" data-p="${MAXP - 1 - i}"></div>`).join('') +
    '<div class="plate face"></div><div class="blk hd"></div><div class="blk hv"><svg viewBox="0 0 276 112" id="isohero"></svg></div>' +
    MODS.map((n, i) => { const x = 12 + (i % 2) * 144, y = 164 + (i >> 1) * 58, p = `left:${x}px;top:${y}px`; return `<div class="blk sh" style="${p}"></div><div class="blk md" style="${p};--z:${40 + (i * 37 % 4) * 14}px;--mc:var(--c${i % 3 === 1 ? 1 : 2})">${n}</div>`; }).join('');
  const plates = all('#isoscene [data-p]'), blocks = all('#isoscene .md'), shades = all('#isoscene .sh');

  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1];
  const low = s => s[0].toLowerCase() + s.slice(1);
  const sentence = () => `${TYPES[state.type]} de ${state.pages} page${state.pages > 1 ? 's' : ''}${state.mods.length ? ', avec ' + list(state.mods.map(low)) : ''}, teinte ${state.tint}.`;

  let shownType = '', shownTint = '';
  function sync() {
    if (state.type === 'page' && shownType !== 'page' && shownType) state.pages = 1;
    all('[name=type]').forEach(e => e.checked = e.value === state.type);
    all('[name=mod]').forEach((e, i) => e.checked = state.mods.includes(MODS[i]));
    all('[name=tint]').forEach(e => e.checked = e.value === state.tint);
    $('pages').value = state.pages; $('pagesout').textContent = state.pages;
    if (shownType !== state.type) $('isohero').innerHTML = HERO[shownType = state.type];
    if (shownTint !== state.tint) { if (shownTint) window.Gem.pulse?.(); setTint(shownTint = state.tint); }
    plates.forEach(p => { const k = +p.dataset.p, on = k < state.pages; p.style.opacity = on ? 1 : 0; p.style.transform = `translateZ(${on ? -k * 13 : -k * 13 - 60}px)`; });
    blocks.forEach((b, i) => { const on = state.mods.includes(MODS[i]); b.classList.toggle('on', on); shades[i].classList.toggle('on', on); });
    $('recap').textContent = sentence();
    store.set('site', state);
  }
  $('build').addEventListener('input', e => {
    const t = e.target;
    if (t.name === 'type') state.type = t.value;
    if (t.name === 'tint') state.tint = t.value;
    if (t.id === 'pages') state.pages = +t.value;
    if (t.name === 'mod') state.mods = MODS.filter((_, i) => all('[name=mod]')[i].checked);
    sync();
  });

  // la maquette se tourne à la main
  const iso = $('iso'), scene = $('isoscene'); let iz = -36, ix = 54;
  iso.addEventListener('pointerdown', e => {
    iso.setPointerCapture(e.pointerId); iso.classList.add('live');
    const x0 = e.clientX, y0 = e.clientY, z0 = iz, xx = ix;
    const mv = ev => { iz = z0 - (ev.clientX - x0) * .35; ix = clamp(xx - (ev.clientY - y0) * .25, 20, 78); scene.style.setProperty('--iz', iz + 'deg'); scene.style.setProperty('--ix', ix + 'deg'); };
    const up = () => { iso.classList.remove('live'); iso.removeEventListener('pointermove', mv); };
    iso.addEventListener('pointermove', mv); iso.addEventListener('pointerup', up, { once: true }); iso.addEventListener('pointercancel', up, { once: true });
  });

  /* ---------- Formulaire ---------- */
  const fields = ['nom', 'mail', 'sujet', 'msg'];
  let auto = ''; // dernier résumé inséré, pour le remplacer sans toucher au texte du visiteur
  $('build').addEventListener('submit', e => {
    e.preventDefault();
    const line = 'Ma composition : ' + low(sentence()), m = $('msg');
    m.value = auto && m.value.includes(auto) ? m.value.replace(auto, () => line) : (m.value ? line + '\n\n' + m.value : line + '\n\n');
    auto = line; $('sujet').value = TYPES[state.type]; draft();
    $('contact').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
    $('nom').focus({ preventScroll: true });
  });
  const draft = () => store.set('form', { auto, v: fields.map(f => $(f).value) });
  const saved = store.get('form');
  if (saved?.v) { fields.forEach((f, i) => { if (saved.v[i]) $(f).value = saved.v[i]; }); auto = saved.auto || ''; }

  const RULES = {
    nom: v => v.trim() ? '' : 'Indiquez votre nom.',
    mail: v => /^\S+@\S+\.\S{2,}$/.test(v.trim()) ? '' : 'Indiquez une adresse complète, comme nom@exemple.fr.',
    msg: v => v.trim() ? '' : 'Écrivez quelques mots sur votre projet.'
  };
  const check = id => { const m = RULES[id]($(id).value); $(id + '-e').textContent = m; $(id).setAttribute('aria-invalid', !!m); $(id).setAttribute('aria-describedby', id + '-e'); return !m; };
  $('form').addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.id); draft(); });

  function say(text, copy) {
    const s = $('status'); s.textContent = '';
    const p = document.createElement('p'); p.textContent = text; s.append(p);
    if (!copy) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.textContent = 'Copier le message';
    b.onclick = async () => { try { await navigator.clipboard.writeText(copy); b.textContent = 'Message copié'; } catch { $('msg').select(); b.textContent = 'Sélectionné : copiez-le'; } };
    s.append(b);
  }
  $('form').addEventListener('submit', async e => {
    e.preventDefault();
    const bad = Object.keys(RULES).filter(id => !check(id));
    if (bad.length) { $(bad[0]).focus(); return; }
    const data = { nom: $('nom').value.trim(), email: $('mail').value.trim(), sujet: $('sujet').value, message: $('msg').value.trim() };
    const text = `${data.sujet}\n\n${data.message}\n\n${data.nom}\n${data.email}`;
    if (cfg.formEndpoint) {
      const b = $('send'); b.disabled = true; b.textContent = 'Envoi en cours';
      try {
        const r = await fetch(cfg.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
        if (!r.ok) throw 0;
        $('form').reset(); auto = ''; draft(); say('Demande envoyée. Nous vous répondons à l’adresse indiquée.');
      } catch { say('La demande n’est pas partie. Vérifiez votre connexion et réessayez, ou copiez votre message.', text); }
      b.disabled = false; b.textContent = 'Envoyer ma demande';
    } else if (cfg.email) {
      location.href = `mailto:${cfg.email}?subject=${encodeURIComponent('Projet : ' + data.sujet)}&body=${encodeURIComponent(text)}`;
      say(`Votre messagerie s’ouvre avec le message prêt à partir. Sinon, écrivez à ${cfg.email}.`, text);
    } else say('Votre message est prêt, mais il n’a pas été envoyé : ce formulaire n’est pas encore relié à une adresse.', text);
  });

  /* ---------- Coordonnées et mentions ---------- */
  const row = (href, t) => { const li = document.createElement('li'); if (href) { const a = document.createElement('a'); a.href = href; a.textContent = t; li.append(a); } else li.textContent = t; $('coords').append(li); $('coords').hidden = false; };
  if (cfg.email) row('mailto:' + cfg.email, cfg.email);
  if (cfg.telephone) row('tel:' + cfg.telephone.replace(/[^+\d]/g, ''), cfg.telephone);
  if (cfg.zone) row('', cfg.zone);
  (cfg.reseaux || []).forEach(r => row(r.url, r.nom));
  const L = cfg.legal || {};
  [['Nom du site', 'OpaleWebDesign'], ['Éditeur', L.responsable], ['Statut', L.statut], ['SIRET', L.siret], ['Adresse', L.adresse], ['Contact', [cfg.email, cfg.telephone].filter(Boolean).join(', ')], ['Hébergeur', L.hebergeur]].forEach(([k, v]) => {
    const d = document.createElement('div'), t = document.createElement('dt'), s = document.createElement('dd');
    t.textContent = k; s.textContent = v || 'À compléter avant la mise en ligne'; d.append(t, s); $('legal').append(d);
  });
  all('[data-dialog]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); $(a.dataset.dialog).showModal(); }));
  all('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  $('year').textContent = new Date().getFullYear();

  /* ---------- Mesures réelles, lues dans le navigateur du visiteur ---------- */
  function measures() {
    const P = performance, nav = P.getEntriesByType('navigation')[0], fcp = P.getEntriesByName('first-contentful-paint')[0];
    const nf = (n, d = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d });
    const t = fcp?.startTime || nav?.domContentLoadedEventEnd;
    $('m-time').textContent = t ? nf(t / 1000, t < 9950 ? 1 : 0) + ' s' : 'n. c.';
    const base = new URL('.', location.href).href;
    const files = [nav, ...P.getEntriesByType('resource').filter(r => r.name.startsWith(base))].filter(Boolean);
    const kb = files.reduce((s, r) => s + (r.encodedBodySize || r.transferSize || 0), 0) / 1024;
    $('m-size').textContent = kb > 1 ? nf(kb) + ' Ko' : 'n. c.';
    let n = 0; try { n = document.cookie.split(';').filter(c => c.trim()).length; } catch { /* accès refusé */ }
    $('m-cook').textContent = n; $('m-cookl').textContent = n > 1 ? 'cookies déposés' : 'cookie déposé';
    $('m-wide').textContent = innerWidth + ' px';
  }
  addEventListener('load', () => setTimeout(measures, 400));
  addEventListener('resize', () => { $('m-wide').textContent = innerWidth + ' px'; });

  sync(); paintTop(true); method();
})();
