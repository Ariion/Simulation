# animations de vie : exécuté à l'intérieur de rig.py
H0 = J["hips"][0].z; U = H0 / .93                      # échelle du personnage (1 = homme)
HEAD0 = {n: J[n][0] for n in NAMES}
MOUTH = J["head"][0] + Vector((0, -.108, -.008)) * (U if WHO != "enfant" else .86)
def qx(a): return Quaternion(X, math.radians(a))
def qy(a): return Quaternion(Y, math.radians(a))
def qz(a): return Quaternion(Z, math.radians(a))
def V(x, y, z): return Vector((x, y, z)) * U
def ease(t): return t * t * (3 - 2 * t)
def track(t, keys):
    """interpolation douce entre des clés (temps 0..1, valeur)"""
    for (a, va), (b, vb) in zip(keys, keys[1:]):
        if a <= t <= b: return va.lerp(vb, ease((t - a) / max(b - a, 1e-6))) if isinstance(va, Vector) else va + (vb - va) * ease((t - a) / max(b - a, 1e-6))
    return keys[-1][1]

class Corps:
    def __init__(self, off, torso, roll=Quaternion()):
        self.off = off; self.G = {}
        for n in ("hips", "spine", "chest", "neck", "head"):
            self.G[n] = roll @ torso.get(n, Quaternion())
    def pos(self, n):
        if n == "hips": return HEAD0["hips"] + self.off
        p = PARENT[n]; return self.pos(p) + self.G[p] @ (HEAD0[n] - HEAD0[p])
    def point(self, bone, rest): return self.pos(bone) + self.G[bone] @ (rest - HEAD0[bone])
    def mouth(self): return self.point("head", MOUTH)
    def ik(self, a, b, c, target, pole):
        R = self.pos(a); r1 = HEAD0[b] - HEAD0[a]; r2 = HEAD0[c] - HEAD0[b]
        l1, l2 = r1.length, r2.length
        d = target - R; dist = min(max(d.length, abs(l1 - l2) + .01), l1 + l2 - .002); d.normalize()
        ca = (l1*l1 + dist*dist - l2*l2) / (2*l1*dist)
        side = (pole - d * pole.dot(d)).normalized()
        mid = R + d * l1 * ca + side * l1 * math.sqrt(max(0, 1 - ca*ca))
        self.G[a] = r1.rotation_difference(mid - R)
        self.G[b] = r2.rotation_difference(R + d * dist - mid)
    def main(self, s, target, pole=None, wrist=None):
        sg = 1 if s == "L" else -1
        self.ik(f"upperarm.{s}", f"forearm.{s}", f"hand.{s}", target, pole or Vector((sg * .8, .5, -.4)))
        self.G[f"hand.{s}"] = self.G[f"forearm.{s}"] @ (wrist or Quaternion())
    def pied(self, s, target, pole=None, tilt=0):
        sg = 1 if s == "L" else -1
        self.ik(f"thigh.{s}", f"shin.{s}", f"foot.{s}", target, pole or Vector((sg * .25, -1, 0)))
        self.G[f"foot.{s}"] = qz(sg * 8) @ qx(tilt)
    def libre(self, n, q): self.G[n] = q

ANK = J["foot.L"][0].z
def sol(s, x, y, lift=0): return Vector((x * U * (1 if s == "L" else -1), y * U, ANK + lift * U))
def torse(spine, chest=None, head=0, turn=0, hips=0, neck=None):
    chest = spine * 1.25 if chest is None else chest
    neck = (chest + head) / 2 if neck is None else neck
    return {"hips": qx(hips), "spine": qx(spine), "chest": qz(turn * .3) @ qx(chest), "neck": qz(turn * .6) @ qx(neck), "head": qz(turn) @ qx(head)}

def manger(t):
    bite = track(t, [(0, 0.), (.16, 1.), (.36, 1.), (.52, 0.), (1, 0.)])
    chew = math.sin(t * 2 * math.pi * 14) * (1 if .3 < t < .85 else 0)
    c = Corps(V(0, .06, 0) + Vector((0, 0, .17 * U - H0)), torse(8, 17, 8 + 12 * bite + 2 * chew, 18 * track(t, [(0, 0.), (.55, 0.), (.7, 1.), (.88, 1.), (1, 0.)]), -6))
    c.pied("L", sol("L", .20, -.40), Vector((.5, -.3, 1))); c.pied("R", sol("R", .13, -.44), Vector((-.5, -.3, 1)))
    lap = V(-.11, -.27, .30)
    c.main("R", lap.lerp(c.mouth() + V(-.045, -.055, -.065), bite), Vector((-1, .2, -.5)), qx(-15 * bite))
    c.main("L", V(.22, -.30, .38), Vector((1, .4, -.3)))
    return c, {"fruit": 1}

