"""Ce qui vit autour d'eux et ce qu'ils manient : poissons, corbeau, épieu, bois mort, bloc de silex.
Formats : .blend (modifiable), .glb, .fbx, planche .png.  python3 vie_modeles.py"""
import bpy, bmesh, math, random
from mathutils import Vector, noise, Matrix
OUT = "/home/claude/animaux/export"; random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def lin(h): return Vector([(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))])
mat = bpy.data.materials.new("Vivant"); mat.use_nodes = True; mat.use_backface_culling = False
bs = mat.node_tree.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value = .62
vn = mat.node_tree.nodes.new("ShaderNodeVertexColor"); vn.layer_name = "Couleur"; mat.node_tree.links.new(vn.outputs[0], bs.inputs["Base Color"])
class Tas:
    def __init__(s): s.V, s.F, s.C = [], [], []
    def anneaux(s, sections, n, col):
        """sections : (centre, demi-axe 1, demi-axe 2) ; col(point, i, angle)"""
        base = len(s.V)
        for i, (c, a, b) in enumerate(sections):
            for k in range(n):
                t = k / n * 2 * math.pi; p = c + a * math.cos(t) + b * math.sin(t); s.V.append(p); s.C.append(col(p, i, t))
        for i in range(len(sections) - 1):
            for k in range(n):
                x = base + i * n + k; y = base + i * n + (k + 1) % n; s.F.append((x, y, y + n, x + n))
        s.F.append(tuple(base + k for k in range(n))[::-1]); s.F.append(tuple(base + (len(sections) - 1) * n + k for k in range(n)))
    def voile(s, pts, col, ep=.0015):
        base = len(s.V)
        for p in pts: s.V.append(Vector(p)); s.C.append(col(Vector(p)))
        s.F.append(tuple(range(base, base + len(pts))))
    def objet(s, nom, parent=None, lisse=True):
        me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in s.V], [], s.F); me.update()
        ca = me.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(s.C): ca.data[i].color = (*c, 1)
        me.color_attributes.active_color = me.color_attributes["Couleur"]
        for p in me.polygons: p.use_smooth = lisse
        me.materials.append(mat); o = bpy.data.objects.new(nom, me); sc.collection.objects.link(o)
        if parent: o.parent = parent
        return o
V = lambda *a: Vector(a)
def vide(nom):
    o = bpy.data.objects.new(nom, None); sc.collection.objects.link(o); return o

# ---------- le poisson : un barbeau (la tête vers -Y) ----------
t = Tas(); L = .44
prof = [(0, .004, .006), (.03, .018, .024), (.09, .030, .044), (.18, .038, .060), (.30, .038, .062), (.45, .031, .050), (.62, .020, .032), (.76, .010, .017), (.82, .007, .014), (.86, .006, .015)]
dos, flanc, ventre = lin("3F4326"), lin("A8873F"), lin("E2D8B4")
def peau(p, i, a):
    h = math.sin(a); c = dos.lerp(flanc, max(0, min(1, (.75 - h) * 1.6))) if h > -.2 else flanc.lerp(ventre, min(1, (-.2 - h) * 1.8))
    ec = noise.noise(Vector((p.y * 190, p.z * 190, p.x * 40))); c = c * (1 + .28 * ec)
    if i < 3 and abs(h - .45) < .28 and abs(math.cos(a)) > .5 and i == 2: c = lin("15100A")
    return c
secs = []
for u, w, h in prof: secs.append((V(0, (u - .45) * L, 0), V(w, 0, 0), V(0, 0, h)))
dense = []
for a, b in zip(secs, secs[1:]):
    for k in (0, 1 / 3, 2 / 3): dense.append(tuple(x.lerp(y, k) for x, y in zip(a, b)))
