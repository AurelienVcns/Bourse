"""Pose les sites animés sur les écrans des scènes 3D et encode les films.
   python scenes.py <rendus> <dossier de travail> <sortie> scène-format …   (option APERCU=1 : une image png)"""
import cv2, numpy as np, os, subprocess, sys
R, T, O = sys.argv[1:4]; CAP = f'{T}/bleu/cap6'; TX = f'{T}/sc/tx'; BR = f'{T}/sc/brut'; IPS = 60
seq = lambda d, n: (lambda i: f'{d}/{i % n:03d}.jpg')
duo = None
def bleu(im):
    """Même dégradé de bleus que le reste du site."""
    global duo
    if duo is None: P = np.array([0, .24, .5, .76, 1])*255; C = np.array([(0x36,0x14,0x04), (0xa6,0x3f,0x0c), (0xf2,0x8c,0x2f), (0xff,0xdd,0xa6), (255,255,255)]); duo = np.stack([np.interp(np.clip((np.arange(256)-7.6)/.93, 0, 255), P, C[:, c]) for c in range(3)], -1).astype(np.uint8)[None]
    return cv2.LUT(cv2.merge([cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)]*3), duo)
DENSITE = {'page-de-vente': 1.13, 'referencement': 1.27, 'questions': 1.27, 'site-vitrine': 1.14}  # scènes un peu assombries pour que le texte blanc se lise
def azur(im):
    """Les bleus très éclairés virent au violet au rendu : on les ramène vers le bleu du site, sans toucher aux vrais violets. Les verts (queues de tomates) passent en bleu."""
    h = cv2.cvtColor(im.astype(np.float32)/255, cv2.COLOR_BGR2HSV); h[..., 0] = np.interp(h[..., 0], [0, 60, 90, 165, 190, 214, 246, 262, 360], [0, 60, 212, 212, 200, 214, 224, 262, 360]); return cv2.cvtColor(h, cv2.COLOR_HSV2BGR)
# écran : (source, nombre d'images, passage en bleu, défilement) dans l'ordre des numéros
SRC = {'site-vitrine': [(seq(f'{CAP}/bureau-architecte', 396), 396, 0)], 'boutique-en-ligne': [(seq(f'{BR}/tel-ceramique', 396), 396, 0)],
  'page-de-vente': [('page', 720, 0)], 'refonte': [(seq(f'{TX}/vieux', 360), 360, 0), (seq(f'{CAP}/bureau-menuiserie', 396), 396, 0)],
  'referencement': [(seq(f'{TX}/barre', 360), 360, 0)]+[(f'{TX}/r{k}.png', 1, 0) for k in (1, 2, 3)], 'questions': [(seq(f'{TX}/question', 360), 360, 0), (seq(f'{TX}/reponse', 360), 360, 0)], 'maintenance': [(seq(f'{BR}/tel-photographe', 396), 396, 1)]}