def boire(t):
    up = track(t, [(0, 0.), (.2, 0.), (.45, 1.), (.68, 1.), (.88, 0.), (1, 0.)])
    c = Corps(V(0, .10, 0) + Vector((0, 0, .40 * U - H0)), torse(26 - 16 * up, 44 - 30 * up, 12 - 22 * up, 0, 14 - 8 * up))
    c.pied("L", sol("L", .17, -.06)); c.pied("R", sol("R", .17, .04))
    m = c.mouth()
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V(.055 * sg, -.50, .10).lerp(m + V(.065 * sg, -.13, -.12), up), Vector((sg * .6, 0, -1)), qx(-35 - 15 * up))
    return c, {}

def cueillir(t):
    w = 2 * math.pi * t
    c = Corps(V(.025 * math.sin(w), .10, 0) + Vector((0, 0, .43 * U - H0)), torse(24 + 3 * math.sin(w * 2), 40, 16, 20 * math.sin(w), 12))
    c.pied("L", sol("L", .18, -.12)); c.pied("R", sol("R", .17, .06))
    for s, sg, off in (("R", -1, 0), ("L", 1, .5)):
        u = (t * 2 + off) % 1
        tgt = track(u, [(0, V(.13 * sg, -.24, .42)), (.3, V(.2 * sg, -.50, .14)), (.48, V(.17 * sg, -.52, .09)), (.75, V(.04 * sg, -.27, .36)), (1, V(.13 * sg, -.24, .42))])
        c.main(s, tgt, Vector((sg, .3, -.3)), qx(-20))
    return c, {"fruit": 1 if .24 < (t * 2) % 1 < .75 else 0}

def besoin(t):
    w = 2 * math.pi * t
    look = 48 * math.sin(w) ** 3
    c = Corps(V(0, .13, 0) + Vector((0, 0, .35 * U - H0)), torse(18, 28, -4 + 4 * math.sin(2 * w), look, 8))
    for s, sg in (("L", 1), ("R", -1)):
        c.pied(s, sol(s, .19, -.07), Vector((sg * .45, -1, .1)))
        c.main(s, V(.13 * sg, -.30, .47), Vector((sg, .3, -.6)), qx(-25))
    return c, {}

def dormir(t):
    br = math.sin(t * 2 * math.pi * 2)
    roll = qy(-90)
    local = {"hips": qx(6), "spine": qy(8) @ qx(15 + 1.2 * br), "chest": qy(10) @ qx(25 - 2 * br), "neck": qy(-6) @ qx(24), "head": qy(-16) @ qx(14)}
    c = Corps(Vector((0, 0, .2 * U - H0)), local, roll)
    for s, th, kn, ua, fa in (("L", -62, 22, -48, -128), ("R", -40, 38, -18, -96)):
        sg = 1 if s == "L" else -1
        adduct = qy(10 if s == "L" else 8)
        c.libre(f"thigh.{s}", roll @ adduct @ qx(th)); c.libre(f"shin.{s}", roll @ adduct @ qx(kn)); c.libre(f"foot.{s}", roll @ adduct @ qx(kn + 18))
        inw = qy((33 if s == "L" else 31) * sg)
        c.libre(f"upperarm.{s}", roll @ qx(ua) @ inw); c.libre(f"forearm.{s}", roll @ qx(fa) @ inw); c.libre(f"hand.{s}", roll @ qx(fa - 6) @ inw)
    return c, {"_sol": 1}

def affut(t):
    w = 2 * math.pi * t
    c = Corps(V(.02 * math.sin(w), .05, .012 * math.cos(2 * w)) + Vector((0, 0, .70 * U - H0)), torse(22, 33, -6, 10 * math.sin(w), 10))
    for s, off in (("L", 0), ("R", .5)):
        u = (t + off) % 1
        if u < .62: y = -.30 + .55 * (u / .62); lift = 0; tilt = 0
        else:
            k = (u - .62) / .38; y = .25 - .55 * ease(k); lift = .13 * math.sin(math.pi * k); tilt = 22 * math.sin(math.pi * k)
        c.pied(s, sol(s, .13, y - .02, lift), None, tilt)
    bob = .015 * math.sin(2 * w)
    c.main("R", V(-.27, -.02, .90 + bob), Vector((-.6, 1, -.2)))
    c.main("L", V(.17, -.32, .82 - bob), Vector((1, .2, -.5)))
    c.libre("lance", qz(3) @ qx(2))
    return c, {"lance": 1}

