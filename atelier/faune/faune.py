"""La faune du plateau : ours des cavernes, loup, hyène, lion des cavernes, aurochs, sanglier, éléphant.
Chaque bête = un parent + des pièces séparées (corps, tete, queue, quatre pattes) dont l'origine est l'articulation,
pour que le web puisse les animer. Tête vers -Y dans Blender (donc +Z en glTF). python3 faune.py"""
import bpy, math, sys
from mathutils import Vector, noise
OUT = "/home/claude/faune/export"; import os; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def lin(h): return Vector([(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))])
mat = bpy.data.materials.new("Pelage"); mat.use_nodes = True
bs = mat.node_tree.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value = .85
vn = mat.node_tree.nodes.new("ShaderNodeVertexColor"); vn.layer_name = "Couleur"; mat.node_tree.links.new(vn.outputs[0], bs.inputs["Base Color"])
V = Vector
class Tas:
    def __init__(s): s.V, s.F, s.C = [], [], []
    def anneaux(s, sections, n, col, capuchon=True):
        base = len(s.V)
        for i, (c, a, b) in enumerate(sections):
            for k in range(n):
                t = k / n * 2 * math.pi; p = c + a * math.cos(t) + b * math.sin(t); s.V.append(p); s.C.append(col(p, i, t))
        for i in range(len(sections) - 1):
            for k in range(n):
                x = base + i * n + k; y = base + i * n + (k + 1) % n; s.F.append((x, y, y + n, x + n))
        if capuchon:
            s.F.append(tuple(base + k for k in range(n))[::-1]); s.F.append(tuple(base + (len(sections) - 1) * n + k for k in range(n)))
    def objet(s, nom, parent, pivot=V((0, 0, 0))):
        me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v - pivot) for v in s.V], [], s.F); me.update()
        ca = me.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(s.C): ca.data[i].color = (*c, 1)
        me.color_attributes.active_color = me.color_attributes["Couleur"]
        for p in me.polygons: p.use_smooth = True
        me.materials.append(mat); o = bpy.data.objects.new(nom, me); sc.collection.objects.link(o); o.parent = parent; o.location = pivot; return o
def base(d):
    d = d.normalized(); a = d.cross(V((0, 0, 1)))
    if a.length < .1: a = V((1, 0, 0))
    a.normalize(); return a, d.cross(a).normalized()
def loft(depart, d, specs):
    """specs : (distance, demi-largeur, demi-hauteur)"""
    a, b = base(d); return [(depart + d.normalized() * t, a * w, b * h) for t, w, h in specs]

