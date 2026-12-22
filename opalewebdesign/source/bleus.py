# Tables de couleurs du site, à lancer dans un dossier de travail : python bleus.py
# opale.cube : toutes les teintes ramenées entre turquoise et bleu (rendus 3D de la pierre, céramiques)
# duo.cube   : photo en dégradé de bleus (captures des démos, façade, table, atelier)
# puis : ffmpeg -i entree.png -vf lut3d=opale.cube sortie.png
import numpy as np, sys
n=64; g=np.linspace(0,1,n); B,G,R=np.meshgrid(g,g,g,indexing='ij'); X=np.stack([R,G,B],-1).reshape(-1,3)
W=np.array([.2126,.7152,.0722]); Y=lambda c:(c*W).sum(-1)
def hsv(c):
    mx=c.max(-1); mn=c.min(-1); d=mx-mn; dd=np.where(d==0,1,d); r,g_,b=c.T
    h=np.where(mx==r,(g_-b)/dd%6,np.where(mx==g_,(b-r)/dd+2,(r-g_)/dd+4))*60; return np.where(d==0,215,h%360),np.where(mx==0,0,d/np.where(mx==0,1,mx)),mx
def rgb(h,s,v):
    k=lambda m:(m+h/60)%6; f=lambda m:v-v*s*np.clip(np.minimum(k(m),4-k(m)),0,1); return np.stack([f(5),f(3),f(1)],-1)
def opale(c):
    h,s,v=hsv(c); h=np.where(h<45,h+360,h); y0=Y(c)
    H=np.interp(h,[45,110,165,178,200,231,262,310,350,405],[199,197,192,192,203,221,224,212,204,199])
    dy=np.interp(h,[45,110,178,231,262,295,330,375,405],[.10,.02,0,0,-.17,-.13,.03,.10,.10])*np.clip(s*1.6,0,1)
    s2=np.clip(np.where(s>.02,s,0)**.62*1.02+.30*np.sin(np.pi*np.clip(v,0,1))**.8*(1-s),0,1); t=rgb(H,s2,v); l=Y(t); y=np.clip(l+(y0-l)*.45+dy,0,1)
    a=np.where(l>1e-6,np.minimum(y/np.maximum(l,1e-6),1),1)[:,None]; b=np.where(y>l,(y-l)/np.maximum(1-l,1e-6),0)[:,None]; return np.clip(t*a+(1-t*a)*b,0,1)
hexa=lambda h:[int(h[i:i+2],16)/255 for i in(1,3,5)]
def duo(c):
    y=Y(c); y=np.clip((y-.03)/.93,0,1); P=[0,.24,.5,.76,1]; C=np.array([hexa(x) for x in('#041436','#0c3fa6','#2f8cf2','#a6ddff','#ffffff')]); return np.stack([np.interp(y,P,C[:,i]) for i in range(3)],-1)
if __name__=='__main__':
    for nom,f in(('opale',opale),('duo',duo)):
        with open(f'{nom}.cube','w') as o: o.write(f'LUT_3D_SIZE {n}\n'+'\n'.join('%.5f %.5f %.5f'%tuple(x) for x in f(X))+'\n')
    for h in('#1a3cf0','#12c9c2','#0a1238','#ffc93d','#ff6a4a','#c3b1ff'): print(h,'->','#%02x%02x%02x'%tuple(int(round(x*255)) for x in opale(np.array([hexa(h)]))[0]))