def lancer(t):
    hips = track(t, [(0, V(0, 0, -.04)), (.3, V(-.02, .12, -.08)), (.45, V(-.02, .10, -.09)), (.58, V(0, -.17, -.10)), (.75, V(0, -.20, -.14)), (1, V(0, 0, -.04))])
    tw = track(t, [(0, 0.), (.35, -38.), (.45, -40.), (.6, 22.), (.75, 30.), (1, 0.)])
    lean = track(t, [(0, 4.), (.4, -9.), (.6, 20.), (.75, 28.), (1, 4.)])
    tor = {"hips": qz(tw * .45), "spine": qz(tw * .7) @ qx(lean * .6), "chest": qz(tw) @ qx(lean), "neck": qz(tw * .35) @ qx(lean * .4), "head": qx(0)}
    c = Corps(hips, tor)
    fl = track(t, [(0, sol("L", .14, -.12)), (.3, sol("L", .14, -.15, .02)), (.45, sol("L", .15, -.38, .09)), (.56, sol("L", .15, -.46)), (.78, sol("L", .15, -.46)), (.9, sol("L", .14, -.28, .07)), (1, sol("L", .14, -.12))])
    c.pied("L", fl); c.pied("R", sol("R", .15, .20))
    sh = c.pos("upperarm.R")
    hand = track(t, [(0, V(-.30, -.10, .98)), (.3, V(-.32, .30, 1.58)), (.45, V(-.32, .32, 1.60)), (.55, V(-.24, -.18, 1.66)), (.66, V(-.08, -.58, 1.22)), (.8, V(.05, -.40, .85)), (1, V(-.30, -.10, .98))])
    c.main("R", hand, track(t, [(0, Vector((-.5, 1, -.2))), (.45, Vector((-1, .3, -.2))), (.66, Vector((-1, .2, .3))), (1, Vector((-.5, 1, -.2)))]))
    c.main("L", track(t, [(0, V(.22, -.25, .95)), (.4, V(.20, -.52, 1.42)), (.62, V(.34, .0, 1.05)), (.8, V(.36, .08, .95)), (1, V(.22, -.25, .95))]), Vector((1, .2, -.6)))
    c.libre("lance", qz(2) @ qx(track(t, [(0, 3.), (.3, -9.), (.55, -4.), (.62, 4.), (1, 3.)])))
    return c, {"lance": 1 if (t < .58 or t > .93) else 0}

def creuser(t):
    # coups de bâton à fouir : on lève, on plante, on fait levier
    lev = track(t, [(0, 0.), (.38, 1.), (.55, 0.), (.7, -.15), (1, 0.)])
    ang = track(t, [(0, 66.), (.38, 72.), (.55, 70.), (.72, 55.), (1, 66.)])
    c = Corps(V(0, .08 - .03 * lev, 0) + Vector((0, 0, (.74 + .05 * lev) * U - H0)), torse(24 - 12 * lev, 36 - 16 * lev, 14, 0, 10))
    c.pied("L", sol("L", .17, -.22)); c.pied("R", sol("R", .18, .16))
    hand = V(-.14, -.32, .82 + .20 * lev + (.04 if t > .6 and t < .85 else 0))
    a = math.radians(ang); d = Vector((0, -math.cos(a), -math.sin(a)))
    c.main("R", hand, Vector((-1, .5, -.2)), qx(25))
    c.main("L", hand - d * .27 * U + V(.12, 0, 0), Vector((1, .4, -.3)), qx(25))
    c.libre("lance", qx(ang))
    return c, {"lance": 1}

