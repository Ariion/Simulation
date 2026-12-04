import bpy, math, sys
from mathutils import Vector
from PIL import Image
bpy.ops.wm.open_mainfile(filepath="/home/claude/homo/anim/femme/femme_jeu.blend")
sc=bpy.context.scene; rig=bpy.data.objects["Squelette"]
with bpy.data.libraries.load("/home/claude/bebe/export/nouveaune.blend") as (a,b): b.objects=a.objects
rig.animation_data.action=None
for pb in rig.pose.bones: pb.matrix_basis.identity()
bpy.context.view_layer.update()
for o in b.objects:
    sc.collection.objects.link(o); M=o.matrix_world.copy(); o.parent=rig; o.parent_type="BONE"; o.parent_bone="chest"; bpy.context.view_layer.update(); o.matrix_world=M
act=bpy.data.actions["Bercer"]; rig.animation_data.action=act
if act.slots: rig.animation_data.action_slot=act.slots[0]
sc.render.engine="CYCLES"; sc.cycles.samples=16; sc.cycles.use_denoising=True; sc.view_settings.view_transform="AgX"
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes["Background"]; bg.inputs[0].default_value=(.3,.28,.26,1); bg.inputs[1].default_value=1.4
l=bpy.data.lights.new("s","SUN"); l.energy=3; o=bpy.data.objects.new("s",l); sc.collection.objects.link(o); o.rotation_euler=(math.radians(48),0,math.radians(-30))
cam=bpy.data.cameras.new("c"); c=bpy.data.objects.new("c",cam); sc.collection.objects.link(c); sc.camera=c; cam.lens=70
sc.render.resolution_x=480; sc.render.resolution_y=560; ims=[]
for az,d,H in ((0,2.0,1.17),(50,2.0,1.17),(-70,2.0,1.17),(18,.95,1.18),(160,2.0,1.17)):
    sc.frame_set(1); t=Vector((0,0,H)); an=math.radians(az); c.location=t+Vector((math.sin(an)*d,-math.cos(an)*d,.25)); c.rotation_euler=(t-c.location).to_track_quat("-Z","Y").to_euler()
    sc.render.filepath="/tmp/vb.png"; bpy.ops.render.render(write_still=True); ims.append(Image.open("/tmp/vb.png").copy())
s=Image.new("RGB",(480*len(ims),560))
for i,m in enumerate(ims): s.paste(m,(480*i,0))
s.save("/home/claude/bebe/vue.png")
