"""Les six scènes des prestations. Usage : python scenes.py <sortie> <échantillons> <échelle> scene-format …
   format : l (paysage) ou p (portrait). Pour chaque scène, trois images :
   x.png    la scène, écrans éteints (ils éclairent quand même autour d'eux)
   x-uv.npy pour chaque point d'un écran, l'endroit de l'image à y mettre (rouge, vert) et le numéro d'écran (bleu)
   x-m.png  le contour lissé des écrans
   ../film/scenes.py pose ensuite les sites animés dessus."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import time, bpy, bmesh
sys_argv, sys.argv = sys.argv, sys.argv[:1] + ['/tmp', '1']
from stills import *
sys.argv = sys_argv
ECRANS = {}

# ---------- formes ----------
def rrect(w, h, r, n=14):
    P = []
    for cx, cz, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n+1): a = math.radians(a0+90*k/n); P.append((cx+r*math.cos(a), cz+r*math.sin(a)))
    return P
def plaque(w, h, d, r, m, bevel=.02, loc=(0,0,0), parent=None, rot=(0,0,0), trou=None):
    """Plaque aux coins ronds, debout, face vers -Y. trou : (largeur, hauteur, rayon) pour un cadre ouvert."""
    bm = bmesh.new(); P = rrect(w, h, r); n = len(P)
    if trou:
        Q = rrect(*trou); a = [[bm.verts.new((x, y, z)) for x, z in L] for y in (-d/2, d/2) for L in (P, Q)]
        for k in range(n): j = (k+1) % n; bm.faces.new((a[0][k], a[0][j], a[1][j], a[1][k])); bm.faces.new((a[2][j], a[2][k], a[3][k], a[3][j])); bm.faces.new((a[0][j], a[0][k], a[2][k], a[2][j])); bm.faces.new((a[1][k], a[1][j], a[3][j], a[3][k]))
    else:
        f = bm.faces.new([bm.verts.new((x, -d/2, z)) for x, z in P]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('plaque'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('plaque', me); bpy.context.collection.objects.link(o); me.materials.append(m); o.location = loc; o.rotation_euler = rot; o.parent = parent
    for p in me.polygons: p.use_smooth = len(p.vertices) == 4 and not trou
    if bevel: q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = 4; q.limit_method = 'ANGLE'; q.angle_limit = math.radians(50); q.harden_normals = True
    return o
def surface(nom, verts, faces, uv, image, force=1.0, loc=(0,0,0), parent=None, rot=(0,0,0)):
    """Écran : noir et brillant vu de face, mais il éclaire la scène avec son image."""
    o = obj('ecran-'+nom, verts, faces); o.location = loc; o.rotation_euler = rot; o.parent = parent; L = o.data.uv_layers.new(name='uv')
    for p in o.data.polygons:
        p.use_smooth = True
        for li in p.loop_indices: L.data[li].uv = uv[o.data.loops[li].vertex_index]
    m = bpy.data.materials.new('ecran-'+nom); m.use_nodes = True; T = m.node_tree; T.nodes.clear(); N, K = T.nodes, T.links
    t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(image); e = N.new('ShaderNodeEmission'); e.inputs[1].default_value = force; K.new(t.outputs[0], e.inputs[0])
    noir = N.new('ShaderNodeEmission'); noir.inputs[1].default_value = 0; gl = N.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .06; fr = N.new('ShaderNodeMixShader'); fr.inputs[0].default_value = .014; K.new(noir.outputs[0], fr.inputs[1]); K.new(gl.outputs[0], fr.inputs[2])
    lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMixShader'); vu = N.new('ShaderNodeMath'); vu.operation = 'MAXIMUM'; K.new(lp.outputs['Is Camera Ray'], vu.inputs[0]); K.new(lp.outputs['Is Transmission Ray'], vu.inputs[1]); K.new(vu.outputs[0], mx.inputs[0]); K.new(e.outputs[0], mx.inputs[1]); K.new(fr.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], N.new('ShaderNodeOutputMaterial').inputs['Surface'])
    o.data.materials.append(m); ECRANS[o.name] = len(ECRANS)+1; return o
def ecran(nom, w, h, r, image, force=1.0, **k):
    P = rrect(w, h, r); return surface(nom, [(x, 0, z) for x, z in P], [list(range(len(P)))], [(x/w+.5, z/h+.5) for x, z in P], image, force, **k)
def vide(loc, rot=(0,0,0), s=1): o = bpy.data.objects.new('v', None); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; o.scale = (s,)*3; return o
def cyl(loc, r, h, m, bev=.03): o = add(bpy.ops.mesh.primitive_cylinder_add, m, False, radius=r, depth=h, location=(loc[0], loc[1], loc[2]+h/2), vertices=160); q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = 4; q.limit_method = 'ANGLE'; q.angle_limit = .6; q.harden_normals = True; [setattr(p, 'use_smooth', len(p.vertices) == 4) for p in o.data.polygons]; return o
def metal(c='#1a2350', r=.28): return mat('metal', c, r, 1.)
def telephone(nom, image, loc, rot=(0,0,0), s=1, force=1.0):
    v = vide(loc, rot, s); plaque(1.56, 3.24, .17, .27, metal('#2b3a86', .22), .035, parent=v); plaque(1.5, 3.18, .012, .245, mat('verre-noir', '#02040c', .3, Specular_IOR_Level=.12), 0, (0, -.088, 0), v); ecran(nom, 1.42, 1.42*844/390, .2, image, force, loc=(0, -.0955, 0), parent=v)
    for z, h in ((.85, .34), (.45, .34)): box((-.785, 0, z), (.03, .07, h), metal('#2b3a86', .22), .01).parent = v
    box((.785, 0, .62), (.03, .07, .5), metal('#2b3a86', .22), .01).parent = v; return v
def portable(nom, image, loc, rot=(0,0,0), s=1, ouvre=16, force=1.0):
    v = vide(loc, rot, s); al = metal('#8fa3d8', .3); W, D = 3.5, 2.35
    b = plaque(W, D, .11, .16, al, .03, (0, 0, .07), v, (math.radians(90), 0, 0)); plaque(W*.9, .92, .012, .05, mat('creux', '#101a45', .5), 0, (0, .38, .127), v, (math.radians(90), 0, 0)); plaque(1.16, .72, .012, .05, metal('#7d92cb', .36), 0, (0, -.68, .127), v, (math.radians(90), 0, 0))
    t = mat('touches', '#1d2a63', .45)
    for j in range(5):
        for i in range(14): box((-W*.45+.14+i*(W*.9-.28)/13, .74-j*.18, .14), (.185, .14, .03), t, .012).parent = v
    c = vide((0, D/2-.03, .13), (-ouvre, 0, 0)); c.parent = v; H = W*.625
    plaque(W, H, .075, .14, al, .025, (0, 0, H/2), c); plaque(W-.06, H-.06, .01, .12, mat('verre-noir', '#02040c', .3, Specular_IOR_Level=.12), 0, (0, -.04, H/2), c); ecran(nom, W-.24, (W-.24)*.625, .05, image, force, loc=(0, -.047, H/2), parent=c); return v
def moniteur(nom, image, loc, rot=(0,0,0), s=1, force=1.0):
    v = vide(loc, rot, s); al = metal('#9db1e6', .26); W, H = 4.1, 4.1*.625+.02
    plaque(W, H, .09, .13, al, .03, (0, 0, 1.0+H/2), v); plaque(W-.05, H-.05, .01, .11, mat('verre-noir', '#02040c', .3, Specular_IOR_Level=.12), 0, (0, -.048, 1.0+H/2), v); ecran(nom, W-.2, (W-.2)*.625, .05, image, force, loc=(0, -.055, 1.0+H/2), parent=v)
    box((0, .14, .75), (.62, .06, 1.5), al, .02).parent = v; plaque(1.5, 1.0, .05, .1, al, .02, (0, .1, .03), v, (math.radians(90), 0, 0)); return v
def cathodique(nom, image, loc, rot=(0,0,0), s=1, force=1.0):
    """Vieux moniteur : coque épaisse, tube bombé, pied, boutons, clavier."""
    v = vide(loc, rot, s); p = mat('plastique', '#b8c6e6', .55); p2 = mat('plastique2', '#93a6d2', .6); W, H = 2.75, 2.35; zc = .62+H/2
    plaque(W, H, .5, .14, p, .06, (0, 0, zc), v, trou=(2.24, 1.72, .16)).location.z = zc
    bm = bmesh.new(); A = [bm.verts.new((x, .24, z)) for x, z in rrect(W-.12, H-.12, .16)]; B = [bm.verts.new((x*.62, 1.75, z*.62-.04)) for x, z in rrect(W, H, .2)]; n = len(A)
    for k in range(n): bm.faces.new((A[k], A[(k+1)%n], B[(k+1)%n], B[k]))
    bm.faces.new(B); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('dos'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('dos', me); bpy.context.collection.objects.link(o); me.materials.append(p); o.location = (0, 0, zc); o.parent = v
    for i in range(9): box((-.72+i*.18, .8, zc+H/2-.3), (.05, .9, .05), p2, .0).parent = v
    w, h, N1 = 2.3, 1.78, 36; V, F, U_ = [], [], []
    for j in range(N1+1):
        for i in range(N1+1): x, z = i/N1*2-1, j/N1*2-1; V.append((x*w/2, -.13*(1-.5*x*x-.5*z*z)*1.0+.02, z*h/2)); U_.append((i/N1*1.05-.025, j/N1*1.05-.025))
    for j in range(N1):
        for i in range(N1): a = j*(N1+1)+i; F.append((a, a+1, a+N1+2, a+N1+1))
    surface(nom, V, F, U_, image, force, loc=(0, -.02, zc), parent=v)
    box((0, .5, .47), (1.0, 1.0, .3), p2, .06).parent = v; c = cyl((0, .45, 0), .95, .3, p, .06); c.parent = v
    for i in range(4): box((.55+i*.17, -.262, .62+.155), (.09, .03, .045), p2, .01).parent = v
    q = mat('led', '#0b1437', .4); N_, L_, b_ = nodes(q); b_.inputs['Emission Color'].default_value = hexc('#4da3ff'); b_.inputs['Emission Strength'].default_value = 6; box((-1.1, -.262, .62+.155), (.06, .03, .04), q, .005).parent = v
    return v
def clavier(loc, rot=0, s=1):
    v = vide(loc, (0, 0, rot), s); box((0, 0, .08), (2.5, .85, .15), mat('plastique', '#b8c6e6', .55), .05).parent = v; t = mat('touches', '#e6edfb', .5); t2 = mat('touches2', '#7f95cc', .5)
    for j in range(5):
        for i in range(15):
            if j == 4 and 3 < i < 10: continue
            box((-1.12+i*.16, .3-j*.15, .19), (.135, .125, .08), t2 if i in (0, 14) else t, .02).parent = v
    box((-.08, -.3, .19), (.94, .125, .08), t, .02).parent = v; return v
def loupe(loc, rot, s=1):
    v = vide(loc, rot, s); m = metal('#5b3df0', .2); bpy.ops.mesh.primitive_torus_add(major_radius=.8, minor_radius=.085, major_segments=128, minor_segments=32, rotation=(math.radians(90), 0, 0)); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(m); o.parent = v
    ve = mat('lentille', '#dfeaff', 0); q = nodes(ve)[2]; q.inputs['Transmission Weight'].default_value = 1; q.inputs['IOR'].default_value = 1.45
    R, a = 4.5, .77; f = lambda r: math.sqrt(R*R-r*r)-math.sqrt(R*R-a*a); K = [a*k/24 for k in range(25)]   # vraie lentille : deux calottes de sphère
    l = lathe([(max(r, .0005), -f(r)) for r in K]+[(r, f(r)) for r in K[-2::-1]][:-1]+[(.0005, f(0))], ve, 160, 'lentille', 0, 0); l.rotation_euler = (math.radians(90), 0, 0); l.parent = v; l['loupe'] = 1
    bpy.ops.mesh.primitive_cylinder_add(radius=.115, depth=1.5, vertices=64, location=(0, 0, -1.62)); h = bpy.context.object; b = h.modifiers.new('b', 'BEVEL'); b.width = .07; b.segments = 6; bpy.ops.object.shade_smooth(); h.data.materials.append(mat('manche', '#0b1a5c', .3)); h.parent = v; return v
def fond(c, y=5.2, r=2.6, rough=.85): return cyclo(c, y, r, rough)
def lampes(cle='#ffffff', k=1, contre='#5aa8ff', cib=(0,0,1.4), rebond='#4da3ff'):
    area((-4.6, -4.4, 6.2), cib, 2.6, cle, 720*k, cam=False); area((5.2, 1.6, 4.2), cib, 2.2, contre, 420*k, cam=False); area((4.6, -4.2, 1.6), cib, 3, rebond, 130*k, cam=False)

# ---------- les scènes ----------
S = os.environ.get('OPALE_TRAVAIL', '.')
CAP = f'{S}/bleu/cap6'; TX = f'{S}/sc/tx'
def maison(loc, s=1, rot=0):
    """Maquette de la maison du site d'architecte."""
    v = vide(loc, (0, 0, rot), s); b = mat('blanc', '#eef4ff', .6); c = mat('bois', '#1d4fd0', .5); g = mat('vitre', '#9bdcff', .1); d = mat('socle', '#0b2a86', .5)
    def B(p, t, m, e=.012): o = box(p, t, m, e); o.parent = v; return o
    B((0, 0, .04), (3.3, 2.1, .08), d, .03); B((0, 0, .1), (3.0, 1.85, .05), mat('herbe', '#7fb4ff', .8)); B((-.1, .2, .5), (2.0, .95, .74), g); B((-.1, .2, .9), (2.45, 1.4, .09), b); B((-.98, .2, .5), (.16, 1.0, .74), b); B((.66, .2, .5), (.5, .97, .74), c)
    B((.15, .3, 1.24), (1.25, .8, .6), b); B((.15, .3, 1.58), (1.6, 1.08, .08), b); B((-.1, -.105, 1.24), (.62, .02, .46), g); B((.5, -.11, 1.24), (.34, .03, .6), c); B((-.5, -.62, .13), (1.2, .5, .03), mat('eau', '#4da3ff', .04)); B((.75, -.55, .14), (.9, .6, .03), b)
    for i in range(6): B((-.75+i*.28, -.3, .5), (.025, .025, .74), d, 0)
    for x, y, r in ((1.25, -.5, .27), (1.3, .55, .34), (-1.35, .5, .3)):
        t = cyl((x, y, .1), .03, .5, d, .004); t.parent = v; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=r, location=(x, y, .62+r*.6)); q = bpy.context.object; bpy.ops.object.shade_smooth(); q.data.materials.append(mat('arbre', '#2f6bff', .7)); q.parent = v
    return v