def feu(t):
    # accroupi : six coups de silex sur la pyrite, puis il souffle sur la braise
    coups = [.07 + i * .08 for i in range(6)]
    k = [(0, 1.)]
    for h in coups: k += [(h - .045, 1.), (h, 0.), (h + .012, 0.)]
    k += [(.56, .3), (1, 1.)]
    lev = track(t, k)
    souffle = track(t, [(0, 0.), (.56, 0.), (.66, 1.), (.90, 1.), (1, 0.)])
    air = math.sin(t * 2 * math.pi * 9) * souffle
    c = Corps(V(0, .13 - .07 * souffle, 0) + Vector((0, 0, (.40 - .04 * souffle) * U - H0)), torse(20 + 14 * souffle, 32 + 26 * souffle + 3 * air, 26 - 22 * souffle, 0, 4 + 8 * souffle))
    c.pied("L", sol("L", .22, -.14), Vector((.45, -1, .3))); c.pied("R", sol("R", .20, .05), Vector((-.45, -1, .3)))
    g = V(.07, -.37, .24).lerp(V(.14, -.40, .15), souffle)
    d = V(-.03, -.38, .27) + V(-.10, .04, .17) * lev
    d = d.lerp(V(-.14, -.40, .15), souffle)
    c.main("L", g, Vector((1, .3, -.2)), qx(10)); c.main("R", d, Vector((-1, .4, -.1)), qx(-20 * lev))
    return c, {}

def grelotter(t):
    # debout, voûté, les bras serrés contre la poitrine, tout le corps tremble ; il piétine un peu
    w = 2 * math.pi * t
    f = math.sin(w * 15); g = math.sin(w * 15 + 1.9)
    c = Corps(V(.004 * f, .045 + .004 * g, 0) + Vector((0, 0, .855 * U - H0)), torse(13 + .8 * g, 22 + 1.4 * f, 17 + 2.2 * g, 6 * math.sin(w) + 2.4 * f, 4))
    c.pied("L", sol("L", .09, -.03, .035 * max(0, math.sin(w * 2)) ** 3)); c.pied("R", sol("R", .09, .02, .035 * max(0, -math.sin(w * 2)) ** 3))
    for s, sg, h in (("L", 1, 0.), ("R", -1, .075)):
        m = c.point("chest", HEAD0["chest"] + V(-.095 * sg, -.205 - (.045 if s == "R" else 0), .035 + h))
        c.main(s, m + V(.008 * g * sg, 0, .010 * f), Vector((sg * .35, -.1, -1)), qx(-10))
    return c, {}

def racler(t):
    # à genoux sur la peau : les deux mains poussent un éclat de silex, trois longs passages
    u = (t * 3) % 1
    p = ease(u / .62) if u < .62 else 1 - ease((u - .62) / .38)
    leve = 0 if u < .62 else math.sin(math.pi * (u - .62) / .38)
    c = Corps(V(0, .15 - .07 * p, 0) + Vector((0, 0, (.35 + .02 * p) * U - H0)), torse(30 + 14 * p, 46 + 16 * p, 6 - 10 * p, 0, 12 + 8 * p))
    c.pied("L", sol("L", .20, -.13), Vector((.45, -1, .3))); c.pied("R", sol("R", .19, .16), Vector((-.3, -1, -.6)), 40)
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V(.085 * sg, -.33 - .24 * p, .06 + .09 * leve), Vector((sg, .35, .1)), qx(-25 + 15 * p))
    return c, {}

def decouper(t):
    # accroupi : la main gauche tire la peau ou la chair, la droite tranche en va-et-vient avec l'éclat
    w = 2 * math.pi * t
    va = math.sin(w * 5); tire = .5 - .5 * math.cos(w)
    c = Corps(V(.015 * math.sin(w), .15, 0) + Vector((0, 0, .38 * U - H0)), torse(28 + 3 * va * .4, 44 + 4 * va * .5, 20, -8 + 6 * math.sin(w), 12))
    c.pied("L", sol("L", .21, -.16), Vector((.45, -1, .3))); c.pied("R", sol("R", .20, .12), Vector((-.4, -1, -.4)), 30)
    c.main("L", V(.12 + .03 * tire, -.46 + .13 * tire, .24 + .14 * tire), Vector((1, .4, -.2)), qx(-10))
    c.main("R", V(-.05 + .045 * va, -.44 - .085 * va, .21 + .02 * math.cos(w * 5)), Vector((-1, .45, .1)), qx(-30 + 12 * va))
    return c, {}

