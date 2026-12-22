"""Boucle d'ouverture : la gemme pivote, entourée d'éclats. Aller-retour, donc on ne calcule que la moitié."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3d import *
import time
out, W, H, spp, a, b, step = sys.argv[1], *map(int, sys.argv[2:8])
N = 73
s = reset(W, H, spp, exposure=-.1, bounces=8, look='None', view='Standard')
world('#1a3cf0', 1)
g = gem(opal(density=1.15, scale=4.2)); g.scale = (1.06,)*3
# fond : halo bleu et turquoise, visible à travers la pierre
def glow(loc, size, color, power, cam=False):
    m = bpy.data.materials.new('h'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N_ = nt.nodes; L = nt.links
    tc = N_.new('ShaderNodeTexCoord'); gr = N_.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
    mp = N_.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], gr.inputs[0])
    pw = N_.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.35; L.new(gr.outputs['Fac'] if 'Fac' in gr.outputs else gr.outputs[1], pw.inputs[0])
    mu = N_.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = power; L.new(pw.outputs[0], mu.inputs[0])
    em = N_.new('ShaderNodeEmission'); em.inputs[0].default_value = hexc(color); em.inputs[1].default_value = 1.15
    tr = N_.new('ShaderNodeBsdfTransparent'); ad = N_.new('ShaderNodeMixShader'); mu.use_clamp = True; L.new(mu.outputs[0], ad.inputs[0]); L.new(tr.outputs[0], ad.inputs[1]); L.new(em.outputs[0], ad.inputs[2])
    ou = N_.new('ShaderNodeOutputMaterial'); L.new(ad.outputs[0], ou.inputs[0])
    o = obj('halo', [(-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)], [(0,1,2,3)], m); o.location = loc; o.scale = (size,)*3; o.visible_camera = cam
    return o
glow((-2.2, 5, 2.6), 4.6, '#00d5cf', .8); glow((4.4, 4.8, -2.2), 4.6, '#ff5a4a', 1.15); glow((4.4, 4.7, 2.7), 3.2, '#ffc23a', .8); glow((1.15, 6, .1), 3.6, '#19c8f0', .5, True); glow((-4.6, 5.1, -2.8), 4.4, '#0418a0', .0)
# éclats
random.seed(4); sh = []
om = opal('eclats', density=1.4, scale=2.4)
for i in range(20):
    r = random.uniform(.05, .17); vs = [Vector((random.gauss(0,1), random.gauss(0,1), random.gauss(0,1))).normalized()*r*random.uniform(.7,1.4) for _ in range(9)]
    import bmesh
    bm = bmesh.new(); [bm.verts.new(v) for v in vs]; bmesh.ops.convex_hull(bm, input=bm.verts); me = bpy.data.meshes.new('e'); bm.to_mesh(me); bm.free(); me.materials.append(om)
    o = bpy.data.objects.new('e', me); bpy.context.collection.objects.link(o)
    an = random.uniform(0, 6.28); R = random.uniform(1.0, 1.75); o.location = (1.15+math.cos(an)*R, random.uniform(-1.6, 1.8), math.sin(an)*R*.8)
    sh.append((o, o.location.copy(), Vector([random.uniform(-1,1) for _ in range(3)]), [random.uniform(-1.2,1.2) for _ in range(3)]))
area((-2.6, -3.2, 2.6), (1, 0, 0), 2.2, '#5ff2ee', 90, cam=False)
area((4.6, -1.6, .6), (1, 0, 0), 1.6, '#ff6a4a', 110, cam=False)
area((1.6, 2.6, -2.6), (1, 0, 0), 2.4, '#ff9a3d', 120, cam=False)
area((-1.2, 3, 2.6), (1, 0, 0), 2.6, '#3a5cff', 200, cam=False)
area((1.2, -4.4, 3.4), (1, 0, 0), .8, '#ffffff', 70, cam=False)
cam = camera((0, -6.4, .05), (0, 0, 0), 50, fstop=1.1, focus=6.1)
for f in range(a, b, step):
    p = out % f
    if os.path.exists(p): continue
    u = f/(N-1); e = .5-.5*math.cos(math.pi*u); k = e*2-1
    g.location = (1.12, 0, .03*k); g.rotation_euler = (math.radians(5+4*k), math.radians(2*k), math.radians(4+31*k))
    for o, l, d, r in sh: o.location = l+d*.16*k; o.rotation_euler = [x*k*1.5+1 for x in r]
    aim(cam, (.22*k, -6.4, .05), (.03*k, 0, 0))
    t = time.time(); render(p); print('RENDER', f, round(time.time()-t, 1), flush=True)
