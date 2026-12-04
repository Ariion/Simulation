"""Peaux : la cape (copiée sur le dos du corps, donc elle suit toutes les animations) et la peau étendue au sol.
python3 peaux.py homme|femme|enfant|sol"""
import bpy, bmesh, math, sys, random, numpy as np
from mathutils import Vector, noise
QUOI = sys.argv[1]
H = "/home/claude/homo"
def lin(*c): return Vector(c)
FOURRURE = (lin(.060, .032, .016), lin(.190, .108, .050), lin(.020, .012, .008))     # moyen, clair, sombre
def poil(p, base=FOURRURE):
    a = noise.noise(p * 11); b = noise.noise(Vector((p.x * 70, p.y * 70, p.z * 17))); m, c, s = base
    col = m.lerp(c, max(0, min(1, a * 1.6))) if a > 0 else m.lerp(s, max(0, min(1, -a * 1.6)))
    return col * (1 + .55 * b)
def matiere(nom):
    m = bpy.data.materials.new(nom); m.use_nodes = True; m.use_backface_culling = False
    n = m.node_tree.nodes; b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = .96
    a = n.new("ShaderNodeVertexColor"); a.layer_name = "Couleur"; m.node_tree.links.new(a.outputs["Color"], b.inputs["Base Color"])
    return m
def objet(nom, V, F, C, mat):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], F); me.update()
    ca = me.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(C): ca.data[i].color = (*c, 1)
    ca = me.color_attributes; ca.active_color = ca["Couleur"]; ca.render_color_index = 0
    for p in me.polygons: p.use_smooth = True
    me.materials.append(mat); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o

if QUOI == "sol":
    # peau étendue : un contour d'animal dépecé (pattes, cou, queue), posée à plat avec des plis
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(7)
    contour = [(0, .86), (.13, .80), (.16, .62), (.30, .60), (.56, .78), (.66, .68), (.46, .44), (.40, .20), (.42, -.12), (.50, -.36), (.70, -.62), (.58, -.74), (.30, -.56), (.16, -.64), (.05, -.82), (0, -.96)]
    contour += [(-x, y) for x, y in contour[-2:0:-1]]
    pts = []
    for (ax, ay), (bx, by) in zip(contour, contour[1:] + contour[:1]):
        for k in range(5):
            t = k / 5; r = 1 + random.uniform(-.045, .045); pts.append(((ax + (bx - ax) * t) * r, (ay + (by - ay) * t) * r))
    N, A = len(pts), 12; V, F, C = [], [], []
    for i in range(A + 1):
        k = max(i / A, .02)
        for x, y in pts:
            p = Vector((x * k, y * k, 0)); p.z = .022 + .016 * noise.noise(p * 5.5) - .012 * (i / A) ** 6; V.append(p)
            C.append(poil(p) * (1 - .35 * (i / A) ** 5))
    for i in range(A):
        for j in range(N):
            a = i * N + j; b = i * N + (j + 1) % N; F.append((a, a + N, b + N, b))
    o = objet("Peau", V, F, C, matiere("Fourrure"))
    for f in ("peau.blend", "peau.glb"):
        if f.endswith("blend"): bpy.ops.wm.save_as_mainfile(filepath=f"{H}/anim/{f}", compress=True)
        else: bpy.ops.export_scene.gltf(filepath=f"{H}/anim/{f}", export_format="GLB")
    print("peau", len(F)); sys.exit()

K = {"homme": 1.0, "femme": .945, "enfant": .62}[QUOI]
D = f"{H}/anim/{QUOI}"
# 1. on relève la surface du corps en haute définition
bpy.ops.wm.open_mainfile(filepath=f"{D}/{QUOI}_anime.blend")
rig = bpy.data.objects["Squelette"]; corps = bpy.data.objects["Corps"]
os_ = rig.data.bones
z = lambda n: os_[n].head_local.z
NECK, HIP, SH = z("neck"), z("hips"), z("upperarm.L"); LARG = abs(os_["upperarm.L"].head_local.x)
me = corps.data; me.calc_loop_triangles()
noms = [g.name for g in corps.vertex_groups]
P = [v.co.copy() for v in me.vertices]; Nn = [v.normal.copy() for v in me.vertices]
W = [{noms[g.group]: g.weight for g in v.groups} for v in me.vertices]
bas = HIP - .10 * K
def couvre(i):
    p = P[i]; w = W[i]
    bras = sum(w.get(f"{n}.{s}", 0) for n in ("forearm", "hand") for s in "LR")
    jambe = sum(w.get(f"{n}.{s}", 0) for n in ("shin", "foot") for s in "LR")
    if bras > .05 or jambe > .05 or w.get("head", 0) > .15: return False
    bord = .035 * K * noise.noise(p * 14 / K)
    if p.z < bas + bord * 2 or p.z > NECK + .035 * K + bord * .4: return False
    if abs(p.x) > LARG + .075 * K + bord: return False
    if p.z < SH - .09 * K and abs(p.x) > LARG + .005 * K: return False          # sous l'épaule on ne prend pas le bras
    dos = Nn[i].y                                                               # l'avant du corps regarde vers -Y
    if p.z > SH - .02 * K: return True                                          # sur les épaules : tout
    if p.z > SH - .13 * K and p.x > .02 * K: return True                        # un pan retombe devant, à gauche
    return dos > -.12 + bord * 4 and p.y > -.015 * K