def percuter(t):
    # casser l'os : la gauche le tient sur l'enclume, la droite lève la pierre et frappe, deux fois
    u = (t * 2) % 1
    h = track(u, [(0, .12), (.42, 1.), (.56, 1.), (.68, 0.), (.76, .06), (1, .12)])
    c = Corps(V(0, .14 - .03 * (1 - h), 0) + Vector((0, 0, (.39 + .02 * h) * U - H0)), torse(18 + 16 * (1 - h), 30 + 22 * (1 - h), 24 - 10 * h, -6 * h, 8))
    c.pied("L", sol("L", .22, -.14), Vector((.45, -1, .3))); c.pied("R", sol("R", .20, .10), Vector((-.4, -1, -.4)), 28)
    c.main("L", V(.17, -.43, .24), Vector((1, .3, -.2)), qx(5))
    c.main("R", V(-.03, -.42, .23).lerp(V(-.27, -.16, .95), h), Vector((-1, .4, -.35)), qx(-55 * h))
    return c, {}

def ramasser(t):
    # jambes pliées, dos incliné : il saisit à deux mains puis se relève avec la charge contre lui
    bas = track(t, [(0, 0.), (.42, 1.), (.56, 1.), (1, 0.)])
    pris = track(t, [(0, 0.), (.5, 0.), (1, 1.)])
    c = Corps(V(0, .02 + .15 * bas, 0) + Vector((0, 0, (.88 - .46 * bas) * U - H0)), torse(6 + 28 * bas - 9 * pris, 11 + 44 * bas - 13 * pris, 8 + 8 * bas, 0, 4 + 14 * bas))
    c.pied("L", sol("L", .17, -.13)); c.pied("R", sol("R", .17, .09))
    for s, sg in (("L", 1), ("R", -1)):
        repos = V(.27 * sg, -.05, .80).lerp(V(.16 * sg, -.34, .99), pris)
        c.main(s, repos.lerp(V(.15 * sg, -.50, .17), bas), Vector((sg, .45, -.25)), qx(-20))
    return c, {}

def pas_charge(c, t, amp=.23):
    for s, off in (("L", 0), ("R", .5)):
        u = (t + off) % 1
        if u < .6: y = -amp + 2 * amp * (u / .6); lift = 0; tilt = 0
        else:
            k = (u - .6) / .4; y = amp - 2 * amp * ease(k); lift = .10 * math.sin(math.pi * k); tilt = 16 * math.sin(math.pi * k)
        c.pied(s, sol(s, .115, y - .01, lift), None, tilt)

def porter(t):
    # la charge dans les bras : pas courts, buste un peu en arrière pour faire contrepoids
    w = 2 * math.pi * t; bob = .014 * math.cos(2 * w)
    c = Corps(V(.022 * math.sin(w), .02, bob) + Vector((0, 0, .875 * U - H0)), torse(-1, -3, 8, 0, 3))
    pas_charge(c, t)
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V(.17 * sg, -.35, 1.00 + bob * .6), Vector((sg, .5, -.5)), qx(-8))
    return c, {}

def porter_epaule(t):
    # un quartier sur l'épaule droite, tenu d'une main ; il penche du côté opposé
    w = 2 * math.pi * t; bob = .016 * math.cos(2 * w)
    tor = {"hips": qx(5), "spine": qy(-5) @ qx(9), "chest": qy(-9) @ qx(14), "neck": qy(2) @ qx(10), "head": qy(5) @ qx(4)}
    c = Corps(V(.03 * math.sin(w), .03, bob) + Vector((0, 0, .865 * U - H0)), tor)
    pas_charge(c, t)
    sh = c.pos("upperarm.R")
    c.main("R", sh + V(-.02, -.20, .19), Vector((-1, -.1, -.6)), qx(-25))
    c.main("L", V(.31, -.04 - .16 * math.sin(w), .86), Vector((1, .6, -.2)))
    return c, {}

def tirer(t):
    # il tire : tout le corps jeté en avant, la lanière sur l'épaule droite tenue à deux mains, la jambe arrière pousse
    w = 2 * math.pi * t; force = abs(math.sin(w))
    c = Corps(V(.025 * math.sin(w), -.07 - .035 * force, 0) + Vector((0, 0, (.79 - .015 * force) * U - H0)), torse(31 + 4 * force, 45 + 6 * force, -6, -3 * math.sin(w), 17 + 3 * force))
    for s, off in (("L", 0), ("R", .5)):
        u = (t + off) % 1
        if u < .68: y = -.20 + .64 * (u / .68); lift = 0; tilt = 26 * max(0, (u / .68 - .65) / .35)     # appui : le pied recule, le talon se lève
        else:
            k = (u - .68) / .32; y = .44 - .64 * ease(k); lift = .11 * math.sin(math.pi * k); tilt = 26 * (1 - k)
        c.pied(s, sol(s, .125, y, lift + .004 * tilt), None, tilt)
    sh = c.pos("upperarm.R")
    c.main("R", sh + V(.04, -.12, -.20), Vector((-1, .6, -.4)), qx(-10))
    c.main("L", sh + V(.11, -.17, -.31), Vector((1, .6, -.4)), qx(-5))
    return c, {}

