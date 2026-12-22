"""Squelette, poids, animations Marche et Attente, puis exports (HD, web, jeu)."""
import bpy, bmesh, json, math, sys, os, numpy as np
from mathutils import Vector, Quaternion, Matrix
sys.path.insert(0, '/home/claude/homo'); import loupe
WHO = sys.argv[1]
CFG = {"homme": ("export", "homo_heidelbergensis", 1.0), "femme": ("export_f", "femme_heidelbergensis", .945), "enfant": ("export_e", "enfant_heidelbergensis", .62)}
D, BASE, K = CFG[WHO]
D = "/home/claude/homo/" + D
OUT = f"/home/claude/homo/anim/{WHO}"; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=f"{D}/{BASE}.blend")
sc = bpy.context.scene
J = {k: (Vector(a), Vector(b)) for k, (a, b) in json.load(open(D + "/joints.json")).items()}
meshes = [o for o in sc.objects if o.type == "MESH"]
bpy.context.view_layer.update()
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.data.transform(mw); o.matrix_world = Matrix.Identity(4)
for o in list(sc.objects):
    if o.type == "EMPTY": bpy.data.objects.remove(o)
def active(o):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o

# ---------- armature ----------
PARENT = {"hips": None, "spine": "hips", "chest": "spine", "neck": "chest", "head": "neck"}
for s in "LR":
    PARENT.update({f"upperarm.{s}": "chest", f"forearm.{s}": f"upperarm.{s}", f"hand.{s}": f"forearm.{s}",
                   f"thigh.{s}": "hips", f"shin.{s}": f"thigh.{s}", f"foot.{s}": f"shin.{s}"})
PROPS = ("lance", "fruit")
GRIP = J["hand.R"][0].lerp(J["hand.R"][1], .5) + Vector((.012, -.012, 0))
for p in PROPS:
    PARENT[p] = "hand.R"; J[p] = (GRIP.copy(), GRIP + Vector((0, -.12, 0)))
arm = bpy.data.armatures.new("Squelette"); rig = bpy.data.objects.new("Squelette", arm); sc.collection.objects.link(rig)
active(rig); bpy.ops.object.mode_set(mode="EDIT")
for n in PARENT:
    b = arm.edit_bones.new(n); b.head, b.tail = J[n]
    if PARENT[n]: b.parent = arm.edit_bones[PARENT[n]]
bpy.ops.object.mode_set(mode="OBJECT")
NAMES = list(PARENT)
RAD = {"hips": .13, "spine": .11, "chest": .15, "neck": .058, "head": .09, "upperarm": .05, "forearm": .038, "hand": .035, "thigh": .07, "shin": .045, "foot": .035, "lance": 0, "fruit": 0}
HEADZ = J["head"][0].z; NECKZ = J["neck"][0].z; HIPZ = J["hips"][0].z; SHZ = J["upperarm.L"][0].z; CHZ = J["chest"][0].z
def segdist(P, a, b):
    a = np.array(a); ab = np.array(b) - a
    t = np.clip((P - a) @ ab / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * ab, axis=1)

def body_weights(P):
    S = np.full((len(P), len(NAMES)), 9.0)
    for i, n in enumerate(NAMES):
        base = n.split(".")[0]
        S[:, i] = segdist(P, *J[n]) - RAD[base] * K
        x, z = P[:, 0], P[:, 2]
        if "." in n:
            side = 1 if n.endswith("L") else -1
            S[x * side < 0, i] = 9
        if base in ("upperarm", "forearm", "hand"):
            S[np.abs(x) < .125 * K, i] = 9; S[z > SHZ + .07 * K, i] = 9
        if base in ("thigh", "shin", "foot"):
            S[z > HIPZ + .08 * K, i] = 9
            S[(np.abs(x) > .27 * K) & (z > .35 * K), i] = 9
        if base in PROPS: S[:, i] = 9
        if base == "head": S[z < HEADZ - .06 * K, i] = 9
        if base == "neck": S[(z < NECKZ - .06 * K) | (z > HEADZ + .06 * K), i] = 9
    W = np.exp(-(S - S.min(1, keepdims=True)) / (.011 * K))
    W /= W.sum(1, keepdims=True)
    h = np.clip((P[:, 2] - (HEADZ - .015 * K)) / (.035 * K), 0, 1)[:, None]
    one = np.zeros(len(NAMES)); one[NAMES.index("head")] = 1
    return W * (1 - h) + one * h

