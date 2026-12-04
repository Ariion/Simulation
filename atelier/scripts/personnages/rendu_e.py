import bpy, math, sys
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np
args = sys.argv[1:]
samples = int(args[0]) if args else 32; scale = float(args[1]) if len(args) > 1 else 0.5
views = args[2].split(",") if len(args) > 2 else ["face", "profil", "trois", "portrait"]
bpy.ops.wm.open_mainfile(filepath="/home/claude/homo/export_e/enfant_heidelbergensis.blend")
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.view_settings.view_transform = "AgX"
try: sc.view_settings.look = "AgX - Medium High Contrast"
except Exception: pass
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.55, .58, .65, 1); bg.inputs[1].default_value = .45
def area(loc, e, col, size):
    l = bpy.data.lights.new("a", "AREA"); l.energy = e; l.color = col; l.size = size
    o = bpy.data.objects.new("a", l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, .75)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
area((-1.6, -1.8, 2.5), 75, (1, .9, .78), .9)
area((2.0, -1.0, 1.3), 16, (.8, .87, 1), 1.6)
area((1.1, 1.5, 2.3), 90, (1, .72, .48), .6)
area((-1.6, 1.0, 1.2), 30, (.55, .68, 1), .8)
cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
def shot(name, az, target, dist, lens, rx, ry):
    cam.lens = lens
    a = math.radians(az); t = Vector(target)
    co.location = t + Vector((math.sin(a)*dist, -math.cos(a)*dist, dist*.03))
    co.rotation_euler = (t - co.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x = int(rx*scale); sc.render.resolution_y = int(ry*scale)
    cam.dof.use_dof = name.startswith("portrait"); cam.dof.focus_distance = dist - .09; cam.dof.aperture_fstop = 5.6
    sc.render.filepath = f"/home/claude/homo/e_{name}.png"
    bpy.ops.render.render(write_still=True)
    im = Image.open(sc.render.filepath).convert("RGBA"); W, H = im.size
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.clip(np.hypot((xx-W*.5)/W, (yy-H*.38)/H)*1.5, 0, 1)[..., None]
    bgc = np.array([64, 55, 47])*(1-d) + np.array([17, 15, 14])*d
    base = Image.fromarray(bgc.astype(np.uint8)).convert("RGBA"); base.alpha_composite(im)
    base.convert("RGB").save(sc.render.filepath)
V = {"face": (0, (0, 0, .52), 2.25, 70, 1000, 1600), "profil": (-90, (0, 0, .52), 2.25, 70, 1000, 1600),
     "trois": (-35, (0, 0, .52), 2.25, 70, 1000, 1600), "dos": (180, (0, 0, .52), 2.25, 70, 1000, 1600),
     "portrait": (-32, (0, -.02, .90), .82, 90, 1400, 1600), "portraitf": (0, (0, -.02, .905), .82, 90, 1400, 1600),
     "portraitp": (-88, (0, -.02, .905), .82, 90, 1400, 1600)}
for n in views: shot(n, *V[n])
