"""Les individus : des formes clés (shape keys) sur chaque personnage. Le moteur les dose pour chaque personne.
Dans Blender : Propriétés > Données > Formes clés, on pousse les curseurs. python3 variantes.py homme|femme|enfant"""
import bpy, sys, math, numpy as np
from mathutils import Vector
WHO = sys.argv[1]; H = f"/home/claude/homo/anim/{WHO}"
bpy.ops.wm.open_mainfile(filepath=f"{H}/{WHO}_jeu.blend")
rig = bpy.data.objects["Squelette"]; B = rig.data.bones
hz = B["hips"].head_local.z; U = hz / .93; HEAD = np.array(B["head"].head_local)
M = HEAD + np.array((0, -.108, -.008)) * (U if WHO != "enfant" else .86 * U / .94)
M = HEAD + np.array({"homme": (0, -.109, -.008), "femme": (0, -.103, -.007), "enfant": (0, -.093, -.006)}[WHO])
F = {"homme": 1.0, "femme": .93, "enfant": .84}[WHO]                  # taille du visage
SHZ = B["upperarm.L"].head_local.z; LARG = abs(B["upperarm.L"].head_local.x); NECK = B["neck"].head_local.z

import json
REP = json.load(open({"homme": "/home/claude/homo/export", "femme": "/home/claude/homo/export_f", "enfant": "/home/claude/homo/export_e"}[WHO] + "/joints.json"))
OEIL = np.array(REP["oeil"][0]); RO = np.linalg.norm(np.array(REP["oeil"][1]) - OEIL); BOUCHE = np.array(REP["bouche"][0])

def prepare(o):
    n = len(o.data.vertices); P = np.empty(n * 3); o.data.vertices.foreach_get("co", P); P = P.reshape(n, 3)
    noms = [g.name for g in o.vertex_groups]; W = {}
    for v in o.data.vertices:
        for g in v.groups: W.setdefault(noms[g.group], np.zeros(n))[v.index] = g.weight
    poil = np.zeros(n, bool)
    if o.name.endswith("_jeu"):
        for p in o.data.polygons:
            if p.material_index == 1: poil[list(p.vertices)] = True
    # le pagne et le bandeau : tous les îlots de maillage qui ne sont ni le corps, ni les poils, sous le cou
    habit = np.zeros(n, bool)
    if o.name.endswith("_jeu"):
        par = np.arange(n)
        def rac(i):
            while par[i] != i: par[i] = par[par[i]]; i = par[i]
            return i
        for e in o.data.edges:
            a, b = rac(e.vertices[0]), rac(e.vertices[1])
            if a != b: par[a] = b
        # les coutures UV dupliquent des sommets : on recolle par position
        vu = {}
        for i in range(n):
            c = tuple(np.round(P[i], 5))
            if c in vu: a, b = rac(i), rac(vu[c]); par[a] = b
            else: vu[c] = i
        R = np.array([rac(i) for i in range(n)]); ca = o.data.color_attributes.active_color; L = np.array([sum(ca.data[i].color[:3]) for i in range(n)])
        for k in np.unique(R[poil]):
            q = (R == k) & poil
            if (np.median(L[q]) > .09 and P[q, 2].mean() < NECK - .04) or (hz - .35 * U < P[q, 2].mean() < hz + .2 * U and np.ptp(P[q, 0]) > .05): habit |= q        # le cuir (clair) et le lien à la taille
        poil = poil & ~habit
        print("habit", habit.sum(), "poils", poil.sum())
    return P, W, poil, habit