def site_vitrine(p):
    fond('#0b69e6'); cyl((.35, .3, 0), 2.9, .34, mat('a', '#1473f0', .5)); cyl((.35, .3, .34), 2.5, .16, mat('b', '#3f97ff', .5))
    portable('site', f'{CAP}/bureau-architecte/000.jpg', (.15, .45, .5), (0, 0, -9), 1.05); maison((1.5, -1.5, .34) if not p else (1.15, -1.75, .34), .62, -28)
    lampes(cib=(.3, 0, 1.4)); area((0, 4.4, 3), (0, 0, 1), 3, '#8fd0ff', 160, cam=False); world('#5f9bff', .42)
    camera(*(((-1.4, -12.2, 3.5), (-1.0, 0, 1.62), 53) if not p else ((-.7, -13.6, 3.8), (.32, 0, 2.62), 72)))
def boutique(p):
    fond('#8fd3ff'); a, b, c = mat('a', '#dff1ff', .6), mat('b', '#2f7bff', .5), mat('c', '#0b46c9', .5)
    POTS['vase'][1].update(base='#0b46c9', speck='#062a7a', tip='#e8f1ff'); POTS['pichet'][1].update(base='#5fb4ff', speck='#1c62d8', tip='#e8f1ff'); POTS['bol'][1].update(base='#6d5cf0', speck='#3a2bb8', tip='#e8f1ff'); POTS['tasse'][1].update(base='#1f6be8', speck='#0b2f8a', tip='#e8f1ff'); POTS['assiette'][1].update(base='#f3f8ff', speck='#8aa6d8'); POTS['bouteille'][1].update(base='#a9b4ff', speck='#6a78e0', tip='#eef3ff')
    cyl((0, .2, 0), 1.35, .3, a); telephone('site', f'{S}/sc/brut/tel-ceramique/110.jpg', (0, .1, 2.12), (-4, 0, 13), 1.12)
    cyl((-1.85, .3, 0), .82, .85, c); pot('vase', (-1.85, .3, .85), 0, 1.0); cyl((1.95, .25, 0), .86, .5, b); pot('pichet', (1.95, .25, .5), .5, 1.0)
    cyl((1.15, -1.25, 0), .7, .2, a); pot('bol', (1.15, -1.25, .2), 0, .82); pot('tasse', (-1.2, -1.35, 0), -2.4, .8); cyl((-2.95, 1.7, 0), .7, 1.5, a); pot('bouteille', (-2.95, 1.7, 1.5), 0, .95); cyl((3.35, 1.5, 0), .75, 1.25, c); pot('assiette', (3.35, 1.5, 1.25), 0, .8); pot('tasse', (3.35, 1.5, 1.4), .4, .72)
    lampes(k=.92, contre='#6d5cf0', cib=(0, 0, 1.4)); world('#cfeaff', .55)
    camera(*(((-2.1, -12.6, 2.9), (-1.95, 0, 1.78), 53) if not p else ((0, -14.6, 3.3), (0, 0, 3.0), 74)))