def finalize(o, W):
    top = np.argsort(-W, axis=1)[:, :4]
    groups = [o.vertex_groups.new(name=n) for n in NAMES]
    for v in range(len(W)):
        tot = W[v, top[v]].sum()
        for g in top[v]:
            w = W[v, g] / tot
            if w > .004: groups[g].add([v], float(w), "REPLACE")
    md = o.modifiers.new("Squelette", "ARMATURE"); md.object = rig; o.parent = rig

def smooth_w(o, W, it):
    E = np.array([e.vertices[:] for e in o.data.edges])
    deg = np.bincount(E.ravel(), minlength=len(W))[:, None]
    for _ in range(it):
        A = np.zeros_like(W); np.add.at(A, E[:, 0], W[E[:, 1]]); np.add.at(A, E[:, 1], W[E[:, 0]])
        W = .4 * W + .6 * A / np.maximum(deg, 1)
    return W

def only(n, N):
    W = np.zeros((N, len(NAMES))); W[:, NAMES.index(n)] = 1; return W
def mix(pairs, N):
    W = np.zeros((N, len(NAMES)))
    for n, w in pairs: W[:, NAMES.index(n)] += w
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)

for o in meshes:
    P = np.array([v.co for v in o.data.vertices]); N = len(P); n = o.name
    if n == "Corps":
        finalize(o, smooth_w(o, body_weights(P), 8))
    elif n.startswith(("Oeil", "Cils", "Sourcils", "Barbe", "Moustache")):
        finalize(o, only("head", N))
    elif n.startswith("Cheveux"):
        t = np.clip((P[:, 2] - (CHZ - .04 * K)) / (HEADZ - CHZ + .04 * K), 0, 1)
        back = np.clip((P[:, 1] - .02 * K) / (.06 * K), 0, 1)
        hw = np.clip(t + (1 - back), 0, 1)
        finalize(o, mix([("head", hw), ("chest", (1 - hw))], N))
    elif n in ("Jupe", "Pagne", "Lien"):
        depth = np.clip((HIPZ + .06 * K - P[:, 2]) / (.30 * K), 0, 1)
        sideL = np.clip(.5 + P[:, 0] / (.12 * K), 0, 1)
        th = depth * .85
        finalize(o, mix([("hips", 1 - th), ("thigh.L", th * sideL), ("thigh.R", th * (1 - sideL))], N))
    elif n == "Bandeau":
        a = np.clip((P[:, 2] - (HIPZ + .06 * K)) / (.22 * K), 0, 1)
        finalize(o, mix([("spine", 1 - a), ("chest", a)], N))
    else:
        finalize(o, body_weights(P))

# ---------- accessoires : épieu en bois et fruit ----------
def objet(name, verts, faces, colfn, bone):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    ca = me.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(me.vertices): ca.data[i].color = (*colfn(v.co), 1)
    for p in me.polygons: p.use_smooth = True
    me.materials.append(bpy.data.materials["Cuir"]); finalize(o, only(bone, len(verts))); meshes.append(o)
LL = 1.95 if WHO != "enfant" else 1.0
prof = [(-.45, .004), (-.43, .011), (-.2, .015), (.1, .0165), (.3, .018), (.45, .012), (.55, .0008)]
Vl, Fl = [], []
for t, r in prof:
    for k in range(10):
        a = k / 10 * 2 * math.pi
        Vl.append(GRIP + Vector((math.cos(a) * r, -t * LL, math.sin(a) * r)))
