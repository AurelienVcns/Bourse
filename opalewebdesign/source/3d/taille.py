"""Film piloté par le défilement : roche brute → tracé → facettes → opale finie (97 images)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3d import *
import time, bmesh
from mathutils import noise, Euler
out, W, H, spp = sys.argv[1], *map(int, sys.argv[2:5]); frames = eval(sys.argv[5])
s = reset(W, H, spp, exposure=-.1, bounces=7, look='None', view='Standard'); world('#12cfc8', 1)
X = 1.12
def ez(t): t = min(1, max(0, t)); return t*t*(3-2*t)
def out_(t): t = min(1, max(0, t)); return 1-(1-t)**3
root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root); root.location = (X, 0, 0)

# --- roche : une sphère bosselée découpée en éclats
rk = mat('roche', '#6d7796', .92); N, L = rk.node_tree.nodes, rk.node_tree.links; b = N['Principled BSDF']
tc = N.new('ShaderNodeTexCoord'); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 5; no.inputs['Detail'].default_value = 9; no.inputs['Roughness'].default_value = .68; L.new(tc.outputs['Object'], no.inputs['Vector'])
rp = N.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = .32; e[0].color = hexc('#2b3358'); e[1].position = .72; e[1].color = hexc('#a9b2cc'); L.new(no.outputs[0], rp.inputs[0]); L.new(rp.outputs[0], b.inputs['Base Color'])
bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .9; bu.inputs['Distance'].default_value = .05; L.new(no.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
cut = opal('coupe', density=2.2, scale=3.4); cut.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = 0; cut.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .18
random.seed(12); base = bmesh.new(); bmesh.ops.create_icosphere(base, subdivisions=5, radius=1)
for v in base.verts:
    d = v.co.normalized(); r = 1+noise.noise(d*1.3+Vector((3, 1, 7)))*.28+noise.noise(d*3.2)*.12+noise.noise(d*8)*.035
    q = d*r; m_ = max(abs(q.x)/.92, abs(q.y)/.62, abs(q.z)/1.12); v.co = Vector((q.x*.98, q.y*.66, q.z*1.2))*(1-.12*max(0, m_-1))
seeds = [Vector((random.uniform(-.8,.8), random.uniform(-.5,.5), random.uniform(-1.05,1.05))) for _ in range(26)]; pieces = []
for i, p in enumerate(seeds):
    bm = base.copy()
    for j, q in enumerate(seeds):
        if i == j or not bm.verts: continue
        n = (q-p); mid = (p+q)/2; r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=mid, plane_no=n, clear_outer=True)
        ed = [g for g in r['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]
        if ed:
            f = bmesh.ops.contextual_create(bm, geom=ed)
            for ff in f['faces']: ff.material_index = 1
    if len(bm.verts) < 4: bm.free(); continue
    c = sum((v.co for v in bm.verts), Vector())/len(bm.verts)
    for v in bm.verts: v.co -= c
    me = bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); me.materials.append(rk); me.materials.append(cut)
    o = bpy.data.objects.new('r', me); bpy.context.collection.objects.link(o); o.parent = root
    pieces.append((o, c, random.random(), Vector([random.uniform(-3, 3) for _ in range(3)])))
# --- tracé
wm = mat('trait', '#ffffff', .3); wm.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1); wm.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .9
wire = gem(wm, 'trace', 0); w = wire.modifiers.new('w', 'WIREFRAME'); w.thickness = .016; w.use_even_offset = False; wire.parent = root
# --- facettes séparées
op = opal('opale', density=1.15, scale=4.2); opf = opal('facette', density=1.15, scale=4.2, attr='orig'); plates = []
for f in facets():
    q = []; [q.append(Vector(p)) for p in f if Vector(p) not in q]
    if len(q) < 3: continue
    c = sum(q, Vector())/len(q); n = (q[1]-q[0]).cross(q[2]-q[0]).normalized()
    ref = Vector((c.x, 0, c.z))*.6+Vector((0, c.y*3, 0)); n = n if n.dot(ref) >= 0 else -n; k = len(q)
    vs = [(p-c)*.985 for p in q]+[(p-c)*.93-n*.035 for p in q]; fs = [tuple(range(k)), tuple(range(2*k-1, k-1, -1))]+[(a, (a+1)%k, (a+1)%k+k, a+k) for a in range(k)]
    o = obj('f', vs, fs, opf); at = o.data.attributes.new('orig', 'FLOAT_VECTOR', 'POINT'); [setattr(at.data[k_], 'vector', Vector(v_)+c) for k_, v_ in enumerate(vs)]; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.parent = root
    plates.append((o, c, n, random.random(), Vector([random.uniform(-2.4, 2.4) for _ in range(3)])))
full = gem(op, 'pleine'); full.parent = root
for loc, sz, col, pw in (((-2.6,-3.2,2.6),2.2,'#ffffff',110), ((4.6,-1.6,.6),1.6,'#ff6a4a',120), ((1.6,2.6,-2.6),2.4,'#ffc03d',120), ((-1.2,3,2.6),2.6,'#2f4dff',220), ((1.2,-4.4,3.4),.8,'#ffffff',90)): area(loc, (1,0,0), sz, col, pw, cam=False)
cam = camera((0, -6.4, .05), (0, 0, 0), 50)
for f in frames:
    p = out % f
    if os.path.exists(p): continue
    u = f/192
    root.rotation_euler = (math.radians(6), 0, math.radians(-34+u*62+ (ez((u-.76)/.24))*0)); root.scale = (.84+.16*ez((u-.2)/.2)+.07*ez((u-.78)/.22),)*3
    br = (u-.2)/.3
    for o, c, sd, r in pieces:
        t = out_(br*1.35-sd*.35); t = max(0, t)*(br > 0); pre = ez(u/.2)*.02
        o.location = c*(1+pre+t*3.4)+Vector((0, -t*1.6*sd, -t*t*.8)); o.rotation_euler = r*t; o.scale = (max(.001, 1-ez((t-.45)/.55)),)*3; o.hide_render = br > 1.3
    wire.hide_render = u < .2 or u > .74; w.thickness = .016*(1-ez((u-.66)/.08))+.0005
    a = (u-.44)/.32
    for o, c, n, sd, r in plates:
        t = out_((a-sd*.45)/.55); o.hide_render = a-sd*.45 <= 0 or u >= .8
        o.location = c+(c*1.5+n*1.2+Vector((0, -.8, 0)))*(1-t); o.rotation_euler = r*(1-t); o.scale = (max(.001, ez((a-sd*.45)/.16)),)*3
    full.hide_render = u < .8
    t = time.time(); render(p); print('RENDER', f, round(time.time()-t, 1), flush=True)