def radial(P, W, coefs, bosse={}):
    """écarte la chair de l'axe de chaque os ; "bosse" concentre l'effet au milieu du muscle (position, largeur)"""
    D = np.zeros_like(P)
    for nom, w in W.items():
        base = nom.split(".")[0]; k = coefs.get(base, 0)
        if not k: continue
        a = np.array(B[nom].head_local); b = np.array(B[nom].tail_local); ab = b - a
        t = np.clip((P - a) @ ab / (ab @ ab), 0, 1); r = P - a - t[:, None] * ab
        f = np.ones(len(P))
        if base in bosse: m, s = bosse[base]; f = .25 + 1.1 * np.exp(-((t - m) / s) ** 2)
        L = np.linalg.norm(r, axis=1); lim = np.minimum(1, .16 * U / np.maximum(L, 1e-6))
        D += (w * k * f * lim)[:, None] * r
    return D

def tache(P, c, s, symetrique=False):
    """poids gaussien autour d'un repère du visage ; renvoie aussi le côté"""
    Q = P.copy(); cote = np.ones(len(P))
    if symetrique: cote = np.where(Q[:, 0] < 0, -1.0, 1.0); Q[:, 0] = np.abs(Q[:, 0])
    return np.exp(-(((Q - c) / s) ** 2).sum(1)), cote
def v(x, y, z): return M + np.array((x, y, z)) * F
def s(x, y, z): return np.array((x, y, z)) * F

def autour(P, q, k):
    """vêtements : élargis d'un bloc autour de l'axe du corps, ils ne se déchirent pas"""
    D = np.zeros_like(P); D[q, 0] = P[q, 0] * k; D[q, 1] = (P[q, 1] - .012) * k * 1.15; return D