def haler(t):
    # il hale à reculons, face à la charge : prise basse à deux mains, tout le poids du corps en arrière
    w = 2 * math.pi * t; force = max(0, math.sin(w * 1)) ** .8
    c = Corps(V(.02 * math.sin(w), .10 + .09 * force, 0) + Vector((0, 0, (.70 - .07 * force) * U - H0)), torse(34 - 16 * force, 46 - 24 * force, -18 + 6 * force, 3 * math.sin(w), 20 - 8 * force))
    for s, off in (("L", 0), ("R", .5)):
        u = (t + off) % 1
        if u < .7: y = .26 - .60 * (u / .7); lift = 0; tilt = 0                      # appui : le talon planté recule sous lui
        else:
            k = (u - .7) / .3; y = -.34 + .60 * ease(k); lift = .09 * math.sin(math.pi * k); tilt = -12 * math.sin(math.pi * k)
        c.pied(s, sol(s, .17, y, lift), None, tilt)
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V(.10 * sg, -.50 + .06 * force, .47 + .05 * force), Vector((sg, .4, -.2)), qx(-20))
    return c, {}

def forcer(t):
    # ça coince : les pieds calés, il tire de toutes ses forces et tremble, sans avancer
    w = 2 * math.pi * t; monte = .5 - .5 * math.cos(w); tremble = math.sin(w * 11) * monte
    c = Corps(V(.007 * tremble, .13 + .16 * monte, 0) + Vector((0, 0, (.68 - .12 * monte + .005 * tremble) * U - H0)), torse(32 - 28 * monte, 44 - 40 * monte, -14 + 20 * monte + 2 * tremble, 0, 20 - 16 * monte))
    c.pied("L", sol("L", .19, -.30), None, -6); c.pied("R", sol("R", .21, .14), None, 0)
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V(.10 * sg + .004 * tremble, -.49, .47 + .10 * monte), Vector((sg, .5, -.1)), qx(-20))
    return c, {}

def pousser(t):
    # derrière la bête : les deux mains à plat sur la croupe, le corps en oblique, les jambes qui poussent
    w = 2 * math.pi * t; force = max(0, math.sin(w))
    c = Corps(V(.02 * math.sin(w), -.04 - .09 * force, 0) + Vector((0, 0, (.68 - .02 * force) * U - H0)), torse(36 + 8 * force, 50 + 8 * force, -14, 0, 22 + 4 * force))
    for s, off in (("L", 0), ("R", .5)):
        u = (t + off) % 1
        if u < .7: y = -.16 + .62 * (u / .7); lift = 0; tilt = 30 * max(0, (u / .7 - .6) / .4)
        else:
            k = (u - .7) / .3; y = .46 - .62 * ease(k); lift = .10 * math.sin(math.pi * k); tilt = 30 * (1 - k)
        c.pied(s, sol(s, .16, y, lift + .004 * tilt), None, tilt)
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V(.14 * sg, -.56 - .03 * force, .55), Vector((sg, .3, -.3)), qx(-55))
    return c, {}

def souffler(t):
    # à bout : penché, les mains sur les cuisses, la poitrine qui se soulève
    r = math.sin(t * 2 * math.pi * 4)
    c = Corps(V(0, .13, 0) + Vector((0, 0, .80 * U - H0)), torse(30 - 3 * r, 44 - 6 * r, 4 + 5 * r, 10 * math.sin(t * 2 * math.pi), 16))
    c.pied("L", sol("L", .17, -.10)); c.pied("R", sol("R", .17, .03))
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V(.17 * sg, -.20, .60), Vector((sg, .4, .1)), qx(-10))
    return c, {}

