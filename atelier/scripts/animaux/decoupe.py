"""La découpe du cerf : chaque quartier est une pièce séparée, avec sa coupe (os, chair, graisse).
Rendu volontairement sobre, comme une planche de musée. python3 decoupe.py"""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, noise
OUT = "/home/claude/animaux/export"
random.seed(5)
def lin(h): return Vector([(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))])
CHAIR, CHAIR2, GRAS, FASCIA, OS, OS2, MOELLE, POIL = lin("7E2C22"), lin("A44A36"), lin("E4D3AE"), lin("C9A99A"), lin("D8CDAF"), lin("B7A684"), lin("D39A62"), lin("6E452C")

bpy.ops.wm.open_mainfile(filepath=f"{OUT}/cerf.blend")
sc = bpy.context.scene; ar = bpy.data.objects["cerf"]; corps = bpy.data.objects["Corps"]
for t in ar.animation_data.nla_tracks: t.mute = True
bm = bmesh.new(); bm.from_mesh(corps.data)
bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True, smooth=.6)
bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(corps.data); bm.free()
noms = [g.name for g in corps.vertex_groups]; src = corps.data
P = [v.co.copy() for v in src.vertices]
dom = [max(v.groups, key=lambda g: g.weight).group for v in src.vertices]
def region(f):
    c = sum((P[i] for i in f), Vector()) / len(f)
    n = [noms[dom[i]] for i in f]
    n = max(set(n), key=n.count)
    s = "G" if c.x > 0 else "D"
    if n.startswith("ar") or (n == "bassin" and c.y > .22 and abs(c.x) > .075 and c.z < 1.08): return "cuisse_" + s
    if n.startswith("av") or (n == "torse" and -.46 < c.y < -.16 and abs(c.x) > .115 and c.z < 1.10): return "epaule_" + s
    if n in ("cou", "tete"): return "tete"
    return "tronc"
src.calc_loop_triangles()
T = [tuple(t.vertices) for t in src.loop_triangles]; R_ = [region(f) for f in T]
voisins = [set() for _ in P]
for f in T:
    for a, b in zip(f, f[1:] + f[:1]): voisins[a].add(b); voisins[b].add(a)
for _ in range(3):                                        # une frontière nette : chaque face suit la majorité autour d'elle
    ar_f = {}
    for k, f in enumerate(T):
        for a, b in zip(f, f[1:] + f[:1]): ar_f.setdefault(frozenset((a, b)), []).append(k)
    for k, f in enumerate(T):
        v = [R_[j] for a, b in zip(f, f[1:] + f[:1]) for j in ar_f[frozenset((a, b))] if j != k]
        for x in set(v):
            if v.count(x) >= 2: R_[k] = x
de = [set() for _ in P]
for f, x in zip(T, R_):
    for i in f: de[i].add(x)
front = [i for i in range(len(P)) if len(de[i]) > 1]
for _ in range(14):                                       # et on lisse le trait de coupe
    N_ = {}
    for i in front:
        v = [j for j in voisins[i] if len(de[j]) > 1 and len(de[i] & de[j]) > 1]
        if len(v) == 2: N_[i] = P[i].lerp((P[v[0]] + P[v[1]]) / 2, .6)
    for i, q in N_.items(): P[i] = q
REG = {}
for f, x in zip(T, R_): REG.setdefault(x, []).append(f)

mat = bpy.data.materials.new("Chair"); mat.use_nodes = True; mat.use_backface_culling = False
bs = mat.node_tree.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value = .55; bs.inputs["Specular IOR Level"].default_value = .25
vn = mat.node_tree.nodes.new("ShaderNodeVertexColor"); vn.layer_name = "Couleur"; mat.node_tree.links.new(vn.outputs[0], bs.inputs["Base Color"])
PIECES = bpy.data.collections.new("Decoupe"); sc.collection.children.link(PIECES)
def objet(nom, V, F, C, lisse=True):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], F); me.update()
    ca = me.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(C): ca.data[i].color = (max(c[0], 0), max(c[1], 0), max(c[2], 0), 1)
    ca = me.color_attributes; ca.active_color = ca["Couleur"]; ca.render_color_index = 0
    for p in me.polygons: p.use_smooth = lisse
    me.materials.append(mat); o = bpy.data.objects.new(nom, me); PIECES.objects.link(o); return o