def formes(P, W, poil, habit):
    n = len(P); z = lambda a: np.zeros(n) if a not in W else W[a]
    tete = np.clip(z("head") * 1.2, 0, 1); bras = np.clip(sum(z(f"{a}.{c}") for a in ("upperarm", "forearm", "hand") for c in "LR"), 0, 1)
    K = {}
    K["Corpulence"] = radial(P, W, {"hips": .20, "spine": .25, "chest": .13, "neck": .13, "upperarm": .18, "forearm": .09, "thigh": .20, "shin": .10, "foot": .03})
    w, _ = tache(P, M + s(0, .035, -.01), s(.09, .07, .05), False); K["Corpulence"][:, 0] += w * tete * P[:, 0] * .14      # les joues
    K["Muscle"] = radial(P, W, {"chest": .09, "neck": .20, "upperarm": .28, "forearm": .19, "thigh": .15, "shin": .15},
                         {"upperarm": (.5, .3), "forearm": (.25, .35), "thigh": (.45, .35), "shin": (.3, .22)})
    for nom, k in (("Corpulence", .21), ("Muscle", .055)):
        K[nom][habit] = autour(P, habit, k)[habit]
    D = np.zeros_like(P)                                                  # le ventre
    w = np.exp(-((P[:, 2] - (hz + .13 * U)) / (.11 * U)) ** 2 - (P[:, 0] / (.12 * U)) ** 2) * np.clip((.02 - P[:, 1]) / .07, 0, 1) * (1 - bras) * (1 - tete)
    D[:, 1] = -.065 * U * w; D[:, 2] = -.012 * U * w; K["Ventre"] = D
    D = np.zeros_like(P)                                                  # largeur d'épaules et de cage
    r = np.clip((P[:, 2] - (hz + .08 * U)) / (SHZ - hz - .14 * U), 0, 1); haut = 1 - np.clip((P[:, 2] - SHZ - .02) / (.09 * U), 0, 1)
    D[:, 0] = .13 * np.where(bras > .5, np.sign(P[:, 0]) * LARG, np.clip(P[:, 0], -LARG, LARG)) * np.where(bras > .5, 1, r * haut) * (1 - tete)
    D[:, 1] = .07 * (P[:, 1] - .012) * r * haut * (1 - bras) * (1 - tete); K["Carrure"] = D
    D = np.zeros_like(P)
    w = np.exp(-((P[:, 2] - (hz - .04 * U)) / (.12 * U)) ** 2) * (1 - bras)
    D[:, 0] = .11 * w * np.clip(P[:, 0], -.2 * U, .2 * U); D[:, 1] = .05 * w * (P[:, 1] - .012); K["Hanches"] = D
    if WHO == "femme":                                                    # la grossesse : un ventre rond, porté bas
        D = np.zeros_like(P)
        q = ((P[:, 2] - (hz + .115 * U)) / (np.where(P[:, 2] > hz + .115 * U, .150, .115) * U)) ** 2 + (P[:, 0] / (.145 * U)) ** 2
        w = np.exp(-q ** 1.35) * np.clip((.055 - P[:, 1]) / .10, 0, 1) * (1 - bras) * (1 - tete)
        D[:, 1] = -.165 * U * w; D[:, 2] = -.022 * U * w; D[:, 0] = .42 * P[:, 0] * w; K["Grossesse"] = D
    # ----- le visage -----
    face = tete * ~poil if False else tete
    def local(c, rayon, dep, sym=True):
        w, cote = tache(P, v(*c), s(*rayon), sym); D = np.outer(w * face, np.array(dep) * F)
        if sym: D[:, 0] *= cote
        return D
    K["Machoire"] = local((.052, .052, -.018), (.030, .045, .030), (.016, 0, -.004))
    K["Menton"] = local((0, .010, -.040), (.028, .035, .022), (0, -.014, -.012), False)
    K["Arcade"] = local((.030, .002, .082), (.034, .030, .014), (.002, -.011, -.003)) + local((0, 0, .084), (.016, .03, .012), (0, -.006, -.002), False)
    w, cote = tache(P, v(0, -.012, .034), s(.020, .022, .022), False)
    D = np.zeros_like(P); D[:, 0] = w * face * (P[:, 0] - M[0]) * .55; D[:, 1] = -w * face * .012 * F; D[:, 2] = -w * face * .004 * F; K["Nez"] = D
    K["Pommettes"] = local((.052, .022, .036), (.022, .028, .018), (.011, -.007, .002))
    w, _ = tache(P, v(0, .02, .02), s(.14, .13, .13), False)
    D = np.zeros_like(P); D[:, 2] = np.where(P[:, 2] < M[2] + .045 * F, (P[:, 2] - M[2] - .045 * F) * .22, (P[:, 2] - M[2] - .045 * F) * .06) * face * (P[:, 2] > M[2] - .09 * F)
    D[:, 0] = -(P[:, 0] - M[0]) * .05 * face; K["VisageLong"] = D
    D = np.zeros_like(P)
    w, _ = tache(P, v(0, .004, -.002), s(.024, .018, .012), False); D[:, 0] = w * face * (P[:, 0] - M[0]) * .35; D[:, 1] = -w * face * .006; D[:, 2] = w * face * np.sign(P[:, 2] - M[2]) * .0035; K["Levres"] = D
    # ----- le regard et la parole : dosés par le moteur à chaque instant, pas par l'hérédité -----
    D = np.zeros_like(P); chair = PEAU if len(PEAU) == n else np.zeros(n, bool)
    for cote in (1, -1):
        c = OEIL * [cote, 1, 1]; q = P - c; d = np.linalg.norm(q, axis=1); e = np.degrees(np.arctan2(q[:, 2], -q[:, 1])); u = RO / .0128
        pres = np.clip((RO + .0095 * u - d) / (.0040 * u), 0, 1) * np.clip((.0210 * u - np.abs(q[:, 0])) / (.0060 * u), 0, 1) * (q[:, 1] < 0) * chair
        ang = np.where(e > 2, -np.clip((66 - e) / 40, 0, 1) * 41, np.where(e > -50, np.clip((e + 50) / 28, 0, 1) * 3.0, 0)) * pres; a = np.radians(ang)
        ny = q[:, 1] * np.cos(a) + q[:, 2] * np.sin(a); nz = -q[:, 1] * np.sin(a) + q[:, 2] * np.cos(a); D[:, 1] += ny - q[:, 1]; D[:, 2] += nz - q[:, 2]
    K["Paupieres"] = D
    D = np.zeros_like(P); q = (P - BOUCHE) / F
    w = np.clip(-q[:, 2] / .0016, 0, 1) * np.exp(-(q[:, 0] / .036) ** 4) * np.clip((.080 - q[:, 1]) / .05, 0, 1) * np.clip((q[:, 2] + .075) / .03, 0, 1) * tete
    D[:, 2] = -.0095 * F * w; D[:, 1] = .0020 * F * w; K["Parole"] = D
    # ----- les poils -----
    barbe = poil & (P[:, 2] < M[2] + .016 * F) & (P[:, 1] < M[1] + .075) & (np.abs(P[:, 0]) < .085) & (P[:, 2] > M[2] - .17) & (WHO == "homme")
    chev = poil & ~barbe & ((P[:, 1] > HEAD[1] - .02) | (np.abs(P[:, 0]) > .075 * F))
    D = np.zeros_like(P)                                                  # cheveux plus longs (+) ou plus courts (-)
    pend = np.clip((M[2] + .09 * F - P[:, 2]) / (.18 * F), 0, 1.4) * chev
    D[:, 2] = -.10 * F * pend; D[:, 1] = .015 * pend; K["Cheveux"] = D
    D = np.zeros_like(P)
    c = HEAD + np.array((0, .005, .075 * F)); r = P - c; L = np.maximum(np.linalg.norm(r, axis=1), 1e-6)
    D = r / L[:, None] * (np.clip((L - .075 * F) / (.04 * F), 0, 1) * .032 * F * chev * (P[:, 2] > NECK - .08))[:, None]; K["Volume"] = D
    D = np.zeros_like(P)
    pend = np.clip((M[2] + .012 - P[:, 2]) / .07, 0, 1.5) * barbe
    D[:, 2] = -.042 * pend; D[:, 1] = -.006 * pend; K["Barbe"] = D
    return K