dense.append(secs[-1]); t.anneaux(dense, 18, lambda p, i, a: peau(p, i // 3, a))
nag = lambda p: lin("8A6A30") * (1 + .45 * noise.noise(p * 260))
y = lambda u: (u - .45) * L
t.voile([(0, y(.84), .012), (0, y(1.04), .070), (0, y(.97), .004), (0, y(1.04), -.066), (0, y(.84), -.012)], nag)
t.voile([(0, y(.30), .060), (0, y(.38), .108), (0, y(.52), .070), (0, y(.56), .040)], nag)
t.voile([(0, y(.60), -.032), (0, y(.70), -.066), (0, y(.75), -.019)], nag)
for s in (1, -1):
    t.voile([(s * .028, y(.22), -.034), (s * .075, y(.34), -.060), (s * .032, y(.31), -.040)], nag)
    c = Tas()
for s in (1, -1):
    t.anneaux([(V(s * .0235, y(.075), .016) + V(s * k * .004, 0, 0), V(0, .008 * r, 0), V(0, 0, .008 * r)) for k, r in ((0, 1), (1, .75), (1.5, .1))], 10, lambda p, i, a: lin("C9A64E") if i == 0 else lin("0A0806"))
poisson = t.objet("Poisson")

# ---------- le corbeau (tête vers -Y), ailes articulées ----------
noir = lambda p, *a: lin("17171C") * (1 + .8 * max(0, noise.noise(p * 90)))
corbeau = vide("Corbeau"); t = Tas()
t.anneaux([(V(0, y_, z_), V(r, 0, 0), V(0, 0, r * 1.05)) for y_, z_, r in ((-.165, .060, .008), (-.14, .068, .030), (-.11, .062, .036), (-.075, .036, .040), (-.02, .012, .062), (.05, .000, .056), (.12, -.002, .030), (.16, 0, .014))], 12, noir)
t.anneaux([(V(0, y_, z_), V(r, 0, 0), V(0, 0, r * 1.25)) for y_, z_, r in ((-.158, .062, .013), (-.19, .057, .008), (-.218, .048, .001))], 8, lambda p, *a: lin("2B2A2E"))
t.voile([(-.018, .14, .004), (.018, .14, .004), (.062, .285, -.004), (0, .300, -.004), (-.062, .285, -.004)], noir)
for s in (1, -1):
    t.anneaux([(V(s * .024, .015 + k * .004, -.045 - k * .03), V(.004, 0, 0), V(0, .004, 0)) for k in range(4)], 6, lambda p, *a: lin("1D1B1B"))
    for dx in (-.016, 0, .016): t.voile([(s * .024, .025, -.136), (s * .024 + dx, -.015, -.142), (s * .024 + .004, .025, -.140)], lambda p: lin("1D1B1B"))
    t.anneaux([(V(s * (.026 + k * .004), -.125, .076), V(0, .006 * r, 0), V(0, 0, .006 * r)) for k, r in ((0, 1), (1, .2))], 8, lambda p, i, a: lin("8A7A5A") if i == 0 else lin("000000"))
t.objet("Corps_corbeau", corbeau)
for s, n in ((1, "G"), (-1, "D")):
    a = Tas()
    a.voile([(0, -.055, 0), (s * .13, -.075, .006), (s * .25, -.045, .004), (s * .20, .030, 0), (s * .12, .070, -.003), (0, .070, -.004)], noir)
    for k in range(6):                                      # les rémiges, doigts écartés au bout
        u = k / 5; bx, by = .22 - .03 * u, -.052 + .085 * u
        a.voile([(s * bx, by, .003), (s * (.40 - .07 * u), by - .012 + .075 * u, .002), (s * (.385 - .075 * u), by + .010 + .08 * u, .002), (s * (bx - .015), by + .020, .002)], noir)
    for k in range(7):
        x = .02 + k * .027
        a.voile([(s * x, .055, -.003), (s * (x + .006), .128 - k * .004, -.006), (s * (x + .027), .062, -.003)], noir)
    o = a.objet("Aile_" + n, corbeau); o.location = (s * .035, -.015, .035)

# ---------- l'épieu de jet : if ou épicéa, pointe durcie (pointe vers -Y, origine à la prise) ----------
t = Tas(); LL = 1.95
bois = lambda p, *a: (lin("5A3E24") if p.y > -.45 * LL else lin("2E1E12")) * (1 + .35 * math.sin(p.y * 41 + p.x * 700) ** 2 - .15)
t.anneaux([(V(noise.noise(Vector((u * 5, 0, 0))) * .006, -u * LL, noise.noise(Vector((0, u * 5, 3))) * .006), V(r, 0, 0), V(0, 0, r)) for u, r in ((-.45, .004), (-.43, .012), (-.3, .0145), (-.2, .0155), (-.05, .0162), (.1, .017), (.22, .0175), (.30, .018), (.38, .016), (.45, .012), (.51, .006), (.55, .0006))], 10, bois)
t.objet("Epieu")

# ---------- une branche morte (de quoi nourrir le feu) ----------
t = Tas()
def bran(p0, d, long, r, n=7):
    pts = [p0]
    for i in range(1, n): d = (d + Vector((random.uniform(-.28, .28), random.uniform(-.1, .1), random.uniform(-.16, .18)))).normalized(); pts.append(pts[-1] + d * long / (n - 1))
    secs = []
    for i, p in enumerate(pts):
        d_ = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); a = d_.orthogonal().normalized(); b = d_.cross(a); k = r * (1 - .62 * i / (n - 1))
        secs.append((p, a * k, b * k))
    t.anneaux(secs, 8, lambda p, i, a: lin("52412F") * (1 + .6 * noise.noise(p * 60)) if i else lin("B59A72"))
    return pts
pr = bran(V(-.48, 0, 0), V(1, 0, 0), .96, .032, 9)
bran(pr[2], V(.5, .8, .15), .34, .018, 5); bran(pr[5], V(.6, -.75, .2), .28, .014, 5)
t.objet("Branche", lisse=False)

# ---------- le bloc de silex qu'on débite ----------
def caillou(nom, R, graine, col, ech=(1, 1, 1), brut=.3):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=R); t = Tas()
    for v in bm.verts:
        q = v.co * (1 + brut * 1.6 * noise.noise(v.co * 16 + Vector((graine,) * 3))); q = Vector((q.x * ech[0], q.y * ech[1], q.z * ech[2])); t.V.append(q); t.C.append(col(q))
    bm.verts.index_update(); t.F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return t.objet(nom, lisse=False)