def page_de_vente(p):
    fond('#0a55d0', y=6.5, r=3); W = 2.05; P = []                              # la page descend, passe dans le téléphone et file sur le sol
    for k in range(40): P.append((1.1, 9-k*.18))
    R = 1.35
    for k in range(1, 41): a = k/40*math.pi/2; P.append((1.1-R+R*math.cos(a), 1.98-.6-R*math.sin(a)+.0))
    z0 = P[-1][1]; P = [(y, z-z0+.03) for y, z in P]; y0 = P[-1][0]
    if p: P = [q for q in P if q[1] < 5.66]
    for k in range(1, 40): P.append((y0-k*.18, .03))
    L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1]+math.hypot(a[0]-b[0], a[1]-b[1]))
    lon = W*6312/780; V, U_, F = [], [], []
    for (y, z), l in zip(P, L): V += [(-W/2, y, z), (W/2, y, z)]; U_ += [(0, 1-l/lon), (1, 1-l/lon)]
    for i in range(len(P)-1): F.append((2*i, 2*i+2, 2*i+3, 2*i+1))
    surface('page', V, F, U_, f'{TX}/page-b.png', .8); d = obj('dos', [(x*1.012, y+(.02 if z > 1 else 0), z-(.012 if z < 1 else 0)) for x, y, z in V], F, mat('papier', '#dfe6ff', .6))
    v = vide((0, 1.08, 3.32)); plaque(2.42, 4.9, .22, .36, metal('#8c7bff', .18), .045, parent=v, trou=(2.14, 4.62, .26)); box((1.225, 0, .8), (.04, .09, .7), metal('#8c7bff', .18), .015).parent = v
    cyl((-2.35, .9, 0), .85, .5, mat('a', '#1f7cf5', .5)); cyl((2.4, .2, 0), .8, .32, mat('b', '#1f7cf5', .5))
    pot('assiette', (2.4, .2, .32), 0, .8); 
    resto_mats(); MT.update(tom=fruit('tom', '#4da3ff', '#1f5fe0')); tomato((2.4, .2, .62), .3); tomato((2.85, -.95, .2), .24); tomato((-2.35, .9, .84), .42); tomato((-1.75, -.6, .2), .24)
    lampes(k=1.0, contre='#4da3ff', cib=(0, .6, 2), rebond='#8fd0ff'); area((-3.4, 4.6, 5.4), (0, 1, 3), 2.5, '#5aa8ff', 300, cam=False); world('#5f9bff', .48)
    camera(*(((-2.6, -12.8, 4.4), (-1.55, .4, 2.12), 43) if not p else ((-1.2, -14.6, 5.2), (0, .4, 4.05), 56)))
