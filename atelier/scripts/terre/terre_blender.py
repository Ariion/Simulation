import bpy, math, os
d=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
def img(n,nc=False):
    i=bpy.data.images.load(f'{d}/{n}.png'); 
    if nc: i.colorspace_settings.name='Non-Color'
    return i
def sphere(nom,R):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=64,radius=R); o=bpy.context.object; o.name=nom; bpy.ops.object.shade_smooth(); return o
def mat(nom,o):
    m=bpy.data.materials.new(nom); m.use_nodes=True; o.data.materials.append(m); return m.node_tree,m.node_tree.nodes['Principled BSDF'],m
def tex(t,i):
    n=t.nodes.new('ShaderNodeTexImage'); n.image=i; return n
o=sphere('Terre',1.0); t,B,m=mat('Terre',o)
c=tex(t,img('terre_couleur')); t.links.new(c.outputs['Color'],B.inputs['Base Color'])
e=tex(t,img('terre_eau',True)); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.92; mr.inputs['To Max'].default_value=.32; t.links.new(e.outputs['Color'],mr.inputs['Value']); t.links.new(mr.outputs[0],B.inputs['Roughness'])
nm=t.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value=.8; n=tex(t,img('terre_normales',True)); t.links.new(n.outputs['Color'],nm.inputs['Color']); t.links.new(nm.outputs[0],B.inputs['Normal'])
o=sphere('Nuages',1.008); t,B,m=mat('Nuages',o); B.inputs['Base Color'].default_value=(1,1,1,1); B.inputs['Roughness'].default_value=1
n=tex(t,img('terre_nuages',True)); t.links.new(n.outputs['Color'],B.inputs['Alpha'])
try: m.surface_render_method='BLENDED'
except Exception: pass
o=sphere('Atmosphere',1.025); t,B,m=mat('Atmosphere',o); 
for k in list(t.nodes): 
    if k.type!='OUTPUT_MATERIAL': t.nodes.remove(k)
out=t.nodes['Material Output']; lw=t.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value=.12; em=t.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value=(.15,.42,1,1); em.inputs['Strength'].default_value=1.6
tr=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(lw.outputs['Fresnel'],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(em.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],out.inputs['Surface'])
try: m.surface_render_method='BLENDED'
except Exception: pass
# repère de la région (Normandie)
la,lo=math.radians(49.2),math.radians(-.3)
bpy.ops.mesh.primitive_torus_add(major_radius=.022,minor_radius=.0022); r=bpy.context.object; r.name='Repere'
from mathutils import Vector
v=Vector((math.cos(la)*math.cos(lo),math.cos(la)*math.sin(lo),math.sin(la))); 
# sphère UV de Blender : u=0 côté +X, la longitude 0 tombe en -X
r.location=v*1.012; r.rotation_mode='QUATERNION'; r.rotation_quaternion=v.to_track_quat('Z','Y')
_,B,_m=mat('Repere',r); B.inputs['Emission Color'].default_value=(1,.55,.15,1); B.inputs['Emission Strength'].default_value=4
cam=bpy.data.cameras.new('cam'); cam.lens=60; C=bpy.data.objects.new('cam',cam); bpy.context.scene.collection.objects.link(C); bpy.context.scene.camera=C
dirc=(v+Vector((-.1,.55,-.25))).normalized(); C.location=dirc*4.6; C.rotation_mode='QUATERNION'; C.rotation_quaternion=dirc.to_track_quat('Z','Y')
s=bpy.data.lights.new('soleil','SUN'); s.energy=4; S=bpy.data.objects.new('soleil',s); bpy.context.scene.collection.objects.link(S); S.rotation_mode='QUATERNION'; S.rotation_quaternion=(dirc+Vector((.2,-.75,.35))).normalized().to_track_quat('Z','Y')
w=bpy.data.worlds.new('espace'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs['Color'].default_value=(.0015,.0022,.006,1)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=32; sc.render.resolution_x=sc.render.resolution_y=900; sc.view_settings.view_transform='AgX'
os.makedirs(d+'/export',exist_ok=True)
for i in bpy.data.images: i.pack()
bpy.ops.wm.save_as_mainfile(filepath=d+'/export/terre.blend',compress=True)
bpy.ops.export_scene.gltf(filepath=d+'/export/terre.glb',export_format='GLB',export_image_format='AUTO')
bpy.ops.export_scene.fbx(filepath=d+'/export/terre.fbx',path_mode='COPY',embed_textures=True,object_types={'MESH'})
sc.render.filepath=d+'/export/terre.png'; bpy.ops.render.render(write_still=True)