def choyer(t):
    # enceinte : debout, le dos un peu cambré, une main sous le ventre qui caresse, l'autre au creux des reins
    r = math.sin(t * 2 * math.pi); r2 = math.sin(t * 4 * math.pi)
    c = Corps(V(.012 * r, .0, 0) + Vector((0, 0, .90 * U - H0)), torse(-5, -7 - .8 * r2, 4, 3 * r, 3 * r))
    c.pied("L", sol("L", .14, -.05)); c.pied("R", sol("R", .14, .04))
    c.main("R", V(-.045 + .07 * r, -.222, .975 + .02 * r2), Vector((-1, .3, -.3)), qz(48) @ qx(-8))
    c.main("L", V(.115, .125, 1.00), Vector((1, .5, -.15)), qx(30))
    return c, {}

def bercer(t):
    # debout, l'enfant contre elle : un bras sous la tête, l'autre sous le dos, elle le berce et le regarde
    r = math.sin(t * 2 * math.pi); r2 = math.sin(t * 4 * math.pi)
    c = Corps(V(.016 * r, .0, .004 * r2) + Vector((0, 0, .915 * U - H0)), torse(0, -1 + r2, 20, 4 * r, 2 * r))
    c.pied("L", sol("L", .12, -.03)); c.pied("R", sol("R", .12, .03))
    d = Vector((.016 * r * U, 0, .008 * r2))
    c.main("R", Vector((-.155, -.185, 1.012)) + d, Vector((-1, .45, -.35)), qz(62) @ qx(-6))
    c.main("L", Vector((.185, -.150, 1.082)) + d, Vector((1, .45, -.45)), qz(-66) @ qx(-4))
    return c, {}

def harpon(t):
    # dans l'eau : immobile, l'épieu pointé, puis un coup sec vers le bas et on relève la prise
    arme = track(t, [(0, 0.), (.55, 0.), (.66, 1.), (.71, 0.), (1, 0.)])
    coup = track(t, [(0, 0.), (.66, 0.), (.73, 1.), (.86, 1.), (1, 0.)])
    leve = track(t, [(0, 0.), (.80, 0.), (.90, 1.), (1, 0.)])
    veille = math.sin(t * 2 * math.pi * 2) * (1 - coup)
    c = Corps(V(.008 * veille, .07 - .06 * coup, 0) + Vector((0, 0, (.80 - .12 * coup + .06 * leve) * U - H0)), torse(18 + 12 * coup - 8 * leve, 28 + 18 * coup - 12 * leve, 22 + 4 * veille, 0, 10))
    c.pied("L", sol("L", .17, -.26)); c.pied("R", sol("R", .19, .17))
    ang = 52 + 10 * coup - 30 * leve + 4 * arme
    hand = V(-.17, -.20, 1.00).lerp(V(-.20, .02, 1.16), arme).lerp(V(-.13, -.47, .72), coup).lerp(V(-.18, -.22, 1.12), leve)
    a = math.radians(ang); d = Vector((0, -math.cos(a), -math.sin(a)))
    c.main("R", hand, Vector((-1, .5, -.2)), qx(20))
    c.main("L", hand + d * .30 * U + V(.13, 0, .02), Vector((1, .4, -.3)), qx(20))
    c.libre("lance", qx(ang))
    return c, {"lance": 1}

def attraper(t):
    # à la main : accroupi au bord, les doigts dans l'eau, sans bouger ; puis tout d'un coup
    vif = track(t, [(0, 0.), (.60, 0.), (.68, 1.), (.76, 1.), (1, 0.)])
    jet = track(t, [(0, 0.), (.68, 0.), (.76, 1.), (.88, .6), (1, 0.)])
    onde = math.sin(t * 2 * math.pi * 3) * (1 - jet)
    c = Corps(V(0, .13 - .06 * vif, 0) + Vector((0, 0, (.40 + .07 * jet) * U - H0)), torse(30 + 8 * vif - 14 * jet, 48 + 8 * vif - 22 * jet, 22 - 10 * jet, 0, 14))
    c.pied("L", sol("L", .24, -.16), Vector((.45, -1, .3))); c.pied("R", sol("R", .22, .10), Vector((-.4, -1, -.4)), 28)
    for s, sg in (("L", 1), ("R", -1)):
        c.main(s, V((.17 - .09 * vif) * sg + .012 * onde, -.52 - .08 * vif, .07).lerp(V(.10 * sg, -.36, .78), jet), Vector((sg, .35, .1)), qx(-15))
    return c, {}

