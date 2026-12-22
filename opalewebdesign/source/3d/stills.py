"""Images des sites de démonstration. Tout est modélisé ici : aucune photo de client, aucune banque d'images."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3d import *
import time, bmesh
from mathutils import noise

def nodes(m): return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']

def lathe(profile, m, seg=96, name='l', solid=.0, sub=2):
    """Révolution d'un profil [(r, z)…] autour de Z."""
    vs, fs = [], []; n = len(profile)
    for r, z in profile:
        for k in range(seg): a = k/seg*2*math.pi; vs.append((r*math.cos(a), r*math.sin(a), z))
    for i in range(n-1):
        for k in range(seg): fs.append((i*seg+k, i*seg+(k+1)%seg, (i+1)*seg+(k+1)%seg, (i+1)*seg+k))
    o = obj(name, vs, fs, m)
    for p in o.data.polygons: p.use_smooth = True
    if solid: q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = solid; q.offset = -1
    if sub: q = o.modifiers.new('u', 'SUBSURF'); q.levels = 0; q.render_levels = sub
    return o

def curve(pts, n=40):
    """Catmull-Rom sur des points (r, z)."""
    P = [pts[0]]+list(pts)+[pts[-1]]; out = []
    for i in range(1, len(P)-2):
        for k in range(n//(len(pts)-1)+1):
            t = k/(n//(len(pts)-1)+1); a, b, c, d = P[i-1], P[i], P[i+1], P[i+2]
            out.append(tuple(.5*((2*b[j])+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t**3) for j in (0, 1)))
    out.append(pts[-1]); return out

def glaze(name, base, speck=None, rough=.28, scale=60, amount=.62, bump=.12, tip=None, ztip=.0):
    m = mat(name, base, rough); N, L, b = nodes(m); b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .12
    tc = N.new('ShaderNodeTexCoord'); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; L.new(tc.outputs['Object'], no.inputs['Vector'])
    rp = N.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = amount; e[1].position = amount+.05; e[0].color = hexc(base); e[1].color = hexc(speck or base); L.new(no.outputs[0], rp.inputs[0])
    col = rp.outputs[0]
    if tip:
        sx = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sx.inputs[0]); n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 3; L.new(tc.outputs['Object'], n2.inputs['Vector'])
        ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .16; L.new(n2.outputs[0], ad.inputs[0]); L.new(sx.outputs[2], ad.inputs[2])
        r2 = N.new('ShaderNodeValToRGB'); q = r2.color_ramp.elements; q[0].position = max(0, ztip); q[1].position = min(1, ztip+.012); q[0].color = (0,0,0,1); q[1].color = (1,1,1,1); L.new(ad.outputs[0], r2.inputs[0])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r2.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = hexc(tip); L.new(col, mx.inputs[7]); col = mx.outputs[2]
    L.new(col, b.inputs['Base Color'])
    w = N.new('ShaderNodeTexWave'); w.bands_direction = 'Z'; w.inputs['Scale'].default_value = 14; w.inputs['Distortion'].default_value = 1.2; L.new(tc.outputs['Object'], w.inputs['Vector'])
    bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .02; L.new(w.outputs[1], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    return m

def wood(name, a, b_, axis='X', scale=1., rough=.42):
    m = mat(name, a, rough); N, L, b = nodes(m)
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0])
    st = {'X': (.12, 1.6, 1.6), 'Y': (1.6, .12, 1.6), 'Z': (1.6, 1.6, .12)}[axis]; mp.inputs['Scale'].default_value = tuple(v*scale for v in st)
    oi = N.new('ShaderNodeObjectInfo'); L.new(oi.outputs['Random'], mp.inputs['Location'])
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 2.2; n1.inputs['Detail'].default_value = 6; n1.inputs['Distortion'].default_value = 1.1; L.new(mp.outputs[0], n1.inputs['Vector'])
    mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 9; L.new(n1.outputs[0], mu.inputs[0]); fr = N.new('ShaderNodeMath'); fr.operation = 'PINGPONG'; fr.inputs[1].default_value = 1; L.new(mu.outputs[0], fr.inputs[0])
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 40; n2.inputs['Detail'].default_value = 3; L.new(mp.outputs[0], n2.inputs['Vector'])
    ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .45; L.new(n2.outputs[0], ad.inputs[0]); L.new(fr.outputs[0], ad.inputs[2])
    rp = N.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = .15; e[1].position = 1.15 if False else 1; e[0].color = hexc(b_); e[1].color = hexc(a); L.new(ad.outputs[0], rp.inputs[0]); L.new(rp.outputs[0], b.inputs['Base Color'])
    bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .12; bu.inputs['Distance'].default_value = .01; L.new(ad.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    return m

def box(loc, size, m, bevel=.01, rot=(0,0,0), name='b'):
    o = add(bpy.ops.mesh.primitive_cube_add, m, location=loc, rotation=rot); o.scale = (size[0]/2, size[1]/2, size[2]/2); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel: q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = 3
    return o

def cyclo(color, y=3.0, r=1.2, rough=.8):
    """Fond de studio courbe."""
    m = mat('fond', color, rough); pr = [(-9, 0)]+[(y-r+r*math.sin(t*math.pi/2/16), r-r*math.cos(t*math.pi/2/16)) for t in range(17)]+[(y, 12)]
    vs = [(x, p[0], p[1]) for x in (-14, 14) for p in pr]; n = len(pr)
    o = obj('cyclo', vs, [(i, i+1, n+i+1, n+i) for i in range(n-1)], m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def blob(r, m, squash=1., lumps=0, depth=.0, loc=(0,0,0), nz=0., pole=.0, rot=(0,0,0), seg=64):
    """Fruit : sphère côtelée, creusée au pôle."""
    vs, fs = [], []; R = seg//2
    for i in range(R+1):
        th = math.pi*i/R
        for k in range(seg):
            a = 2*math.pi*k/seg; rr = r*(1-depth*(.5+.5*math.cos(lumps*a))*math.sin(th)**1.2 if lumps else r/r)
            if lumps: pass
            dip = 1-pole*math.exp(-(th/.42)**2)-pole*.5*math.exp(-((math.pi-th)/.3)**2) if pole >= 0 else 1-pole*math.exp(-(th/.2)**2)-pole*.8*math.exp(-((math.pi-th)/.18)**2)
            x, y, z = rr*math.sin(th)*math.cos(a), rr*math.sin(th)*math.sin(a), rr*math.cos(th)*squash*dip
            if nz: q = 1+nz*noise.noise(Vector((x, y, z))*3/r); x *= q; y *= q; z *= q
            vs.append((x, y, z))
    for i in range(R):
        for k in range(seg): fs.append((i*seg+k, (i+1)*seg+k, (i+1)*seg+(k+1)%seg, i*seg+(k+1)%seg))
    o = obj('fruit', vs, fs, m); o.location = loc; o.rotation_euler = rot
    for p in o.data.polygons: p.use_smooth = True
    return o

def fruit(name, c1, c2, rough=.22, bump=0., scale=4):
    m = mat(name, c1, rough); N, L, b = nodes(m); b.inputs['Subsurface Weight'].default_value = .18; b.inputs['Subsurface Radius'].default_value = (.12, .04, .02); b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .08
    tc = N.new('ShaderNodeTexCoord'); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 4; L.new(tc.outputs['Object'], no.inputs['Vector'])
    rp = N.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = .35; e[1].position = .7; e[0].color = hexc(c1); e[1].color = hexc(c2); L.new(no.outputs[0], rp.inputs[0]); L.new(rp.outputs[0], b.inputs['Base Color'])
    if bump:
        v = N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 55; L.new(tc.outputs['Object'], v.inputs['Vector']); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .01; L.new(v.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    return m

def leaf(m, L_=.5, W=.2, loc=(0,0,0), rot=(0,0,0), curl=.25, fold=.25, wav=.0):
    vs, fs = [], []; n, k = 18, 8
    for i in range(n+1):
        t = i/n; w = W*math.sin(math.pi*t**.8)**.9*(1-.25*t)
        for j in range(-k//2, k//2+1):
            s = j/(k/2); vs.append((t*L_, s*w, abs(s)*w*fold-curl*L_*(t-.35)**2+wav*math.sin(t*14)*abs(s)*w))
    for i in range(n):
        for j in range(k): a = i*(k+1)+j; fs.append((a, a+1, a+k+2, a+k+1))
    o = obj('feuille', vs, fs, m); o.location = loc; o.rotation_euler = rot
    for p in o.data.polygons: p.use_smooth = True
    q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .006; q = o.modifiers.new('u', 'SUBSURF'); q.render_levels = 1; q.levels = 0
    return o

# ------------------------------------------------------------------ céramique
POTS = {
  'vase':    ([(.0,.0),(.3,.0),(.44,.25),(.5,.62),(.38,1.02),(.2,1.28),(.17,1.48),(.24,1.62)], dict(base='#1f5fd6', speck='#0b2f8a', tip='#e9dfd0', ztip=.2)),
  'bol':     ([(.0,.0),(.24,.0),(.26,.06),(.52,.22),(.68,.48),(.72,.66)], dict(base='#ff6b4a', speck='#c93c22', tip='#f0e4d2', ztip=.17)),
  'pichet':  ([(.0,.0),(.36,.0),(.47,.22),(.48,.55),(.34,.92),(.3,1.1),(.36,1.28)], dict(base='#f7c32e', speck='#d08c12', tip='#efe2cc', ztip=.22)),
  'tasse':   ([(.0,.0),(.3,.0),(.36,.05),(.4,.3),(.41,.62)], dict(base='#12b5ab', speck='#0a746f', tip='#efe4d4', ztip=.2)),
  'assiette':([(.0,.0),(.42,.0),(.5,.03),(.82,.13),(.9,.17)], dict(base='#f3efe8', speck='#8d7d6a', amount=.66)),
  'bouteille':([(.0,.0),(.34,.0),(.4,.2),(.4,.62),(.26,.88),(.1,1.04),(.085,1.42),(.13,1.52)], dict(base='#e4b2c4', speck='#b8748d', tip='#f2e7da', ztip=.24)),
}
def pot(k, loc=(0,0,0), rot=0, s=1):
    pr, g = POTS[k]; o = lathe(curve(pr), glaze(k, **g), solid=.035); o.location = loc; o.scale = (s,)*3; o.rotation_euler[2] = rot
    if k in ('pichet', 'tasse'):
        m = o.data.materials[0]; pts = [(.3,1.12),(.62,1.1),(.72,.78),(.6,.46),(.43,.4)] if k == 'pichet' else [(.38,.5),(.6,.5),(.66,.32),(.56,.16),(.37,.16)]
        cu = bpy.data.curves.new('h', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .05 if k == 'pichet' else .038; cu.bevel_resolution = 6; sp = cu.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u = True; sp.order_u = 4
        for q, (x, z) in zip(sp.points, pts): q.co = (x, 0, z, 1)
        h = bpy.data.objects.new('h', cu); bpy.context.collection.objects.link(h); cu.materials.append(m); h.parent = o
    return o

def shop(k, bg):
    def f():
        cyclo(bg); pot(k, rot=.5, s=1.0)
        H = POTS[k][0][-1][1]; W = max(p[0] for p in POTS[k][0])
        d = 3.4*max(H/1.45, W*2/1.35, .82)
        area((-2.6, -2.2, 3.2), (0, 0, H/2), 1.6, '#fff4e6', 190); area((3, -1, 1.6), (0, 0, H/2), 2.4, '#dfeaff', 40)
        camera((0, -d-1.2, H*.5+1.05+W*.5), (0, 0, H*.46), 62)
        world('#ffffff', .38)
    return f

def shop_hero():
    cyclo('#ffd9cc', y=3.6)
    st = mat('socle', '#ff8d6b', .7); st2 = mat('socle2', '#fff1e6', .7); st3 = mat('socle3', '#1f5fd6', .7)
    def cyl(x, y, r, h, m): o = add(bpy.ops.mesh.primitive_cylinder_add, m, True, radius=r, depth=h, location=(x, y, h/2), vertices=128); q = o.modifiers.new('b', 'BEVEL'); q.width = .02; q.segments = 3; bpy.ops.object.shade_auto_smooth() if hasattr(bpy.ops.object, 'shade_auto_smooth') else None
    cyl(.3, .6, .95, .7, st2); cyl(1.75, .1, .8, .35, st); cyl(-1.15, .2, .75, .28, st3); cyl(2.9, .9, .6, 1.1, st2)
    pot('vase', (.3, .6, .7), 0, 1.05); pot('pichet', (1.75, .1, .35), .4); pot('bol', (-1.15, .2, .28), 0, .95); pot('bouteille', (2.9, .9, 1.1), 0, .85); pot('tasse', (.55, -.9, 0), -.6, .85); pot('assiette', (-2.5, 1.2, 0), 0, 1)
    pot('assiette', (-2.5, 1.2, .1), 0, .92); pot('tasse', (-2.5, 1.2, .24), 2.4, .8)
    area((-4, -3, 5), (.4, 0, .6), 1.1, '#fff0dc', 620); area((5, -2, 2), (0, 0, .5), 3, '#cfe0ff', 60)
    world('#ffffff', .35); camera((.2, -8.4, 2.5), (.35, 0, .82), 58)

# ------------------------------------------------------------------ restaurant
def tomato(loc, r, rot=(0,0,0), m=None):
    o = blob(r, m or MT['tom'], .82, 5, .07, loc, .03, .22, rot); 
    for i in range(5):
        a = i*2*math.pi/5+rot[2]; q = leaf(MT['vert'], r*.75, r*.13, (0,0,0), (0, -.15+.25*random.random(), a), .5, .3); q.parent = o; q.location = (0, 0, r*.64)
    c = add(bpy.ops.mesh.primitive_cylinder_add, MT['vert'], True, radius=r*.05, depth=r*.4, location=(0, 0, r*.78)); c.parent = o; c.rotation_euler = (.3, .1, 0)
    return o
def lemon(loc, r, rot):
    o = blob(r, MT['cit'], 1.22, 0, 0, loc, .05, -.24, rot); return o
MT = {}
def cut_lemon(loc, r, rot):
    # demi-citron : coupe avec quartiers
    m = mat('pulpe', '#ffe27a', .2); N, L, b = nodes(m); tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sx.inputs[0])
    at = N.new('ShaderNodeMath'); at.operation = 'ARCTAN2'; L.new(sx.outputs[0], at.inputs[0]); L.new(sx.outputs[1], at.inputs[1])
    mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 9/2; L.new(at.outputs[0], mu.inputs[0]); co = N.new('ShaderNodeMath'); co.operation = 'COSINE'; L.new(mu.outputs[0], co.inputs[0]); ab = N.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; L.new(co.outputs[0], ab.inputs[0])
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0]); dv = N.new('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = r; L.new(ln.outputs['Value'], dv.inputs[0])
    r1 = N.new('ShaderNodeValToRGB'); e = r1.color_ramp.elements; e[0].position = .06; e[0].color = hexc('#fff8dc'); e[1].position = .2; e[1].color = hexc('#ffd23a'); L.new(ab.outputs[0], r1.inputs[0])
    r2 = N.new('ShaderNodeValToRGB'); e = r2.color_ramp.elements; e[0].position = .8; e[0].color = (0,0,0,1); e[1].position = .84; e[1].color = (1,1,1,1); L.new(dv.outputs[0], r2.inputs[0])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r2.outputs[0], mx.inputs[0]); L.new(r1.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = hexc('#fff6d0'); L.new(mx.outputs[2], b.inputs['Base Color'])
    b.inputs['Subsurface Weight'].default_value = .3; b.inputs['Coat Weight'].default_value = .8
    seg = 64; pr = [(math.sin(t*math.pi/2/20)*r, -math.cos(t*math.pi/2/20)*r*1.25) for t in range(21)]
    o = lathe(pr, MT['cit'], 64, sub=1); disk = obj('d', [(0,0,0)]+[(math.cos(k/seg*6.28318)*r*.99, math.sin(k/seg*6.28318)*r*.99, 0) for k in range(seg)], [(0, k+1, (k+1)%seg+1) for k in range(seg)], m); disk.parent = o
    o.location = loc; o.rotation_euler = rot; return o

def resto_mats():
    MT['tom'] = fruit('tom', '#d8230f', '#f0471c', .16); MT['vert'] = mat('vert', '#3f7d22', .5); MT['cit'] = fruit('cit', '#ffdb12', '#ffe44a', .34, .3, 3); MT['cit'].node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.08, .07, .015); MT['bas'] = mat('bas', '#2f8f2a', .35, Coat_Weight=.4, Subsurface_Weight=.2); MT['oli'] = fruit('oli', '#3b2a4a', '#5b6b1e', .2)
    MT['mozza'] = mat('mozza', '#fffdf5', .25, Subsurface_Weight=.6, Coat_Weight=.6); MT['plat'] = glaze('plat', '#f6f2ea', '#b8a88f', amount=.68); MT['verre'] = mat('verre', '#ffffff', .0, Transmission_Weight=1., IOR=1.45); MT['huile'] = mat('huile', '#d8a90a', .0, Transmission_Weight=1., IOR=1.46)

def resto_table():
    random.seed(8); resto_mats()
    t = mat('nappe', '#f6b91a', .8); obj('t', [(-12,-12,0),(12,-12,0),(12,12,0),(-12,12,0)], [(0,1,2,3)], t)
    lathe(curve([(0,.05),(.9,.05),(1.3,.1),(1.62,.24),(1.7,.3)]), MT['plat'], 128, solid=.05).location = (1.1, .2, 0)
    # tomates en tranches et mozzarella en couronne
    sl = mat('tr', '#e8351c', .15, Coat_Weight=.8, Subsurface_Weight=.25); N, L, b = nodes(sl); tc = N.new('ShaderNodeTexCoord'); v = N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 5.5; L.new(tc.outputs['Object'], v.inputs['Vector']); rp = N.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].color = hexc('#ffb45a'); e[1].color = hexc('#de2a14'); e[0].position = .12; e[1].position = .3; L.new(v.outputs[0], rp.inputs[0]); L.new(rp.outputs[0], b.inputs['Base Color'])
    for i in range(16):
        a = i/16*2*math.pi; R = .92; o = add(bpy.ops.mesh.primitive_cylinder_add, sl if i % 2 else MT['mozza'], True, radius=.36 if i % 2 else .34, depth=.11, vertices=64, location=(1.1+math.cos(a)*R, .2+math.sin(a)*R, .3)); o.rotation_euler = (0, -.42, a); q = o.modifiers.new('b', 'BEVEL'); q.width = .04; q.segments = 4; o.rotation_mode = 'XYZ'
    blob(.46, MT['mozza'], .82, 0, 0, (1.1, .2, .45), .07, .1)
    for i in range(15): leaf(MT['bas'], random.uniform(.34,.52), random.uniform(.12,.17), (1.1+random.gauss(0,.4), .2+random.gauss(0,.4), .62+random.random()*.2), (random.uniform(-.3,.3), random.uniform(-.5,0), random.uniform(0,6.28)), .5, .35, .1)
    for p, r, ro in [((-1.35,1.35,.36),.46,(.1,.1,1)), ((-2.35,.9,.34),.43,(.2,-.15,2)), ((-1.75,2.25,.4),.5,(-.1,.2,0)), ((-3.1,1.9,.38),.47,(.2,.1,3)), ((3.55,2.0,.4),.5,(.1,-.2,1.4)), ((4.4,1.4,.33),.42,(0,.2,.4))]: tomato(p, r, ro)
    for p, r, ro in [((-1.5,-1.3,.33),.34,(1.4,.3,.6)), ((3.5,-1.0,.33),.34,(1.45,0,2.2)), ((-2.6,-.45,.34),.35,(1.5,.2,1.9))]: lemon(p, r, ro)
    cut_lemon((-.75,-1.75,.3), .34, (-.75,.25,.3)); cut_lemon((3.2,-1.85,.3), .33, (-.9,-.3,-.4))
    for i in range(14): blob(.095, MT['oli'], 1.25, 0, 0, (random.uniform(-.9,3.2), random.choice([-1.55,2.35])+random.gauss(0,.3), .1), 0, 0, (1.5, 0, random.uniform(0,6)), 32)
    for i in range(7): leaf(MT['bas'], .42, .15, (random.uniform(-3,4.5), random.choice([-1.2,2.8,-2])+random.gauss(0,.3), .05), (0, -.15, random.uniform(0,6.28)), .3, .3)
    area((-5, 4.5, 6), (1, 0, 0), .7, '#fff1d6', 1500); area((5, -4, 5), (0, 0, 0), 5, '#dbe8ff', 120)
    world('#ffffff', .32); camera((.55, -4.6, 9.2), (.6, .22, 0), 50)

def resto_citrons():
    random.seed(3); resto_mats(); cyclo('#c9331f', y=3.2)
    lathe(curve([(0,.0),(.5,0),(.62,.08),(1.1,.42),(1.35,.8)]), glaze('b', '#1b4fc4', '#0c2c86', scale=30), 128, solid=.05).location = (0, .2, 0)
    for p, ro in [((-.55,.1,.75),(1.3,.3,.2)), ((.45,-.1,.78),(1.5,-.2,1.6)), ((0,.65,.8),(1.2,.1,2.6)), ((-.05,.15,1.18),(1.35,.4,.9)), ((.75,.55,.86),(1.1,0,.4))]: lemon(p, .4, ro)
    lemon((1.7,-.8,.36), .38, (1.5,.2,.9)); lemon((-1.95,-.35,.38), .39, (1.5,.1,1.2)); lemon((2.45,.35,.38), .37, (1.5,.1,1.9))
    for i in range(5): leaf(MT['bas'], .7, .2, (-.4+i*.3, .1, 1.25), (random.uniform(-.4,.4), -.5, random.uniform(0,6.28)), .5, .3)
    area((-3.5, -2.5, 4.5), (0, 0, .6), 1.0, '#fff2dc', 520); area((4, -2, 2), (0, 0, .5), 3, '#ffd2c2', 50)
    world('#ffffff', .3); camera((0, -7.2, 2.4), (.15, 0, .72), 62)

# ------------------------------------------------------------------ menuiserie
def chair(loc, rot, w1, w2, s=1.):
    root = bpy.data.objects.new('ch', None); bpy.context.collection.objects.link(root); P = []
    seat = box((0,0,.46), (.5,.48,.035), w1, .015); P.append(seat)
    for sx in (-1, 1):
        a = add(bpy.ops.mesh.primitive_cone_add, w2, True, vertices=48, radius1=.013, radius2=.021, depth=.46, location=(sx*.225,-.205,.225), rotation=(-.12,sx*.1,0)); P.append(a)
        b = add(bpy.ops.mesh.primitive_cone_add, w2, True, vertices=48, radius1=.013, radius2=.021, depth=.47, location=(sx*.21,.22,.225), rotation=(.2,sx*.08,0)); P.append(b)
    n = 7
    for i in range(n): x = (i/(n-1)-.5)*.42; P.append(add(bpy.ops.mesh.primitive_cylinder_add, w2, True, vertices=24, radius=.0075, depth=.4, location=(x*1.04,.235+.03*(1-(x/.21)**2),.665), rotation=(-.16,0,0)))
    cu = bpy.data.curves.new('d','CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .02; cu.bevel_resolution = 6; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
    for q, c in zip(sp.bezier_points, [(-.27,.22,.86),(0,.32,.885),(.27,.22,.86)]): q.co = c; q.handle_left_type = q.handle_right_type = 'AUTO'
    d = bpy.data.objects.new('d', cu); bpy.context.collection.objects.link(d); cu.materials.append(w2); P.append(d)
    for p in P: p.parent = root
    root.location = loc; root.rotation_euler[2] = rot; root.scale = (s,)*3; return root

def bois_atelier():
    random.seed(5); oak = wood('chene', '#d39a5c', '#9a5f2c', 'X'); wal = wood('noyer', '#8a5230', '#4a2614', 'X'); walz = wood('noyerz', '#8a5230', '#4a2614', 'Z')
    wall = mat('mur', '#2f6b5e', .9); obj('m', [(-9,2.2,0),(9,2.2,0),(9,2.2,7),(-9,2.2,7)], [(0,1,2,3)], wall)
    fl = wood('sol', '#e0b987', '#b98650', 'Y', .7, .5)
    for i in range(24): box((-4.6+i*.4, -1.5, -.02), (.395, 8, .04), fl, .004)
    box((.55, .55, .735), (2.3, .95, .045), oak, .012)
    for sx in (-1, 1):
        for sy in (-1, 1): add(bpy.ops.mesh.primitive_cone_add, oak, True, vertices=48, radius1=.02, radius2=.038, depth=.72, location=(.55+sx*1.0, .55+sy*.36, .36), rotation=(sy*-.07, sx*.09, 0))
    chair((.0, -.2, 0), math.pi+.25, wal, walz); chair((1.15, -.15, 0), math.pi-.2, wal, walz); chair((2.25, .7, 0), -math.pi/2+.35, wal, walz)
    # étagère
    for i, z in enumerate((1.45, 1.95)): box((-1.55, 2.02, z), (1.7, .3, .035), oak, .008)
    cols = ['#e8583a','#f2c14b','#f4ead8','#274b8f','#c9d6c4','#8c2f2a','#f4ead8','#e2a23b']; x = -2.3
    for i in range(13): w = random.uniform(.03,.065); h = random.uniform(.2,.32); box((x+w/2, 2.0, 1.47+h/2), (w, .2, h), mat('l%d'%i, random.choice(cols), .7), .004, (0, 0, 0)); x += w+.002
    pot('bouteille', (-1.05, 2.0, 1.47), 0, .2); pot('vase', (-2.05, 2.0, 1.97), 0, .2); pot('bol', (-1.5, 2.0, 1.97), 0, .22); pot('pichet', (-.98, 2.0, 1.97), .5, .22)
    pot('pichet', (.85, .65, .76), .3, .26); pot('bol', (.35, .5, .76), 0, .27); g = mat('v', '#3f7d3a', .5)
    for i in range(9): leaf(g, .3, .05, (.85, .65, 1.05), (random.uniform(-.3,.3), -random.uniform(.8,1.4), i*.7), .6, .2)
    # suspension
    lamp = lathe(curve([(.03,.24),(.06,.2),(.2,.12),(.29,.0)]), mat('lamp', '#f2b632', .4), 96, solid=.006); lamp.location = (.6, .55, 1.72); add(bpy.ops.mesh.primitive_cylinder_add, mat('fil', '#222222', .6), radius=.004, depth=3, location=(.6,.55,3.45))
    area((-4.5, -3.2, 3.6), (.3, .6, .6), .9, '#ffe9c8', 420); area((4, -4, 3), (0, .5, .8), 3, '#cfe3ff', 45); l = area((.6, .55, 1.76), (.6, .55, 0), .3, '#ffcf8a', 14)
    world('#ffffff', .28); camera((.15, -5.2, 1.5), (.2, .5, .98), 47)

def bois_chaise(c=('#9a5c36', '#532b16'), bg='#e9b44c'):
    cyclo(bg, y=1.6, r=.8); wal = wood('noyer', *c, 'X', 1.4); walz = wood('noyerz', *c, 'Z')
    chair((0, 0, 0), .62, wal, walz); area((-2, -1.6, 2.6), (0, 0, .4), .7, '#fff0da', 130); area((2.4, -1, 1), (0, 0, .4), 2, '#dbe7ff', 20); world('#ffffff', .4); camera((0, -3.1, 1.05), (0, .02, .45), 60)

def bois_detail():
    bois_atelier(); bpy.data.objects.remove(bpy.context.scene.camera); camera((-.75, -1.25, 1.18), (.62, .62, .86), 50, 2.0, 1.95)

# ------------------------------------------------------------------ paysages
def sky(elev, rot, strength=.12, air=1., dust=1.):
    nt = bpy.context.scene.world.node_tree; nt.nodes.clear(); s = nt.nodes.new('ShaderNodeTexSky')
    for t in ('MULTIPLE_SCATTERING', 'NISHITA'):
        try: s.sky_type = t; break
        except Exception: pass
    s.sun_elevation = math.radians(elev); s.sun_rotation = math.radians(rot)
    for k, v in dict(air_density=air, dust_density=dust, aerosol_density=dust, sun_intensity=.6, sun_size=math.radians(1.2)).items():
        try: setattr(s, k, v)
        except Exception: pass
    b = nt.nodes.new('ShaderNodeBackground'); b.inputs[1].default_value = strength; o = nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(s.outputs[0], b.inputs[0]); nt.links.new(b.outputs[0], o.inputs[0])

def terrain(f, n, x0, x1, y0, y1, m, ny=None):
    ny = ny or n; vs = []; 
    for j in range(ny+1):
        v = j/ny; y = y0+(y1-y0)*v
        for i in range(n+1): x = x0+(x1-x0)*i/n; vs.append((x, y, f(x, y)))
    o = obj('t', vs, [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(ny) for i in range(n)], m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def haze(color, d0, d1, amount=1.):
    """Brume : mélange chaque matière avec une couleur selon la distance."""
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        N, L = m.node_tree.nodes, m.node_tree.links; out = N.get('Material Output'); src = out.inputs['Surface'].links[0].from_socket
        cd = N.new('ShaderNodeCameraData'); mr = N.new('ShaderNodeMapRange'); L.new(cd.outputs['View Distance'], mr.inputs[0]); mr.inputs[1].default_value = d0; mr.inputs[2].default_value = d1; mr.inputs[4].default_value = amount
        em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = hexc(color); mx = N.new('ShaderNodeMixShader'); L.new(mr.outputs[0], mx.inputs[0]); L.new(src, mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs['Surface'])

def dunes():
    m = mat('sable', '#e08a4a', .9); N, L, b = nodes(m); tc = N.new('ShaderNodeTexCoord'); w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 5; w.inputs['Distortion'].default_value = 5; w.inputs['Detail Scale'].default_value = .6; L.new(tc.outputs['Object'], w.inputs['Vector']); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .35; bu.inputs['Distance'].default_value = .05; L.new(w.outputs[1], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    def f(x, y):
        q = noise.noise(Vector((x*.045+3, y*.06, 0))); r = 1-abs(noise.noise(Vector((x*.05+q*1.2, y*.075+1.7, 4))))*2; h = max(0, r)**1.6*3.6+q*2.2
        return h*(.35+min(1, max(0, y)/26))-1.2
    terrain(f, 520, -60, 60, -4, 110, m, 480); sky(11, 118, .14, 1, 2.2); haze('#f6b48e', 25, 130, .85); camera((0, -3.5, 3.4), (3, 30, 1.9), 34)

def monts():
    m = mat('roche', '#3a4a6b', .9); N, L, b = nodes(m); g = N.new('ShaderNodeNewGeometry'); sx = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'], sx.inputs[0]); rp = N.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = .62; e[0].color = hexc('#3b4358'); e[1].position = .76; e[1].color = hexc('#f4f8ff'); L.new(sx.outputs[2], rp.inputs[0]); L.new(rp.outputs[0], b.inputs['Base Color'])
    def f(x, y):
        h = 0; a = 1; q = .05
        for o in range(7): h += a*(1-abs(noise.noise(Vector((x*q+5, y*q+2, o*3.1))))*2); a *= .47; q *= 2.05
        return (h-.5)*9.5*min(1, max(0, (y-14)/26))-.4+max(0, y-40)*.04
    terrain(f, 620, -75, 75, 8, 120, m, 460)
    w = mat('lac', '#0f3d5c', .03, Specular_IOR_Level=.9); N, L, b = nodes(w); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.1; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.35, 1.4, 1); L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], no.inputs['Vector']); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .06; bu.inputs['Distance'].default_value = .2; L.new(no.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    obj('l', [(-90,-20,0),(90,-20,0),(90,130,0),(-90,130,0)], [(0,1,2,3)], w)
    sky(6, 74, .2, 1, 1.4); haze('#e9b3b4', 30, 170, .72); camera((0, -4, 1.4), (0, 40, 5.4), 46)

def mer():
    s = bpy.context.scene; m = mat('eau', '#0a7f8f', .04, Transmission_Weight=.0, Specular_IOR_Level=.8)
    o = add(bpy.ops.mesh.primitive_plane_add, m, size=1); q = o.modifiers.new('o', 'OCEAN'); q.geometry_mode = 'GENERATE'; q.repeat_x = q.repeat_y = 3; q.resolution = q.viewport_resolution = 18; q.spatial_size = 60; q.wave_scale = 1.5; q.choppiness = 1.1; q.wind_velocity = 9; q.time = 3.2; q.random_seed = 4; o.location = (-30, -20, 0)
    for p in o.data.polygons: p.use_smooth = True
    bpy.ops.object.shade_smooth()
    r = mat('roc', '#5a3b34', .9)
    def cliff(cx, cy, R, H, seed):
        def f(x, y): d = math.hypot((x-cx)*1.0, (y-cy)*.7)/R+noise.noise(Vector((x*.25, y*.25, seed)))*.35; return (H*max(0, 1-max(0, d-.45)*2.4)+noise.noise(Vector((x*.9, y*.9, seed+3)))*.6*H*.2) if d < 1.1 else -3
        terrain(f, 180, cx-R*1.5, cx+R*1.5, cy-R*2, cy+R*2, r)
    cliff(16, 52, 8, 11, 1); cliff(4, 66, 4, 7, 5); cliff(-24, 88, 9, 7, 9)
    sky(4, -22, .14, 1, 2.6); haze('#ffb68a', 45, 170, .85); camera((0, -6, 3.0), (2, 50, 3.6), 36)

def aurore():
    def f(x, y): return noise.noise(Vector((x*.05, y*.05, 2)))*5+noise.noise(Vector((x*.17, y*.17, 7)))*1.3-1+max(0, y-30)*.06
    terrain(f, 300, -70, 70, -6, 120, mat('pre', '#6f8f3a', .95), 300)
    random.seed(2); g = mat('pin', '#1e4a38', .9)
    for i in range(420):
        x, y = random.uniform(-55, 55), random.uniform(10, 95); h = random.uniform(1.6, 3.4)
        if noise.noise(Vector((x*.07, y*.07, 11))) < .02: continue
        z = f(x, y)
        for k in range(3): add(bpy.ops.mesh.primitive_cone_add, g, vertices=9, radius1=h*(.26-.06*k), radius2=0, depth=h*.55, location=(x, y, z+h*(.3+.26*k)))
    sky(8, 96, .13, 1, 2); haze('#8fb7c9', 14, 100, .92); camera((0, -5, 6.2), (0, 40, 1.4), 44)

# ------------------------------------------------------------------ architecte
def maison(cam=0, jour=False):
    random.seed(6); wh = mat('enduit', '#f7f3ec', .85); co = mat('beton', '#b9b4ab', .8); gl = mat('vitre', '#ffffff', .0, Transmission_Weight=1., IOR=1.12); wo = wood('bard', '#c98a52', '#8a5427', 'Z', .8); dk = mat('noir', '#1c1f24', .4)
    gr = mat('herbe', '#8fae5a', .95); obj('g', [(-60,-40,0),(60,-40,0),(60,80,0),(-60,80,0)], [(0,1,2,3)], gr)
    box((0, 0, .1), (15, 9, .2), co, .02); box((-2.2, 2.2, 1.7), (9.2, 4.2, 3.0), wh, .02); box((-2.2, -.2, 3.35), (11, 9, .32), wh, .02)
    box((2.2, 2.0, 5.0), (8.4, 4.6, 3.0), wh, .02); box((2.2, 1.6, 6.62), (9.2, 6, .24), wh, .02)
    for x in (-6.8, 2.6): box((x, -4.1, 1.7), (.16, .16, 3.0), dk, .01)
    warm = bpy.data.materials.new('chaud'); warm.use_nodes = True; bb = warm.node_tree.nodes['Principled BSDF']; bb.inputs['Emission Color'].default_value = hexc('#ffa94d'); bb.inputs['Emission Strength'].default_value = [.35 if jour else 1.25, 1.25, .4][cam]; bb.inputs['Base Color'].default_value = hexc('#c98a52')
    box((-2.4, .13, 1.62), (8.2, .06, 2.6), warm, 0); box((-2.4, .02, 1.62), (8.2, .04, 2.6), gl, 0)
    for i in range(6): box((-6.5+i*1.64, -.02, 1.62), (.06, .08, 2.6), dk, 0)
    box((2.4, -.33, 5.0), (6.6, .06, 2.3), warm, 0); box((2.4, -.42, 5.0), (6.6, .04, 2.3), gl, 0)
    for i in range(23): box((-.9+i*.16, -.62, 5.0), (.06, .1, 2.9), wo, .004)
    box((5.2, 2.2, 1.75), (4.2, 4.2, 3.05), wo, .01)
    pw = mat('eau', '#18b8c4', .02, Specular_IOR_Level=.9); box((-.5, -7.6, .06), (12, 4, .1), pw, 0); 
    for a, b_, c, d in ((-.5,-9.8,12.8,.4),(-.5,-5.4,12.8,.4),(-6.7,-7.6,.4,4.4),(5.7,-7.6,.4,4.4)): box((a, b_, .1), (c, d, .18), co, .01)
    ye = mat('coussin', '#f2b632', .8); bl = mat('bleu', '#1f5fd6', .8)
    for i, x in enumerate((-4.6, -2.8)): box((x, -3.3, .42), (.75, 1.9, .16), ye if i else bl, .06); box((x, -2.5, .72), (.75, .14, .75), ye if i else bl, .06, (-.5, 0, 0)); box((x, -3.3, .28), (.7, 1.8, .08), dk, .01)
    tr = mat('tronc', '#6b4a34', .9); fe = mat('feuil', '#5f8f3a', .9)
    def tree(x, y, h):
        add(bpy.ops.mesh.primitive_cone_add, tr, True, vertices=16, radius1=.14, radius2=.06, depth=h, location=(x, y, h/2))
        for k in range(260):
            v = Vector((random.gauss(0,1), random.gauss(0,1), random.gauss(0,.8))).normalized()*random.uniform(.5,1)*h*.34; q = leaf(fe, .34, .13, (x+v.x, y+v.y, h+v.z), (random.uniform(0,6),random.uniform(0,6),random.uniform(0,6)), .3, .2); q.modifiers.clear()
    tree(8.6, -2.2, 4.4); tree(-9.4, 1.4, 5.2); tree(11.5, 6, 5)
    for i in range(26): x = random.uniform(-30, 30); y = random.uniform(16, 40); h = random.uniform(4, 8); add(bpy.ops.mesh.primitive_ico_sphere_add, fe, True, subdivisions=3, radius=h*.45, location=(x, y, h*.5), scale=(1.2, 1, .8))
    sky(*[(38, -120, .07, 1, .5) if jour else (2.2, 62, .2, 1.2, 1.2), (3, -70, .2, 1, 1.4), (28, -128, .07, 1, .6)][cam])
    for x in (-5, -2.4, .2): area((x, -1.6, 3.1), (x, -1.6, 0), .3, '#ffc98a', [.01 if jour else 26, 26, 0][cam] or .01)
    if cam == 0: camera((-9.5, -19.5, 2.4), (.2, 0, 2.9), 36)
    elif cam == 1: camera((7.5, -12.2, 1.5), (-1.5, 0, 2.7), 32)
    else: camera((-1.4, -17, 13.5), (.2, -1.6, 1.4), 38)

# ------------------------------------------------------------------ bien-être
def zen():
    cyclo('#e9d9f5', y=3.4); random.seed(3); cs = ['#4b5563','#8b93a5','#e8e2da','#5c6b7a','#c9b9a6']; z = 0
    for i, (r, h) in enumerate([(.95,.3),(.78,.26),(.6,.22),(.44,.18),(.28,.13)]):
        m = glaze('p%d'%i, cs[i], '#ffffff', .55, 26, .7, .03); blob(r, m, h/r, 0, 0, (.02*math.sin(i*2.1)*3, .03*i, z+h), .06, 0, (0, 0, i)); z += h*1.93
    g = mat('f', '#2d8a6b', .4, Coat_Weight=.3)
    for i in range(9): leaf(g, 2.1, .2, (-2.3, 1.1, .0), (random.uniform(-.2,.2), -random.uniform(.7,1.35), i*.7), .5, .3)
    b = lathe(curve([(0,0),(.4,0),(.55,.1),(.8,.36)]), glaze('bo', '#7a5cff', '#4527c9', scale=30), 96, solid=.035); b.location = (2.1, -.5, 0)
    w = mat('eau', '#bfe8f2', .02, Transmission_Weight=.9, IOR=1.33); add(bpy.ops.mesh.primitive_cylinder_add, w, radius=.7, depth=.02, location=(2.1, -.5, .27), vertices=96)
    for i in range(3):
        for k in range(6): leaf(mat('pet', '#ff8fb0', .5, Subsurface_Weight=.3), .2, .09, (2.0+.22*math.cos(i*2.1), -.5+.22*math.sin(i*2.1), .3), (0, -.5, k*1.047+i), -.6, .5)
    area((-3.6, -1.6, 4.4), (0, 0, .7), .5, '#fff0e0', 560); area((4, -3, 2), (0, 0, .6), 3, '#cfd8ff', 60); world('#ffffff', .35); camera((.1, -7.4, 1.9), (.1, 0, .98), 58)

def zen_salle():
    wall = mat('mur', '#7a5cff', .9); obj('m', [(-9,3,0),(9,3,0),(9,3,7),(-9,3,7)], [(0,1,2,3)], wall); fl = wood('sol', '#ecd3ae', '#c9a272', 'X', .6)
    for i in range(16): box((0, 2.9-i*.42, -.02), (18, .415, .04), fl, .004)
    s = mat('s', '#fff6ec', .9); box((0, 1.2, .62), (2.5, .95, .2), s, .08); box((0, 1.2, .42), (2.4, .85, .14), wood('b', '#c98a52', '#8a5427'), .02); box((-.95, 1.2, .78), (.5, .7, .16), mat('co', '#ff8d6b', .9), .07)
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx*1.05, 1.2+sy*.33, .18), (.07, .07, .36), wood('b', '#c98a52', '#8a5427', 'Z'), .01)
    pot('vase', (2.35, 1.9, 0), 0, .62); g = mat('f', '#2d8a6b', .5); random.seed(4)
    for i in range(12): leaf(g, 1.25, .13, (2.35, 1.9, .95), (random.uniform(-.3,.3), -random.uniform(.8,1.45), i*.55), .5, .3)
    add(bpy.ops.mesh.primitive_cylinder_add, mat('or', '#ffd27a', .6), radius=.62, depth=.03, location=(-1.9, 2.97, 2.1), rotation=(math.pi/2,0,0), vertices=96)
    area((-5, -2.5, 4), (.5, 2, .8), .5, '#ffe2c4', 520); area((4, -4, 3), (0, 1, 1), 3, '#ffffff', 60); world('#ffffff', .35); camera((0, -5.2, 1.55), (.05, 1, 1.08), 42)

