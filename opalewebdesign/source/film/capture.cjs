// Filme une démo, image par image : node capture.cjs <adresse du site> <démo> bureau|tel <dossier> [images] [échelle]
const { chromium } = require('playwright'), fs = require('fs');
const VU = { // deux arrêts dans la page, et ce qu'on y touche
  restaurant: ['#carte', '#resa', [[.3, '.tabs button:nth-child(2)'], [.4, '.tabs button:nth-child(3)'], [.68, '#j label:nth-child(3) input'], [.73, '#h label:nth-child(4) input'], [.78, '#n label:nth-child(4) input']]],
  menuiserie: ['#bois', '#atelier', [[.27, '.es button:nth-child(2)'], [.4, '.es button:nth-child(3)']]],
  ceramique: ['#g', '#g', [[.28, '[data-a=vase]'], [.34, '[data-a=bol]'], [.42, '#open'], [.6, '#close'], [.68, '.filt button:nth-child(4)'], [.77, '.filt button:nth-child(1)']]],
  photographe: ['#s', '#t', []], architecte: ['#plan', '#im', [[.3, '.pl g:nth-child(2)'], [.36, '.pl g:nth-child(3)'], [.42, '.pl g:nth-child(6)']]],
  'bien-etre': ['.resp', '#rdv', [[.26, '.rond'], [.68, '#cal button:nth-of-type(8)'], [.75, '#cal button:nth-of-type(13)']]] };
(async () => { const [base, id, mode, out, n = '132', ech = '1'] = process.argv.slice(2), tel = mode === 'tel', N = +n, dir = `${out}/${mode}-${id}`; fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(), c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: tel, hasTouch: tel, deviceScaleFactor: +ech }), p = await c.newPage(); await p.addInitScript(() => { window.name = 'apercu'; });
  await p.goto(`${base}/demos/${id}.html`); await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}*{scrollbar-width:none!important}' }); await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); }); await p.waitForTimeout(id === 'architecte' ? 900 : 500);
  const [s1, s2, act] = VU[id], y = await p.evaluate(([a, b]) => [a, b].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, r.top + scrollY - Math.max(0, (innerHeight - r.height) / 2, 60 * (s === '#g')))); }), [s1, s2]);
  const K = [[0, 0], [.08, 0], [.24, y[0]], [.48, y[0]], [.64, y[1]], [.84, y[1]], [1, 0]]; const cdp = await c.newCDPSession(p); await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: .3 * 132 / N }); const faits = new Set();
  for (let i = 0; i < N; i++) { const u = i / N; let k = K.findIndex(x => x[0] > u); const [a, va] = K[k - 1], [d, vb] = K[k]; let t = (u - a) / (d - a); t = t * t * t * (t * (6 * t - 15) + 10);
    for (const [q, sel] of act) if (u >= q && !faits.has(q)) { faits.add(q); await p.evaluate(s => document.querySelector(s).click(), sel).catch(() => {}); }
    await p.evaluate(y => { scrollTo(0, y); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, va + (vb - va) * t); await p.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 94 }); }
  await b.close(); })();