# ---------- les espèces ----------
ESP = {
 "ours":    dict(L=1.9, H=1.25, prof=.34, larg=.34, jambe=.17, cou=.42, tete=(.52, .18, .20), museau=.5, queue=.08, haut=.12, c=("5A4331", "3B2C20", "6B523C"), oreille=.07, marche=.7),
 "loup":    dict(L=1.0, H=.78, prof=.17, larg=.1, jambe=.058, cou=.28, tete=(.3, .075, .09), museau=.62, queue=.46, haut=0, c=("8A8176", "5A534B", "D2CABA"), oreille=.075, marche=1.0),
 "hyene":   dict(L=1.05, H=.82, prof=.19, larg=.12, jambe=.06, cou=.3, tete=(.28, .09, .1), museau=.45, queue=.2, haut=.1, c=("A78F5F", "5B4A2E", "D6C79A"), oreille=.09, marche=1.0, taches=1),
 "lion":    dict(L=2.0, H=1.15, prof=.3, larg=.28, jambe=.12, cou=.4, tete=(.45, .17, .19), museau=.4, queue=.75, haut=0, c=("B9975C", "9A7A44", "DCC391"), oreille=.07, marche=.75, crinière=1),
 "aurochs": dict(L=2.5, H=1.55, prof=.5, larg=.36, jambe=.12, cou=.5, tete=(.6, .2, .23), museau=.55, queue=.85, haut=.2, c=("2C241F", "1E1815", "6B5A47"), oreille=.1, marche=.6, cornes=1),
 "sanglier":dict(L=1.35, H=.85, prof=.27, larg=.2, jambe=.055, cou=.14, tete=(.5, .14, .15), museau=.38, queue=.2, haut=.08, c=("4B4136", "2D261F", "75685A"), oreille=.08, marche=1.1, defenses=1),
 "elephant":dict(L=4.4, H=3.5, prof=1.05, larg=.85, jambe=.38, cou=.55, tete=(1.1, .55, .62), museau=.3, queue=.9, haut=.1, c=("6E655C", "574F47", "8A8073"), oreille=.5, marche=.4, trompe=1, defenses=2),
}
def faire(nom, e):
    L, H, prof, larg, jambe = e["L"], e["H"], e["prof"], e["larg"], e["jambe"]
    cd, cv, cc = (lin(h) for h in e["c"]); zc = H - prof * .9; pere = bpy.data.objects.new(nom, None); sc.collection.objects.link(pere)
    zmin = 0; zmax = H + e["haut"] + prof * .6
    def peau(taches=0):
        def f(p, i, t):
            h = max(0, min(1, (p.z - (H - 2 * prof)) / (2.4 * prof))); c = cv.lerp(cd, h ** .7) if p.z < zmax else cd
            c = c * (1 + .3 * noise.noise(p * 11 + V((hash(nom) % 50,) * 3)))
            if taches and noise.noise(p * 7) > .25: c = c * .55
            return c
        return f
    # corps : chaque section (u de 0 poitrail à 1 croupe, largeur, hauteur, décalage z)
    P = [(0, .42, .55, -.1), (.07, .78, .88, -.02), (.25, .98, 1, .06 + e["haut"] / prof * .5), (.5, .92, .95, .02), (.78, .88, .9, -.0), (.93, .7, .8, -.04), (1, .38, .5, -.08)]
    specs = []
    for u, w, h, dz in P: specs.append((V((0, -L / 2 + u * L, zc + dz * prof)), V((larg * w, 0, 0)), V((0, 0, prof * h))))
    t = Tas(); t.anneaux(specs, 10, peau(e.get("taches", 0))); corps = t.objet(nom + "_corps", pere)
    # tête et cou : pivot à la base du cou
    piv = V((0, -L / 2 + L * .06, zc + prof * .45)); tl, tw, th = e["tete"]; mu = e["museau"]
    t = Tas(); d = V((0, -1, .35 if not e.get("trompe") else .1)); cou = e["cou"]
    ss = [(0, larg * .85, prof * .8), (cou * .55, larg * .62, prof * .65), (cou, larg * .5, th * 1.1)]
    t.anneaux(loft(piv, d, ss), 8, peau(), capuchon=False)
    dd = V((0, -1, -.12 if not e.get("trompe") else -.05)); debut = piv + d.normalized() * cou
    ts = [(0, tw * 1.0, th * 1.05), (tl * .35, tw * .95, th * 1.0), (tl * .7, tw * mu, th * mu * .9), (tl, tw * mu * .6, th * mu * .55)]
    t.anneaux(loft(debut, dd, ts), 8, peau())
    if e.get("trompe"):
        Pt = debut + dd.normalized() * tl * .8; tr = [(0, tw * .5, th * .5), (.5, tw * .38, th * .38), (1.2, tw * .26, th * .26), (1.9, tw * .17, th * .17)]
        t.anneaux(loft(Pt, V((0, -.4, -1)), tr), 8, peau())
    for s in (-1, 1):
        o0 = debut + dd.normalized() * tl * .3 + V((s * tw * .8, 0, th * .8)); oa = e["oreille"]
        if e.get("trompe"):
            t.anneaux(loft(debut + V((s * tw * .9, tl * .15, th * .2)), V((s * 1, .3, -.3)), [(0, oa * .2, oa * 1.0), (oa * .7, oa * .35, oa * 1.0), (oa * 1.2, oa * .1, oa * .7)]), 6, peau())
        else:
            t.anneaux(loft(o0, V((s * .35, .25, 1)), [(0, oa * .5, oa * .22), (oa * .8, oa * .38, oa * .12), (oa * 1.6, oa * .08, oa * .05)]), 5, peau())
        if e.get("defenses"):
            nz = 2 if e["defenses"] == 2 else 1; Pd = debut + dd.normalized() * tl * (.55 if e["defenses"] == 2 else .5) + V((s * tw * .5, 0, -th * .4))
            sz = [(0, .035 * nz, .035 * nz), (.18 * nz, .028 * nz, .028 * nz), (.42 * nz, .012 * nz, .012 * nz)]
            dirv = V((s * .25, -.6, .6)) if e["defenses"] == 2 else V((s * .3, -.5, .8))
            tu = Tas(); tu.anneaux(loft(Pd, dirv, sz), 5, lambda p, i, a: lin("D9D1BC")); t.V += tu.V; t.C += tu.C; t.F += [tuple(i + len(t.V) - len(tu.V) for i in f) for f in tu.F]
        if e.get("cornes"):
            Pc = debut + dd.normalized() * tl * .1 + V((s * tw * .9, 0, th * .8)); hs = [(0, .03, .03), (.18, .024, .024), (.32, .018, .018), (.45, .008, .008)]
            tu = Tas(); tu.anneaux(loft(Pc, V((s * 1, -.1, .55)), hs), 5, lambda p, i, a: lin("D8CDB0")); t.V += tu.V; t.C += tu.C; t.F += [tuple(i + len(t.V) - len(tu.V) for i in f) for f in tu.F]
    if e.get("crinière"):
        t.anneaux(loft(piv + V((0, -.02, .02)), d, [(0, larg * 1.15, prof * 1.1), (cou * .6, larg * 1.05, prof * 1.0), (cou * 1.05, larg * .8, th * 1.5)]), 8, lambda p, i, a: lin("6E5028") * (1 + .35 * noise.noise(p * 14)), capuchon=False)
    tete = t.objet(nom + "_tete", pere, piv)
    # queue
    t = Tas(); ql = e["queue"]; pq = V((0, L / 2 - .02, zc + prof * .35)); qd = V((0, 1, -.25 if ql < .5 else -.7)); w = max(.012, larg * .1)
    t.anneaux(loft(pq, qd, [(0, w * 1.3, w * 1.3), (ql * .5, w, w), (ql, w * (2 if nom in ("lion",) else .8), w * (2 if nom in ("lion",) else .8))]), 6, lambda p, i, a: cd if i < 2 else cd * .7)
    queue = t.objet(nom + "_queue", pere, pq)
    # pattes : pivot à l'épaule / à la hanche, descend jusqu'au sol (z=0), deux coudes
    for nomp, y, s in (("avg", -L * .36, -1), ("avd", -L * .36, 1), ("arg", L * .36, -1), ("ard", L * .36, 1)):
        hip = V((s * larg * .72, y, zc - prof * .2)); lg = hip.z; t = Tas(); r = jambe
        sec = [(V((0, 0, 0)), r * 1.5), (V((0, .02 * (1 if y > 0 else -.6), -lg * .42)), r * 1.1), (V((0, .0 if y < 0 else .05, -lg * .75)), r * .85), (V((0, -.02, -lg)), r * 1.05)]
        ss = [(hip + c, V((rr, 0, 0)), V((0, rr * (1.25 if y > 0 else 1.1), 0))) for c, rr in sec]
        t.anneaux(ss, 7, lambda p, i, a: cc if p.z < H * .22 and nom != "elephant" else (cv * 1.15 if p.z < H * .3 else cd))
        t.objet(nom + "_p" + nomp, pere, hip)
    pere["marche"] = e["marche"]; pere["hauteur"] = H; pere["longueur"] = L
    return pere
for n, e in ESP.items(): faire(n, e)
# on les range côte à côte pour la planche
x = 0
for n, e in ESP.items():
    o = bpy.data.objects[n]; o.location = (x, 0, 0); x += e["L"] / 2 + 1.0 + (ESP[list(ESP)[list(ESP).index(n) + 1]]["L"] / 2 if list(ESP).index(n) < len(ESP) - 1 else 0)
bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/faune.blend", compress=True)
for n in ESP:
    bpy.ops.object.select_all(action="DESELECT"); o = bpy.data.objects[n]; loc = o.location.copy(); o.location = (0, 0, 0)
    o.select_set(True)
    for c in o.children: c.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{n}.glb", export_format="GLB", use_selection=True, export_yup=True)
    o.location = loc
print("faune ok")