def tailler(t):
    # assis, le bloc de silex dans la main gauche : trois coups obliques, puis il retourne et regarde
    u = (t * 4) % 1; frappe = t < .75
    h = track(u, [(0, .25), (.45, 1.), (.55, 1.), (.66, 0.), (.74, .1), (1, .25)]) if frappe else track(t, [(.75, .25), (.82, .05), (.95, .05), (1, .25)])
    vue = track(t, [(0, 0.), (.75, 0.), (.84, 1.), (.94, 1.), (1, 0.)])
    c = Corps(V(0, .06, 0) + Vector((0, 0, .17 * U - H0)), torse(12, 24 - 6 * vue, 26 - 12 * vue + 4 * (1 - h) * frappe, 0, -6))
    c.pied("L", sol("L", .20, -.40), Vector((.5, -.3, 1))); c.pied("R", sol("R", .13, -.44), Vector((-.5, -.3, 1)))
    c.main("L", V(.07, -.34, .36).lerp(V(.05, -.30, .56), vue), Vector((1, .3, -.2)), qz(25 * math.sin(t * 40) * vue))
    c.main("R", V(-.09, -.33, .38).lerp(V(-.30, -.12, .66), h), Vector((-1, .4, -.4)), qx(-40 * h))
    return c, {}

body = bpy.data.objects["Corps"]
def pose_vie(frame, c, props):
    G = dict(c.G)
    for n in ("lance", "fruit"):
        G.setdefault(n, G["hand.R"])
    for b in rig.pose.bones:
        n = b.name
        loc = (G[PARENT[n]].inverted() @ G[n]) if PARENT[n] else G[n]
        b.rotation_mode = "QUATERNION"
        q = REST[n].inverted() @ loc @ REST[n]
        if n in PREV: q.make_compatible(PREV[n])
        PREV[n] = q.copy(); b.rotation_quaternion = q; b.location = (0, 0, 0)
        if n in PROPS: b.scale = (1, 1, 1) if props.get(n) else (.001,) * 3
    h = rig.pose.bones["hips"]
    h.location = REST["hips"].inverted() @ c.off
    if props.get("_sol"):
        bpy.context.view_layer.update()
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); zm = float(np.percentile(co[2::3], 1.8)); ev.to_mesh_clear()
        h.location = REST["hips"].inverted() @ (c.off - Vector((0, 0, zm)))
    for b in rig.pose.bones:
        b.keyframe_insert("rotation_quaternion", frame=frame)
        if b.name in PROPS: b.keyframe_insert("scale", frame=frame)
    h.keyframe_insert("location", frame=frame)
PREV = {}
def action_vie(name, fn, n, step):
    PREV.clear()
    act = bpy.data.actions.new(name); act.use_fake_user = True
    rig.animation_data.action = act
    for f in range(0, n + 1, step):
        c, props = fn(f / n); pose_vie(f + 1, c, props)
    slot = rig.animation_data.action_slot; rig.animation_data.action = None
    tr = rig.animation_data.nla_tracks.new(); tr.name = name
    st = tr.strips.new(name, 1, act)
    if slot and hasattr(st, "action_slot"): st.action_slot = slot
    tr.mute = True
    return act

LISTE = [("Manger", manger, 150, 3), ("Boire", boire, 120, 3), ("Cueillette", cueillir, 150, 3), ("Dormir", dormir, 180, 6), ("Grelotter", grelotter, 90, 1), ("Ramasser", ramasser, 54, 2), ("Porter", porter, 34, 1), ("PorterEpaule", porter_epaule, 36, 1)]
if WHO != "enfant":
    LISTE += [("Affut", affut, 54, 2), ("Lancer", lancer, 72, 2), ("Besoin", besoin, 180, 6), ("Creuser", creuser, 54, 2), ("Feu", feu, 192, 3), ("Racler", racler, 108, 2), ("Decouper", decouper, 150, 2), ("Percuter", percuter, 72, 1), ("Harpon", harpon, 150, 2), ("Attraper", attraper, 132, 2), ("Tailler", tailler, 120, 1), ("Tirer", tirer, 48, 1), ("Haler", haler, 44, 1), ("Forcer", forcer, 72, 1), ("Pousser", pousser, 44, 1), ("Souffler", souffler, 96, 2), ("Choyer", choyer, 144, 2), ("Bercer", bercer, 120, 2)]
else:
    LISTE += [("Tailler", tailler, 120, 1)]
for a in LISTE: action_vie(*a)