def muscle(p, axe=Vector((0, 0, 1))):
    """chair : faisceaux étirés, voiles de graisse, tendons clairs vers le bas des pattes"""
    q = Vector((p.x * 48, p.y * 48, p.z * 9))
    a = noise.noise(q); b = noise.noise(p * 13 + Vector((7, 1, 3))); c = noise.noise(Vector((p.x * 140, p.y * 140, p.z * 30)))
    col = CHAIR.lerp(CHAIR2, max(0, min(1, .5 + a))) * (1 + .22 * c)
    if b > .34: col = col.lerp(GRAS.lerp(CHAIR2, .35), min(1, (b - .34) * 2.2))
    if a > .42: col = col.lerp(FASCIA, min(1, (a - .42) * 4))
    return col

def couper(o_faces, couleur):
    """pièce fermée : la surface, puis chaque coupe remplie en anneaux (os, chair, graisse)"""
    used = sorted({i for f in o_faces for i in f}); idx = {v: k for k, v in enumerate(used)}
    V = [P[i].copy() for i in used]; C = [couleur(P[i]) for i in used]; F = [tuple(idx[i] for i in f) for f in o_faces]
    ar_ = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): ar_[(a, b)] = True
    bord = {a: b for (a, b) in ar_ if (b, a) not in ar_}
    while bord:
        a0, b = bord.popitem(); boucle = [a0]
        while b != a0 and b in bord: boucle.append(b); b = bord.pop(b)
        if len(boucle) < 3: continue
        for _ in range(4):
            q = [V[boucle[k - 1]] * .25 + V[boucle[k]] * .5 + V[boucle[(k + 1) % len(boucle)]] * .25 for k in range(len(boucle))]
            for k, i in enumerate(boucle): V[i] = q[k]
        ctr = sum((V[i] for i in boucle), Vector()) / len(boucle)
        n = Vector()
        for i, j in zip(boucle, boucle[1:] + boucle[:1]): n += (V[i] - ctr).cross(V[j] - ctr)
        n = -n.normalized()
        rayon = sum((V[i] - ctr).length for i in boucle) / len(boucle)
        anneaux = [boucle]
        for k, col, bombe in ((.95, GRAS.lerp(CHAIR2, .5), .003), (.84, CHAIR, .010), (.60, CHAIR2, .015), (.34, CHAIR, .017), (.25, FASCIA, .017), (.22, OS, .019), (.12, OS2, .020), (.10, MOELLE, .017)):
            r = []
            for i in boucle:
                q = ctr.lerp(V[i], k) + n * bombe * min(1, rayon / .07)
                r.append(len(V)); V.append(q); C.append(col * (1 + .28 * noise.noise(q * 120)))
            anneaux.append(r)
        m = len(boucle)
        for a, c_ in zip(anneaux, anneaux[1:]):
            for i in range(m): j = (i + 1) % m; F.append((a[j], a[i], c_[i], c_[j]))
        mil = len(V); V.append(ctr + n * .016); C.append(MOELLE)
        for i in range(m): j = (i + 1) % m; F.append((anneaux[-1][j], anneaux[-1][i], mil))
    return V, F, C

def ecorche(p):
    c = muscle(p)
    if p.z < .40: c = c.lerp(FASCIA, min(1, (.40 - p.z) * 9))
    if p.z < .30: c = POIL * (1 + .4 * noise.noise(p * 70)) * (1 if p.z > .06 else .25)     # on laisse la peau sur les bas de pattes
    return c
for nom in ("cuisse_G", "cuisse_D", "epaule_G", "epaule_D", "tronc"):
    objet("P_" + nom, *couper(REG[nom], ecorche))
