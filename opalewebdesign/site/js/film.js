/* Films en boucle, sans son et sans bouton.
   Dans la page, il n'y a qu'une image fixe. Quand elle est à l'écran, on essaie dans l'ordre :
   1. une vraie vidéo, montrée seulement une fois lancée ;
   2. si le téléphone la refuse (économie d'énergie, application), le même fichier est décodé ici
      et dessiné image par image : aucune règle de lecture automatique ne s'y applique ;
   3. à défaut, le fichier est affiché comme une image, ce que Safari sait faire.
   Les images animées WebP ou GIF sont à éviter : Safari les lit trop lentement. */
(() => {
  const etroit = matchMedia('(max-width: 820px)').matches, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let refusee = false; // dès qu'une vidéo est refusée, on ne redemande plus pour les autres

  /* ---------- lecture d'un MP4 (index au début, sans images B) ---------- */
  const ouvrir = async (url, signal) => {
    const r = await fetch(url, { signal }); if (!r.ok || !r.body) throw new Error('fichier');
    let buf = new Uint8Array(+r.headers.get('content-length') || 1 << 20), n = 0, fini = false, reveil = () => {};
    const flux = r.body.getReader();
    (async () => {
      try {
        for (;;) {
          const { done, value } = await flux.read(); if (done) break;
          if (n + value.length > buf.length) { const b = new Uint8Array(Math.max(buf.length * 2, n + value.length)); b.set(buf.subarray(0, n)); buf = b; }
          buf.set(value, n); n += value.length; reveil();
        }
      } catch { /* lecture interrompue */ }
      fini = true; reveil();
    })();
    const attendre = async k => { while (n < k) { if (fini) throw new Error('incomplet'); await new Promise(f => { reveil = f; }); } };
    const u32 = p => (buf[p] << 24 | buf[p + 1] << 16 | buf[p + 2] << 8 | buf[p + 3]) >>> 0, u16 = p => buf[p] << 8 | buf[p + 1], nom = p => String.fromCharCode(...buf.subarray(p + 4, p + 8));
    // contenu d'une boîte, en descendant le chemin donné
    const boite = (d, f, ...chemin) => { for (let p = d; p + 8 <= f; p += u32(p) || f) if (nom(p) === chemin[0]) return chemin.length > 1 ? boite(p + 8, p + u32(p), ...chemin.slice(1)) : [p + 8, p + u32(p)]; return null; };
    let p = 0; for (;;) { await attendre(p + 8); if (nom(p) === 'moov') break; if (nom(p) === 'mdat') throw new Error('index à la fin'); p += u32(p); }
    await attendre(p + u32(p));
    const [md, mf] = boite(p + 8, p + u32(p), 'trak', 'mdia'), [hd] = boite(md, mf, 'mdhd'), echelle = u32(hd + (buf[hd] ? 20 : 12));
    const [sd, sf] = boite(md, mf, 'minf', 'stbl'), table = t => boite(sd, sf, t)?.[0];
    const e = table('stsd') + 8, ef = e + u32(e), conf = { codedWidth: u16(e + 32), codedHeight: u16(e + 34), optimizeForLatency: true }, hx = (v, l = 2, b = 16) => v.toString(b).padStart(l, '0');
    if (nom(e) === 'avc1') { const [a, b] = boite(e + 86, ef, 'avcC'); conf.description = buf.slice(a, b); conf.codec = 'avc1.' + hx(buf[a + 1]) + hx(buf[a + 2]) + hx(buf[a + 3]); }
    else if (nom(e) === 'vp09') { const [a] = boite(e + 86, ef, 'vpcC'); conf.codec = `vp09.${hx(buf[a + 4], 2, 10)}.${hx(buf[a + 5], 2, 10)}.${hx(buf[a + 6] >> 4, 2, 10)}`; }
    else throw new Error('format');
    const tz = table('stsz'), ts = table('stsc'), to = table('stco'), tt = table('stts'), tk = table('stss'), cles = new Set(); if (tk) for (let i = 0; i < u32(tk + 4); i++) cles.add(u32(tk + 8 + i * 4) - 1);
    const images = [], total = u32(tz + 8), fixe = u32(tz + 4); let chunk = 0, serie = 0, k = 0, temps = 0, pas = 0, reste = 0;
    while (k < total) { // chaque morceau du fichier contient un nombre d'images donné par « stsc »
      if (serie + 1 < u32(ts + 4) && u32(ts + 8 + (serie + 1) * 12) - 1 <= chunk) serie++;
      let o = u32(to + 8 + chunk * 4);
      for (let j = u32(ts + 12 + serie * 12); j > 0 && k < total; j--, k++) {
        if (!reste) { reste = u32(tt + 8 + pas * 8); pas++; } const duree = u32(tt + 4 + pas * 8), l = fixe || u32(tz + 12 + k * 4);
        images.push({ o, l, t: Math.round(temps * 1e6 / echelle), d: Math.round(duree * 1e6 / echelle), cle: !tk || cles.has(k) }); o += l; temps += duree; reste--;
      }
      chunk++;
    }
    return { conf, images, duree: Math.round(temps * 1e6 / echelle), prete: i => images[i].o + images[i].l <= n, octets: i => buf.subarray(images[i].o, images[i].o + images[i].l) };
  };
  const fichiers = new Map(), fichier = url => { if (!fichiers.has(url)) fichiers.set(url, ouvrir(url).catch(e => { fichiers.delete(url); throw e; })); return fichiers.get(url); };

  /* ---------- une boucle ---------- */
  class Boucle {
    constructor(boite) { this.boite = boite; this.url = `media/${(etroit && boite.dataset.tel) || boite.dataset.boucle}`; this.actif = false; this.tour = 0; }
    jouer() { if (this.actif) return; this.actif = true; const n = ++this.tour; if (this.mode === 'image') this.image(); else if (refusee || this.mode === 'codec') this.codec(n); else this.video(n); }
    arreter() { if (!this.actif) return; this.actif = false; this.tour++; this.v?.pause(); this.fin?.(); this.fin = null; }
    montrer(e) { for (const x of this.boite.querySelectorAll('video,canvas,.anime')) if (x !== e) x.remove(); e.classList.add('joue'); this.boite.dataset.mode = this.mode; }

    video(n) {
      let v = this.v;
      if (!v) {
        v = this.v = document.createElement('video'); v.muted = v.defaultMuted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disableRemotePlayback = true; v.tabIndex = -1;
        v.src = `${this.url}.mp4`;
        v.addEventListener('playing', () => { if (this.v === v) { this.mode = 'video'; this.montrer(v); } });
        v.addEventListener('pause', () => { if (this.actif && this.v === v && !document.hidden) this.essai(v); }); // coupée par le téléphone
        this.boite.append(v);
      }
      this.essai(v); setTimeout(() => { if (this.tour === n && this.v === v && !v.classList.contains('joue') && v.readyState < 2) this.refus(); }, 6000);
    }
    essai(v) { v.play().catch(e => { if (e.name === 'AbortError' || !this.actif || this.v !== v) return; if (e.name === 'NotAllowedError') refusee = true; this.refus(); }); }
    refus() { const v = this.v; this.v = null; this.mode = null; if (v) { v.remove(); v.removeAttribute('src'); v.load(); } if (this.actif) this.codec(++this.tour); }

    async codec(n) {
      const pret = [], ici = () => this.actif && this.tour === n; let dec = null, raf = 0, i = 0, boucles = 0, envois = 0, recus = 0, t0 = null, toile = this.toile;
      const fin = () => { cancelAnimationFrame(raf); if (dec && dec.state !== 'closed') dec.close(); for (const x of pret) x.close(); pret.length = 0; };
      const echec = () => { fin(); if (!ici()) return; this.essais = (this.essais || 0) + 1; if (this.mode === 'codec' && this.essais < 4) this.codec(++this.tour); else this.image(); };
      this.fin = fin;
      try {
        if (!('VideoDecoder' in window)) throw new Error('décodeur absent');
        const f = await fichier(`${this.url}.mp4`); if (!(await VideoDecoder.isConfigSupported(f.conf)).supported) throw new Error('format refusé'); if (!ici()) return;
        if (!toile) { toile = this.toile = document.createElement('canvas'); toile.width = f.conf.codedWidth; toile.height = f.conf.codedHeight; toile.setAttribute('aria-hidden', 'true'); this.boite.append(toile); }
        const g = toile.getContext('2d', { alpha: false });
        dec = new VideoDecoder({ output: x => { recus++; if (ici()) pret.push(x); else x.close(); }, error: echec }); dec.configure(f.conf);
        const nourrir = () => { while (pret.length < 4 && envois - recus < 10 && f.prete(i)) { const m = f.images[i]; dec.decode(new EncodedVideoChunk({ type: m.cle ? 'key' : 'delta', timestamp: m.t + boucles * f.duree, duration: m.d, data: f.octets(i) })); envois++; if (++i === f.images.length) { i = 0; boucles++; } } };
        const image = ms => {
          if (!ici()) return; raf = requestAnimationFrame(image); try { nourrir(); } catch { echec(); return; } if (!pret.length) return;
          const t = ms * 1000; if (t0 === null || t - t0 - pret.at(-1).timestamp > 150000) t0 = t - pret[0].timestamp; // en retard : on reprend à l'image disponible, sans saut
          let x = null; while (pret.length && pret[0].timestamp <= t - t0 + 2000) { x?.close(); x = pret.shift(); }
          if (x) { g.drawImage(x, 0, 0, toile.width, toile.height); x.close(); if (this.mode !== 'codec' || !toile.classList.contains('joue')) { this.mode = 'codec'; this.montrer(toile); } }
        };
        raf = requestAnimationFrame(image); setTimeout(() => { if (ici() && !recus && f.prete(Math.min(12, f.images.length - 1))) echec(); }, 5000);
      } catch { echec(); }
    }
    image() { this.mode = 'image'; const m = new Image(); m.alt = ''; m.className = 'anime'; m.onload = () => { if (this.actif) this.montrer(m); }; m.src = `${this.url}.mp4`; this.boite.append(m); m.onerror = () => m.remove(); }
  }

  /* ---------- seulement ce qui est à l'écran ---------- */
  window.Films = (racine, signal) => {
    const L = new Map(), part = new Map(); // part visible de chaque film
    // les panneaux empilés de l'accueil restent « visibles » quand le suivant les recouvre : on arrête leur film,
    // puis on ne dessine plus du tout leur scène. Quand le film est décodé ici, un seul joue à la fois.
    const P = [...racine.querySelectorAll('.pan')], cache = e => {
      const i = P.indexOf(e.parentElement); if (i < 0) return false;
      const y = P[i].getBoundingClientRect().top, reste = P[i + 1] ? P[i + 1].getBoundingClientRect().top - y : innerHeight; e.classList.toggle('dessous', reste < 1);
      return refusee ? reste < innerHeight * .5 || y > innerHeight * .5 : reste < innerHeight * .1;
    };
    const maj = () => L.forEach((b, e) => { const c = cache(e), v = part.get(e) || 0; if (v >= (refusee && e.closest('.piste') ? .55 : .2) && !document.hidden && !c) b.jouer(); else b.arreter(); });
    if (P.length) { let att = 0; addEventListener('scroll', () => { att ||= requestAnimationFrame(() => { att = 0; maj(); }); }, { passive: true, signal }); }
    const io = new IntersectionObserver(es => { for (const e of es) part.set(e.target, e.isIntersecting ? e.intersectionRatio : 0); maj(); }, { threshold: [0, .2, .4, .55, .7] });
    for (const e of racine.querySelectorAll('[data-boucle]')) { if (calme && e.dataset.boucle !== 'fond') continue; L.set(e, new Boucle(e)); io.observe(e); }
    document.addEventListener('visibilitychange', maj, { signal }); addEventListener('pageshow', maj, { signal });
    signal.addEventListener('abort', () => { io.disconnect(); L.forEach(b => b.arreter()); });
  };
})();