def refonte(p):
    fond('#cfe0ff'); q = mat('table', '#ffffff', .4)
    if not p: cathodique('avant', f'{TX}/vieux/000.jpg', (-.1, -.35, 0), (0, 0, 15), 1.02); clavier((-.8, -2.35, 0), 12, .92); moniteur('apres', f'{CAP}/bureau-menuiserie/000.jpg', (2.5, 1.0, 0), (0, 0, -12), 1.08)
    else: moniteur('apres', f'{CAP}/bureau-menuiserie/000.jpg', (.55, 2.1, 0), (0, 0, -9), 1.12); cathodique('avant', f'{TX}/vieux/000.jpg', (-.75, -1.55, 0), (0, 0, 15), .8); clavier((1.45, -2.1, 0), -14, .72)
    lampes(k=.92, contre='#8cc2ff', cib=(.6, 0, 1.4)); world('#e6eeff', .6)
    camera(*(((-.3, -14.6, 3.3), (.02, 0, 1.72), 52) if not p else ((-.3, -16.4, 4.4), (.12, 0, 2.98), 76)))
def referencement(p):
    fond('#3f9bff', y=5.6); w = 4.3; b = mat('blanc', '#ffffff', .35); c = mat('bleu', '#074bd5', .3)
    def carte(nom, im, z, y, h, r, m, rot=0, x=0, L_=w): v = vide((x, y, z), (0, 0, rot)); plaque(L_, h, .2, r, m, .05, parent=v); ecran(nom, L_-.1, (L_-.1)*(288/1680 if nom == 'barre' else 440/1680), max(.02, r-.06), im, .5, loc=(0, -.1025, 0), parent=v); return v
    x = .9 if not p else 0; h2 = 4.2*440/1680+.1
    carte('barre', f'{TX}/barre/200.jpg', 4.62, .1, 4.2*288/1680+.1, .4, b, 0, x); carte('r1', f'{TX}/r1.png', 3.34, -.8, h2*1.1, .17, c, 0, x, 4.72); carte('r2', f'{TX}/r2.png', 1.98, .3, h2, .15, b, 0, x); carte('r3', f'{TX}/r3.png', .66, .3, h2, .15, b, 0, x)
    loupe((x+.66, -2.0, 3.0), (-8, -44, -10), .92)
    cyl((x-2.95, .9, 0), .62, 1.0, mat('a', '#2a85ff', .5)); bpy.ops.mesh.primitive_uv_sphere_add(radius=.44, segments=96, ring_count=48, location=(x-2.95, .9, 1.44)); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(mat('bi', '#6d5cf0', .25))
    lampes(k=.95, contre='#6d5cf0', cib=(x, 0, 2)); world('#9fd0ff', .5)
    camera(*(((-2.0, -13.6, 3.4), (-1.1, 0, 2.5), 45) if not p else ((-1.1, -15.2, 3.7), (.05, 0, 3.8), 62)))