for i in range(len(prof) - 1):
    for k in range(10):
        a = i * 10 + k; b = i * 10 + (k + 1) % 10; Fl.append((a, a + 10, b + 10, b))
objet("Lance", Vl, Fl, lambda p: tuple(c * (.75 + .4 * math.sin(p.y * 37 + p.x * 900) ** 2) for c in ((.09, .045, .018) if (GRIP.y - p.y) < .45 * LL else (.025, .012, .006))), "lance")
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.027); bm.verts.ensure_lookup_table()
Vf = [GRIP + Vector((.016, -.012, -.012)) + v.co * (1 + .18 * math.sin(v.co.x * 300) * math.cos(v.co.z * 240)) for v in bm.verts]
Ff = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
objet("Fruit", Vf, Ff, lambda p: (.16, .018, .02), "fruit")

# ---------- animations ----------
rig.animation_data_create()
REST = {b.name: b.bone.matrix_local.to_quaternion() for b in rig.pose.bones}
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
def pose(frame, rots, lift=Vector((0, 0, 0))):
    for b in rig.pose.bones:
        q = Quaternion()
        for ax, deg in rots.get(b.name, []): q = Quaternion(ax, math.radians(deg)) @ q
        b.rotation_mode = "QUATERNION"
        b.rotation_quaternion = REST[b.name].inverted() @ q @ REST[b.name]
        b.location = (0, 0, 0)
        if b.name in PROPS: b.scale = (.001,) * 3
    bpy.context.view_layer.update()
    # le pied le plus bas touche le sol
    low = min(rig.pose.bones[f"foot.{s}"].head.z - J[f"foot.{s}"][0].z for s in "LR")
    h = rig.pose.bones["hips"]
    h.location = REST["hips"].inverted() @ (Vector((0, 0, -low)) + lift)
    for b in rig.pose.bones:
        b.keyframe_insert("rotation_quaternion", frame=frame)
        if b.name in PROPS: b.keyframe_insert("scale", frame=frame)
    h.keyframe_insert("location", frame=frame)

def walk(f, n):
    p = f / n * 2 * math.pi; R = {}
    for s, off, sg in (("L", 0, 1), ("R", math.pi, -1)):
        q = p + off
        th = -25 * math.cos(q) - 3
        kn = 6 + 56 * max(0, -math.sin(q)) ** 1.4 + 11 * max(0, math.sin(q)) ** 2 * max(0, math.cos(q))
        R[f"thigh.{s}"] = [(X, th)]
        R[f"shin.{s}"] = [(X, th + kn)]
        R[f"foot.{s}"] = [(X, -(th + kn) * .0 + th + kn + (-(th + kn) * .85 - 12 * max(0, math.cos(q + 2.6))))]
        sw = 17 * math.cos(q)
        R[f"upperarm.{s}"] = [(Y, 11 * sg), (X, sw + 2)]
        R[f"forearm.{s}"] = [(Y, 11 * sg), (X, sw - 14 - 11 * max(0, -math.cos(q)))]
        R[f"hand.{s}"] = [(Y, 11 * sg), (X, sw - 18 - 11 * max(0, -math.cos(q)))]
    tw = 5 * math.cos(p)
    R["hips"] = [(Z, tw), (X, 3)]; R["spine"] = [(Z, 0), (X, 8)]; R["chest"] = [(Z, -tw), (X, 9)]
    R["neck"] = [(Z, -tw * .4), (X, 3)]; R["head"] = [(X, -1 + 1.5 * math.cos(2 * p))]
    return R

def to_world(R):
    """les angles ci-dessus sont exprimés dans le monde ; chaque os reçoit la différence avec son parent"""
    G = {}
    for n in NAMES:
        q = Quaternion()
        if n in R:
            for ax, deg in R[n]: q = Quaternion(ax, math.radians(deg)) @ q
        elif PARENT[n]: q = G[PARENT[n]].copy()
        G[n] = q
    out = {}
    for n in NAMES:
        loc = (G[PARENT[n]].inverted() @ G[n]) if PARENT[n] else G[n]
        ax, an = loc.to_axis_angle()
        out[n] = [(ax, math.degrees(an))]
    return out