caillou("Nucleus", .068, 5, lambda q: lin("352E2B").lerp(lin("B8A88C"), max(0, noise.noise(q * 31) - .12) * 2.4), (1.1, .85, .8))
caillou("Eclat_chute", .030, 8, lambda q: lin("453B35").lerp(lin("8C7C6A"), max(0, noise.noise(q * 90))), (1.2, .75, .22), .35)

# ---------- le traîneau : deux perches, quatre traverses, des lanières (avant vers -Y) ----------
traineau = vide("Traineau")
def perche(nom, pts, r0, r1, teinte="5A4630"):
    t = Tas(); secs = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); k = r0 + (r1 - r0) * i / (len(pts) - 1)
        k *= 1 + .12 * noise.noise(p * 23); secs.append((p, a * k, b * k))
    t.anneaux(secs, 9, lambda p, i, a: lin("C4A87C") if i in (0, len(pts) - 1) else lin(teinte) * (1 + .75 * noise.noise(p * 38)))
    return t.objet(nom, parent=traineau, lisse=False)
def bord(sg, y):                      # le tracé d'une perche : elle se resserre et se relève vers l'avant
    u = (1.12 - y) / 2.32
    return V(sg * (.40 - .19 * u) + .012 * math.sin(y * 7 + sg), y, .055 + .27 * max(0, u - .66) ** 2 / .1156)
for sg, n in ((1, "Perche_G"), (-1, "Perche_D")): perche(n, [bord(sg, 1.12 - 2.32 * i / 16) for i in range(17)], .047, .029)
for i, y in enumerate((.82, .36, -.10, -.56)):
    a, b = bord(1, y), bord(-1, y); ext = (a - b).normalized() * .11
    perche(f"Traverse_{i + 1}", [(b - ext).lerp(a + ext, k / 7) + V(0, .014 * math.sin(k * 1.7 + i), .058 + .008 * math.sin(k * 2.3)) for k in range(8)], .027, .022, "4C3A28")
    for sg, c in ((1, "G"), (-1, "D")):
        t = Tas(); q = bord(sg, y) + V(0, 0, .028)
        for tour, dec in enumerate((-.022, 0, .022)):
            for diag in (1,):
                pts = [q + V(dec + .05 * math.cos(w) * .35 * diag, .050 * math.cos(w), .062 * math.sin(w)) for w in [k / 14 * 2 * math.pi for k in range(15)]]
                secs = []
                for k, p in enumerate(pts):
                    d = (pts[(k + 1) % 14] - pts[(k - 1) % 14]).normalized(); u_ = d.orthogonal().normalized(); secs.append((p, u_ * .0075, d.cross(u_) * .0075))
                t.anneaux(secs, 5, lambda p, i, a: lin("9A7748") * (1 + .5 * noise.noise(p * 90)))
        t.objet(f"Lien_{i + 1}{c}", parent=traineau, lisse=False)

bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/vie.blend", compress=True)
bpy.ops.export_scene.gltf(filepath=f"{OUT}/vie.glb", export_format="GLB")
bpy.ops.export_scene.fbx(filepath=f"{OUT}/vie.fbx", colors_type="SRGB", add_leaf_bones=False)
# ---------- planche ----------
place = {"Poisson": ((-.55, 0, .1), (0, 0, math.radians(90))), "Corbeau": ((.2, 0, .12), (0, 0, math.radians(35))), "Epieu": ((0, .55, .02), (0, 0, math.radians(90))), "Branche": ((-.25, -.55, .04), (0, 0, 0)), "Nucleus": ((.55, -.45, .06), (0, 0, 0)), "Eclat_chute": ((.74, -.5, .02), (0, 0, 0)), "Traineau": ((1.45, .05, 0), (0, 0, math.radians(14)))}
for n, (p, r) in place.items(): bpy.data.objects[n].location = p; bpy.data.objects[n].rotation_euler = r
sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "AgX"
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.5, .48, .44, 1); bg.inputs[1].default_value = .9
l = bpy.data.lights.new("s", "SUN"); l.energy = 3.4; o = bpy.data.objects.new("s", l); sc.collection.objects.link(o); o.rotation_euler = (math.radians(40), math.radians(-20), 0)
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, -.05)); pm = bpy.data.materials.new("sol"); pm.use_nodes = True; pm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.18, .15, .12, 1); bpy.context.object.data.materials.append(pm)
cam = bpy.data.cameras.new("c"); c = bpy.data.objects.new("c", cam); sc.collection.objects.link(c); sc.camera = c; cam.lens = 55
c.location = (.55, -3.4, 3.1); c.rotation_euler = (Vector((.55, -.02, 0)) - c.location).to_track_quat("-Z", "Y").to_euler()
sc.render.resolution_x = 1200; sc.render.resolution_y = 760; sc.render.filepath = f"{OUT}/vie.png"; bpy.ops.render.render(write_still=True); print("vie ok")