def maintenance(p):
    fond('#0c2c80', y=5.6); x = 1.15 if not p else 0
    cyl((x, 0, 0), 2.15, .3, mat('a', '#1a2c8a', .4)); cyl((x, 0, .3), 1.9, .14, metal('#5b3df0', .25)); telephone('site', f'{S}/sc/brut/tel-photographe/000.jpg', (x, .1, 2.16), (-4, 0, 14), 1.02, 1.3)
    ve = mat('cloche', '#ffffff', 0); q = nodes(ve)[2]; q.inputs['Transmission Weight'].default_value = 1; q.inputs['IOR'].default_value = 1.03; q.inputs['Coat Weight'].default_value = 1; q.inputs['Coat Roughness'].default_value = 0
    R = 1.62; pr = [(R, .44), (R, 2.9)]+[(R*math.cos(a*math.pi/40), 2.9+R*math.sin(a*math.pi/40)) for a in range(1, 20)]+[(.002, 2.9+R)]; o = lathe(pr, ve, 128, 'cloche', .02, 0); o.location.x = x; o['verre'] = 1
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.17, segments=64, ring_count=32, location=(x, 0, 2.9+R+.15)); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(metal('#8c7bff', .15))
    for k, (dx, dy, r) in enumerate(((-2.75, .4, .3), (2.55, -.7, .22), (-2.3, -1.2, .17))): g = gem(opal('o%d' % k, density=1.0, scale=4.2, cols=['#4da3ff', '#1f6bff', '#6a4bff', '#a58bff', '#3a2bd0', '#4da3ff']), 'g'); g.scale = (r*2,)*3; g.location = (x+dx, dy, r*2.05); g.rotation_euler = (math.radians(4), 0, math.radians(25-k*40))
    area((-4.4, -4.2, 6), (x, 0, 1.6), 2.2, '#cfe0ff', 560, cam=False); area((5.2, 1.2, 4), (x, 0, 2), 1.6, '#6a4bff', 760, cam=False); area((x-3.6, 3.4, 3.4), (x, 0, 2), 2, '#2f8cff', 520, cam=False); area((x, -2.4, 7), (x, 0, 1), 1.4, '#ffffff', 170, cam=False); world('#1b2f9c', .5)
    camera(*(((-1.0, -14.2, 3.3), (-.85, 0, 2.5), 48) if not p else ((0, -15.8, 3.7), (0, 0, 3.72), 66)))
