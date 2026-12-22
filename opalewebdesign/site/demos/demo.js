/* Commun aux démos : mention légale de démonstration et apparition du défilement. */
(() => {
  // ouverte depuis le site, la démo est déjà annoncée par la barre de l'aperçu
  if (window.name !== 'apercu') {
    const b = document.createElement('div'); b.className = 'demobar';
    b.innerHTML = '<span>Site de démonstration. Textes, produits et prix d’exemple.</span><a href="../demos.html">Toutes les démos</a><a href="../composer.html">Composer mon site</a>';
    document.body.append(b);
    new ResizeObserver(() => document.documentElement.style.setProperty('--bar', b.offsetHeight + 'px')).observe(b);
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // --p : progression de chaque [data-p] dans la fenêtre, de 0 (entre) à 1 (sort)
  const els = [...document.querySelectorAll('[data-p]')]; let t = 0;
  const run = () => { t = 0; const h = innerHeight; for (const e of els) { const r = e.getBoundingClientRect(); if (r.bottom > -50 && r.top < h + 50) e.style.setProperty('--p', calm ? .5 : Math.min(1, Math.max(0, (h - r.top) / (h + r.height))).toFixed(4)); } };
  const ask = () => { t ||= requestAnimationFrame(run); };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); run();
})();
