"""Le nouveau-né dans son écharpe de peau, modelé sur la femme en pose de repos (mètres, face vers -Y)."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(4)
def mat(nom, rug=.9):
    m = bpy.data.materials.new(nom); m.use_nodes = True; n = m.node_tree.nodes; p = n["Principled BSDF"]; p.inputs["Roughness"].default_value = rug
    a = n.new("ShaderNodeVertexColor"); a.layer_name = "Col"; m.node_tree.links.new(a.outputs["Color"], p.inputs["Base Color"]); return m
PEAU, FOURRURE, CUIR = mat("BebePeau", .75), mat("BebeFourrure", 1), mat("BebeCuir", .85)
def objet(nom, bm, m, couleur, grain=.08):
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    col = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(me.vertices):
        k = 1 + noise.noise(v.co * 90) * grain * 2 + noise.noise(v.co * 27) * grain
        c = couleur(v.co) if callable(couleur) else couleur; col.data[i].color = (c[0] * k, c[1] * k, c[2] * k, 1)
    for p in me.polygons: p.use_smooth = True
    return o
def boule(nom, centre, r, m, c, ech=(1, 1, 1), rot=None, sub=3, grain=.05, bosse=0):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    R = rot or Matrix.Identity(3)
    for v in bm.verts:
        p = Vector((v.co.x * ech[0], v.co.y * ech[1], v.co.z * ech[2])); p *= 1 + noise.noise(v.co * 120) * bosse; v.co = R @ p + centre
    return objet(nom, bm, m, c, grain)

PIEDS, COU = Vector((-.125, -.205, 1.065)), Vector((.075, -.228, 1.158))
axe = (COU - PIEDS).normalized(); cote = axe.cross(Vector((0, -1, 0))).normalized(); devant = cote.cross(axe).normalized()
if devant.y > 0: devant, cote = -devant, -cote
# le lange : une peau enroulée, étroite aux pieds, ronde au corps
PROFIL = [(0, .004), (.04, .024), (.16, .038), (.38, .047), (.62, .060), (.82, .061), (.95, .050), (1.02, .036), (1.04, .004)]
def rayon(t):
    for (a, A), (b, B) in zip(PROFIL, PROFIL[1:]):
        if t <= b: return A + (B - A) * max(0, (t - a) / (b - a))
    return .004
bm = bmesh.new(); N, S = 40, 30; anneaux = []
for i in range(N + 1):
    t = i / N * 1.04; c = PIEDS.lerp(COU, t); r = rayon(t)
    an = []
    for j in range(S):
        a = j / S * 2 * math.pi; d = cote * math.cos(a) + devant * math.sin(a) * .86
        pli = 1 + .07 * math.sin(a * 2 + t * 13) * (1 if t < .9 else 0); touffe = noise.noise((c + d * r) * 75) * .09
        an.append(bm.verts.new(c + d * r * (pli + touffe)))
    anneaux.append(an)
for a, b in zip(anneaux, anneaux[1:]):
    for j in range(S): bm.faces.new((a[j], a[(j + 1) % S], b[(j + 1) % S], b[j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
def pelage(p):
    t = (p - PIEDS).dot(axe) / (COU - PIEDS).length
    bande = math.sin(t * 17 + noise.noise(p * 30) * 2)
    return (.175, .118, .068) if bande > -.55 else (.075, .047, .028)
objet("Lange", bm, FOURRURE, pelage, .16)
# la tête, tournée vers le dehors et vers le haut
face = (devant * .72 + Vector((0, 0, .62)) - axe * .1).normalized()
haut = (axe - face * axe.dot(face)).normalized(); lat = haut.cross(face).normalized()
R = Matrix((lat, face, haut)).transposed()          # x : côté, y : visage, z : sommet du crâne
T = COU + axe * .048 + devant * .008
P = lambda x, y, z: T + R @ Vector((x, y, z))
CHAIR, ROSE, SOMBRE = (.255, .112, .062), (.25, .078, .052), (.028, .013, .008)
def joues(p):
    q = R.transposed() @ (p - T); k = math.exp(-((abs(q.x) - .027) ** 2 + (q.z + .014) ** 2) / .00022) * (1 if q.y > 0 else 0)
    return tuple(a + (b - a) * k * .8 for a, b in zip(CHAIR, ROSE))
boule("Tete", T, .052, PEAU, joues, (.95, .96, 1.0), R, 4, .03)
boule("Front", P(0, .004, .012), .047, PEAU, CHAIR, (.96, .96, .9), R, 3, .03)
boule("Nez", P(0, .0505, -.008), .0078, PEAU, (.24, .098, .056), (1, .85, .8), R)
for s in (-1, 1):
    boule("Joue", P(.021 * s, .034, -.015), .0165, PEAU, joues, (1, .85, .9), R)
    boule("Oreille", P(.049 * s, -.004, -.003), .012, PEAU, ROSE, (.45, .8, 1.1), R)
    for i in range(7):                                # les yeux fermés : un petit arc
        u = i / 6 - .5
        boule("Oeil", P(.0185 * s + u * .016, .0478 - abs(u) * .004 - .0012, .006 - (1 - 4 * u * u) * .0026), .0017, PEAU, SOMBRE, rot=R, sub=1, grain=0)
for i in range(5):
    u = i / 4 - .5
    boule("Bouche", P(u * .014, .0465 - abs(u) * .003, -.026 + (1 - 4 * u * u) * .001), .0021, PEAU, ROSE, rot=R, sub=1, grain=0)
# un duvet sombre
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=.0558)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not (v.co.z / .0558 > .56 - .8 * max(0, -v.co.y / .0558))], context="VERTS")
for v in bm.verts: v.co = T + R @ (v.co * (1 + abs(noise.noise(v.co * 190)) * .09))
objet("Duvet", bm, FOURRURE, (.030, .018, .010), .3)
# la capuche : un bourrelet de fourrure derrière la tête
for i in range(26):
    a = -.45 + i / 25 * (math.pi + .9); p = P(math.cos(a) * .056, -.018 - .006 * math.sin(a), math.sin(a) * .060)
    p += Vector((random.uniform(-.004, .004), random.uniform(-.004, .004), random.uniform(-.004, .004)))
    boule("Capuche", p, random.uniform(.0135, .0185), FOURRURE, (.145, .098, .058) if i % 3 else (.095, .062, .037), rot=R, sub=3, grain=.35, bosse=.5)
# une petite main qui dépasse
m = PIEDS.lerp(COU, .83) + devant * .056 - cote * .008
boule("Main", m, .0135, PEAU, CHAIR, (1.1, .8, .9))
for i in range(4): boule("Doigt", m + axe * .010 + cote * (i - 1.5) * .0052 + devant * .002, .0042, PEAU, CHAIR, (1.4, 1, 1), sub=2)
# l'écharpe : de l'épaule droite à la hanche gauche, large en poche sous l'enfant
CHEMIN = [((-.115, .015, 1.372), .042), ((-.118, -.105, 1.318), .040), ((-.128, -.168, 1.185), .050), ((-.085, -.222, 1.078), .075), ((-.005, -.250, 1.075), .095),
          ((.085, -.232, 1.092), .085), ((.150, -.150, 1.080), .060), ((.172, -.020, 1.072), .048), ((.115, .125, 1.105), .045), ((.015, .212, 1.200), .045), ((-.075, .185, 1.315), .042), ((-.115, .115, 1.366), .042)]
def spline(k, i, t):
    a, b, c, d = [Vector(CHEMIN[(i + o) % k][0]) for o in (-1, 0, 1, 2)]
    return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)
k = len(CHEMIN); pts = []
for i in range(k):
    for s in range(8): pts.append((spline(k, i, s / 8), CHEMIN[i][1] + (CHEMIN[(i + 1) % k][1] - CHEMIN[i][1]) * s / 8))
bm = bmesh.new(); rangs = []
normale_bande = (Vector((-.115, .015, 1.372)) - Vector((.172, -.02, 1.072))).normalized()
for n, (p, w) in enumerate(pts):
    tg = (pts[(n + 1) % len(pts)][0] - pts[n - 1][0]).normalized(); radial = Vector((p.x, p.y - .015, 0))
    radial = (radial - tg * radial.dot(tg)); radial = radial.normalized() if radial.length > .02 else Vector((-.5, 0, .85))
    large = tg.cross(radial).normalized()
    if large.z < 0: large = -large
    ep = .0045; rang = []
    for u, e in [(-1, 0), (-.5, 1), (0, 1), (.5, 1), (1, 0), (.5, -1), (0, -1), (-.5, -1)]:
        creux = (1 - u * u) * .008 if w > .06 else 0
        rang.append(bm.verts.new(p + large * u * w * .5 + radial * (e * ep + creux + noise.noise(p * 40 + large * u * 3) * .003)))
    rangs.append(rang)
for n in range(len(rangs)):
    a, b = rangs[n], rangs[(n + 1) % len(rangs)]
    for j in range(8): bm.faces.new((a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
objet("Echarpe", bm, CUIR, (.135, .072, .033), .14)
boule("Noeud", Vector((-.118, -.035, 1.384)), .024, CUIR, (.11, .058, .028), (1, 1.25, .8), bosse=.2)

# regrouper par matière : trois objets propres
for m, nom in ((PEAU, "Bebe_peau"), (FOURRURE, "Bebe_fourrure"), (CUIR, "Bebe_echarpe")):
    bpy.ops.object.select_all(action="DESELECT"); L = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.data.materials[0] == m]
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); L[0].name = L[0].data.name = nom
E = "/home/claude/bebe/export/nouveaune"
bpy.ops.wm.save_as_mainfile(filepath=E + ".blend", compress=True)
bpy.ops.export_scene.gltf(filepath=E + ".glb", export_format="GLB", export_vertex_color="MATERIAL")
bpy.ops.export_scene.fbx(filepath=E + ".fbx", colors_type="SRGB", object_types={"MESH"})
bpy.ops.wm.obj_export(filepath=E + ".obj", export_colors=True)
print("triangles", sum(len(p.vertices) - 2 for o in bpy.context.scene.objects if o.type == "MESH" for p in o.data.polygons))
