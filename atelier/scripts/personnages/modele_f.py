import bpy, bmesh, numpy as np, math, random, sys, os
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
sys.path.insert(0, "/home/claude/homo")
import forme_f as forme
import loupe
from oeil import oeil
random.seed(23)
OUT = "/home/claude/homo/export_f"; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def new_obj(name, verts, faces):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], [list(map(int, f)) for f in faces]); me.update()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob
def active(ob):
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
def mod(ob, kind, **kw):
    m = ob.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    active(ob); bpy.ops.object.modifier_apply(modifier=m.name)
def recalc(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
def smooth(ob):
    for p in ob.data.polygons: p.use_smooth = True

# ---------- corps ----------
v, f = forme.mesh()
body = new_obj("Corps", v, f); recalc(body)
mod(body, "SMOOTH", factor=0.5, iterations=4)
tri = len(body.data.polygons)
loupe.grossir(body.data, 1.455, 1.475, 3.2); mod(body, "DECIMATE", ratio=min(1, 150000 / tri)); loupe.remettre(body.data, 1.455, 1.475, 3.2)
smooth(body)
print("tri corps", tri, "->", len(body.data.polygons))

def lerp(a, b, t): return a + (b - a) * t
def lin(h):
    c = np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def fb(p, s, o=0.0): return noise.fractal(Vector((p[0]*s+o, p[1]*s, p[2]*s)), 1.0, 2.0, 4)
def blob(p, c, r, mirror=True):
    x = abs(p[0]) if mirror else p[0]
    d = math.sqrt(((x-c[0])/r[0])**2 + ((p[1]-c[1])/r[1])**2 + ((p[2]-c[2])/r[2])**2)
    t = min(max((1.35 - d) / 0.7, 0), 1); return t*t*(3-2*t)
def segd(p, a, b):
    a, b, p = Vector(a), Vector(b), Vector(p); ab = b - a
    t = min(max((p-a).dot(ab)/ab.length_squared, 0), 1); return (p - a - ab*t).length, t

SKIN = lin("86563F"); DARK = lin("5E3828"); RED = lin("824638"); LIP = lin("7A4038"); PALE = lin("A87258")
DIRT = lin("4A3526"); HAIR = lin("17110D"); SCAR = lin("B98674")
def skin_color(p, n):
    c = SKIN.copy()
    c = lerp(c, DARK, min(max(fb(p, 14) * 0.9 + 0.15, 0), 1) * 0.55)
    c = lerp(c, PALE, min(max(fb(p, 38, 9) * 1.2, 0), 1) * 0.35)
    c = c * (1 + fb(p, 260, 3) * 0.16)
    x, y, z = abs(p[0]), p[1], p[2]
    for ctr, r, col, a in (((0, -.118, 1.545), (.024, .018, .016), RED, .65), ((.047, -.082, 1.553), (.026, .03, .02), RED, .35),
                           ((.083, .01, 1.565), (.016, .026, .032), RED, .55), ((.029, -.092, 1.579), (.022, .016, .016), DARK, .55),
                           ((0, -.106, 1.5135), (.027, .014, .006), LIP, .62), ((0, -.102, 1.504), (.023, .015, .0065), LIP, .5),
                           ((.078, -.1, 1.292), (.011, .015, .011), DARK, 1.0), ((.108, -.05, .5), (.045, .04, .055), DARK, .5),
                           ((.292, .06, 1.095), (.035, .035, .04), DARK, .6)):
        w = blob(p, ctr, r)
        if w: c = lerp(c, col, w * a)
    ce = Vector((forme.EYE[0], forme.EYE[1], forme.EYE[2])); de = (Vector((x, y, z)) - ce).length
    if de < forme.ER + .0060 and y < -.08: c = lerp(c, DARK, .45)
    if de < forme.ER + .0017: c = lerp(c, lin("1E0F0A"), .85)                 # bord des paupières, cils
    if y < -.085 and abs(z - 1.509) < .006:
        dm = min(segd((x, y, z), a, b)[0] for a, b in (((0, -.1075, 1.5093), (.010, -.1060, 1.5097)), ((.010, -.1060, 1.5097), (.020, -.0990, 1.5085)), ((.020, -.0990, 1.5085), (.028, -.0915, 1.5080))))
        if dm < .0030: c = lerp(c, lin("1F0C09"), .9 * (1 - (dm / .0030) ** 3))
    for ctr, r in (((.0098, -.112, 1.538), (.0042, .0065, .0030)),):
        w = blob(p, ctr, r)
        if w: c = lerp(c, lin("1F0C09"), w * .8)
    # paumes et plantes
    if x > .36 and z < .84 and n[0] * (1 if p[0] > 0 else -1) < -0.3: c = lerp(c, PALE, .6)
    # crasse : pieds, genoux, mains, taches
    d = 0.0
    if z < .55: d = max(d, (0.55 - z) / .55 * 1.1)
    d = max(d, blob(p, (.108, -.05, .49), (.07, .07, .09)))
    if x > .37 and z < .84: d = max(d, .65)
    d = max(d, min(max((fb(p, 11, 21) - .30) * 2.0, 0), .45))
    d *= min(max(0.75 + fb(p, 45, 5) * 1.1, 0), 1)
    c = lerp(c, DIRT, min(d, 1) * .78)
    # sourcils
    bz = 1.6015 + min(x, .036) * .24 - max(x-.04, 0) * .5
    br = max(0, 1 - ((z - bz) / .0058)**2) * (1 if .006 < x < .058 and y < -.07 else 0)
    if br: c = lerp(c, HAIR, br * .62 * min(max(.5 + fb(p, 650, 2) * 1.3, 0), 1))
    # ombre de barbe et cuir chevelu
    jaw = max(blob(p, (0, -.082, 1.487), (.045, .045, .022)), blob(p, (.052, -.03, 1.505), (.026, .06, .028)),
              blob(p, (0, -.108, 1.527), (.03, .014, .0075)))
    if blob(p, (0, -.104, 1.509), (.028, .016, .0085)) > .5: jaw *= .1
    jaw = max(jaw, blob(p, (.045, -.062, 1.512), (.032, .04, .03)) * .55)
    jaw = 0
    if jaw: c = lerp(c, HAIR, jaw * min(max(.55 + fb(p, 420, 11)*1.3, 0), 1) * .72)
    if scalp(p) > 0: c = lerp(c, HAIR, scalp(p) * .95)
    # pilosité légère torse / avant-bras / tibias
    h = max(blob(p, (0, -.11, 1.31), (.13, .06, .09), False), blob(p, (0, -.09, 1.04), (.035, .05, .13), False) * .8,
            blob(p, (.32, .0, 1.0), (.06, .08, .12)) * .8, blob(p, (.115, .0, .3), (.07, .09, .2)) * .6)
    h = blob(p, (.115, .0, .3), (.07, .09, .2)) * .25
    if h: c = lerp(c, HAIR, h * min(max(fb(p, 330, 31) * 1.7 - .05, 0), 1) * .65)
    # cicatrices
    for a, b, w in (((-.036, -.092, 1.536), (-.056, -.071, 1.517), .0013), ((.30, -.03, 1.07), (.345, -.045, .985), .003)):
        dd, t = segd(p, a, b); dd += fb(p, 190, 41) * w * .6
        if dd < w: c = lerp(c, SCAR, (1 - (dd / w)**2) * .8 * math.sin(math.pi * (.08 + .84 * t)))
    c = c * (1 - .32 * wrinkle(p))
    return np.clip(c, 0, 1)

def scalp(p):
    x, y, z = abs(p[0]), p[1], p[2]
    if z < 1.50 or z > 1.70 or x > .095: return 0.0
    # ligne d'implantation : basse sur le front, derrière les oreilles, nuque
    if y < -.045: lim = 1.628 + max(0, .03 - x) * .12 - max(0, x - .052) * .9
    elif y < .004: lim = 1.628 - (y + .045) / .049 * .05
    elif y < .032: lim = 1.600
    else: lim = 1.600 - min((y - .032) / .04, 1) * .072
    lim += fb(p, 90, 51) * .006
    return min(max((z - lim) / .006, 0), 1)

def wrinkle(p):
    x, y, z = abs(p[0]), p[1], p[2]; w = 0.0
    if y < -.055:
        for zz, am, wd in ((1.6215, 1.0, .036), (1.6285, .8, .03)):
            if x < wd: w = max(w, am * math.exp(-((z - zz - .0016*math.sin(x*190 + zz*900) + x*x*1.6) / .0010)**2) * (1 - (x/wd)**4))
        for a, b in (((.045, -.090, 1.580), (.057, -.077, 1.585)), ((.045, -.090, 1.577), (.056, -.077, 1.571)),
                     ((.017, -.095, 1.5695), (.040, -.088, 1.5665)), ((.0215, -.103, 1.540), (.036, -.089, 1.511)),
                     ((.007, -.100, 1.600), (.009, -.099, 1.614))):
            d, t = segd((x, y, z), a, b)
            if d < .004: w = max(w, math.exp(-(d/.0010)**2) * math.sin(math.pi*(.1 + .8*t)))
    return w

def paint(ob, fn):
    me = ob.data
    col = me.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, vt in enumerate(me.vertices):
        c = fn(vt.co, vt.normal); col.data[i].color = (c[0], c[1], c[2], 1)

nr = [v.normal.copy() for v in body.data.vertices]
for i, v in enumerate(body.data.vertices):
    p = v.co.copy()
    d = -.0011 * wrinkle(p) + noise.fractal(p*170, 1.0, 2.0, 3) * .00042 + noise.noise(p*55) * .00045
    v.co = p + nr[i] * d
body.data.update()
paint(body, skin_color)
bvh = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())