n = 0
for o in [x for x in bpy.data.objects if x.type == "MESH" and (x.name.endswith("_jeu") or x.name == "Cape")]:
    P, W, poil, habit = prepare(o); PEAU = np.zeros(len(P), bool)
    if o.name.endswith('_jeu'):
        for p in o.data.polygons:
            if p.material_index == 0: PEAU[list(p.vertices)] = True
    K = formes(P, W, poil, habit)
    if o.data.shape_keys: o.shape_key_clear()
    o.shape_key_add(name="Base", from_mix=False)
    for nom, D in K.items():
        k = o.shape_key_add(name=nom, from_mix=False); k.slider_min = -1; k.slider_max = 1.4
        k.data.foreach_set("co", (P + D).astype(np.float32).ravel()); k.value = 0
        if o.name.endswith("_jeu"): n += 1
rig.animation_data.action = None
for b in rig.pose.bones: b.rotation_mode = "QUATERNION"; b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0); b.scale = (1, 1, 1)
etat = [(t, t.mute) for t in rig.animation_data.nla_tracks]
for t, _ in etat: t.mute = False
def sel():
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.context.scene.objects:
        if o.type in ("MESH", "ARMATURE"): o.select_set(True)
sel(); bpy.ops.export_scene.gltf(filepath=f"{H}/{WHO}_jeu.glb", export_format="GLB", use_selection=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_morph=True, export_morph_normal=True, export_morph_animation=False)
sel(); bpy.ops.export_scene.fbx(filepath=f"{H}/{WHO}_jeu.fbx", use_selection=True, path_mode="COPY", embed_textures=True, colors_type="SRGB", add_leaf_bones=False, bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=True)
for t, m in etat: t.mute = m
for o in bpy.data.objects:
    if o.type == "MESH" and o.data.shape_keys:
        for k in o.data.shape_keys.key_blocks: k.value = 0
bpy.ops.wm.save_as_mainfile(filepath=f"{H}/{WHO}_jeu.blend", compress=True)
print("variantes", WHO, n, "formes")