def idle(f, n):
    p = f / n * 2 * math.pi; br = math.sin(p * 3); R = {}
    look = 32 * math.sin(p) ** 3
    R["hips"] = [(Y, 1.6 * math.sin(p)), (X, 0)]
    R["spine"] = [(X, 3 + .6 * br)]; R["chest"] = [(X, 5 - 1.4 * br), (Z, look * .15)]
    R["neck"] = [(X, 2), (Z, look * .5)]; R["head"] = [(X, 5 * math.sin(p * 2)), (Z, look)]
    for s, sg in (("L", 1), ("R", -1)):
        R[f"thigh.{s}"] = [(Y, -1.0 * sg), (X, -3)]; R[f"shin.{s}"] = [(X, 4)]; R[f"foot.{s}"] = [(X, 0)]
        a = (13 + .8 * br) * sg
        R[f"upperarm.{s}"] = [(Y, a), (X, 1)]; R[f"forearm.{s}"] = [(Y, a), (X, -11)]; R[f"hand.{s}"] = [(Y, a), (X, -13)]
    return R

def action(name, fn, n, step):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    rig.animation_data.action = act
    for f in range(0, n + 1, step): pose(f + 1, to_world(fn(f, n)))
    slot = rig.animation_data.action_slot
    rig.animation_data.action = None
    tr = rig.animation_data.nla_tracks.new(); tr.name = name
    st = tr.strips.new(name, 1, act)
    if slot and hasattr(st, "action_slot"): st.action_slot = slot
    tr.mute = True
    return act, slot
sc.render.fps = 30
dur = 28 if WHO == "enfant" else 34
a_idle = action("Attente", idle, 240, 6)
a_walk = action("Marche", walk, dur, 1)
exec(open("/home/claude/homo/actions.py").read())
for t in rig.animation_data.nla_tracks: t.mute = False

def sel():
    bpy.ops.object.select_all(action="DESELECT")
    for o in sc.objects:
        if o.type in ("MESH", "ARMATURE"): o.select_set(True)
def glb(path):
    sel(); bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True)
def fbx(path):
    sel(); bpy.ops.export_scene.fbx(filepath=path, use_selection=True, path_mode="COPY", embed_textures=True, colors_type="SRGB",
                                    add_leaf_bones=False, bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=True)
def tris(): return sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.objects if o.type == "MESH")
def save(path):
    for t in rig.animation_data.nla_tracks: t.mute = True
    rig.animation_data.action = a_walk[0]
    if a_walk[1]: rig.animation_data.action_slot = a_walk[1]
    sc.frame_start = 1; sc.frame_end = dur + 1; sc.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
    rig.animation_data.action = None
    for b in rig.pose.bones: b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0); b.scale = (1, 1, 1)
    for t in rig.animation_data.nla_tracks: t.mute = False
save(f"{OUT}/{WHO}_anime.blend")
fbx(f"{OUT}/{WHO}_HD_anime.fbx"); glb(f"{OUT}/{WHO}_HD_anime.glb"); print("HD", tris())

SEGS = {"homme": {"Cheveux": 8, "Cheveux_volume": 7, "Barbe": 5, "Moustache": 4, "Sourcils": 4, "Cils_G": 3, "Cils_D": 3, "Poils_corps": 4},
        "femme": {"Cheveux": 12, "Cheveux_volume": 10, "Sourcils": 4, "Cils_G": 3, "Cils_D": 3}}