def tete(p):
    if p.y < -.60: return lin("8A5230") * (1 + .35 * noise.noise(p * 45)) * (.25 if p.y < -.89 else 1)     # la tête garde son pelage
    return muscle(p)
objet("P_tete", *couper(REG["tete"], tete))

# ---------- tubes : os, côtes, vertèbres, filets ----------
class Tas:
    def __init__(s): s.V, s.F, s.C = [], [], []
    def tube(s, pts, rayons, col, cotes=9, aplat=1.0):
        base = len(s.V); prev = None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            a = d.orthogonal().normalized() if prev is None else (prev - d * prev.dot(d)).normalized()
            prev = a; b = d.cross(a)
            for k in range(cotes):
                t = k / cotes * 2 * math.pi; q = p + (a * math.cos(t) + b * math.sin(t) * aplat) * rayons[i]; s.V.append(q); s.C.append(col(q, i / (len(pts) - 1)))
        for i in range(len(pts) - 1):
            for k in range(cotes):
                x = base + i * cotes + k; y = base + i * cotes + (k + 1) % cotes; s.F.append((x, y, y + cotes, x + cotes))
        s.F.append(tuple(base + k for k in range(cotes))[::-1]); s.F.append(tuple(base + (len(pts) - 1) * cotes + k for k in range(cotes)))
    def objet(s, nom, lisse=True): return objet(nom, s.V, s.F, s.C, lisse)
def bez(ctrl, n):
    out = []
    for i in range(n):
        q = [Vector(c) for c in ctrl]; t = i / (n - 1)
        while len(q) > 1: q = [q[k].lerp(q[k + 1], t) for k in range(len(q) - 1)]
        out.append(q[0])
    return out
ivoire = lambda q, t: OS.lerp(OS2, max(0, min(1, .5 + 1.6 * noise.noise(q * 28)))) * (1 + .12 * noise.noise(q * 150))
ys = [-.27 + i * .062 for i in range(8)]
def cote_pts(y, s, n=12):
    h = .165 - abs(y + .05) * .12
    return bez([(.025 * s, y, 1.13), (.19 * s, y + .012, 1.13), (.21 * s, y + .05, .93), (.075 * s, y + .06, .99 - h)], n)
for s, lettre in ((1, "G"), (-1, "D")):                       # le carré de côtes : os et chair entre les os
    t = Tas()
    rangs = [cote_pts(y, s) for y in ys]
    for r in rangs: t.tube(r, [.0125 - .004 * k / 11 for k in range(12)], lambda q, u: ivoire(q, u) if (u > .82 or u < .1) else muscle(q).lerp(OS, .12), 7)
    for ep, signe in ((.006, 1), (-.006, -1)):
        base = len(t.V)
        for a, b in zip(rangs, rangs[1:] + [None]):
            ligne = [a] + ([[x.lerp(y, .5) for x, y in zip(a, b)]] if b else [])
            for m, l in enumerate(ligne):
                for k in range(10):
                    q = l[k] + Vector((s * signe * (.006 if m == 0 else .003), 0, 0)); t.V.append(q)
                    t.C.append(muscle(q).lerp(GRAS, max(0, noise.noise(q * 21) - .2) * 1.1) if signe * 1 > 0 else muscle(q).lerp(FASCIA, .35))
        n = (len(t.V) - base) // 10
        for i in range(n - 1):
            for k in range(9):
                a = base + i * 10 + k; f = (a, a + 1, a + 11, a + 10); t.F.append(f if signe * s > 0 else f[::-1])
    t.objet("P_cotes_" + lettre)
    f = Tas()                                                  # le filet, le long de l'échine
    pts = bez([(.055 * s, -.30, 1.17), (.062 * s, -.05, 1.185), (.062 * s, .18, 1.17), (.055 * s, .38, 1.19)], 26)
    f.tube(pts, [.008 + .042 * math.sin(math.pi * (.06 + .9 * i / 25)) ** .7 for i in range(26)], lambda q, u: muscle(Vector((q.x, q.z, q.y))).lerp(FASCIA, max(0, noise.noise(q * 30) - .25)), 14, .72)
    f.objet("P_filet_" + lettre)
