# Teinte la pierre en violet (en haut à gauche) et bleu (en bas à droite), comme le logo.
# À lancer dans le dossier de travail, après bleus.py : python violet.py
#   violet.cube    pierre de l'accueil : les facettes passent au violet, le fond bleu ne change pas
#   pierre-v.cube, pierre-b.cube   pierre qui se taille : fond au bleu du site, facettes violettes ou bleues
#   masque-accueil.pgm, masque-pierre.pgm   dégradé de l'un à l'autre
# Accueil :
#   ffmpeg -framerate 24 -i bleu/hero/%03d.png -loop 1 -framerate 24 -i masque-accueil.pgm -filter_complex "[0]format=gbrp,split[a][b];[a]lut3d=violet.cube,format=gbrp[v];[b]colorchannelmixer=rr=.93:rg=.10:gg=.88:gb=.02:bb=1[c];[1]format=gbrp[m];[v][c][m]maskedmerge" -frames:v 73 teinte/%03d.png
# Pierre qui se taille : même commande avec lut3d=pierre-v.cube d'un côté et lut3d=pierre-b.cube de l'autre
# Passage de 24 à 60 images par seconde :
#   ffmpeg -framerate 24 -i teinte/%03d.png -vf "tpad=stop_mode=clone:stop=2,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1" bleu/hero60/%03d.png
def ss(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t)
def violet(r,g,b):
    M=max(r,g,b); m=min(r,g,b); s=0 if M==0 else (M-m)/M
    w=1-ss(.74,.93,s)          # 0 sur le fond bleu vif, 1 sur la pierre
    d=max(0,g-r)               # le vert en trop fait le turquoise
    R=r+d*.86*w; G=g-d*.62*w; B=b+(1-b)*.10*w*min(1,d*2); c=w*ss(.02,.3,s)*.10
    G-=G*c; R+=(B-R)*c*.6; return tuple(max(0,min(1,x)) for x in (R,G,B))
import numpy as np
from bleus import opale
FOND=(17/255,201/255,194/255); BLEU=(7/255,75/255,213/255)
def pierre(k):
    def f(r,g,b):
        M=max(r,g,b); w=ss(.45,.86,max(0,min(1,(min(g,b)-r)/max(.001,M))))   # w : part de fond turquoise
        o=opale(np.array([[r,g,b]]))[0]; a=[x+(y-x)*k for x,y in zip(o,violet(*o))]; c=[min(1,x*M/FOND[1]) for x in BLEU]
        return tuple(max(0,min(1,x*(1-w)+y*w)) for x,y in zip(a,c))
    return f
def table(nom,f,n):
    with open(nom,'w') as o:
        o.write(f'LUT_3D_SIZE {n}\n')
        for b in range(n):
            for g in range(n):
                for r in range(n): o.write('%.5f %.5f %.5f\n'%f(r/(n-1),g/(n-1),b/(n-1)))
def masque(nom,x0,l,mx,W=1280,H=720):
    p=bytearray()
    for y in range(H):
        for x in range(W): p.append(int(ss(.30,1.02,(x-x0)/l*.45+(y-60)/600*.95)*mx))
    open(nom,'wb').write(b'P5 %d %d 255\n'%(W,H)+bytes(p))
if __name__=='__main__':
    table('violet.cube',violet,33); table('pierre-v.cube',pierre(1),49); table('pierre-b.cube',pierre(.28),49)
    masque('masque-accueil.pgm',750,415,235); masque('masque-pierre.pgm',725,535,255)