SEGS["enfant"] = SEGS["femme"]
def thin(o, segs, keep, widen, ringstep):
    """garde une mèche sur `keep`, élargit, et saute des anneaux"""
    me = o.data; nv = (segs + 1) * 3
    n = len(me.vertices) // nv
    co = [v.co.copy() for v in me.vertices]
    col = [tuple(c.color) for c in me.color_attributes["Couleur"].data]
    vg = [[(g.group, g.weight) for g in v.groups] for v in me.vertices]
    rings = sorted(set(list(range(0, segs + 1, ringstep)) + [segs]))
    V, F, C, G = [], [], [], []
    for k in range(0, n, keep):
        s = len(V)
        for r in rings:
            idx = [k * nv + r * 3 + j for j in range(3)]
            ce = (co[idx[0]] + co[idx[1]] + co[idx[2]]) / 3
            for i in idx: V.append(ce + (co[i] - ce) * widen); C.append(col[i]); G.append(vg[i])
        for r in range(len(rings) - 1):
            for j in range(3):
                a = s + r * 3 + j; b = s + r * 3 + (j + 1) % 3
                F.append((a, b, b + 3, a + 3))
    new = bpy.data.meshes.new(o.name + "_l"); new.from_pydata([tuple(v) for v in V], [], F); new.update()
    ca = new.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(C): ca.data[i].color = c
    for p in new.polygons: p.use_smooth = True
    for m in me.materials: new.materials.append(m)
    names = [g.name for g in o.vertex_groups]
    o.data = new
    o.vertex_groups.clear()
    gs = [o.vertex_groups.new(name=x) for x in names]
    for i, l in enumerate(G):
        for g, w in l: gs[g].add([i], w, "REPLACE")
    ca = o.data.color_attributes
    ca.active_color = ca["Couleur"]; ca.render_color_index = 0
def ruban(o, segs, keep, large, rings, profil, tors=.45, court=0):
    """mèches plates posées sur le crâne : trois fois plus de cheveux pour le même nombre de triangles qu'avec des tubes"""
    import random; rnd = random.Random(5)
    me = o.data; nv = (segs + 1) * 3; n = len(me.vertices) // nv
    co = loupe.lire(me).reshape(n, segs + 1, 3, 3).mean(2)
    col = [tuple(c.color) for c in me.color_attributes["Couleur"].data]
    vg = [[(g.group, g.weight) for g in v.groups] for v in me.vertices]
    axe = Vector((0, .012 * K, HEADZ + .062 * K)); V, F, C, G = [], [], [], []
    seuls = set()
    if o.name == "Barbe":                                                  # pas de poils perdus sur le cou ou les joues
        ra = co[::keep, 0]; di = np.linalg.norm(ra[:, None] - ra[None], axis=2); seuls = {int(i) * keep for i in np.where((di < .010).sum(1) < 7)[0]}
    for k in range(0, n, keep):
        if k in seuls: continue
        s = len(V); pts = [Vector(co[k, r]) for r in rings]
        if (pts[-1] - pts[0]).length < court: continue
        ecart = lambda p: Vector((p.x, p.y - axe.y, max(p.z - axe.z, 0))).length
        if o.name.startswith("Cheveux") and (max(p.z for p in pts) > pts[0].z + .012 * K or (pts[0].z > HEADZ + .04 * K and max(ecart(p) for p in pts) > ecart(pts[0]) + .055 * K)): continue        # épis
        tw = rnd.uniform(-tors, tors); ton = rnd.uniform(.8, 1.25); la = large * rnd.uniform(.7, 1.3)
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            d = p - axe; d.z = max(d.z, -.02 * K); d = (d - t * d.dot(t)).normalized(); w = t.cross(d); w = Quaternion(t, tw) @ w
            e = i / (len(pts) - 1); q = p + d * .0012
            for sg in (-1, 1):
                V.append(q + w * (sg * la * profil[i])); c = col[k * nv + rings[i] * 3]; u = ton * (.62 + .75 * e); u = min(u, .098 / max(c[0] + c[1] + c[2], 1e-6)); C.append((c[0] * u, c[1] * u, c[2] * u, 1)); G.append(vg[k * nv + rings[i] * 3])
        for i in range(len(pts) - 1):
            a = s + i * 2; F.append((a, a + 1, a + 3, a + 2))
    new = bpy.data.meshes.new(o.name + "_r"); new.from_pydata([tuple(v) for v in V], [], F); new.update()
    # les faces regardent vers l'extérieur
    f0 = new.polygons[0]; vers = sum(1 if (p.center - axe).dot(p.normal) > 0 else -1 for p in new.polygons)
    if vers < 0: new.flip_normals()
    ca = new.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(C): ca.data[i].color = c
    for p in new.polygons: p.use_smooth = True
    for m in me.materials: new.materials.append(m)
    names = [g.name for g in o.vertex_groups]; o.data = new; o.vertex_groups.clear(); gs = [o.vertex_groups.new(name=x) for x in names]
    for i, l in enumerate(G):
        for g, w in l: gs[g].add([i], w, "REPLACE")
    ca = o.data.color_attributes; ca.active_color = ca["Couleur"]; ca.render_color_index = 0