sq = Tas()                                                      # ce qui reste : échine, côtes nettoyées, bassin
echine = bez([(0, -.66, 1.46), (0, -.42, 1.10), (0, -.10, 1.12), (0, .22, 1.12), (0, .46, 1.10), (0, .62, .98)], 40)
for i, p in enumerate(echine):
    r = .030 if i < 36 else .018
    sq.tube([p + Vector((0, -.012, 0)), p, p + Vector((0, .012, 0))], [r * .7, r, r * .7], ivoire, 9)
    if 4 < i < 33: sq.tube([p, p + Vector((0, .014, .045)), p + Vector((0, .03, .085 if 8 < i < 20 else .06))], [.011, .009, .004], ivoire, 6, .5)
for y in ys:
    for s in (1, -1):
        r = cote_pts(y, s); k = 12 if random.random() > .2 else 8
        sq.tube(r[:k], [.010 - .004 * i / 11 for i in range(k)], lambda q, u: ivoire(q, u).lerp(CHAIR2, max(0, noise.noise(q * 19) - .2)), 7)
for s in (1, -1):
    sq.tube(bez([(.02 * s, .30, 1.12), (.15 * s, .30, 1.14), (.12 * s, .46, 1.02), (.02 * s, .52, .92)], 14), [.022, .030, .036, .04, .038, .03, .024, .024, .028, .034, .03, .024, .02, .016], ivoire, 9, .45)
sq.objet("P_squelette")

def os_long(nom, de=0.0, a=1.0, moelle=False):
    t = Tas(); n = 30; L = .30
    us = [de + (a - de) * i / (n - 1) for i in range(n)]
    pts = [Vector(((u - .5) * L, .006 * math.sin(u * 3.2), 0)) for u in us]
    ray = [.016 + .020 * math.exp(-((u - .02) / .11) ** 2) + .016 * math.exp(-((u - .98) / .09) ** 2) for u in us]
    t.tube(pts, ray, ivoire, 12, .85)
    if moelle:                                                  # la cassure, avec la moelle
        i = n - 1 if a < 1 else 0; sens = 1 if a < 1 else -1
        b = len(t.V) - 12 if a < 1 else 0
        for k in range(12): t.V[b + k] += Vector((sens * random.uniform(-.018, .022), 0, 0))
        t.tube([pts[i] - Vector((sens * .02, 0, 0)), pts[i] + Vector((sens * .006, 0, 0))], [ray[i] * .62, ray[i] * .5], lambda q, u: MOELLE * (1 + .3 * noise.noise(q * 200)), 10)
    return t.objet(nom)
os_long("P_os"); os_long("P_os_a", 0, .52, True); os_long("P_os_b", .48, 1, True)

def caillou(nom, ech, graine, col, taille=2, brut=.18, lisse=True):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=taille, radius=1); bm.verts.ensure_lookup_table()
    V = []; C = []
    for v in bm.verts:
        q = v.co * (1 + brut * 2 * noise.noise(v.co * 1.7 + Vector((graine,) * 3))); q = Vector((q.x * ech[0], q.y * ech[1], q.z * ech[2]))
        V.append(q); C.append(col(q))
    F = [tuple(x.index for x in f.verts) for f in bm.faces]; bm.free()
    return objet(nom, V, F, C, lisse)
