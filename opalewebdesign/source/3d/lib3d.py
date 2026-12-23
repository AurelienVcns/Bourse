"""Outils communs aux scènes Blender du site (pip install bpy)."""
import bpy, math, random, os, sys
from mathutils import Vector, Matrix

def reset(w, h, samples=48, exposure=0.0, look='AgX - Medium High Contrast', view='AgX', bounces=10):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = bounces; c.transmission_bounces = bounces; c.glossy_bounces = 5; c.diffuse_bounces = 3; c.transparent_max_bounces = 8
    c.sample_clamp_indirect = 6; c.caustics_reflective = False; c.caustics_refractive = False; c.blur_glossy = 0.6
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
    s.render.use_persistent_data = True
    s.view_settings.view_transform = view
    try: s.view_settings.look = look
    except Exception: pass
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'
    w_ = bpy.data.worlds.new('w'); s.world = w_; w_.use_nodes = True
    return s

def hexc(h, a=1.0):
    h = h.lstrip('#'); v = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (a,)

def world(color, strength=1.0):
    n = bpy.context.scene.world.node_tree.nodes.get('Background')
    if n is None:
        nt = bpy.context.scene.world.node_tree; n = nt.nodes.new('ShaderNodeBackground'); o = nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(n.outputs[0], o.inputs[0])
    n.inputs[0].default_value = hexc(color); n.inputs[1].default_value = strength

def mat(name, color='#ffffff', rough=.5, metal=0., **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexc(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m

def add(mesh_op, m=None, smooth=False, name=None, **kw):
    mesh_op(**kw); o = bpy.context.object
    if m: o.data.materials.append(m)
    if smooth: bpy.ops.object.shade_smooth()
    if name: o.name = name
    return o

def area(loc, target, size, color, power, sizey=None, spread=None, cam=True):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = hexc(color)[:3]; l.size = size
    if sizey: l.shape = 'RECTANGLE'; l.size_y = sizey
    if spread: l.spread = spread
    o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = cam
    return o

def camera(loc, target, lens=50, fstop=None, focus=None):
    c = bpy.data.cameras.new('c'); c.lens = lens
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); bpy.context.scene.camera = o
    aim(o, loc, target)
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus or (Vector(target) - Vector(loc)).length
    return o

def aim(o, loc, target):
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def obj(name, verts, faces, m=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    return o

# ---------- La gemme : les facettes exactes du logo ----------
U = 547
PT = dict(a=(0,547,.07), b=(176,547,.07), c=(383,337,.07), d=(383,0,.07), i0=(0,347,.19), i1=(148,243,.19),
          m0=(126,449,.27), m1=(240,405,.22), m2=(280,297,.27), m3=(327,180,.2), m4=(253,0,.29))
def _p(k, sx, sy, sz): x, y, z = PT[k]; return (x/U*sx, -z*sz, y/U*sy)   # face vers -Y (caméra), hauteur en Z

def facets():
    F = []
    for sz in (1, -1):
        for sy in (1, -1):
            F.append([_p('a',1,sy,sz), _p('m0',1,sy,sz), _p('i0',1,sy,sz), _p('m0',-1,sy,sz)])
            for sx in (1, -1):
                for f in ('a b m0','m0 i1 i0','b m1 m0','m0 m1 m2 i1','b c m1','m1 c m2','m2 c m3','i1 m2 m3 m4','c d m3'):
                    F.append([_p(k, sx, sy, sz) for k in f.split()])
        for sx in (1, -1):
            F.append([_p('d',sx,1,sz), _p('m3',sx,1,sz), _p('m4',sx,1,sz), _p('m3',sx,-1,sz)])
            F.append([_p('i1',sx,1,sz), _p('m4',sx,1,sz), _p('i1',sx,-1,sz)])
    def wall(a, b, s1, s2): F.append([_p(a,*s1,1), _p(b,*s2,1), _p(b,*s2,-1), _p(a,*s1,-1)])
    for sx in (1, -1):
        for sy in (1, -1):
            for a, b in (('a','b'),('b','c'),('c','d'),('i0','i1')): wall(a, b, (sx,sy), (sx,sy))
        wall('i1','i1',(sx,1),(sx,-1))
    return F

def gem(m, name='gem', bevel=.006):
    import bmesh
    vs, idx, faces = [], {}, []
    for f in facets():
        q = []
        for p in f:
            k = tuple(round(x, 5) for x in p)
            if k not in idx: idx[k] = len(vs); vs.append(p)
            if idx[k] not in q: q.append(idx[k])
        if len(q) == 4: faces += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if False else [q]
        elif len(q) > 2: faces.append(q)
    o = obj(name, vs, faces, m)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .05
    return o

def opal(name='opale', density=1.0, scale=5.0, attr=None, cols=None):
    """Verre taillé + feu interne : des éclats dont la couleur dépend de l'angle, comme une opale noble."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .015; b.inputs['IOR'].default_value = 1.62
    b.inputs['Transmission Weight'].default_value = 1; b.inputs['Base Color'].default_value = (.86, .95, 1, 1)
    b.inputs['Thin Film Thickness'].default_value = 420; b.inputs['Thin Film IOR'].default_value = 1.9
    b.inputs['Coat Weight'].default_value = .4; b.inputs['Coat Roughness'].default_value = .01
    # feu
    co = N.new('ShaderNodeTexCoord'); vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = scale; 
    if attr:  # coordonnées d'origine, pour qu'une facette détachée garde ses couleurs
        at = N.new('ShaderNodeAttribute'); at.attribute_name = attr; L.new(at.outputs['Vector'], vo.inputs['Vector'])
    else: L.new(co.outputs['Object'], vo.inputs['Vector'])
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5
    sep = N.new('ShaderNodeSeparateColor'); L.new(vo.outputs['Color'], sep.inputs[0])
    geo = N.new('ShaderNodeNewGeometry'); dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
    L.new(geo.outputs['Incoming'], dot.inputs[0]); L.new(vo.outputs['Color'], dot.inputs[1])
    a1 = N.new('ShaderNodeMath'); a1.operation = 'MULTIPLY_ADD'; L.new(dot.outputs['Value'], a1.inputs[0]); a1.inputs[1].default_value = 1.6; L.new(sep.outputs[0], a1.inputs[2])
    fr = N.new('ShaderNodeMath'); fr.operation = 'FRACT'; L.new(a1.outputs[0], fr.inputs[0])
    ramp = N.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    cols = cols or ['#0fd9d2', '#1f6bff', '#6a4bff', '#ff4f8b', '#ff7a3d', '#ffd23d', '#26e39a', '#0fd9d2']
    e[0].position = 0; e[0].color = hexc(cols[0]); e[1].position = 1; e[1].color = hexc(cols[-1])
    for i in range(1, len(cols)-1): q = e.new(i/(len(cols)-1)); q.color = hexc(cols[i])
    L.new(fr.outputs[0], ramp.inputs[0])
    em = N.new('ShaderNodeEmission'); L.new(ramp.outputs[0], em.inputs[0]); em.inputs[1].default_value = .9
    mix = N.new('ShaderNodeMixShader'); amt = N.new('ShaderNodeMath'); amt.operation = 'MULTIPLY'; L.new(sep.outputs[1], amt.inputs[0]); amt.inputs[1].default_value = .42 * density
    L.new(amt.outputs[0], mix.inputs[0]); L.new(b.outputs[0], mix.inputs[1]); L.new(em.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], N['Material Output'].inputs['Surface'])
    return m

def render(path, frame=None):
    s = bpy.context.scene
    if frame is not None: s.frame_set(frame)
    s.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)
