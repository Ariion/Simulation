"""planche de contrôle : six individus et leurs visages. python3 planche_ind.py homme"""
import bpy, math, sys, random
from mathutils import Vector
from PIL import Image
who = sys.argv[1]; bpy.ops.wm.open_mainfile(filepath=f"/home/claude/homo/anim/{who}/{who}_jeu.blend")
sc = bpy.context.scene; rig = bpy.data.objects["Squelette"]
for t in rig.animation_data.nla_tracks: t.mute = True
a = bpy.data.actions["Attente"]; rig.animation_data.action = a; rig.animation_data.action_slot = a.slots[0]
sc.render.engine = "CYCLES"; sc.cycles.samples = 14; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "AgX"
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.25, .22, .2, 1); bg.inputs[1].default_value = 1.4
l = bpy.data.lights.new("s", "SUN"); l.energy = 3; o = bpy.data.objects.new("s", l); sc.collection.objects.link(o); o.rotation_euler = (math.radians(45), 0, math.radians(-35))
cam = bpy.data.cameras.new("c"); c = bpy.data.objects.new("c", cam); sc.collection.objects.link(c); sc.camera = c; cam.lens = 85
keys = [o for o in bpy.data.objects if o.type == "MESH" and o.data.shape_keys]
if "Cape" in bpy.data.objects: bpy.data.objects["Cape"].hide_render = True
H = rig.data.bones["head"].head_local.z
def vue(t, d, az, res):
    an = math.radians(az); c.location = Vector(t) + Vector((math.sin(an) * d, -math.cos(an) * d, .03)); c.rotation_euler = (Vector(t) - c.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = "/tmp/pi.png"; bpy.ops.render.render(write_still=True); return Image.open("/tmp/pi.png").copy()
N = ["Corpulence", "Muscle", "Ventre", "Carrure", "Hanches", "Machoire", "Menton", "Arcade", "Nez", "Pommettes", "VisageLong", "Levres", "Cheveux", "Volume", "Barbe"]
cas = [{}, {n: -.6 if n in ("Corpulence", "Muscle", "Carrure", "Machoire", "Nez", "Cheveux", "Volume") else 0 for n in N}, {"Corpulence": 1.0, "Ventre": .9, "Hanches": .6, "Machoire": .5, "Cheveux": -.8},
       {"Muscle": 1.2, "Carrure": .9, "Arcade": 1, "Machoire": 1, "Menton": .7}, {"VisageLong": 1, "Nez": 1.1, "Pommettes": -.6, "Cheveux": 1.1, "Barbe": 1, "Corpulence": -.4}, {"VisageLong": -.8, "Pommettes": 1.1, "Levres": 1, "Nez": -.5, "Volume": 1.1, "Barbe": -.8, "Corpulence": .35}]
corps, tetes = [], []
for g in cas:
    for o in keys:
        for k in o.data.shape_keys.key_blocks[1:]: k.value = g.get(k.name, 0)
    K = H / 1.52; corps.append(vue((0, 0, .53 * H), 4.4 * K, 12, (300, 520))); tetes.append(vue((0, -.03, H + .035), .95 * (.9 if who == "enfant" else 1), 22, (300, 300)))
s = Image.new("RGB", (1800, 820))
for i in range(6): s.paste(corps[i], (300 * i, 0)); s.paste(tetes[i], (300 * i, 520))
s.save(f"/home/claude/homo/individus_{who}.png"); print("ok")