def dunes_soir(): dunes(); sky(3.5, -70, .2, 1.3, 3); bpy.data.objects.remove(bpy.context.scene.camera); camera((14, 2, 4.2), (-8, 34, 1.4), 50)
def mer_jour(): mer(); sky(34, 140, .07, 1, .5); [setattr(n.inputs[0], 'default_value', hexc('#bfe3ee')) for m in bpy.data.materials for n in m.node_tree.nodes if n.type == 'EMISSION']; bpy.data.objects.remove(bpy.context.scene.camera); camera((26, 6, 5.0), (8, 62, 3.4), 34)
AGX = {'photo-dunes','photo-monts','photo-mer','photo-aurore','photo-soir','photo-large','archi-1','archi-1-jour','archi-2','archi-3'}
SC = {
 'bois-chaise-chene': (lambda: bois_chaise(('#dba765', '#a96f35'), '#2f6b5e'), 900, 1100), 'bois-chaise-frene': (lambda: bois_chaise(('#f0dcb8', '#cfae7c'), '#c9573a'), 900, 1100),
 'archi-1-jour': (lambda: maison(0, True), 1600, 1000),
 'photo-soir': (dunes_soir, 1600, 1000), 'photo-large': (mer_jour, 1600, 1000),
 'ceramique-hero': (shop_hero, 1600, 1000), 'resto-table': (resto_table, 1600, 1000), 'resto-citrons': (resto_citrons, 1200, 900),
 'bois-atelier': (bois_atelier, 1600, 1000), 'bois-chaise': (bois_chaise, 900, 1100), 'bois-detail': (bois_detail, 1200, 900),
 'photo-dunes': (dunes, 1600, 1000), 'photo-monts': (monts, 1600, 1000), 'photo-mer': (mer, 1600, 1000), 'photo-aurore': (aurore, 1600, 1000),
 'archi-1': (lambda: maison(0), 1600, 1000), 'archi-2': (lambda: maison(1), 1200, 900), 'archi-3': (lambda: maison(2), 1200, 900),
 'zen-galets': (zen, 1600, 1000), 'zen-salle': (zen_salle, 1200, 900),
}
for k, c in dict(vase='#d6e4ff', bol='#ffe1d6', pichet='#fff0c2', tasse='#d3f3ef', assiette='#ece7ff', bouteille='#ffe3ec').items(): SC['pot-'+k] = (shop(k, c), 900, 1000)

if __name__ == '__main__':
    out, spp, div = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
    for n in (sys.argv[4:] or SC):
        f, w, h = SC[n]; p = f'{out}/{n}.png'
        if os.path.exists(p): continue
        t = time.time()
        try:
            reset(int(w/div), int(h/div), spp, look='AgX - Punchy' if n in AGX else 'None', view='AgX' if n in AGX else 'Standard', exposure=.55 if n in AGX else -.15); MT.clear(); f(); render(p); print('RENDER', n, round(time.time()-t, 1), flush=True)
        except Exception as e:
            import traceback; print('ECHEC', n, repr(e), traceback.format_exc()[-700:], flush=True)