def questions(p):
    """Deux bulles : la question, puis la réponse."""
    fond('#2f8bff', y=5.6); x = 1.25 if not p else 0; b = mat('blanc', '#ffffff', .35); c = mat('bleu', '#074bd5', .3); h = 4.3*440/1680+.14
    def bulle(nom, im, loc, rot, m, cote, s=1):
        v = vide(loc, rot, s); plaque(4.44, h, .34, .42, m, .09, parent=v); q = plaque(.62, .62, .3, .08, m, .06, parent=v); q.location = (cote*1.35, .01, -h/2+.02); q.rotation_euler = (0, math.radians(45), 0); q.scale = (1, 1, 1); ecran(nom, 4.26, 4.26*440/1680, .33, im, .5, loc=(0, -.1725, 0), parent=v)
    bulle('q', f'{TX}/question/100.jpg', (x-.35, .3, 3.3), (-3, 0, -9), c, -1, 1.06); bulle('r', f'{TX}/reponse/150.jpg', (x+.35, -.5, 1.42), (-3, 0, 7), b, 1, 1.0)
    cyl((x+2.45, 1.6, 0), .85, 1.5, mat('a', '#1f7cf5', .5)); cyl((x-2.35, .1, 0), .55, .42, mat('d', '#5aa8ff', .5))
    for q, r, m in (((x+2.45, 1.6, 2.1), .6, '#6d5cf0'), ((x-2.35, .1, .8), .38, '#dfeeff'), ((x-1.45, -1.5, .22), .22, '#0b46c9')): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=96, ring_count=48, location=q); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(mat('bi'+m, m, .25))
    lampes(k=.95, contre='#8cc2ff', cib=(x, 0, 2)); world('#9fd0ff', .5)
    camera(*(((-1.9, -13.6, 3.3), (-1.15, 0, 2.3), 47) if not p else ((-.9, -15.2, 3.7), (0, 0, 3.8), 62)))