LOUPE = (HEADZ - .065, HEADZ - .045, 3.0 if WHO != "enfant" else 2.4)
def deci(o, target):
    t = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if t <= target: return
    if o.name == "Corps": loupe.grossir(o.data, *LOUPE)
    active(o); m = o.modifiers.new("d", "DECIMATE"); m.ratio = target / t
    bpy.ops.object.modifier_move_to_index(modifier="d", index=0); bpy.ops.object.modifier_apply(modifier="d")
    if o.name == "Corps": loupe.remettre(o.data, *LOUPE)

# originaux des mèches pour la version jeu
orig = {n: bpy.data.objects[n].data.copy() for n in SEGS[WHO]}
origw = {n: [[(g.group, g.weight) for g in v.groups] for v in bpy.data.objects[n].data.vertices] for n in SEGS[WHO]}
bodies = {n: o for n, o in ((o.name, o) for o in sc.objects if o.type == "MESH") if n not in SEGS[WHO]}
keep_orig = {n: o.data.copy() for n, o in bodies.items()}
# --- version web
WEB = {"Cheveux": (5, 2.1, 2), "Cheveux_volume": (6, 2.1, 2), "Barbe": (4, 1.8, 1), "Moustache": (2, 1.3, 1), "Sourcils": (2, 1.4, 1), "Cils_G": (2, 1.2, 1), "Cils_D": (2, 1.2, 1), "Poils_corps": (12, 1.8, 2)}
for n, s in SEGS[WHO].items(): thin(bpy.data.objects[n], s, *WEB[n])
for n, o in bodies.items():
    deci(o, {"Lance": 200, "Fruit": 100, "Corps": 26000, "Jupe": 4000, "Pagne": 4000, "Bandeau": 3500, "Lien": 1000}.get(n, 900))
