"""Objets des pages Référencement et Maintenance : le podium et la cloche."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3d import *
import time
out, spp = sys.argv[1], int(sys.argv[2])
def bloc(loc, size, m, bev=.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; o.data.materials.append(m); return o
def lampes(k=1): area((-3.4,-3.6,4.4),(0,0,1),2.6,'#ffffff',330*k,cam=False); area((4.6,-2,2.2),(0,0,1),2,'#ff8a5c',150*k,cam=False); area((-1,3.4,3.4),(0,0,1),3,'#5b7bff',220*k,cam=False)
for nom in sys.argv[3:]:
    p = f'{out}/{nom}.png'
    if os.path.exists(p): continue
    t = time.time(); s = reset(1200, 900, spp, exposure=0, look='None', view='Standard', bounces=8); random.seed(3)
    if nom == 'gemme-podium':
        world('#c3b1ff', .55); sol = mat('sol', '#b7a1ff', .8); bloc((0,0,-.25),(30,30,.5),sol,0); bloc((0,6,3),(30,.4,14),sol,0)
        bloc((0,0,.75),(1.5,1.3,1.5),mat('a','#1a3cf0',.35)); bloc((-1.6,0,.45),(1.5,1.3,.9),mat('b','#12cfc8',.35)); bloc((1.6,0,.3),(1.5,1.3,.6),mat('c','#ff6a4a',.35))
        g = gem(opal('o', density=1.2, scale=4.2), 'g'); g.scale = (.62,)*3; g.location = (0,0,2.24); g.rotation_euler = (math.radians(6),0,math.radians(20))
        for x, z, c in ((-1.6,.9,'#ffc93d'),(1.6,.6,'#ffb3c8')):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.32, segments=64, ring_count=32, location=(x,0,z+.32)); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(mat('s'+c, c, .3))
        lampes(); camera((1.2,-8.6,2.6),(0,0,1.45),58)
    else:
        world('#16225e', .6); sol = mat('sol', '#131d55', .55); bloc((0,0,-.25),(30,30,.5),sol,0); bloc((0,6,3),(30,.4,14),sol,0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=1.35, depth=.3, location=(0,0,.15)); so = bpy.context.object; b = so.modifiers.new('b','BEVEL'); b.width=.04; b.segments=3; so.data.materials.append(mat('socle','#ffb3c8',.4))
        g = gem(opal('o', density=1.2, scale=4.2), 'g'); g.scale = (.78,)*3; g.location = (0,0,1.36); g.rotation_euler = (math.radians(5),0,math.radians(-22))
        ve = mat('verre', '#ffffff', 0); q = ve.node_tree.nodes['Principled BSDF']; q.inputs['Transmission Weight'].default_value = 1; q.inputs['IOR'].default_value = 1.04; q.inputs['Coat Weight'].default_value = 1; q.inputs['Coat Roughness'].default_value = 0
        import bmesh; me = bpy.data.meshes.new('cl'); bm = bmesh.new(); prof = [(1.16,.3),(1.16,1.9)]+[(1.16*math.cos(a*math.pi/40),1.9+1.16*math.sin(a*math.pi/40)) for a in range(1,20)]+[(.001,3.06)]
        vs = [bm.verts.new((x,0,z)) for x, z in prof]; ed = [bm.edges.new((a,b)) for a, b in zip(vs, vs[1:])]; bmesh.ops.spin(bm, geom=vs+ed, cent=(0,0,0), axis=(0,0,1), angle=math.tau, steps=96); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        cl = bpy.data.objects.new('cl', me); bpy.context.collection.objects.link(cl); [setattr(f,'use_smooth',True) for f in me.polygons]; so2 = cl.modifiers.new('s','SOLIDIFY'); so2.thickness=.02; so2.use_quality_normals=True; cl.data.materials.append(ve)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.15, segments=48, ring_count=24, location=(0,0,3.2)); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(mat('bouton','#ffc93d',.3))
        lampes(1.1); area((0,-3,5),(0,0,1.4),1,'#ffffff',160,cam=False); camera((1.4,-9,2.7),(0,0,1.62),58)
    render(p); print('RENDER', nom, round(time.time()-t,1), flush=True)