DUREE = {'page-de-vente': 720, 'referencement': 360, 'questions': 360}
def fait(nom):
    n, f = nom.rsplit('-', 1); fond = cv2.imread(f'{R}/{nom}.png'); H, W = fond.shape[:2]; m = cv2.imread(f'{R}/{nom}-m.png', 0).astype(np.float32)/255; uv = np.load(f'{R}/{nom}-uv.npy')
    S = SRC[n]; S = S[::-1] if n == 'refonte' and f == 'p' else S; idn = np.rint(uv[..., 2]).astype(int); fondf = azur(fond)**DENSITE.get(n, 1)+np.random.default_rng(1).normal(0, .6/255, fond.shape).astype(np.float32); Z = []
    for k in range(1, len(S)+1):
        ici = (idn == k).astype(np.uint8)
        if not ici.any(): continue
        x, y, w, h = cv2.boundingRect(ici); x0, y0, x1, y1 = max(0, x-4), max(0, y-4), min(W, x+w+4), min(H, y+h+4); q = ici[y0:y1, x0:x1]; U, V = (uv[y0:y1, x0:x1, c].astype(np.float32).copy() for c in (0, 1))
        for _ in range(4):  # les bords lissés débordent d'un point : on prolonge les coordonnées
            v = cv2.dilate(q, np.ones((3, 3), np.uint8)); b = (v > q); kn = np.ones((3, 3), np.float32); c = cv2.filter2D(q.astype(np.float32), -1, kn, borderType=cv2.BORDER_CONSTANT); 
            for A in (U, V): A[b] = (cv2.filter2D(np.where(q, A, 0).astype(np.float32), -1, kn, borderType=cv2.BORDER_CONSTANT)/np.maximum(c, 1))[b]
            q = v
        mm = m[y0:y1, x0:x1]*(q > 0)
        if len(S) > 1: autre = cv2.dilate(((idn[y0:y1, x0:x1] != k) & (idn[y0:y1, x0:x1] > 0)).astype(np.uint8), np.ones((3, 3), np.uint8)) & (1-ici[y0:y1, x0:x1]); mm = mm*(1-autre)
        Z.append((S[k-1], x0, y0, x1, y1, U, V, mm[..., None]))
    page = cv2.imread(f'{TX}/page-b.png') if n == 'page-de-vente' else None; fixe = {}
    def image(i):
        out = fondf.copy()
        for (src, nb, bl), x0, y0, x1, y1, U, V, mm in Z:
            if src == 'page': im, v2 = page, (1-V + i/nb) % 1.0
            else:
                im = fixe.get(src) if isinstance(src, str) else None
                if im is None: im = cv2.imread(src if isinstance(src, str) else src(i)); im = bleu(im) if bl else im; 
                if isinstance(src, str): fixe[src] = im
                v2 = 1-V
            h, w = im.shape[:2]; ech = w/max(1, (U.max()-U.min())**-1*(x1-x0))  # réduction : on floute juste ce qu'il faut avant d'échantillonner
            if ech > 1.25: a = 1/ech*1.05; im = cv2.resize(im, None, fx=a, fy=a, interpolation=cv2.INTER_AREA); h, w = im.shape[:2]
            t = cv2.remap(im, U*w-.5, v2.astype(np.float32)*h-.5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE if src != 'page' else cv2.BORDER_WRAP).astype(np.float32)/255*mm
            z = out[y0:y1, x0:x1]; out[y0:y1, x0:x1] = 1-(1-z)*(1-t)
        return (np.clip(out, 0, 1)*255+.5).astype(np.uint8)
    if os.environ.get('APERCU'): cv2.imwrite(f'{O}/{nom}.png', image(int(os.environ['APERCU']))); return
    N, fondu = DUREE.get(n, 396), 0 if n in DUREE else 36; sortie = f'{O}/s-{n}' + ('-tel' if f == 'p' else ''); crf = os.environ.get('CRF', '26' if n == 'page-de-vente' else '22')
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(IPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-an', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', crf, '-bf', '0', '-g', '300', '-aq-mode', '3', '-i_qfactor', '.42', '-threads', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sortie + '.mp4'], stdin=subprocess.PIPE)
    for i in range(fondu, N):  # la fin se fond dans le début : la boucle ne saute pas
        a = image(i)
        if fondu and i >= N-fondu: t = (i-N+fondu+1)/(fondu+1); a = cv2.addWeighted(a, 1-t, image(i-N+fondu), t, 0)
        if i == fondu: cv2.imwrite(sortie + '.png', a); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', sortie + '.png', '-quality', '84', sortie + '.webp'], check=True); os.remove(sortie + '.png')
        ff.stdin.write(a.tobytes())
    ff.stdin.close(); ff.wait(); print(nom, N-fondu, 'images', round(os.path.getsize(sortie + '.mp4')/1e6, 2), 'Mo', flush=True)
if __name__ == '__main__':
    cv2.setNumThreads(2); os.makedirs(O, exist_ok=True)
    for nom in sys.argv[4:]: fait(nom)
