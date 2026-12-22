/* OpaleWebDesign : navigation fluide, défilement et interactions.
   Tout est facultatif : sans JavaScript, chaque page reste une page HTML normale. */
(() => {
  const D = document, R = D.documentElement, $ = (s, p = D) => p.querySelector(s), $$ = (s, p = D) => [...p.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, petit = matchMedia('(max-width: 820px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lisse = t => t * t * (3 - 2 * t);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
  const cfg = window.OPALE || {}, C = { bleu: '#1a3cf0', lagon: '#12c9c2', soleil: '#ffc93d', corail: '#ff6a4a', lilas: '#c3b1ff', rose: '#ffb3c8', nuit: '#0a1238' };
  const mem = { get(k) { try { return JSON.parse(sessionStorage.getItem('opale-' + k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem('opale-' + k, JSON.stringify(v)); } catch { /* stockage coupé */ } } };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('opale-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('opale-' + k, JSON.stringify(v)); } catch { /* stockage coupé */ } } };
  window.Opale = { mem, esc, calm, clamp, pages: {} };

  /* ---------- défilement ---------- */
  const lenis = window.Lenis && !calm ? new Lenis({ lerp: .115, wheelMultiplier: 1.05, autoRaf: false }) : null;
  let scr = [], sale = true, vite = 0, der = scrollY; // scr : fonctions rappelées quand la page défile
  const boucle = t => { lenis?.raf(t); const y = scrollY; vite += ((y - der) - vite) * .2; der = y; if (sale) { sale = false; for (const f of scr) f(y, innerHeight); } requestAnimationFrame(boucle); };
  const salir = () => { sale = true; };
  addEventListener('scroll', salir, { passive: true }); addEventListener('resize', salir); requestAnimationFrame(boucle);
  const aller = (cible, net) => { const y = typeof cible === 'number' ? cible : cible.getBoundingClientRect().top + scrollY - 100; if (lenis) lenis.scrollTo(y, net ? { immediate: true, force: true } : { duration: 1.1 }); else scrollTo({ top: y, behavior: net || calm ? 'instant' : 'smooth' }); };
  Opale.aller = aller;

  /* ---------- en-tête ---------- */
  const tete = $('.tete'), burger = $('.burger'); let avant = 0;
  const menu = o => { tete.classList.toggle('ouvert', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Fermer le menu' : 'Ouvrir le menu'); o ? lenis?.stop() : lenis?.start(); };
  burger.onclick = () => menu(!tete.classList.contains('ouvert'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && tete.classList.contains('ouvert')) { menu(false); burger.focus(); } });
  tete.addEventListener('focusin', () => tete.classList.remove('haut'));
  addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - avant) > 8) { tete.classList.toggle('haut', y > avant && y > 500 && !tete.classList.contains('ouvert') && !tete.contains(D.activeElement?.matches(':focus-visible') ? D.activeElement : null)); avant = y; } }, { passive: true });

  /* ---------- transition : la page se couvre de facettes, puis se découvre ---------- */
  const voile = $('#voile'), vx = voile.getContext('2d'); let tri = [];
  const facettes = (cx, cy) => {
    const W = innerWidth, H = innerHeight, d = Math.min(1.5, devicePixelRatio || 1), n = W > 820 ? 9 : 5, m = Math.max(4, Math.round(n * H / W)); voile.width = W * d; voile.height = H * d; vx.setTransform(d, 0, 0, d, 0, 0);
    const P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i + (i % n ? (Math.random() - .5) * .62 : 0)) * W / n, (j + (j % m ? (Math.random() - .5) * .62 : 0)) * H / m]);
    tri = []; const L = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)), at = (i, j) => P[j * (n + 1) + i];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), e = at(i, j + 1); for (const t of Math.random() > .5 ? [[a, b, c], [a, c, e]] : [[a, b, e], [b, c, e]]) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3; tri.push({ t, x, y, r: Math.hypot(x - cx, y - cy) / L, k: Math.random() }); } }
  };
  const peindre = (coul, ferme, ms) => new Promise(fin => {
    const W = innerWidth, H = innerHeight, tons = [coul, coul, coul, coul, '#ffffff', C.soleil, C.corail, C.lagon]; let t0;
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
      if (calm) d = await attendu; else { facettes(xy?.[0] ?? innerWidth / 2, xy?.[1] ?? innerHeight / 2); [d] = await Promise.all([attendu, peindre(coul, true, 520)]); }
      fermer?.abort(); const neuf = D.importNode($('main', d), true); $('main').replaceWith(neuf); D.title = d.title;
      if (!retour) try { history.pushState({ p: but }, '', u.href); } catch { /* aperçu isolé : l'adresse ne change pas */ }
      ici = but; const ancre = u.hash && D.getElementById(u.hash.slice(1)); lenis?.resize(); aller(ancre || (retour?.y ?? 0), true); demarrer(); neuf.tabIndex = -1; neuf.focus({ preventScroll: true });
      if (!calm) await peindre(coul, false, 620);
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
  const ouvrirDemo = (id, nom) => { $('b', ap).textContent = nom; cadre.title = 'Démonstration : ' + nom; cadre.src = `demos/${id}.html`; ap.dataset.id = id; ap.showModal(); lenis?.stop(); };
  ap.addEventListener('close', () => { cadre.removeAttribute('src'); lenis?.start(); });
  cine.addEventListener('close', () => { $('video', cine).pause(); lenis?.start(); });
  for (const d of [ap, cine]) { d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-ferme]')) d.close(); }); }
  $('[data-composer]', ap).addEventListener('click', () => { mem.set('metier', ap.dataset.id); ap.close(); });

  /* ---------- outils de page ---------- */
  let fermer; const TEINTES = ['soleil', 'corail', 'lagon', 'lilas', 'rose', 'bleu'];
  const mots = h => { if (h.classList.contains('mots')) return; const fond = h.closest('.bleu,.lagon,.soleil,.corail,.lilas,.rose,.nuit')?.classList || []; const t = TEINTES.filter(c => ![...fond].includes(c) && !(c === 'bleu' && [...fond].includes('nuit'))); h.setAttribute('aria-label', h.textContent); h.innerHTML = h.textContent.trim().split(/\s+/).map((m, i) => `<span class="mot" aria-hidden="true" style="--i:${i};--mc:var(--${t[i * 2 % t.length]})"><span>${esc(m)}</span></span>`).join(' '); h.classList.add('mots'); };
  const chercherVideo = v => { if (v.dataset.ok) return; v.dataset.ok = 1; const s = v.dataset.v; v.innerHTML = `<source src="media/${s}.webm" type="video/webm"><source src="media/${s}.mp4" type="video/mp4">`; v.load(); };

  const Commun = (m, sig) => {
    $$('h1,h2', m).forEach(mots);
    const vu = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); vu.unobserve(e.target); } }), { threshold: .25, rootMargin: '0px 0px -6% 0px' }); $$('.mots', m).forEach(h => vu.observe(h));
    // les vidéos ne se chargent et ne jouent que lorsqu'elles sont visibles
    const vid = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: i }) => { if (i && !calm) { chercherVideo(v); v.play().catch(() => {}); } else v.pause(); }), { rootMargin: '15% 25%' }); $$('video[data-v]', m).forEach(v => vid.observe(v)); $$('.pied video[data-v]').forEach(v => vid.observe(v));
    const ps = $$('[data-p]', m).concat($$('.pied [data-p]')); scr.push((y, h) => { for (const e of ps) { const r = e.getBoundingClientRect(); if (r.bottom > -80 && r.top < h + 80) e.style.setProperty('--p', clamp((h - r.top) / (h + r.height)).toFixed(4)); } });
    sig.addEventListener('abort', () => { vu.disconnect(); vid.disconnect(); });
    $$('[data-film]', m).forEach(b => b.addEventListener('click', () => { const v = $('video', cine); chercherVideo(v); cine.showModal(); lenis?.stop(); v.currentTime = 0; v.play().catch(() => {}); }));
    $$('.aa', m).forEach(a => { const i = $('input', a), s = () => a.style.setProperty('--x', i.value + '%'); let touche = calm; i.addEventListener('input', s); for (const ev of ['pointerdown', 'keydown']) i.addEventListener(ev, () => { touche = true; }); s();
      // premier passage : la poignée balaie l'image une fois, pour montrer qu'elle bouge
      const io = new IntersectionObserver(e => { if (!e[0].isIntersecting) return; io.disconnect(); let t0; const K = [[0, 50], [.32, 92], [.74, 9], [1, 40]], p = t => { t0 ??= t; const u = clamp((t - t0) / 3000), k = Math.max(1, K.findIndex(x => x[0] >= u)), [a0, v0] = K[k - 1], [a1, v1] = K[k]; if (touche || sig.aborted) return; i.value = v0 + (v1 - v0) * lisse((u - a0) / (a1 - a0)); s(); if (u < 1) requestAnimationFrame(p); }; if (!touche) requestAnimationFrame(p); }, { threshold: .5 }); io.observe(a); sig.addEventListener('abort', () => io.disconnect()); });
    $$('.qa details', m).forEach(d => d.addEventListener('toggle', salir));
    $$('.puces,.coches', m).forEach(p => p.addEventListener('change', salir));
  };

  /* Facettes des en-têtes : chaque triangle a sa pente, la lumière suit le pointeur */
  const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const Lumiere = function (s) {
    const c = D.createElement('canvas'); c.className = 'eclats'; c.setAttribute('aria-hidden', 'true'); s.prepend(c); const g = c.getContext('2d'), fond = rvb(C[['bleu', 'lagon', 'soleil', 'corail', 'lilas', 'rose', 'nuit'].find(k => s.classList.contains(k))] || '#f1f5ff'), T = Object.values(C).slice(0, 6).concat('#ffffff').map(rvb).filter(t => t.join() !== fond.join());
    let F = [], W = 0, H = 0, lx = .4, ly = -.5, mx = .4, my = -.5, vu = false, raf = 0, t0, vif = 0;
    const bati = () => { const d = Math.min(1.5, devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; if (!W) return; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); const p = Math.max(74, Math.min(W, H) / 4.6), n = Math.ceil(W / p), m = Math.ceil(H / p); let gr = 7; const al = () => (gr = gr * 16807 % 2147483647) / 2147483647, P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i + (al() - .5) * .66) * W / n + (i === n ? p * .5 : 0), (j + (j % m ? (al() - .5) * .66 : 0)) * H / m]); F = [];
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = (a, b) => P[b * (n + 1) + a], a = q(i, j), b = q(i + 1, j), e = q(i + 1, j + 1), f = q(i, j + 1); for (const t of al() > .5 ? [[a, b, e], [a, e, f]] : [[a, b, f], [b, e, f]]) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3, an = al() * 6.28; F.push({ t, x, y, a: al() * T.length | 0, b: al() * T.length | 0, nx: Math.cos(an), ny: Math.sin(an), k: clamp((x / W - .04 + (al() - .5) * .34) * 2.3), r: al() }); } } peins(performance.now()); };
    const peins = t => { t0 ??= t; const u = calm ? 9 : (t - t0) / 1000; vif *= .96; const a = u * .42; const bx = mx * (.35 + vif) + Math.cos(a) * .75, by = my * (.35 + vif) + Math.sin(a * 1.3) * .75; lx += (bx - lx) * .06; ly += (by - ly) * .06; g.clearRect(0, 0, W, H);
      for (const f of F) { const s = f.k * lisse(clamp(u * 1.5 - f.r * .7 - (1 - f.x / W) * .5)); if (s < .02) continue; const l = clamp(f.nx * lx + f.ny * ly + .28), k = lisse(clamp((l - .3) / .22)), b = clamp(l / .36) * .3, A = T[l > .75 && f.r > .5 ? f.b : f.a], q = i => { const v = fond[i] + (255 - fond[i]) * b; return v + (A[i] - v) * k | 0; }; g.fillStyle = `rgb(${q(0)},${q(1)},${q(2)})`; g.beginPath(); const z = s > .97 ? 1.012 : s; f.t.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](f.x + (x - f.x) * z, f.y + (y - f.y) * z)); g.fill(); } };
    const tour = t => { raf = 0; peins(t); if (vu && !calm && !this.aborted) raf = requestAnimationFrame(tour); };
    const ro = new ResizeObserver(bati); ro.observe(c); const io = new IntersectionObserver(e => { vu = e[0].isIntersecting; if (vu && !raf && !calm) raf = requestAnimationFrame(tour); }); io.observe(c); s.addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; vif = Math.min(1, vif + .08); }); this.addEventListener('abort', () => { ro.disconnect(); io.disconnect(); });
  };
  const progres = (el, y, h) => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - h)); };
  const Modules = {
    '.page'(s) { Lumiere.call(this, s); },
    // phrase qui s'allume mot à mot
    '.phrase p'(p) { let n = 0; const w = D.createTreeWalker(p, 4), T = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('a')) T.push(w.currentNode); T.forEach(t => { const f = D.createElement('span'); f.innerHTML = t.data.split(/(\s+)/).map(s => s.trim() ? `<span class="p" style="--i:${n++}">${esc(s)}</span>` : s).join(''); t.replaceWith(...f.childNodes); }); p.style.setProperty('--n', n + 2); scr.push((y, h) => { const r = p.getBoundingClientRect(); p.style.setProperty('--p', clamp((h * .86 - r.top) / (r.height + h * .3)).toFixed(4)); }); },
    // galerie qui avance de côté avec le défilement
    '.rail'(rail) { const piste = $('.piste', rail), cartes = $$('.carte', piste); let long = 0; const mesure = () => { long = piste.scrollWidth - innerWidth; rail.style.height = petit.matches ? '' : long + innerHeight + 'px'; salir(); }; const o = new ResizeObserver(mesure); o.observe(piste); mesure(); this.addEventListener('abort', () => o.disconnect()); addEventListener('resize', mesure, { signal: this });
      scr.push((y, h) => { if (petit.matches) return; const p = progres(rail, y, h); piste.style.transform = `translate3d(${-p * long}px,0,0)`; rail.style.setProperty('--p', p); for (const c of cartes) { const r = c.getBoundingClientRect(); if (r.right > 0 && r.left < innerWidth) c.style.setProperty('--v', clamp((innerWidth - r.left) / (innerWidth * .8)).toFixed(3)); } });
      cartes.forEach(c => c.addEventListener('focus', () => { if (petit.matches || !c.matches(':focus-visible')) return; const x = c.offsetLeft - (innerWidth - c.offsetWidth) / 2; aller(rail.getBoundingClientRect().top + scrollY + clamp(x, 0, long)); })); },
    '[data-suivi]'(z) { const s = $('.suiveur'); if (!s || !matchMedia('(hover:hover) and (pointer:fine)').matches || calm) return; let x = 0, y = 0, a = 0, b = 0, on = false; const suit = () => { a += (x - a) * .2; b += (y - b) * .2; s.style.transform = `translate(${a}px,${b}px) rotate(${clamp((x - a) * .1, -14, 14)}deg)`; if (on) requestAnimationFrame(suit); }; z.addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; const sur = !!e.target.closest('.carte'); s.classList.toggle('on', sur); if (sur && !on) { a = x; b = y; on = true; suit(); } if (!sur) on = false; }); const fin = () => { on = false; s.classList.remove('on'); }; z.addEventListener('pointerleave', fin); addEventListener('scroll', () => { const e = D.elementFromPoint(x, y); if (on && !e?.closest('.carte')) fin(); }, { passive: true, signal: this }); },
    // film 3D piloté par le défilement
    '.taille'(s) { const c = $('canvas', s), g = c.getContext('2d'), N = +s.dataset.n, L = $$('.etapes li', s), B = $$('.pas i', s), im = []; let cur = 0, vis = 0, raf = 0, parti = false; const pas = petit.matches ? 2 : 1;
      const charge = async () => { if (parti) return; parti = true; const ordre = [], fait = new Set(); for (const e of [16, 8, 4, 2, 1]) if (e >= pas) for (let i = 0; i < N; i += e) if (!fait.has(i)) { fait.add(i); ordre.push(i); } let k = 0; const un = async () => { while (k < ordre.length && !this.aborted) { const i = ordre[k++], o = new Image(); o.src = `media/taille/${String(i).padStart(3, '0')}.webp`; try { await o.decode(); im[i] = o; if (Math.abs(i - vis) < 17) dessine(true); } catch { /* image absente : la voisine la remplace */ } } }; for (let q = 0; q < 6; q++) un(); };
      let derniere; const dessine = force => { const i = Math.round(vis); let o; for (let d = 0; d < N && !o; d++) o = im[i - d] || im[i + d]; if (!o || (!force && o === derniere)) return; derniere = o; const W = c.width, H = c.height; let k = Math.max(W / o.width, H / o.height), x = (W - o.width * k) / 2, y = (H - o.height * k) / 2; if (W / H < 1) { k = Math.min(H * .62 / o.height, W / (o.width * .42)); x = W / 2 - o.width * k * .73; y = H * .06; } else x = Math.min(0, W - o.width * k); g.fillStyle = s.dataset.fond; g.fillRect(0, 0, W, H); g.drawImage(o, x, y, o.width * k, o.height * k); };
      const glisse = () => { raf = 0; vis += (cur - vis) * (calm ? 1 : .16); dessine(); if (Math.abs(cur - vis) > .2 && !this.aborted) raf = requestAnimationFrame(glisse); };
      const taille = () => { const d = Math.min(1.5, devicePixelRatio || 1); c.width = c.clientWidth * d; c.height = c.clientHeight * d; dessine(true); }; const ro = new ResizeObserver(taille); ro.observe(c);
      const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { charge(); io.disconnect(); } }, { rootMargin: '180% 0px' }); io.observe(s); this.addEventListener('abort', () => { ro.disconnect(); io.disconnect(); });
      scr.push((y, h) => { const p = progres(s, y, h); cur = p * (N - 1); raf ||= requestAnimationFrame(glisse); const k = Math.min(L.length - 1, p * L.length | 0); L.forEach((l, i) => { l.classList.toggle('on', i === k); l.classList.toggle('av', i < k); }); B.forEach((b, i) => b.style.setProperty('--p', clamp(p * L.length - i))); }); },
    '.eventail'(e) { const P = $$('.pan', e), large = () => { const w = e.clientWidth; e.style.setProperty('--lp', w * 6.4 / (6.4 + P.length - 1) + 'px'); }, go = p => { P.forEach(q => { q.classList.toggle('on', q === p); $('button', q).setAttribute('aria-expanded', q === p); $$('.c a', q).forEach(a => { a.tabIndex = q === p ? 0 : -1; }); }); salir(); }; const o = new ResizeObserver(large); o.observe(e); large(); this.addEventListener('abort', () => o.disconnect()); let t; P.forEach(p => { $('button', p).addEventListener('click', () => go(petit.matches && p.classList.contains('on') ? null : p)); p.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && !petit.matches) t = setTimeout(() => go(p), 90); }); p.addEventListener('pointerleave', () => clearTimeout(t)); }); go(P[0]); },
    // l'activité saisie s'inscrit dans trois maquettes
    '.nomme'(s) { const i = $('.champ', s), B = $$('.vitrine b', s), maj = () => B.forEach((b, k) => { b.textContent = i.value.trim() || b.dataset.d; }); i.value = mem.get('nom') || ''; i.addEventListener('input', () => { maj(); mem.set('nom', i.value.trim()); }); maj(); $('form', s).addEventListener('submit', e => { e.preventDefault(); location.protocol === 'file:' ? location.href = 'composer.html' : naviguer(new URL('composer.html', location.href)); }); },
    // cadre redimensionnable : le site s'adapte sous la main
    '.essai'(z) { const pl = $('.plateau', z), ec = $('.ecran', z), f = $('iframe', z), pg = $('.poignee', z), lab = $('output', z); let w = petit.matches ? 300 : 0, plein = !petit.matches; const max = () => pl.clientWidth - 16;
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
      const dire = (h, copie) => { st.innerHTML = `<p>${h}</p>${copie ? '<button class="btn sol petit" type="button">Copier ma demande</button>' : ''}`; if (copie) $('button', st).onclick = async e => { try { await navigator.clipboard.writeText(copie); e.target.textContent = 'Demande copiée'; } catch { const t = D.createElement('textarea'); t.value = copie; t.rows = 8; t.style.cssText = 'width:100%;color:#0a1238;padding:12px'; t.setAttribute('aria-label', 'Votre demande, à copier'); e.target.replaceWith(t); t.select(); } }; salir(); };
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
    fermer = new AbortController(); const sig = fermer.signal, m = $('main'); scr = []; $('.suiveur')?.classList.remove('on');
    $$('.nav a, .pied nav a').forEach(a => a.getAttribute('href') === ici ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); if (/^(site-vitrine|boutique|page-de|refonte|referencement|maintenance)/.test(ici)) $('.nav a[href="prestations.html"]').setAttribute('aria-current', 'true');
    Commun(m, sig); for (const [s, f] of Object.entries(Modules)) $$(s, m).forEach(e => { try { f.call(sig, e, sig); } catch (x) { console.error(s, x); } });
    if (!m.dataset.pied) Modules['[data-coord]'].call(sig, $('.pied [data-coord]')); tete.classList.remove('haut'); avant = 0; sale = true;
  };
  R.classList.add('js'); D.readyState === 'complete' ? demarrer() : addEventListener('DOMContentLoaded', demarrer);
})();