def vmat(name, rough, spec=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "Couleur"
    nt.links.new(a.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = spec
    return m
mskin = vmat("Peau", .55, .32)
nt = mskin.node_tree; bs = nt.nodes["Principled BSDF"]
tc = nt.nodes.new("ShaderNodeTexCoord"); bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = .55; bump.inputs["Distance"].default_value = .0014
n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 420; n1.inputs["Detail"].default_value = 4
vo = nt.nodes.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 520
ad = nt.nodes.new("ShaderNodeMath"); ad.operation = "ADD"
mu = nt.nodes.new("ShaderNodeMath"); mu.operation = "MINIMUM"; mu.inputs[1].default_value = .18
nt.links.new(tc.outputs["Object"], n1.inputs["Vector"]); nt.links.new(tc.outputs["Object"], vo.inputs["Vector"])
nt.links.new(vo.outputs["Distance"], mu.inputs[0]); nt.links.new(n1.outputs["Fac"], ad.inputs[0]); nt.links.new(mu.outputs[0], ad.inputs[1])
nt.links.new(ad.outputs[0], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], bs.inputs["Normal"]); body.data.materials.append(mskin)

# ---------- yeux ----------
eyes = []
for s in (1, -1):
    V, Fa, C = oeil(forme.ER - .0002, lin)
    e = new_obj("Oeil_G" if s > 0 else "Oeil_D", V, Fa); recalc(e); e.location = (forme.EYE[0]*s, forme.EYE[1], forme.EYE[2])
    col = e.data.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(C): col.data[i].color = (c[0], c[1], c[2], 1)
    smooth(e); e.data.materials.append(vmat("Oeil_" + str(s), .08, .6)); eyes.append(e)
bpy.context.view_layer.update()

# ---------- cheveux, barbe, poils : mèches en volume ----------
def strands(name, roots, length, width, droop, curl, jitter, flow, segs=6, lift=.35):
    V, Fa, C = [], [], []
    for p, n in roots:
        L = length(p) * random.uniform(.65, 1.3); w = width * random.uniform(.7, 1.35)
        d = (n * lift + flow(p) + Vector((random.gauss(0,1), random.gauss(0,1), random.gauss(0,1))) * jitter).normalized()
        q = p - n * .0015
        shade = random.uniform(.55, 1.7); warm = lin("2B1B10") if random.random() < .13 else HAIR
        phase = random.uniform(0, 6.3); side = d.cross(n)
        if side.length < 1e-4: side = Vector((1, 0, 0))
        side.normalize(); start = len(V)
        for i in range(segs + 1):
            t = i / segs
            r = w * (1 - t * .93)
            s2 = d.cross(side).normalized()
            for k in range(3):
                an = k * 2.094
                V.append(q + side * math.cos(an) * r + s2 * math.sin(an) * r * .6)
                C.append(np.clip(warm * shade * (.8 + .55 * t), 0, 1))
            d = (d + Vector((0, 0, -droop)) * (1/segs) + (side * math.sin(phase + t*9) + s2 * math.cos(phase + t*7)) * curl).normalized()
            q = q + d * (L / segs)
            hit, hn, _, dist = bvh.find_nearest(q)
            if hit is not None:
                depth = (q - hit).dot(hn)
                clear = .0022 + .006 * t
                if depth < clear and dist < .05:
                    q = q + hn * (clear - depth); d = (d - hn * min(d.dot(hn), 0)).normalized()
        for i in range(segs):
            for k in range(3):
                a = start + i*3 + k; b = start + i*3 + (k+1) % 3
                Fa.append((a, b, b+3, a+3))
    if name.startswith("Cheveux"):
        from mathutils.kdtree import KDTree
        nv = (segs+1)*3; ns = len(V)//nv
        cen = [[(V[k*nv+i*3] + V[k*nv+i*3+1] + V[k*nv+i*3+2]) / 3 for i in range(segs+1)] for k in range(ns)]
        guides = random.sample(range(ns), ns//16)
        kd = KDTree(len(guides))
        for j, g in enumerate(guides): kd.insert(cen[g][0], j)
        kd.balance()
        for k in range(ns):
            g = guides[kd.find(cen[k][0])[1]]
            if (cen[g][0] - cen[k][0]).length > .03: continue
            for i in range(1, segs+1):
                w = .82 * (i/segs) ** .7
                delta = (cen[g][i] - cen[k][i]) * w
                for j in range(3): V[k*nv+i*3+j] = V[k*nv+i*3+j] + delta
    ob = new_obj(name, V, Fa)
    col = ob.data.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(C): col.data[i].color = (c[0], c[1], c[2], 1)
    smooth(ob); ob.data.materials.append(mhair); return ob
mhair = vmat("Poils", .72, .10)

def sample(count, test):
    tris = []; acc = []; tot = 0
    me = body.data; me.calc_loop_triangles()
    for t in me.loop_triangles:
        c = sum((me.vertices[i].co for i in t.vertices), Vector()) / 3
        w = test(c)
        if w > 0: tot += t.area * w; tris.append(t); acc.append(tot)
    out = []
    import bisect
    for _ in range(count):
        t = tris[bisect.bisect(acc, random.random() * tot)]
        a, b, c = (me.vertices[i].co.copy() for i in t.vertices)
        u, v = random.random(), random.random()
        if u + v > 1: u, v = 1-u, 1-v
        out.append((a + (b-a)*u + (c-a)*v, t.normal.copy()))
    return out

def hair_flow(p):
    f = Vector((p.x * 5.0, .55 if p.y < -.04 and p.z > 1.62 else (p.y*4), -.55 - max(0, 1.62 - p.z)*4))
    if p.z > 1.645 and p.y < 0: f = Vector((p.x*9, .5, -.15))
    return f.normalized() * .95
def hair_len(p):
    if p.y < -.05 and abs(p.x) < .05: return .075
    if p.y < -.02: return .17
    return .21 + max(0, p.y) * .5
hair = [strands("Cheveux", sample(3600, scalp), hair_len, .0019, 1.9, .10, .13, hair_flow, 12, .28),
        strands("Cheveux_volume", sample(900, scalp), lambda p: hair_len(p)*.8, .0010, 1.4, .25, .28, hair_flow, 10, .5)]
def beard_w(p):
    x, y, z = abs(p.x), p.y, p.z
    w = max(blob(p, (0, -.082, 1.482), (.038, .038, .018)), blob(p, (.047, -.04, 1.497), (.024, .050, .024)),
            blob(p, (.064, -.008, 1.528), (.014, .018, .030)) * .6, blob(p, (.04, -.075, 1.512), (.018, .022, .018)) * .35,
            blob(p, (.018, -.095, 1.494), (.018, .016, .010)) * .8, blob(p, (0, -.045, 1.470), (.045, .045, .014)) * .5)
    if blob(p, (0, -.104, 1.508), (.029, .018, .0095)) > .25: return 0
    return w ** 1.6 * min(max(.75 + fb(p, 130, 91) * 1.3, .1), 1)
def must_w(p): return blob(p, (.017, -.105, 1.5225), (.012, .012, .0038)) if p.y < -.085 else 0
hair.append(strands("Sourcils", sample(230, lambda p: 1 if (.008 < abs(p.x) < .055 and p.y < -.085 and abs(p.z - (1.6025 + min(abs(p.x), .036)*.24 - max(abs(p.x)-.04, 0)*.5)) < .0042) else 0),
                    lambda p: .0075, .00024, .35, .1, .18, lambda p: Vector((1 if p.x > 0 else -1, 0, .12)), 4, .3))
for s in (1, -1):
    V = []
    roots = []
    for i in range(58):
        t = random.random()
        x = .0165 + t * .0255
        z = 1.5806 + .0058 * math.sin(math.pi * min(t*1.05, 1)) - .0016
        loc, nn, _, _ = bvh.find_nearest(Vector((x*s, -.0975, z)))
        roots.append((loc, Vector((0, -1, 0))))
    hair.append(strands("Cils_G" if s > 0 else "Cils_D", roots, lambda p: .0058, .00023, 1.0, 0, .12, lambda p: Vector((0, -.6, -.35)), 3, .5))
def body_w(p):
    return max(blob(p, (0, -.11, 1.31), (.12, .06, .08), False), blob(p, (0, -.09, 1.04), (.03, .05, .12), False) * .7,
               blob(p, (.32, .0, 1.0), (.06, .09, .12)) * .8, blob(p, (.115, .0, .3), (.07, .1, .2)) * .5,
               blob(p, (0, -.07, .92), (.06, .05, .05), False))
# ---------- pagne en peau (accessoire séparable) ----------
def hide_ring(name, nseg, rows, top=1.005, ln=.215, var=1.0, reach=.235):
    V, Fa = [], []
    for j in range(rows + 1):
        t = j / rows
        for i in range(nseg):
            a = i / nseg * 2 * math.pi
            drop = ln + var*.05 * math.sin(a*3 + 1) + var*.035 * noise.noise(Vector((math.cos(a)*5, math.sin(a)*5, 2)))
            z = top + .012*math.sin(a*2) - t * drop
            dirv = Vector((math.cos(a), math.sin(a), 0)); o = Vector((0, .012, z))
            # on cherche l'enveloppe : le plus loin du centre, bras exclus
            hit = bvh.ray_cast(o + dirv * (reach + (.05 * min(max((abs(math.sin(a)) - .55) / .25, 0), 1) if top > 1.1 else 0)), -dirv)
            r = (hit[0] - o).length if hit[0] is not None else .085
            r = min(max(r, .105), .19 if top > 1.1 else .3) + (.019 if top > 1.1 else .010) + t * .012 + .006 * math.sin(a*13 + t*3) * t
            V.append([a, r, z])
    # enveloppe tendue : lissage radial
    A = np.array(V).reshape(rows+1, nseg, 3)
    R = A[:, :, 1]
    for j in range(1, rows+1): R[j] = np.maximum(R[j], R[j-1] - .006)
    for _ in range(30):
        R = np.maximum(R, (np.roll(R, 1, 1) + np.roll(R, -1, 1)) / 2)
    P = [Vector((math.cos(a)*r, .012 + math.sin(a)*r, z + noise.noise(Vector((a*7, z*40, 0)))*.004)) for a, r, z in A.reshape(-1, 3)]
    for j in range(rows):
        for i in range(nseg):
            a = j*nseg+i; b = j*nseg+(i+1)%nseg
            Fa.append((a, a+nseg, b+nseg, b))
    return new_obj(name, P, Fa)
hide = hide_ring("Jupe", 120, 26, 1.01, .30, .4)
mod(hide, "SOLIDIFY", thickness=.006, offset=1.0)
def hc(p, n):
    c = lerp(lin("5A3C25"), lin("8A6A45"), min(max(fb(p, 18, 61)*1.1+.45, 0), 1))
    c = lerp(c, lin("2E2016"), min(max(fb(p, 60, 71)*1.4, 0), 1)*.7)
    return np.clip(c * (1 + fb(p, 300, 81)*.3), 0, 1)
paint(hide, hc); smooth(hide); mhide = vmat("Cuir", .85, .2); hide.data.materials.append(mhide)
bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.055, major_segments=120, minor_segments=10)
belt = bpy.context.object; belt.name = "Lien"
for vt in belt.data.vertices:
    a = math.atan2(vt.co.y, vt.co.x); base = Vector((math.cos(a), math.sin(a), 0)); off = vt.co - base
    i = int(((a % (2*math.pi)) / (2*math.pi)) * 120) % 120
    q = hide.data.vertices[2*120 + i].co
    r = math.hypot(q.x, q.y - .012) + .003
    tw = 1 + .25*math.sin(a*70 + math.atan2(off.z, off.x or 1e-6)*2)
    vt.co = Vector((math.cos(a)*(r + off.dot(base)*.09*tw), .012 + math.sin(a)*(r + off.dot(base)*.09*tw), 1.005 + .012*math.sin(a*2) - .02 + off.z*.11*tw))
paint(belt, lambda p, n: lin("2F2116") * (1 + fb(p, 200, 5)*.4)); smooth(belt); belt.data.materials.append(mhide)

top = hide_ring("Bandeau", 120, 14, 1.325, .125, .3, .158)
mod(top, "SOLIDIFY", thickness=.006, offset=1.0); paint(top, hc); smooth(top); top.data.materials.append(mhide)
for o in [hide, belt, top]: o["accessoire"] = True
root = bpy.data.objects.new("Homo_heidelbergensis_femme", None); sc.collection.objects.link(root)
for o in [body, hide, belt, top] + eyes + hair: o.parent = root
def interp(z, pts): return float(np.interp(z, [a for a, _ in pts], [b for _, b in pts]))
SX = ((0, 1.0), (.55, 1.0), (.93, 1.05), (1.12, .93), (1.30, .91), (1.40, .875), (1.50, .93), (1.8, .965))
def WARP(p):
    arm = min(max((abs(p.x) - .17) / .05, 0), 1) if .72 < p.z < 1.45 else 0
    nx = p.x * interp(p.z, SX)
    if arm: nx = nx * (1 - arm) + (abs(p.x) - .022) * math.copysign(1, p.x) * arm
    return Vector((nx, p.y * .97, p.z)) * .945
import sys; sys.path.insert(0, "/home/claude/homo"); from carrure import carrure
BASE_WARP = WARP
WARP = lambda p: BASE_WARP(carrure(p, 0.8))
for o in [body, hide, belt, top] + eyes + hair:
    mw = o.matrix_world.copy(); inv = mw.inverted()
    for vt in o.data.vertices: vt.co = inv @ WARP(mw @ vt.co)
# pieds au sol
zmin = min(v.co.z for v in body.data.vertices)
root.location.z = -zmin
H = max(v.co.z for v in body.data.vertices) - zmin
print("hauteur", H)
for o in [body, hide, belt, top] + eyes + hair:
    print(o.name, sum(len(p.vertices)-2 for p in o.data.polygons))
import json
J = {"hips":((0,.012,.93),(0,.012,1.07)), "spine":((0,.012,1.07),(0,.012,1.22)), "chest":((0,.012,1.22),(0,.02,1.43)),
     "neck":((0,.02,1.43),(0,0,1.52)), "head":((0,0,1.52),(0,0,1.70))}
for s, n in ((1, "L"), (-1, "R")):
    for k, (a, b) in {"upperarm":((.17,.018,1.385),(.292,.028,1.095)), "forearm":((.292,.028,1.095),(.375,-.012,.845)),
                      "hand":((.375,-.012,.845),(.42,-.025,.70)), "thigh":((.085,.015,.93),(.108,-.002,.50)),
                      "shin":((.108,-.002,.50),(.122,.028,.082)), "foot":((.122,.028,.082),(.137,-.11,.02))}.items():
        J[k+"."+n] = ((a[0]*s,a[1],a[2]), (b[0]*s,b[1],b[2]))
J["oeil"] = (forme.EYE, (forme.EYE[0], forme.EYE[1], forme.EYE[2] + forme.ER)); J["bouche"] = ((0, -.1080, 1.5093), (0, -.0940, 1.4880))
J = {k: [list(WARP(Vector(a))), list(WARP(Vector(b)))] for k, (a, b) in J.items()}
for v in J.values():
    v[0][2] += root.location.z; v[1][2] += root.location.z
json.dump(J, open(OUT + "/joints.json", "w"))
bpy.ops.wm.save_as_mainfile(filepath=OUT + "/femme_heidelbergensis.blend", compress=True)