caillou("P_percuteur", (.062, .052, .042), 3, lambda q: lin("77726A") * (1 + .5 * noise.noise(q * 55)), 3, .12)
caillou("P_eclat", (.058, .030, .008), 9, lambda q: lin("3B3330").lerp(lin("8C7C6A"), max(0, noise.noise(q * 90))), 2, .3, False)
caillou("P_enclume", (.19, .15, .075), 21, lambda q: lin("6B665C") * (1 + .45 * noise.noise(q * 23)), 3, .16)
for g, lettre in (("BoisG", "G"), ("BoisD", "D")):
    o = bpy.data.objects[g].copy(); o.data = o.data.copy(); o.parent = None; o.modifiers.clear(); o.vertex_groups.clear(); o.name = "P_bois_" + lettre; PIECES.objects.link(o)

# les pièces seules, sans le cerf animé
for o in list(sc.collection.all_objects):
    if not o.name.startswith("P_"): bpy.data.objects.remove(o)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.objects if o.type == "MESH")
print("pieces", len(PIECES.objects), "triangles", tri)
bpy.ops.export_scene.gltf(filepath=f"{OUT}/decoupe.glb", export_format="GLB", export_animations=False)
bpy.ops.export_scene.fbx(filepath=f"{OUT}/decoupe.fbx", colors_type="SRGB", bake_anim=False)
bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/decoupe.blend", compress=True)

# ---------- planche de contrôle : la découpe étalée ----------
pos = {"P_tete": (-1.05, .35), "P_tronc": (-.25, .45), "P_squelette": (.75, .45), "P_cuisse_G": (-1.15, -.35), "P_cuisse_D": (-.7, -.35), "P_epaule_G": (-.25, -.35), "P_epaule_D": (.15, -.35),
       "P_cotes_G": (.6, -.30), "P_cotes_D": (1.05, -.30), "P_filet_G": (1.35, -.35), "P_filet_D": (1.5, -.35), "P_os": (-.9, -.85), "P_os_a": (-.5, -.85), "P_os_b": (-.22, -.85),
       "P_percuteur": (.1, -.85), "P_eclat": (.32, -.85), "P_enclume": (.65, -.85), "P_bois_G": (1.05, -.8), "P_bois_D": (1.4, -.8)}
for o in PIECES.objects:
    co = [v.co for v in o.data.vertices]
    c = Vector([(min(v[i] for v in co) + max(v[i] for v in co)) / 2 for i in range(3)])
    R = Matrix.Identity(4)
    if o.name.startswith(("P_cuisse", "P_epaule", "P_tronc", "P_tete", "P_squelette", "P_cotes", "P_filet")):
        R = Matrix.Rotation(math.radians(90 if not o.name.endswith("_D") else -90), 4, "Y")
        if o.name in ("P_squelette", "P_tronc", "P_tete"): R = Matrix.Rotation(math.radians(90), 4, "Z") @ Matrix.Rotation(math.radians(0), 4, "Y")
    if o.name.startswith("P_bois"): R = Matrix.Rotation(math.radians(90), 4, "Y")
    o.data.transform(R @ Matrix.Translation(-c))
    z = -min(v.co.z for v in o.data.vertices)
    x, y = pos[o.name]; o.location = (x, y, z + .005)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (.6, .6, .62, 1); b.inputs[1].default_value = .8
l = bpy.data.lights.new("s", "SUN"); l.energy = 3; so = bpy.data.objects.new("s", l); sc.collection.objects.link(so); so.rotation_euler = (math.radians(35), 0, math.radians(-40))
bpy.ops.mesh.primitive_plane_add(size=30)
pm = bpy.data.materials.new("fond"); pm.use_nodes = True; pm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.13, .10, .08, 1); bpy.context.object.data.materials.append(pm)
cam = bpy.data.cameras.new("c"); cam.lens = 55; co_ = bpy.data.objects.new("c", cam); sc.collection.objects.link(co_); sc.camera = co_
t = Vector((.15, -.12, .1)); co_.location = t + Vector((0, -2.9, 3.4)); co_.rotation_euler = (t - co_.location).to_track_quat("-Z", "Y").to_euler()
sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "AgX"
sc.render.resolution_x = 1500; sc.render.resolution_y = 1000; sc.render.filepath = f"{OUT}/decoupe.png"; bpy.ops.render.render(write_still=True)