sel = [couvre(i) for i in range(len(P))]
faces = [tuple(t.vertices) for t in me.loop_triangles if all(sel[i] for i in t.vertices)]
used = sorted({i for f in faces for i in f}); idx = {v: n for n, v in enumerate(used)}
V, C = [], []
for i in used:
    p = P[i]; chute = max(0, min(1, (SH - p.z) / (SH - bas)))
    e = (.017 + .010 * noise.noise(p * 19 / K) + .020 * chute) * K
    q = p + Nn[i] * e
    if Nn[i].y > 0: q.y += .030 * K * chute ** 1.5                              # la peau pend, décollée des reins
    q.z -= .008 * K
    V.append(q); C.append(poil(p / K))
F = [tuple(idx[i] for i in f) for f in faces]
G = [W[i] for i in used]
# 2. on la colle au squelette de la version jeu
bpy.ops.wm.open_mainfile(filepath=f"{D}/{QUOI}_jeu.blend")
rig = bpy.data.objects["Squelette"]
if "Cape" in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects["Cape"])
cape = objet("Cape", V, F, C, matiere("Fourrure"))
gs = {}
for i, w in enumerate(G):
    for n, x in w.items():
        if n not in gs: gs[n] = cape.vertex_groups.new(name=n)
        gs[n].add([i], x, "REPLACE")
bpy.context.view_layer.objects.active = cape
m = cape.modifiers.new("d", "DECIMATE"); m.ratio = min(1, 900 / len(F)); bpy.ops.object.modifier_apply(modifier="d")
# touffes de poils sur le bord déchiré et quelques-unes sur le dos
random.seed(len(QUOI))
bm = bmesh.new(); bm.from_mesh(cape.data); bm.normal_update()
dl = bm.verts.layers.deform.verify(); cl = bm.verts.layers.float_color["Couleur"]
def touffe(base, dirv, large, poids, col):
    n = dirv.orthogonal().normalized() * large
    vs = [bm.verts.new(base + n), bm.verts.new(base - n), bm.verts.new(base + dirv)]
    for v, k in zip(vs, (1, 1, 1.5)):
        v[cl] = (*(col * k), 1)
        for g, x in poids.items(): v[dl][g] = x
    bm.faces.new(vs)
bords = [e for e in bm.edges if e.is_boundary]
liste = []
for e in bords:
    a, b = e.verts; f = e.link_faces[0]; mil = (a.co + b.co) / 2
    dehors = (mil - f.calc_center_median()).normalized()
    for k in (.25, .75):
        liste.append((a.co.lerp(b.co, k), (dehors * .5 + Vector((0, 0, -1)) * .7 + f.normal * .25).normalized() * random.uniform(.018, .042) * K, .007 * K, dict(a[dl].items()), Vector(a[cl][:3])))
dos = [v for v in bm.verts if v.normal.y > .2 or v.normal.z > .3]
for v in random.sample(dos, min(260, len(dos))):
    liste.append((v.co + v.normal * .002, (v.normal * .45 + Vector((random.uniform(-.2, .2), 0, -1))).normalized() * random.uniform(.025, .045) * K, .006 * K, dict(v[dl].items()), Vector(v[cl][:3]) * random.uniform(.8, 1.3)))
for t in liste: touffe(*t)
bm.to_mesh(cape.data); bm.free()
mo = cape.modifiers.new("Squelette", "ARMATURE"); mo.object = rig; cape.parent = rig
for p in cape.data.polygons: p.use_smooth = False
ca = cape.data.color_attributes; ca.active_color = ca["Couleur"]; ca.render_color_index = 0
print("cape", QUOI, sum(len(p.vertices) - 2 for p in cape.data.polygons), "triangles")
# 3. exports
acts = [t for t in rig.animation_data.nla_tracks]
def sel_():
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.context.scene.objects:
        if o.type in ("MESH", "ARMATURE") and o.name != "Plane": o.select_set(True)
cur = rig.animation_data.action; rig.animation_data.action = None
for b in rig.pose.bones: b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0); b.scale = (1, 1, 1)
for t in acts: t.mute = False
sel_(); bpy.ops.export_scene.gltf(filepath=f"{D}/{QUOI}_jeu.glb", export_format="GLB", use_selection=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True)
sel_(); bpy.ops.export_scene.fbx(filepath=f"{D}/{QUOI}_jeu.fbx", use_selection=True, path_mode="COPY", embed_textures=True, colors_type="SRGB", add_leaf_bones=False, bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=True)
for t in acts: t.mute = True
rig.animation_data.action = cur
bpy.ops.wm.save_as_mainfile(filepath=f"{D}/{QUOI}_jeu.blend", compress=True)