glb(f"{OUT}/{WHO}_web.glb"); print("WEB", tris())
# --- version jeu
for n, s in SEGS[WHO].items():
    o = bpy.data.objects[n]
    names = [g.name for g in o.vertex_groups]
    o.data = orig[n]; o.vertex_groups.clear()
    gs = [o.vertex_groups.new(name=x) for x in names]
    for i, l in enumerate(origw[n]):
        for g, w in l: gs[g].add([i], w, "REPLACE")
    if n in ("Poils_corps", "Cils_G", "Cils_D", "Moustache"): bpy.data.objects.remove(o); continue
    q = segs = s
    if n == "Cheveux": ruban(o, q, 7, .0068 * (K + .1), (0, q // 4, q * 5 // 8, q), (.80, 1.1, .85, .10))
    elif n == "Cheveux_volume": ruban(o, q, 9, .0040 * (K + .1), (0, q // 3, q * 2 // 3, q), (.8, 1, .7, .1), .8)
    elif n == "Barbe": ruban(o, q, 4, .0021, (0, 2, q), (.8, 1, .12), 1.0, .0062)
    else: ruban(o, q, 3, .00085, (0, q), (1, .3), .8)
# le corps du jeu repart du modèle fin, puis on recuit couleur et relief du fin vers le léger (paupières, lèvres, oreilles restent nettes)
corps = bodies["Corps"]; corps.data = keep_orig["Corps"].copy(); deci(corps, 9000)
fin = bpy.data.objects.new("Corps_fin", keep_orig["Corps"].copy()); sc.collection.objects.link(fin)
active(corps); loupe.grossir(corps.data, LOUPE[0], LOUPE[1], 2.5)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.003); bpy.ops.object.mode_set(mode="OBJECT")
loupe.remettre(corps.data, LOUPE[0], LOUPE[1], 2.5)
sc.render.engine = "CYCLES"; sc.cycles.samples = 4
nm = bpy.data.materials.new("Peau_PBR_jeu"); nm.use_nodes = True; nt = nm.node_tree; bs = nt.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value = .55; bs.inputs["Specular IOR Level"].default_value = .32
corps.data.materials.clear(); corps.data.materials.append(nm)
md = [m for m in corps.modifiers if m.type == "ARMATURE"]
for m in md: m.show_viewport = m.show_render = False
res = {}
for nom, kind, taille in (("jeu_couleur", "DIFFUSE", 2048), ("jeu_normale", "NORMAL", 1024)):
    im = bpy.data.images.new(nom, taille, taille, alpha=False)
    if kind == "NORMAL": im.colorspace_settings.name = "Non-Color"
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; nt.nodes.active = t
    bpy.ops.object.select_all(action="DESELECT"); fin.select_set(True); corps.select_set(True); bpy.context.view_layer.objects.active = corps
    kw = dict(type=kind, margin=10, use_clear=True, use_selected_to_active=True, cage_extrusion=.006 * K, max_ray_distance=.02 * K)
    if kind == "DIFFUSE": kw["pass_filter"] = {"COLOR"}
    bpy.ops.object.bake(**kw); im.pack(); res[kind] = t
nt.links.new(res["DIFFUSE"].outputs[0], bs.inputs["Base Color"]); nn = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(res["NORMAL"].outputs[0], nn.inputs["Color"]); nt.links.new(nn.outputs[0], bs.inputs["Normal"])
for m in md: m.show_viewport = m.show_render = True
bpy.data.objects.remove(fin); bpy.data.materials["Peau_PBR"].name = "Peau_PBR_fin"; nm.name = "Peau_PBR"
for n, o in bodies.items():
    if n == "Corps": continue
    deci(o, {"Lance": 140, "Fruit": 80, "Jupe": 900, "Pagne": 900, "Bandeau": 700, "Lien": 240, "Oeil_G": 999, "Oeil_D": 999}.get(n, 90))
bpy.data.orphans_purge(do_recursive=False)
for img in bpy.data.images:
    if img.size[0] > 1024 and not img.name.startswith('jeu_'): img.scale(1024, 1024); img.pack()
# un seul objet
obs = [o for o in sc.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in obs: o.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects["Corps"]
bpy.ops.object.join(); j = bpy.context.object; j.name = WHO.capitalize() + "_jeu"
v = bpy.data.materials["Poils"]; v.use_backface_culling = False
me = j.data; slots = [m.name for m in me.materials]
pbr = slots.index("Peau_PBR")
yeux = [i for i, n in enumerate(slots) if n.startswith("Oeil")]; mo = bpy.data.materials[slots[yeux[0]]]; mo.name = "Oeil"; mo.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .14
idx = [0 if p.material_index == pbr else 2 if p.material_index in yeux else 1 for p in me.polygons]
me.materials.clear(); me.materials.append(bpy.data.materials["Peau_PBR"]); me.materials.append(v); me.materials.append(mo)
me.polygons.foreach_set("material_index", idx); me.update()
print("JEU", tris(), "materiaux", len(j.data.materials))
glb(f"{OUT}/{WHO}_jeu.glb"); fbx(f"{OUT}/{WHO}_jeu.fbx"); save(f"{OUT}/{WHO}_jeu.blend")

