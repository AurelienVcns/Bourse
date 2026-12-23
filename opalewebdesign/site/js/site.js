/* OpaleWebDesign : navigation fluide, défilement et interactions.
   Tout est facultatif : sans JavaScript, chaque page reste une page HTML normale. */
(() => {
  const D = document, R = D.documentElement, $ = (s, p = D) => p.querySelector(s), $$ = (s, p = D) => [...p.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, petit = matchMedia('(max-width: 820px)');
  // téléphones et tablettes : aucune vidéo d'ambiance, seulement des images animées (comme des gifs), que rien ne peut bloquer ni couvrir d'un bouton de lecture
  const gif = petit.matches || matchMedia('(hover: none) and (pointer: coarse)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lisse = t => t * t * (3 - 2 * t);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
  const cfg = window.OPALE || {}, C = { bleu: '#074bd5', lagon: '#20accf', ciel: '#9bdcff', azur: '#4da3ff', brume: '#cfe0ff', glace: '#d5f3fa', nuit: '#061536' };
  const mem = { get(k) { try { return JSON.parse(sessionStorage.getItem('opale-' + k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem('opale-' + k, JSON.stringify(v)); } catch { /* stockage coupé */ } } };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('opale-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('opale-' + k, JSON.stringify(v)); } catch { /* stockage coupé */ } } };
  window.Opale = { mem, esc, calm, clamp, pages: {} };

  /* ---------- défilement : celui du navigateur, rien ne le retient ---------- */
  let scr = [], sale = false; // scr : fonctions rappelées au plus une fois par image, seulement quand la page bouge
  const salir = () => { if (!sale) { sale = true; requestAnimationFrame(() => { sale = false; for (const f of scr) f(scrollY, innerHeight); }); } };
  addEventListener('scroll', salir, { passive: true }); addEventListener('resize', salir);
  const aller = (cible, net) => scrollTo({ top: typeof cible === 'number' ? cible : cible.getBoundingClientRect().top + scrollY - 100, behavior: net || calm ? 'instant' : 'smooth' });
  Opale.aller = aller;

  /* ---------- en-tête ---------- */
  const tete = $('.tete'), burger = $('.burger'); let avant = 0;
  const menu = o => { tete.classList.toggle('ouvert', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu'); R.classList.toggle('fige', o); };
  burger.onclick = () => menu(!tete.classList.contains('ouvert'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && tete.classList.contains('ouvert')) { menu(false); burger.focus(); } });
  tete.addEventListener('focusin', () => tete.classList.remove('haut'));
  const entete = y => { if (Math.abs(y - avant) > 8) { tete.classList.toggle('haut', y > avant && y > 500 && !tete.classList.contains('ouvert') && !tete.contains(D.activeElement?.matches(':focus-visible') ? D.activeElement : null)); avant = y; } };

  /* ---------- transition : la page se couvre de facettes, puis se découvre ---------- */
  const voile = $('#voile'), vx = voile.getContext('2d'); let tri = [];
  const facettes = (cx, cy) => {
    const W = innerWidth, H = innerHeight, d = Math.min(1.5, devicePixelRatio || 1), n = W > 820 ? 9 : 5, m = Math.max(4, Math.round(n * H / W)); voile.width = W * d; voile.height = H * d; vx.setTransform(d, 0, 0, d, 0, 0);
    const P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i + (i % n ? (Math.random() - .5) * .62 : 0)) * W / n, (j + (j % m ? (Math.random() - .5) * .62 : 0)) * H / m]);
    tri = []; const L = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)), at = (i, j) => P[j * (n + 1) + i];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), e = at(i, j + 1); for (const t of Math.random() > .5 ? [[a, b, c], [a, c, e]] : [[a, b, e], [b, c, e]]) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3; tri.push({ t, x, y, r: Math.hypot(x - cx, y - cy) / L, k: Math.random() }); } }
  };
  const peindre = (coul, ferme, ms) => new Promise(fin => {
    const W = innerWidth, H = innerHeight, tons = [coul, coul, coul, coul, '#ffffff', C.ciel, C.azur, C.lagon]; let t0;
    const pas = t => { t0 ??= t; const u = clamp((t - t0) / ms); vx.clearRect(0, 0, W, H);
      for (const f of tri) { let s = clamp((u - f.r * .55) / .45); s = lisse(s); if (!ferme) s = 1 - s; if (s <= 0) continue; const q = s > .999 ? 1.03 : s; vx.fillStyle = s > .999 ? coul : tons[f.k * tons.length | 0]; vx.beginPath(); f.t.forEach(([x, y], i) => vx[i ? 'lineTo' : 'moveTo'](f.x + (x - f.x) * q, f.y + (y - f.y) * q)); vx.fill(); }
      if (u < 1) requestAnimationFrame(pas); else { if (!ferme) vx.clearRect(0, 0, W, H); fin(); } };
    requestAnimationFrame(pas); setTimeout(fin, ms + 700); // onglet en arrière-plan : on n'attend pas
  });

  /* ---------- navigation sans rechargement ---------- */
  const cache = new Map(), nomPage = u => u.pathname.split('/').pop() || 'index.html'; let ici = nomPage(location), occupe = false, repasser = false, attente = null;
  const lire = u => { const k = nomPage(u); if (!cache.has(k)) cache.set(k, fetch(u.href.split('#')[0]).then(r => { if (!r.ok) throw r.status; return r.text(); }).then(t => new DOMParser().parseFromString(t, 'text/html')).then(d => { if (!$('main', d)) throw 'page'; return d; }).catch(e => { cache.delete(k); throw e; })); return cache.get(k); };
  const interne = a => a && a.href && a.origin === location.origin && !a.target && !a.hasAttribute('download') && /^[\w-]*(\.html)?$/.test(a.getAttribute('href').split('#')[0]);
  const naviguer = async (u, xy, retour) => {
    if (occupe) { attente = [u, xy]; repasser = false; return; } // clic pendant une transition : gardé, puis suivi
    occupe = true; menu(false); const but = nomPage(u);
    try {
      const attendu = lire(u); attendu.catch(() => {}); let d;
      const coul = C[$(`a[href="${but}"][data-c]`)?.dataset.c] || C.bleu;
      if (calm) d = await attendu; else { facettes(xy?.[0] ?? innerWidth / 2, xy?.[1] ?? innerHeight / 2); [d] = await Promise.all([attendu, peindre(coul, true, 380)]); }
      fermer?.abort(); const neuf = D.importNode($('main', d), true); $('main').replaceWith(neuf); D.title = d.title;
      if (!retour) try { history.pushState({ p: but }, '', u.href); } catch { /* aperçu isolé : l'adresse ne change pas */ }
      ici = but; const ancre = u.hash && D.getElementById(u.hash.slice(1)); aller(ancre || (retour?.y ?? 0), true); demarrer(); neuf.tabIndex = -1; neuf.focus({ preventScroll: true });
      if (!calm) await peindre(coul, false, 440);
    } catch { vx.clearRect(0, 0, innerWidth, innerHeight); location.href = u.href; }
    occupe = false; const a = attente; attente = null; if (repasser) { repasser = false; histoire(); } else if (a && nomPage(a[0]) !== ici) naviguer(...a);
  };
  Opale.naviguer = p => naviguer(new URL(p, location.href));
  try { history.scrollRestoration = 'manual'; } catch { /* sans effet */ }
  // bouton Retour pendant une transition : on termine, puis on y va
  const histoire = () => { if (occupe) { repasser = true; attente = null; } else if (nomPage(location) !== ici) naviguer(new URL(location.href), null, { y: 0 }); };
  addEventListener('popstate', histoire);
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.dataset.demo) { e.preventDefault(); return ouvrirDemo(a.dataset.demo, a.dataset.nom); }
    if (!interne(a)) return; const u = new URL(a.href);
    if (nomPage(u) === ici) { if (u.hash) { const c = D.getElementById(u.hash.slice(1)); if (c) { e.preventDefault(); menu(false); aller(c); } } else { e.preventDefault(); menu(false); aller(0); } return; }
    if (location.protocol === 'file:') return; e.preventDefault(); naviguer(u, e.clientX || e.clientY ? [e.clientX, e.clientY] : null);
  });
  if (location.protocol !== 'file:') for (const ev of ['pointerover', 'focusin', 'touchstart']) addEventListener(ev, e => { const a = e.target.closest?.('a[href]'); if (interne(a) && !a.dataset.demo && nomPage(new URL(a.href)) !== ici) lire(new URL(a.href)).catch(() => {}); }, { passive: true });

  /* ---------- démos et film en plein écran ---------- */
  const ap = $('.apercu'), cadre = $('iframe', ap), cine = $('.cine');
  const ouvrirDemo = (id, nom) => { $('b', ap).textContent = nom; cadre.title = 'Démonstration : ' + nom; cadre.src = `demos/${id}.html`; ap.dataset.id = id; ap.showModal(); };
  ap.addEventListener('close', () => { cadre.removeAttribute('src'); });
  cine.addEventListener('close', () => { $('video', cine).pause(); });
  for (const d of [ap, cine]) { d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-ferme]')) d.close(); }); }
  $('[data-composer]', ap).addEventListener('click', () => { mem.set('metier', ap.dataset.id); ap.close(); });

  /* ---------- outils de page ---------- */
  let fermer; const TEINTES = ['ciel', 'azur', 'lagon', 'brume', 'glace', 'bleu'];
  const mots = h => { if (h.classList.contains('mots')) return; const fond = h.closest('.bleu,.lagon,.ciel,.azur,.brume,.glace,.nuit')?.classList || []; const t = TEINTES.filter(c => ![...fond].includes(c) && !(c === 'bleu' && [...fond].includes('nuit'))); h.setAttribute('aria-label', h.textContent); h.innerHTML = h.textContent.trim().split(/\s+/).map((m, i) => `<span class="mot" aria-hidden="true" style="--i:${i};--mc:var(--${t[i * 2 % t.length]})"><span>${esc(m)}</span></span>`).join(' '); h.classList.add('mots'); };
  const chercherVideo = v => { if (v.dataset.ok) return; v.dataset.ok = 1; const s = v.dataset.v; v.innerHTML = `<source src="media/${s}.mp4" type="video/mp4"><source src="media/${s}.webm" type="video/webm">`; v.load(); };
  const enImages = m => { if (gif) $$('video[data-v]', m).forEach(v => { const i = new Image(); i.alt = ''; i.dataset.v = v.dataset.v; i.style.cssText = v.style.cssText; i.src = `media/${v.dataset.v}.webp`; if ('pierre' in v.dataset) i.dataset.pierre = ''; v.replaceWith(i); }); };
  const jouer = e => { if (calm) return; if (e.tagName === 'VIDEO') { chercherVideo(e); e.play().catch(() => {}); return; } if (e.dataset.joue) return; e.dataset.joue = 1; const n = new Image(); n.onload = () => { if (e.dataset.joue) e.src = n.src; }; n.src = `media/${e.dataset.v}-anime.webp`; };
  const arreter = e => { if (e.tagName === 'VIDEO') { if (!e.paused) e.pause(); } else if (e.dataset.joue) { delete e.dataset.joue; e.src = `media/${e.dataset.v}.webp`; } };

  // la pierre sur téléphone : une image animée par étape, qui se joue une fois puis passe à la suivante
  const pierreEnImages = (sig, s, L) => { const DUREES = [1583, 2042, 3000, 2958], B = []; let im = $('[data-pierre]', s), k = 0, vu = false, tour = 0, h;
    // relire une image animée depuis son début demande une adresse neuve : on garde le fichier et on lui en crée une à chaque passage
    const fichier = i => B[i] ||= fetch(`media/pierre-${i}-anime.webp`).then(r => { if (!r.ok) throw 0; return r.blob(); }).catch(() => null);
    const etape = async i => { const moi = ++tour; k = i; clearTimeout(h); L.forEach((l, j) => { l.classList.toggle('on', j === i); $('button', l).toggleAttribute('aria-current', j === i); }); if (calm) return;
      const b = await fichier(i), n = new Image(), u = b && URL.createObjectURL(b), net = `media/pierre-${i}-anime.webp`; if (moi !== tour) { if (u) URL.revokeObjectURL(u); return; }
      n.alt = ''; n.dataset.pierre = i; await new Promise(r => { n.onload = r; n.onerror = () => { if (n.src.startsWith('blob:')) n.src = net; else r(); }; n.src = u || net; }); if (u) setTimeout(() => URL.revokeObjectURL(u), 9000);
      if (moi !== tour || !n.naturalWidth) return; im.replaceWith(n); im = n; fichier((i + 1) % 4); if (vu) h = setTimeout(() => etape((i + 1) % 4), DUREES[i]); };
    L.forEach((l, i) => $('button', l).addEventListener('click', () => etape(i)));
    const io = new IntersectionObserver(e => { const a = e.at(-1).isIntersecting; if (a === vu) return; vu = a; if (vu) etape(k); else { tour++; clearTimeout(h); } }, { threshold: .15 }); io.observe(s); L[0].classList.add('on'); sig.addEventListener('abort', () => { tour++; clearTimeout(h); io.disconnect(); }); };

  const Commun = (m, sig) => {
    enImages(m); $$('h1,h2', m).forEach(mots);
    const vu = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); vu.unobserve(e.target); } }), { threshold: .25, rootMargin: '999999px 0px -6% 0px' }); $$('.mots', m).forEach(h => vu.observe(h));
    // les animations ne se chargent et ne jouent que lorsqu'elles sont visibles
    const vid = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: i }) => i ? jouer(v) : arreter(v)), { threshold: .3 }); $$('[data-v]', m).forEach(v => { if (!v.closest('.piste') && !(gif && 'pierre' in v.dataset) && !v.closest(petit.matches ? '.carte .ord' : '.carte .tel')) vid.observe(v); });
    sig.addEventListener('abort', () => { vu.disconnect(); vid.disconnect(); });
    $$('[data-film]', m).forEach(b => b.addEventListener('click', () => { const v = $('video', cine), fd = $('.hero .fond', m); chercherVideo(v); cine.showModal(); if (fd) { const dit = d => fd.dispatchEvent(new CustomEvent('fond', { detail: d })); dit(false); cine.addEventListener('close', () => dit(true), { once: true }); } v.currentTime = 0; v.play().catch(() => {}); }));
    $$('.aa', m).forEach(a => { const i = $('input', a), s = () => a.style.setProperty('--x', i.value + '%'); let touche = calm; i.addEventListener('input', s); for (const ev of ['pointerdown', 'keydown']) i.addEventListener(ev, () => { touche = true; }); s();
      // premier passage : la poignée balaie l'image une fois, pour montrer qu'elle bouge
      const io = new IntersectionObserver(e => { if (!e[0].isIntersecting) return; io.disconnect(); let t0; const K = [[0, 50], [.32, 92], [.74, 9], [1, 40]], p = t => { t0 ??= t; const u = clamp((t - t0) / 3000), k = Math.max(1, K.findIndex(x => x[0] >= u)), [a0, v0] = K[k - 1], [a1, v1] = K[k]; if (touche || sig.aborted) return; i.value = v0 + (v1 - v0) * lisse((u - a0) / (a1 - a0)); s(); if (u < 1) requestAnimationFrame(p); }; if (!touche) requestAnimationFrame(p); }, { threshold: .5 }); io.observe(a); sig.addEventListener('abort', () => io.disconnect()); });
    $$('.qa details', m).forEach(d => d.addEventListener('toggle', salir));
    $$('.puces,.coches', m).forEach(p => p.addEventListener('change', salir));
  };

  /* Facettes des en-têtes : chaque triangle a sa pente, la lumière suit le pointeur */
  const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const Lumiere = function (s) {
    const c = D.createElement('canvas'); c.className = 'eclats'; c.setAttribute('aria-hidden', 'true'); s.prepend(c); const g = c.getContext('2d'), fond = rvb(C[['bleu', 'lagon', 'ciel', 'azur', 'brume', 'glace', 'nuit'].find(k => s.classList.contains(k))] || '#f1f5ff'), T = Object.values(C).slice(0, 6).concat('#ffffff').map(rvb).filter(t => t.join() !== fond.join());
    let F = [], W = 0, H = 0, lx = .4, ly = -.5, mx = .4, my = -.5, vu = false, raf = 0, t0, vif = 0, fin = 0;
    const bati = () => { const d = Math.min(1.5, devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; if (!W) return; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); const p = Math.max(74, Math.min(W, H) / 4.6), n = Math.ceil(W / p), m = Math.ceil(H / p); let gr = 7; const al = () => (gr = gr * 16807 % 2147483647) / 2147483647, P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i + (al() - .5) * .66) * W / n + (i === n ? p * .5 : 0), (j + (j % m ? (al() - .5) * .66 : 0)) * H / m]); F = [];
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = (a, b) => P[b * (n + 1) + a], a = q(i, j), b = q(i + 1, j), e = q(i + 1, j + 1), f = q(i, j + 1); for (const t of al() > .5 ? [[a, b, e], [a, e, f]] : [[a, b, f], [b, e, f]]) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3, an = al() * 6.28; F.push({ t, x, y, a: al() * T.length | 0, b: al() * T.length | 0, nx: Math.cos(an), ny: Math.sin(an), k: clamp((x / W - .04 + (al() - .5) * .34) * 2.3), r: al() }); } } peins(performance.now()); };
    const peins = t => { t0 ??= t; const u = calm ? 9 : (t - t0) / 1000; vif *= .96; const a = u * .42; const bx = mx * (.35 + vif) + Math.cos(a) * .75, by = my * (.35 + vif) + Math.sin(a * 1.3) * .75; lx += (bx - lx) * .06; ly += (by - ly) * .06; g.clearRect(0, 0, W, H);
      for (const f of F) { const s = f.k * lisse(clamp(u * 1.5 - f.r * .7 - (1 - f.x / W) * .5)); if (s < .02) continue; const l = clamp(f.nx * lx + f.ny * ly + .28), k = lisse(clamp((l - .3) / .22)), b = clamp(l / .36) * .3, A = T[l > .75 && f.r > .5 ? f.b : f.a], q = i => { const v = fond[i] + (255 - fond[i]) * b; return v + (A[i] - v) * k | 0; }; g.fillStyle = `rgb(${q(0)},${q(1)},${q(2)})`; g.beginPath(); const z = s > .97 ? 1.012 : s; f.t.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](f.x + (x - f.x) * z, f.y + (y - f.y) * z)); g.fill(); } };
    const tour = t => { raf = 0; fin ||= t + 2600; peins(t); if (vu && !calm && !this.aborted && t < fin) raf = requestAnimationFrame(tour); }; // s'arrête dès que rien ne bouge
    const ro = new ResizeObserver(bati); ro.observe(c); const io = new IntersectionObserver(e => { vu = e[0].isIntersecting; if (vu && !raf && !calm && !fin) raf = requestAnimationFrame(tour); }); io.observe(c); s.addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; vif = Math.min(1, vif + .08); if (fin && vu && !calm) { fin = performance.now() + 900; raf ||= requestAnimationFrame(tour); } }); this.addEventListener('abort', () => { ro.disconnect(); io.disconnect(); });
  };
  const Modules = {
    '.page'(s) { Lumiere.call(this, s); },
    // phrase qui s'allume mot à mot
    '.phrase p'(p) { let n = 0; const w = D.createTreeWalker(p, 4), T = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('a')) T.push(w.currentNode); T.forEach(t => { const f = D.createElement('span'); f.innerHTML = t.data.split(/(\s+)/).map(s => s.trim() ? `<span class="p" style="--i:${n++}">${esc(s)}</span>` : s).join(''); t.replaceWith(...f.childNodes); }); const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { p.classList.add('vu'); io.disconnect(); } }, { threshold: .35 }); io.observe(p); this.addEventListener('abort', () => io.disconnect()); },
    // film en fond de l'accueil : une image animée écrite dans la page. Sur ordinateur, la vidéo, plus nette, se pose dessus une fois lancée ; si elle est refusée, l'image animée la remplace
    '.hero .fond'(f) { if (gif) return; const v = D.createElement('video'); let vu = true, cache = false; v.muted = v.loop = v.playsInline = true; v.setAttribute('aria-hidden', 'true');
      v.innerHTML = '<source src="media/fond.mp4" type="video/mp4"><source src="media/fond.webm" type="video/webm">'; v.addEventListener('playing', () => v.classList.add('joue')); f.append(v);
      const maj = () => { if (vu && !cache && !D.hidden) v.play().catch(e => { if (e.name === 'NotAllowedError') { v.remove(); $('img', f).src = 'media/fond-anime.webp'; } }); else v.pause(); };
      f.addEventListener('fond', e => { cache = !e.detail; maj(); }); D.addEventListener('visibilitychange', maj, { signal: this });
      const io = new IntersectionObserver(e => { vu = e.at(-1).isIntersecting; maj(); }, { threshold: .15 }); io.observe(f); this.addEventListener('abort', () => { io.disconnect(); v.pause(); }); maj(); },
    // galerie : défilement natif, flèches, et une seule vidéo à la fois
    '.gal'(g) { const piste = $('.piste', g), K = $$('.carte', piste), B = $$('[data-sens]', g), J = $('.jauge i', g); let vu = false, cur = -1, att = false;
      const joue = () => K.forEach((c, i) => (vu && i === cur ? jouer : arreter)($(petit.matches ? '.tel [data-v]' : '.ord [data-v]', c)));
      const maj = () => { att = false; const max = piste.scrollWidth - piste.clientWidth, x = piste.scrollLeft, m = x + piste.clientWidth / 2, n = x < 4 ? 0 : x > max - 4 ? K.length - 1 : K.reduce((b, c, i) => Math.abs(c.offsetLeft + c.offsetWidth / 2 - m) < Math.abs(K[b].offsetLeft + K[b].offsetWidth / 2 - m) ? i : b, 0); J.style.transform = `scaleX(${max > 0 ? clamp(x / max, .06, 1) : 1})`; B[0].disabled = x < 4; B[1].disabled = x > max - 4; if (n !== cur) { cur = n; joue(); } };
      piste.addEventListener('scroll', () => { if (!att) { att = true; requestAnimationFrame(maj); } }, { passive: true }); B.forEach(b => b.addEventListener('click', () => piste.scrollBy({ left: b.dataset.sens * (K[1].offsetLeft - K[0].offsetLeft), behavior: calm ? 'instant' : 'smooth' })));
      const io = new IntersectionObserver(e => { vu = e[0].isIntersecting; joue(); }, { threshold: .35 }); io.observe(piste); const ro = new ResizeObserver(maj); ro.observe(piste); this.addEventListener('abort', () => { io.disconnect(); ro.disconnect(); }); },
    // la pierre se taille : une vidéo, et les étapes suivent (ou commandent) la lecture
    '.pierre'(s) { const L = $$('li', s); if (gif) { pierreEnImages(this, s, L); return; } const v = $('video', s), T = [0, 1.55, 3.6, 6.6]; const maj = () => { const k = T.findLastIndex(t => v.currentTime >= t - .05); L.forEach((l, i) => { l.classList.toggle('on', i === k); $('button', l).toggleAttribute('aria-current', i === k); }); }; v.addEventListener('timeupdate', maj); const pret = () => v.readyState ? 0 : new Promise(r => v.addEventListener('loadedmetadata', r, { once: true }));
      const rejoindre = async i => { chercherVideo(v); await pret(); // certains hébergeurs ne savent pas envoyer un morceau de vidéo : on la charge alors en entier
        if (!(v.seekable.length && v.seekable.end(v.seekable.length - 1) > T[i])) try { const f = await (await fetch(v.currentSrc)).blob(); v.src = URL.createObjectURL(f); await new Promise(r => v.addEventListener('loadedmetadata', r, { once: true })); } catch { return; }
        v.currentTime = T[i] + .02; maj(); if (!calm) v.play().catch(() => {}); };
      L.forEach((l, i) => $('button', l).addEventListener('click', () => rejoindre(i))); maj(); },
    // l'activité saisie s'inscrit dans trois maquettes
    '.nomme'(s) { const i = $('.champ', s), B = $$('.vitrine b', s), maj = () => B.forEach((b, k) => { b.textContent = i.value.trim() || b.dataset.d; }); i.value = mem.get('nom') || ''; i.addEventListener('input', () => { maj(); mem.set('nom', i.value.trim()); }); maj(); $('form', s).addEventListener('submit', e => { e.preventDefault(); location.protocol === 'file:' ? location.href = 'composer.html' : naviguer(new URL('composer.html', location.href)); }); },
    // cadre redimensionnable : le site s'adapte sous la main
    '.essai'(z) { const pl = $('.plateau', z), ec = $('.ecran', z), f = $('iframe', z), pg = $('.poignee', z), lab = $('output', z), tch = $('.toucher', z);
      // la démo ne capte la molette et le doigt qu'une fois activée : sinon la page se bloquerait en passant dessus
      const actif = o => ec.classList.toggle('actif', o); tch.addEventListener('click', () => { actif(true); f.focus(); }); pl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') actif(false); }); D.addEventListener('pointerdown', e => { if (!pl.contains(e.target)) actif(false); }, { signal: this });
      const sort = new IntersectionObserver(e => { if (!e[0].isIntersecting) actif(false); }); sort.observe(pl); this.addEventListener('abort', () => sort.disconnect());
      let w = petit.matches ? 300 : 0, plein = !petit.matches; const max = () => pl.clientWidth - 16;
      const poser = v => { w = clamp(v, Math.min(300, max()), max()); plein = w > max() - 3; ec.style.width = w + 'px'; const virt = clamp(320 + (w - 300) / Math.max(1, max() - 300) * 1080, 320, 1400), k = w / virt; f.style.width = virt + 'px'; f.style.height = ec.clientHeight / k + 'px'; f.style.transform = `scale(${k})`; lab.textContent = virt < 560 ? 'Téléphone' : virt < 980 ? 'Tablette' : 'Ordinateur'; pg.setAttribute('aria-valuenow', Math.round(virt)); pg.setAttribute('aria-valuetext', lab.textContent); $$('[data-l]', z).forEach(b => b.setAttribute('aria-pressed', b.textContent === lab.textContent)); };
      pg.addEventListener('pointerdown', e => { pg.setPointerCapture(e.pointerId); ec.classList.add('bouge'); const x = e.clientX, d = w; const mv = v => poser(d + (v.clientX - x) * 2), up = () => { ec.classList.remove('bouge'); pg.removeEventListener('pointermove', mv); }; pg.addEventListener('pointermove', mv); pg.addEventListener('pointerup', up, { once: true }); pg.addEventListener('pointercancel', up, { once: true }); });
      pg.addEventListener('keydown', e => { const s = { ArrowLeft: -50, ArrowRight: 50 }[e.key]; if (s) { e.preventDefault(); poser(w + s); } });
      const anim = but => { if (calm) return poser(but); const a = w, t0 = performance.now(), p = t => { const u = clamp((t - t0) / 600); poser(a + (but - a) * lisse(u)); if (u < 1 && !this.aborted) requestAnimationFrame(p); }; requestAnimationFrame(p); };
      z.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) anim({ t: Math.min(300, max()), m: Math.min(max(), 300 + (max() - 300) * .42), o: max() }[b.dataset.l]); });
      const sel = $('select', z); sel?.addEventListener('change', () => { f.src = `demos/${sel.value}.html`; }); const o = new ResizeObserver(() => poser(plein ? max() : w)); o.observe(pl); const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { f.src = f.dataset.src; io.disconnect(); } }, { rootMargin: '60%' }); io.observe(z); this.addEventListener('abort', () => { o.disconnect(); io.disconnect(); }); },
    // trois questions, une recommandation
    '.quiz'(q) { const R = JSON.parse($('script', q).textContent), r = $('.reponse', q), maj = () => { const v = Object.fromEntries(new FormData($('form', q))); const k = v.a === 'oui' && v.b !== 'suivi' ? (v.b === 'google' ? 'referencement' : v.b === 'vendre' ? 'boutique-en-ligne' : 'refonte') : v.b === 'suivi' ? 'maintenance' : v.b === 'vendre' ? (v.c === 'un' ? 'page-de-vente' : 'boutique-en-ligne') : 'site-vitrine', s = R[k]; r.className = 'reponse cut ' + s.c; r.innerHTML = `<p>Pour vous, plutôt :</p><h3>${s.n}</h3><p class="gros">${s.t}</p><a class="btn ${s.c === 'nuit' || s.c === 'bleu' ? 'clair' : ''}" href="${k}.html">Voir cette prestation</a>`; $('[data-c]', q).hidden = v.b !== 'vendre'; }; $('form', q).addEventListener('change', maj); maj(); },
    '.coches[data-m]'(l) { const k = l.dataset.m, i = $$('input', l), o = D.getElementById(k), s = store.get(k) || [], maj = () => { const v = i.map(x => x.checked), n = v.filter(Boolean).length; store.set(k, v); if (!o) return; const T = JSON.parse(o.dataset.t); o.textContent = T[n === 0 ? 0 : n === i.length ? 2 : 1].replace('#', n).replace('@', i.length); }; i.forEach((x, n) => { x.checked = !!s[n]; }); l.addEventListener('change', maj); maj(); },
    '.extrait'(e) { const [n, v, d] = $$('input', e), maj = () => { const a = n.value.trim() || 'Votre activité', b = v.value.trim() || 'votre ville', t = `${a} à ${b}`; $('.gt', e).textContent = t.length > 58 ? t.slice(0, 57) + '…' : t; $('.gu', e).textContent = 'www.votre-site.fr'; const x = d.value.trim() || `${a} à ${b} : services, horaires et prise de rendez-vous en ligne.`; $('.gd', e).textContent = x.length > 155 ? x.slice(0, 154) + '…' : x; $('.gc', e).textContent = `Description : ${x.length} caractères. ${x.length > 155 ? 'Google coupera la fin.' : x.length < 70 ? 'Il reste de la place pour donner envie.' : 'Bonne longueur.'}`; }; e.addEventListener('input', maj); $('form', e).addEventListener('submit', x => x.preventDefault()); maj(); },
    '.faq'(f) { const c = $('input[type=search]', f), D_ = $$('details', f), vide = $('.vide', f), nu = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); let th = ''; const maj = () => { const m = nu(c.value).split(/\s+/).filter(x => x.length > 1); let n = 0; D_.forEach(d => { const ok = (!th || d.dataset.t === th) && m.every(x => nu(d.textContent).includes(x)); d.hidden = !ok; n += ok; if (!ok) d.open = false; }); if (n === 1) D_.find(d => !d.hidden).open = true; vide.hidden = n > 0; salir(); }; c.addEventListener('input', maj); f.addEventListener('change', e => { if (e.target.name === 'theme') { th = e.target.value; maj(); } }); $('form', f).addEventListener('submit', e => e.preventDefault()); },
    '#contact-form'(f) {
      const st = $('.statut', f.parentElement), v = mem.get('contact') || {}; for (const [k, x] of Object.entries(v)) if (f.elements[k]?.type !== 'checkbox' && f.elements[k]) f.elements[k].value = x; const pre = mem.get('demande'); if (pre) { f.elements.message.value = pre.texte; if (pre.type) f.elements.projet.value = pre.type; mem.set('demande', null); }
      const E = { nom: 'Indiquez votre nom.', email: 'Indiquez une adresse e-mail complète, comme nom@exemple.fr.', message: 'Décrivez votre projet en une phrase au moins.', accord: 'Cochez cette case pour que l’agence puisse vous répondre.' };
      const juge = c => { const ok = c.type === 'checkbox' ? c.checked : c.checkValidity() && (c.name !== 'message' || c.value.trim().length > 9); c.setAttribute('aria-invalid', !ok); D.getElementById('e-' + c.name).textContent = ok ? '' : E[c.name]; return ok; }, oblig = Object.keys(E).map(n => f.elements[n]);
      f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') juge(e.target); mem.set('contact', Object.fromEntries([...new FormData(f)].filter(([k]) => !['site', 'accord'].includes(k)))); });
      const dire = (h, copie) => { st.innerHTML = `<p>${h}</p>${copie ? '<button class="btn sol petit" type="button">Copier ma demande</button>' : ''}`; if (copie) $('button', st).onclick = async e => { try { await navigator.clipboard.writeText(copie); e.target.textContent = 'Demande copiée'; } catch { const t = D.createElement('textarea'); t.value = copie; t.rows = 8; t.style.cssText = 'width:100%;color:#061536;padding:12px'; t.setAttribute('aria-label', 'Votre demande, à copier'); e.target.replaceWith(t); t.select(); } }; salir(); };
      f.addEventListener('submit', async e => { e.preventDefault(); const faux = oblig.filter(c => !juge(c)); if (faux.length) { faux[0].focus(); return; } const d = Object.fromEntries(new FormData(f)), b = $('[type=submit]', f); const texte = [`Projet : ${d.projet}`, `Nom : ${d.nom}`, `E-mail : ${d.email}`, d.telephone && `Téléphone : ${d.telephone}`, d.delai && `Délai souhaité : ${d.delai}`, '', d.message].filter(x => x !== '' || true).filter(x => x !== undefined && x !== false).join('\n');
        if (cfg.formEndpoint) { b.disabled = true; b.textContent = 'Envoi en cours…'; try { const r = await fetch(cfg.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d) }); if (!r.ok) throw r.status; f.reset(); mem.set('contact', null); dire('Demande envoyée. La réponse arrivera à l’adresse que vous avez indiquée.'); } catch { dire('La demande n’est pas partie. Vérifiez votre connexion et réessayez, ou copiez-la pour l’envoyer autrement.', texte); } b.disabled = false; b.textContent = 'Envoyer ma demande'; }
        else if (cfg.email) { location.href = `mailto:${cfg.email}?subject=${encodeURIComponent('Projet : ' + d.projet)}&body=${encodeURIComponent(texte)}`; dire(`Votre messagerie s’ouvre avec le message prêt à partir. Si rien ne s’ouvre, copiez-le et envoyez-le à ${esc(cfg.email)}.`, texte); }
        else dire('Le formulaire n’est pas encore relié à une adresse de réception : rien n’a été envoyé. Vous pouvez copier votre demande.', texte); });
    },
    '[data-coord]'(z) { const L = []; if (cfg.email) L.push(['E-mail', `<a class="lien" href="mailto:${esc(cfg.email)}">${esc(cfg.email)}</a>`]); if (cfg.telephone) L.push(['Téléphone', `<a class="lien" href="tel:${esc(cfg.telephone.replace(/[^+\d]/g, ''))}">${esc(cfg.telephone)}</a>`]); if (cfg.zone) L.push(['Zone', esc(cfg.zone)]); (cfg.reseaux || []).forEach(r => /^https:\/\//.test(r.url) && L.push([esc(r.nom), `<a class="lien" href="${esc(r.url)}" target="_blank" rel="noopener">Voir la page</a>`])); z.innerHTML = L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); z.hidden = !L.length; },
    '[data-legal]'(z) { const l = cfg.legal || {}, L = [['Nom du site', 'OpaleWebDesign'], ['Éditeur', l.responsable], ['Statut', l.statut], ['SIRET', l.siret], ['Adresse', l.adresse], ['Contact', [cfg.email, cfg.telephone].filter(Boolean).join(', ')], ['Hébergeur', l.hebergeur]]; z.innerHTML = L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b ? esc(b) : 'À compléter dans js/config.js avant la mise en ligne'}</dd></div>`).join(''); }
  };
  Opale.module = (sel, f) => { Modules[sel] = f; };

  const demarrer = () => {
    fermer = new AbortController(); const sig = fermer.signal, m = $('main'); scr = [entete];
    $$('.nav a, .pied nav a').forEach(a => a.getAttribute('href') === ici ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); if (/^(site-vitrine|boutique|page-de|refonte|referencement|maintenance)/.test(ici)) $('.nav a[href="prestations.html"]').setAttribute('aria-current', 'true');
    Commun(m, sig); for (const [s, f] of Object.entries(Modules)) $$(s, m).forEach(e => { try { f.call(sig, e, sig); } catch (x) { console.error(s, x); } });
    if (!m.dataset.pied) Modules['[data-coord]'].call(sig, $('.pied [data-coord]')); tete.classList.remove('haut'); avant = 0; salir();
  };
  R.classList.add('js'); D.readyState === 'complete' ? demarrer() : addEventListener('DOMContentLoaded', demarrer);
})();