SCENES = {'site-vitrine': site_vitrine, 'boutique-en-ligne': boutique, 'page-de-vente': page_de_vente, 'refonte': refonte, 'referencement': referencement, 'maintenance': maintenance, 'questions': questions}

def tableau(p):
    """L'image des coordonnées en tableau numpy (hauteur, largeur, 3)."""
    import numpy as np
    i = bpy.data.images.load(p + '-uv.exr'); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; a = np.empty(w*h*4, np.float32); i.pixels.foreach_get(a); np.save(p + '-uv.npy', a.reshape(h, w, 4)[::-1, :, :3]); os.remove(p + '-uv.exr')
def passes(p):
    """Masque des écrans, puis coordonnées. Le verre est retiré, tout le reste cache l'écran s'il passe devant."""
    s = bpy.context.scene; world('#000000', 0); noir = bpy.data.materials.new('noir'); noir.use_nodes = True; n = noir.node_tree; n.nodes.clear(); e = n.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = 0; n.links.new(e.outputs[0], n.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT': o.hide_render = True
        elif o.get('verre'): o.hide_render = True
        elif o.get('loupe'):
            m = bpy.data.materials.new('loupe'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); q = t.nodes.new('ShaderNodeBsdfRefraction'); q.inputs['Roughness'].default_value = 0; q.inputs['IOR'].default_value = 1.45; t.links.new(q.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs[0]); o.data.materials.clear(); o.data.materials.append(m)
        elif o.type in ('MESH', 'CURVE'): o.data.materials.clear(); o.data.materials.append(noir)
    s.cycles.use_denoising = False; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.cycles.max_bounces = 6; s.cycles.transmission_bounces = 6
    def met(uv):
        for nom, k in ECRANS.items():
            o = bpy.data.objects[nom]; m = bpy.data.materials.new('uv'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); t.links.new(e.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs[0])
            if uv: u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'uv'; x = t.nodes.new('ShaderNodeSeparateXYZ'); c = t.nodes.new('ShaderNodeCombineXYZ'); t.links.new(u.outputs[0], x.inputs[0]); t.links.new(x.outputs[0], c.inputs[0]); t.links.new(x.outputs[1], c.inputs[1]); c.inputs[2].default_value = k; t.links.new(c.outputs[0], e.inputs[0])
            o.data.materials.clear(); o.data.materials.append(m)
    met(False); s.cycles.samples = 32; s.cycles.use_adaptive_sampling = False; render(p + '-m.png')
    met(True); s.cycles.samples = 1; s.cycles.pixel_filter_type = 'BOX'; s.cycles.filter_width = .01; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; render(p + '-uv.exr'); tableau(p)

if __name__ == '__main__':
    out, spp, ech = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
    for nom in sys.argv[4:]:
        n, f = nom.rsplit('-', 1); t = time.time(); ECRANS.clear(); w, h = (1600, 900) if f == 'l' else (900, 1350)
        s = reset(int(w*ech), int(h*ech), spp, look='None', view='Khronos PBR Neutral', bounces=8); random.seed(3); SCENES[n](f == 'p'); p = f'{out}/{nom}'; render(p + '.png'); t1 = time.time()-t; passes(p); print('RENDU', nom, round(t1, 1), round(time.time()-t, 1), dict(ECRANS), flush=True)
