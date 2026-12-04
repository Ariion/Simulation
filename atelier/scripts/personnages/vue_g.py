import bpy, math, sys
from mathutils import Vector
from PIL import Image
who, kind, action, frames, az = sys.argv[1], sys.argv[2], sys.argv[3], [int(x) for x in sys.argv[4].split(",")], float(sys.argv[5])
bpy.ops.wm.open_mainfile(filepath=f"/home/claude/homo/anim/{who}/{who}_{kind}.blend")
sc=bpy.context.scene; vals=[float(x) for x in sys.argv[6].split(',')]; rig=bpy.data.objects["Squelette"]
a=bpy.data.actions[action]; rig.animation_data.action=a
if a.slots: rig.animation_data.action_slot=a.slots[0]
sc.render.engine="CYCLES"; sc.cycles.samples=12; sc.cycles.use_denoising=True; sc.view_settings.view_transform="AgX"
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes["Background"]; bg.inputs[0].default_value=(.25,.22,.2,1); bg.inputs[1].default_value=1.4
l=bpy.data.lights.new("s","SUN"); l.energy=3; o=bpy.data.objects.new("s",l); sc.collection.objects.link(o); o.rotation_euler=(math.radians(45),0,math.radians(-35))
bpy.ops.mesh.primitive_plane_add(size=20)
cam=bpy.data.cameras.new("c"); c=bpy.data.objects.new("c",cam); sc.collection.objects.link(c); sc.camera=c; cam.lens=70
H=.52 if who=="enfant" else .83; d=2.3 if who=="enfant" else 3.9
low=action in ("Manger","Dormir","Cueillette","Boire","Besoin","Decouper","Percuter","Racler","Attraper","Tailler")
if low: H*=.55
t=Vector((0,0,H)); an=math.radians(az); c.location=t+Vector((math.sin(an)*d,-math.cos(an)*d,.1)); c.rotation_euler=(t-c.location).to_track_quat("-Z","Y").to_euler()
sc.render.resolution_x=360; sc.render.resolution_y=420
ims=[]
for i,f in enumerate(frames):
    for ob in bpy.data.objects:
        if ob.type=="MESH" and ob.data.shape_keys and "Grossesse" in ob.data.shape_keys.key_blocks: ob.data.shape_keys.key_blocks["Grossesse"].value=vals[i]
    sc.frame_set(f); sc.render.filepath="/tmp/v.png"; bpy.ops.render.render(write_still=True); ims.append(Image.open("/tmp/v.png").copy())
s=Image.new("RGB",(360*len(ims),420))
for i,m in enumerate(ims): s.paste(m,(360*i,0))
s.save(f"/home/claude/homo/v_{who}_{kind}_{action}.png")
