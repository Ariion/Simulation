"""La faune des Causses il y a 250 000 ans, neuf espèces : anatomie en champ de distance, pelage peint et cuit en texture,
touffes de poil, squelette commun et quatre allures. Avant = -Y, haut = Z, en mètres.   python3 betes.py loup lion …"""
import bpy, bmesh, math, random, sys, os, time
import numpy as np
from mathutils import Vector, Quaternion, noise
from skimage import measure
sys.path.insert(0, "/home/claude/homo"); import loupe
OUT = "/home/claude/animaux/v3"; V = lambda *a: Vector(a)
def lin(h):
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]; return np.array([x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c])
def pas_(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mel(a, b, t): return a + (b - a) * np.clip(t, 0, 1)[..., None]

class E_:
    """une espèce : os, capsules (os, a, b, ra, rb, k, aplatissement), détails"""
    def __init__(s): s.B, s.C, s.X = {}, [], []; s.vox = .008; s.tri = 5200; s.broute = (70, -25); s.poil = lambda p, n, os: (0, 0, 0)
    def os(s, n, p, a, b): s.B[n] = (p, V(*a), V(*b))
    def cap(s, o, a, b, ra, rb, k=None, ap=1.): s.C.append((o, np.array(a, float), np.array(b, float), ra, rb, k, ap))
    def deux(s, o, a, b, ra, rb, k=None, ap=1.):
        for x in (1, -1): s.cap(o, (a[0] * x, *a[1:]), (b[0] * x, *b[1:]), ra, rb, k, ap)
    def tronc(s, bassin, torse, cou, tete, queue):
        s.os("bassin", None, *bassin); s.os("torse", "bassin", *torse); s.os("cou", "torse", *cou); s.os("tete", "cou", *tete); s.os("queue", "bassin", *queue)
    def pattes(s, av, ar, rav, rar, pied, long=1., doigts=0, sabots=False):
        for c, sx in (("L", 1), ("R", -1)):
            for pre, pts, r, par in (("av", av, rav, "torse"), ("ar", ar, rar, "bassin")):
                P = [(sx * p[0], p[1], p[2]) for p in pts]
                s.os(f"{pre}1.{c}", par, P[0], P[1]); s.os(f"{pre}2.{c}", f"{pre}1.{c}", P[1], P[2]); s.os(f"{pre}3.{c}", f"{pre}2.{c}", P[2], P[3])
                m = [(P[0][i] + P[1][i]) / 2 for i in range(3)]
                s.cap(f"{pre}1.{c}", P[0], P[1], r[0], r[1], r[0] * .45, 1.35); s.cap(f"{pre}1.{c}", P[0], (m[0], m[1] + (.35 * r[0] if pre == "av" else -.25 * r[0]), m[2]), r[0] * .9, r[1] * 1.05, r[0] * .5, 1.4)
                if pre == "ar":                                                      # l'arrière de la cuisse et le pli du flanc
                    s.cap("ar1." + c, (P[0][0], P[0][1] + r[0] * .55, P[0][2] - r[0] * .15), [P[1][i] * .62 + P[2][i] * .38 for i in range(3)], r[0] * .62, r[1] * .86, r[0] * .6, 1.4)
                    s.cap("ar1." + c, (P[0][0] * .95, P[1][1] - r[0] * .10, P[0][2] - r[0] * .35), (P[1][0], P[1][1] + r[1] * .2, P[1][2] + r[1] * .4), r[0] * .50, r[1] * .80, r[0] * .75, 1.5)
                s.cap(f"{pre}2.{c}", P[1], P[2], r[1], r[2], r[1] * .5); s.cap(f"{pre}2.{c}", P[1], [P[1][i] * .55 + P[2][i] * .45 for i in range(3)], r[1] * 1.08, r[2] * 1.12, r[1] * .5)
                s.cap(f"{pre}3.{c}", P[2], P[2], r[2] * 1.18, r[2] * 1.18, r[2] * .4)
                b = (P[3][0], P[3][1], pied * .55); s.cap(f"{pre}3.{c}", P[2], b, r[2] * .95, r[3], r[2] * .5)
                if sabots: s.cap(f"{pre}3.{c}", (b[0], b[1] - pied * .1, pied * .62), (b[0], b[1] - pied * .28, pied * .16), r[3] * 1.02, r[3] * 1.28, r[3] * .3)
                else:
                    av_ = b[1] - pied * .95 * long; s.cap(f"{pre}3.{c}", (b[0], b[1] + pied * .15, pied * .42), (b[0], av_, pied * .30), pied * .42, pied * .36, pied * .3, .9)
                    for i in range(doigts):
                        u = (i - (doigts - 1) / 2) * pied * .34; s.cap(f"{pre}3.{c}", (b[0] + u, av_ + pied * .1, pied * .30), (b[0] + u * 1.12, av_ - pied * .26 + abs(u) * .4, pied * .20), pied * .20, pied * .16, pied * .06)

def espece(nom):
    e = E_()
    if nom == "loup":
        e.tronc(((0,.10,.60),(0,.38,.62)), ((0,.10,.60),(0,-.28,.62)), ((0,-.33,.66),(0,-.52,.82)), ((0,-.52,.82),(0,-.80,.76)), ((0,.46,.62),(0,.66,.34)))
        e.cap("torse",(0,-.26,.555),(0,.02,.555),.140,.118,None,1.28); e.cap("bassin",(0,.02,.565),(0,.33,.60),.108,.112,None,1.15); e.cap("torse",(0,-.27,.655),(0,.05,.645),.062,.06,.05); e.cap("bassin",(0,.05,.645),(0,.36,.645),.06,.07,.05)
        e.cap("torse",(0,-.36,.60),(0,-.36,.60),.10,.10,.06); e.cap("cou",(0,-.32,.635),(0,-.53,.805),.118,.088,.06,1.1); e.cap("cou",(0,-.42,.62),(0,-.53,.74),.085,.075,.06)
        e.cap("tete",(0,-.545,.835),(0,-.615,.822),.072,.062,.03); e.deux("tete",(.040,-.565,.800),(.026,-.63,.785),.042,.034,.03); e.cap("tete",(0,-.62,.812),(0,-.785,.775),.042,.0235,.03); e.cap("tete",(0,-.60,.772),(0,-.755,.752),.031,.0165,.018); e.cap("tete",(0,-.793,.783),(0,-.800,.780),.0145,.0125,.008)
        e.deux("tete",(.046,-.535,.880),(.060,-.520,.955),.0265,.0045,.012); e.cap("queue",(0,.42,.625),(0,.54,.50),.040,.052,.04); e.cap("queue",(0,.54,.50),(0,.67,.29),.054,.016,.04)
        e.pattes([(.072,-.25,.53),(.080,-.215,.365),(.076,-.245,.155),(.076,-.262,0)], [(.066,.33,.555),(.086,.235,.37),(.078,.40,.195),(.078,.355,0)], (.070,.036,.0215,.0205),(.095,.046,.0215,.020), .046, 1, 4)
        e.X = [("oeil",(.040,-.638,.833),.0085,"8A6A20")]; e.vox = .0062; e.tri = 4600; e.broute = (78, -38)
        d, m, c, n = (lin(x) for x in ("5E564B","8C7D68","C9BBA2","1A1613"))
        def peau(P, O):
            z = P[:,2]; y = P[:,1]; K = mel(np.tile(m,(len(P),1)), d, pas_(.60,.70,z) * (y > -.45)); K = mel(K, c, pas_(.50,.42,z) * (O["corps"] | O["cou"]) + pas_(.42,.30,z) * O["patte"] * .75); K = mel(K, c, O["tete"] * pas_(.792,.765,z) * .9 + O["tete"] * (np.abs(P[:,0]) > .035) * (y > -.62) * (z < .83) * .6)
            K = mel(K, d, O["tete"] * (y < -.60) * pas_(.80,.825,z) * .7); K = mel(K, n, O["tete"] * pas_(-.783,-.792,y)); K = mel(K, n, O["queue"] * pas_(.38,.30,z)); return mel(K, n, O["tete"] * (z > .925) * .5)
        e.poil = lambda p, n, os: (1.0, .055, .30) if os == "cou" else (.75, .038, .22) if os in ("torse","bassin") else (1.3, .060, .30) if os == "queue" else (.35, .022, .18) if os[:3] in ("av1","ar1") else (.25,.016,.15) if os == "tete" and p[1] > -.60 else (0,0,0)
    elif nom == "hyene":
        e.tronc(((0,.10,.66),(0,.38,.60)), ((0,.10,.66),(0,-.30,.74)), ((0,-.36,.78),(0,-.58,.95)), ((0,-.58,.95),(0,-.84,.87)), ((0,.45,.58),(0,.54,.36)))
        e.cap("torse",(0,-.27,.67),(0,.04,.62),.165,.142,None,1.2); e.cap("bassin",(0,.04,.62),(0,.33,.575),.138,.112,None,1.12); e.cap("torse",(0,-.30,.815),(0,.05,.725),.075,.06,.06); e.cap("bassin",(0,.05,.725),(0,.36,.635),.06,.06,.05)
        e.cap("torse",(0,-.38,.70),(0,-.38,.70),.12,.12,.08); e.cap("cou",(0,-.33,.77),(0,-.58,.935),.145,.108,.07,1.1); e.cap("cou",(0,-.36,.88),(0,-.56,1.01),.05,.045,.05)
        e.cap("tete",(0,-.595,.965),(0,-.68,.94),.088,.078,.04); e.deux("tete",(.052,-.625,.925),(.036,-.70,.90),.052,.044,.03); e.cap("tete",(0,-.69,.918),(0,-.815,.880),.058,.043,.035); e.cap("tete",(0,-.66,.872),(0,-.79,.845),.044,.031,.02); e.cap("tete",(0,-.848,.895),(0,-.852,.892),.0175,.0165,.012)
        e.deux("tete",(.070,-.59,1.03),(.094,-.58,1.090),.036,.026,.012); e.cap("queue",(0,.42,.60),(0,.50,.48),.034,.034,.03); e.cap("queue",(0,.50,.48),(0,.55,.33),.040,.018,.03)
        e.pattes([(.090,-.28,.65),(.097,-.245,.45),(.092,-.28,.195),(.092,-.30,0)], [(.078,.33,.54),(.094,.245,.36),(.088,.385,.205),(.088,.345,0)], (.088,.045,.027,.0255),(.098,.047,.0255,.024), .054, 1, 4)
        e.X = [("oeil",(.050,-.712,.945),.0095,"3A2412")]; e.vox = .007; e.tri = 4600; e.broute = (84, -36)
        b, s, n, c = (lin(x) for x in ("A88C5E","3A2A1C","1D1510","C2AA80"))
        def peau(P, O):
            y, z = P[:,1], P[:,2]; K = mel(np.tile(b,(len(P),1)), c, pas_(.56,.48,z) * O["corps"]); t = np.array([noise.voronoi(Vector((p[0]*13, p[1]*13, p[2]*13)))[0][0] for p in P]); K = mel(K, s, pas_(.40,.27,t) * (O["corps"] | (O["patte"] & (z > .22))) * .92)
            K = mel(K, n, O["tete"] * pas_(-.76,-.83,y) * .85 + O["patte"] * pas_(.22,.08,z) * .6 + O["queue"] * pas_(.46,.38,z)); return mel(K, s, O["cou"] * pas_(.03,.0,np.abs(P[:,0])) * .6)
        e.poil = lambda p, n, os: (2.6, .090, .75) if os in ("cou","torse") and n[2] > .72 and abs(p[0]) < .05 else (.7, .034, .22) if os in ("cou","torse","bassin") else (1.3, .055, .35) if os == "queue" else (.3,.02,.15) if os[:3] in ("av1","ar1") else (0,0,0)
    elif nom == "lion":
        e.tronc(((0,.20,1.0),(0,.72,1.02)), ((0,.20,1.0),(0,-.50,1.02)), ((0,-.60,1.05),(0,-.92,1.22)), ((0,-.92,1.22),(0,-1.28,1.10)), ((0,.86,1.0),(0,1.25,.45)))
        e.cap("torse",(0,-.47,.93),(0,.05,.925),.245,.215,None,1.22); e.cap("bassin",(0,.05,.925),(0,.63,.975),.200,.195,None,1.12); e.cap("torse",(0,-.48,1.115),(0,.02,1.055),.105,.10,.08); e.cap("bassin",(0,.02,1.055),(0,.68,1.075),.10,.115,.08)
        e.cap("torse",(0,-.62,.96),(0,-.62,.96),.175,.175,.1); e.cap("cou",(0,-.55,1.03),(0,-.92,1.20),.205,.155,.1,1.1)
        e.cap("tete",(0,-.955,1.250),(0,-1.075,1.225),.132,.112,.05); e.deux("tete",(.082,-1.00,1.175),(.055,-1.10,1.135),.074,.058,.04); e.cap("tete",(0,-1.09,1.205),(0,-1.255,1.130),.062,.052,.04); e.deux("tete",(.030,-1.18,1.105),(.032,-1.245,1.095),.055,.047,.03); e.cap("tete",(0,-1.06,1.075),(0,-1.225,1.040),.060,.042,.03); e.cap("tete",(0,-1.290,1.142),(0,-1.300,1.135),.026,.022,.015)
        e.deux("tete",(.104,-.945,1.345),(.128,-.930,1.395),.045,.033,.016); e.cap("queue",(0,.84,1.02),(0,1.05,.70),.044,.028,.04); e.cap("queue",(0,1.05,.70),(0,1.30,.42),.028,.022,.03); e.cap("queue",(0,1.30,.42),(0,1.39,.36),.040,.014,.03)
        e.pattes([(.150,-.47,.92),(.160,-.415,.62),(.152,-.465,.25),(.152,-.495,0)], [(.135,.63,.94),(.165,.45,.61),(.152,.735,.325),(.152,.665,0)], (.150,.080,.052,.049),(.185,.088,.050,.047), .100, 1, 4)
        e.X = [("oeil",(.064,-1.140,1.232),.0135,"B08A3A")]; e.vox = .0105; e.tri = 5200; e.broute = (66, -28)
        b, d, c, n = (lin(x) for x in ("AD8A58","8A6A42","D6C09A","1C130D"))
        def peau(P, O):
            y, z = P[:,1], P[:,2]; K = mel(np.tile(b,(len(P),1)), d, pas_(1.05,1.17,z) * O["corps"] * .8 + O["cou"] * .25); K = mel(K, c, pas_(.86,.74,z) * O["corps"] + O["patte"] * .35 * pas_(.4,.1,z)); K = mel(K, c, O["tete"] * (pas_(1.13,1.09,z) * .9 + pas_(-1.16,-1.22,y) * .5)); K = mel(K, n, O["tete"] * pas_(-1.283,-1.293,y)); K = mel(K, n, O["queue"] * pas_(1.29,1.33,y)); return mel(K, n, O["tete"] * (z > 1.35) * (np.abs(P[:,0]) > .1) * .35)
        e.poil = lambda p, n, os: (1.0, .085, .28) if os == "cou" else (.55, .045, .14) if os in ("torse","bassin") else (3.0, .085, .4) if os == "queue" and p[1] > 1.28 else (.5,.035,.2) if os == "tete" and p[1] > -1.06 else (.25,.03,.12) if os[:3] in ("av1","ar1") else (0,0,0)
    elif nom == "ours":
        e.tronc(((0,.20,.95),(0,.72,.92)), ((0,.20,.95),(0,-.48,1.0)), ((0,-.58,1.02),(0,-.92,1.12)), ((0,-.92,1.12),(0,-1.36,.98)), ((0,.88,.92),(0,.97,.82)))
        e.cap("torse",(0,-.45,.89),(0,.10,.85),.325,.335,None,1.1); e.cap("bassin",(0,.10,.85),(0,.63,.85),.335,.29,None,1.05); e.cap("torse",(0,-.47,1.17),(0,-.05,1.07),.18,.15,.14); e.cap("cou",(0,-.50,.99),(0,-.92,1.11),.265,.185,.14)
        e.cap("tete",(0,-.965,1.165),(0,-1.075,1.15),.160,.138,.06); e.cap("tete",(0,-1.085,1.205),(0,-1.095,1.20),.082,.08,.05); e.deux("tete",(.095,-1.00,1.07),(.055,-1.12,1.03),.086,.066,.05); e.cap("tete",(0,-1.13,1.085),(0,-1.345,1.005),.076,.054,.045); e.cap("tete",(0,-1.08,.995),(0,-1.30,.945),.066,.043,.03); e.cap("tete",(0,-1.392,1.020),(0,-1.402,1.012),.029,.026,.018)
        e.deux("tete",(.118,-.945,1.285),(.145,-.930,1.345),.052,.043,.02); e.cap("queue",(0,.86,.93),(0,.95,.84),.06,.04,.05)
        e.pattes([(.215,-.45,.84),(.235,-.39,.56),(.225,-.42,.23),(.225,-.455,0)], [(.20,.61,.82),(.235,.46,.50),(.225,.65,.205),(.225,.575,0)], (.185,.122,.088,.084),(.235,.130,.084,.082), .130, 1.35, 5)
        e.X = [("oeil",(.066,-1.178,1.150),.0125,"24160C"), ("griffes",None,None,None)]; e.vox = .0125; e.tri = 5400; e.broute = (58, -20)
        b, d, c, n = (lin(x) for x in ("5A3F2A","34241A","8A6A48","120D0A"))
        def peau(P, O):
            y, z = P[:,1], P[:,2]; K = mel(np.tile(b,(len(P),1)), c, pas_(1.05,1.3,z) * .55 * (y < .2)); K = mel(K, d, O["patte"] * pas_(.75,.35,z) + pas_(.72,.58,z) * O["corps"] * .6); K = mel(K, c, O["tete"] * pas_(-1.16,-1.28,y) * .75); return mel(K, n, O["tete"] * pas_(-1.380,-1.392,y))
        e.poil = lambda p, n, os: (1.0, .100, .30) if os in ("torse","bassin","cou") else (.8, .075, .28) if os[:3] in ("av1","ar1","av2","ar2") else (.7, .045, .25) if os == "tete" and p[1] > -1.12 else (1, .06, .3) if os == "queue" else (0,0,0)
    elif nom == "aurochs":
        e.tronc(((0,.25,1.38),(0,1.0,1.36)), ((0,.25,1.38),(0,-.65,1.42)), ((0,-.80,1.42),(0,-1.28,1.50)), ((0,-1.28,1.50),(0,-1.78,1.12)), ((0,1.15,1.40),(0,1.28,.55)))
        e.cap("torse",(0,-.59,1.18),(0,.15,1.115),.425,.44,None,1.25); e.cap("bassin",(0,.15,1.115),(0,.92,1.22),.43,.35,None,1.15); e.cap("torse",(0,-.62,1.59),(0,-.02,1.45),.165,.14,.16); e.cap("bassin",(0,-.02,1.45),(0,.85,1.47),.14,.14,.13); e.cap("bassin",(0,.88,1.44),(0,1.10,1.36),.19,.15,.12); e.deux("bassin",(.19,.82,1.42),(.20,.88,1.40),.10,.10,.1)
        e.cap("cou",(0,-.68,1.36),(0,-1.26,1.46),.36,.205,.16,1.35); e.cap("cou",(0,-.72,.98),(0,-1.18,1.21),.12,.08,.12,1.9)
        e.cap("tete",(0,-1.325,1.535),(0,-1.49,1.41),.158,.138,.07); e.deux("tete",(.075,-1.40,1.40),(.050,-1.56,1.25),.095,.075,.05); e.cap("tete",(0,-1.49,1.39),(0,-1.755,1.145),.118,.086,.06); e.cap("tete",(0,-1.45,1.24),(0,-1.70,1.075),.080,.058,.04); e.deux("tete",(.040,-1.765,1.14),(.040,-1.80,1.12),.062,.056,.035)
        e.deux("tete",(.150,-1.315,1.56),(.350,-1.285,1.52),.046,.014,.025,.8); e.cap("queue",(0,1.17,1.40),(0,1.27,.80),.040,.022,.05); e.cap("queue",(0,1.27,.80),(0,1.28,.50),.050,.018,.04)
        e.pattes([(.245,-.57,1.12),(.275,-.52,.77),(.255,-.555,.41),(.255,-.575,0)], [(.23,.88,1.18),(.285,.68,.82),(.255,1.0,.51),(.255,.925,0)], (.215,.108,.064,.060),(.27,.122,.062,.060), .135, 1, 0, True)
        e.X = [("oeil",(.122,-1.475,1.455),.021,"1A0F08"), ("cornes",None,None,None)]; e.vox = .0155; e.tri = 5400; e.broute = (82, -26)
        b, d, c, n = (lin(x) for x in ("4A3325","2C1F17","B79C74","0E0A08"))
        def peau(P, O):
            y, z = P[:,1], P[:,2]; K = mel(np.tile(b,(len(P),1)), lin("6E4A32"), pas_(1.30,1.0,z) * O["corps"] * (y > -.1) * .5); K = mel(K, d, (O["cou"] | O["tete"]) * .7 + O["patte"] * pas_(.7,.4,z)); K = mel(K, c, (O["corps"]) * pas_(.055,.03,np.abs(P[:,0])) * (z > 1.3) * .75); K = mel(K, lin("CDBE9E"), O["tete"] * pas_(-1.70,-1.76,y) * pas_(-1.835,-1.80,y) * .85); K = mel(K, n, O["tete"] * pas_(-1.815,-1.835,y)); return mel(K, n, O["patte"] * pas_(.14,.11,z) + O["queue"] * pas_(.85,.75,z))
        e.poil = lambda p, n, os: (2.2, .10, .55) if os == "tete" and p[1] > -1.44 and p[2] > 1.52 else (.7, .085, .22) if os == "cou" else (.35, .055, .14) if os in ("torse","bassin") else (3, .14, .3) if os == "queue" and p[2] < .8 else (0,0,0)
    elif nom == "sanglier":
        e.tronc(((0,.12,.62),(0,.45,.60)), ((0,.12,.62),(0,-.30,.66)), ((0,-.36,.66),(0,-.52,.66)), ((0,-.52,.66),(0,-.98,.48)), ((0,.58,.64),(0,.66,.42)))
        e.cap("torse",(0,-.29,.57),(0,.08,.545),.218,.205,None,1.32); e.cap("bassin",(0,.08,.545),(0,.43,.565),.20,.175,None,1.18); e.cap("torse",(0,-.31,.755),(0,.02,.70),.105,.095,.1); e.cap("cou",(0,-.35,.63),(0,-.55,.635),.195,.150,.1,1.2)
        e.cap("tete",(0,-.555,.650),(0,-.69,.605),.138,.100,.06,1.15); e.cap("tete",(0,-.69,.590),(0,-.945,.475),.078,.044,.05); e.cap("tete",(0,-.95,.472),(0,-.978,.462),.043,.043,.008); e.deux("tete",(.062,-.61,.55),(.040,-.72,.52),.062,.045,.04); e.cap("tete",(0,-.67,.515),(0,-.88,.435),.050,.028,.03)
        e.deux("tete",(.082,-.525,.765),(.112,-.505,.885),.036,.007,.015); e.cap("queue",(0,.57,.65),(0,.64,.48),.018,.012,.02); e.cap("queue",(0,.64,.48),(0,.65,.40),.018,.008,.02)
        e.pattes([(.105,-.27,.51),(.118,-.235,.345),(.112,-.26,.175),(.112,-.275,0)], [(.095,.385,.53),(.120,.295,.37),(.112,.45,.225),(.112,.405,0)], (.100,.050,.028,.0255),(.130,.058,.028,.0255), .056, 1, 0, True)
        e.X = [("oeil",(.082,-.700,.640),.0085,"140C08"), ("defenses",None,None,None)]; e.vox = .0078; e.tri = 4600; e.broute = (24, 12)
        b, d, c, n = (lin(x) for x in ("5E4C3B","33271E","8C7860","120D0A"))
        def peau(P, O):
            y, z = P[:,1], P[:,2]; K = mel(np.tile(b,(len(P),1)), d, pas_(.68,.80,z) * .8 + O["patte"] * pas_(.40,.2,z)); K = mel(K, c, O["tete"] * pas_(-.62,-.72,y) * pas_(-.93,-.86,y) * .45 + pas_(.45,.38,z) * O["corps"] * .5); return mel(K, lin("6E5348"), O["tete"] * pas_(-.955,-.970,y))
        e.poil = lambda p, n, os: (3.0, .085, .85) if os in ("cou","torse") and n[2] > .75 and abs(p[0]) < .045 else (1.4, .050, .30) if os in ("torse","bassin","cou") else (.8, .035, .3) if os == "tete" and p[1] > -.72 else (.6,.035,.25) if os[:3] in ("av1","ar1") else (3,.06,.4) if os == "queue" else (0,0,0)
    elif nom == "cheval":
        e.tronc(((0,.15,1.15),(0,.55,1.17)), ((0,.15,1.15),(0,-.42,1.17)), ((0,-.50,1.22),(0,-.82,1.56)), ((0,-.82,1.56),(0,-1.17,1.30)), ((0,.66,1.30),(0,.88,.72)))
        e.cap("torse",(0,-.38,1.09),(0,.05,1.055),.285,.285,None,1.2); e.cap("bassin",(0,.05,1.055),(0,.46,1.15),.285,.285,None,1.12); e.cap("bassin",(0,.42,1.24),(0,.60,1.17),.205,.15,.1); e.cap("torse",(0,-.38,1.32),(0,-.05,1.27),.075,.07,.09); e.cap("torse",(0,-.45,1.11),(0,-.56,1.10),.215,.18,.1)
        e.cap("cou",(0,-.46,1.20),(0,-.80,1.53),.215,.112,.09,1.45); e.cap("cou",(0,-.40,1.36),(0,-.80,1.64),.045,.04,.04)
        e.cap("tete",(0,-.83,1.555),(0,-.95,1.475),.108,.092,.05); e.deux("tete",(.040,-.88,1.475),(.034,-.96,1.42),.082,.060,.04); e.cap("tete",(0,-.95,1.475),(0,-1.155,1.295),.078,.056,.04); e.cap("tete",(0,-1.145,1.285),(0,-1.185,1.255),.058,.050,.03); e.cap("tete",(0,-.98,1.38),(0,-1.13,1.235),.046,.036,.03)
        e.deux("tete",(.055,-.825,1.635),(.075,-.815,1.755),.027,.005,.012); e.cap("queue",(0,.66,1.30),(0,.79,1.08),.05,.06,.03); e.cap("queue",(0,.79,1.08),(0,.86,.60),.065,.02,.04)
        e.pattes([(.155,-.39,1.08),(.178,-.38,.68),(.168,-.42,.36),(.168,-.435,.0)], [(.155,.42,1.12),(.20,.29,.76),(.178,.56,.47),(.178,.50,.0)], (.150,.072,.043,.040),(.205,.090,.045,.041), .095, 1, 0, True)
        e.X = [("oeil",(.083,-.945,1.525),.017,"170D07"), ("criniere",None,None,None)]; e.vox = .0115; e.tri = 5400; e.broute = (122, -64)
        def peau(P, O):
            y, z = P[:,1], P[:,2]; K = mel(np.tile(lin("9A7350"),(len(P),1)), lin("CDB48C"), pas_(1.0,.84,z) * O["corps"]); K = mel(K, lin("21160F"), O["patte"] * pas_(.66,.48,z)); K = mel(K, lin("D8C6A4"), O["tete"] * pas_(-1.05,-1.13,y) * .9); K = mel(K, lin("3A2A20"), O["tete"] * pas_(-1.21,-1.235,y)); K = mel(K, lin("1E140E"), O["queue"] * pas_(1.26,1.18,z)); return mel(K, lin("3A2618"), O["corps"] * pas_(.040,.022,np.abs(P[:,0])) * (z > 1.25) * .85)
        e.poil = lambda p, n, os: (.35, .04, .12) if os in ("torse","bassin","cou") else (5, .22, .22) if os == "queue" else (0,0,0)
    elif nom in ("cerf", "biche"):                                       # la biche : mêmes os, cou plus fin, pas de bois
        e.tronc(((0,.12,1.0),(0,.46,1.02)), ((0,.12,1.0),(0,-.34,1.02)), ((0,-.40,1.08),(0,-.64,1.52)), ((0,-.64,1.52),(0,-.94,1.38)), ((0,.56,1.10),(0,.66,.94)))
        e.cap("torse",(0,-.31,.98),(0,.05,.955),.215,.195,None,1.25); e.cap("bassin",(0,.05,.955),(0,.40,1.02),.190,.200,None,1.15); e.cap("torse",(0,-.32,1.14),(0,.0,1.09),.075,.07,.08); e.cap("bassin",(0,.0,1.09),(0,.42,1.13),.07,.08,.07); e.cap("torse",(0,-.40,.98),(0,-.45,.98),.155,.135,.08)
        e.cap("cou",(0,-.38,1.08),(0,-.63,1.49),.155,.080,.08,1.2); e.cap("cou",(0,-.47,1.10),(0,-.65,1.42),*((.085,.058,.06) if nom == "cerf" else (.045,.040,.06)))
        e.cap("tete",(0,-.645,1.525),(0,-.725,1.495),.078,.068,.03); e.deux("tete",(.028,-.70,1.465),(.020,-.79,1.425),.050,.038,.03); e.cap("tete",(0,-.73,1.488),(0,-.915,1.385),.050,.031,.03); e.cap("tete",(0,-.75,1.425),(0,-.89,1.352),.030,.021,.02); e.cap("tete",(0,-.935,1.383),(0,-.943,1.378),.019,.017,.012)
        e.deux("tete",(.060,-.625,1.575),(.185,-.590,1.690),.030,.006,.012,.8); e.cap("queue",(0,.56,1.10),(0,.64,.95),.05,.022,.025)
        e.pattes([(.110,-.31,.96),(.130,-.29,.62),(.120,-.33,.33),(.120,-.345,0)], [(.105,.38,1.0),(.150,.25,.69),(.130,.51,.43),(.130,.455,0)], (.115,.048,.0275,.0255),(.165,.066,.030,.027), .070, 1, 0, True)
        e.X = [("oeil",(.060,-.735,1.505),.014,"120A06")] + ([("bois",None,None,None)] if nom == "cerf" else []); e.vox = .0095; e.tri = 5000; e.broute = (136, -72)
        def peau(P, O):
            y, z = P[:,1], P[:,2]; K = mel(np.tile(lin("8A6748"),(len(P),1)), lin("5E4836"), O["cou"] * .75 + O["corps"] * pas_(1.10,1.2,z) * .4); K = mel(K, lin("B99C78"), pas_(.86,.76,z) * O["corps"]); K = mel(K, lin("E0CDA8"), (O["corps"] | O["queue"]) * pas_(.50,.56,y) * (z > .86)); K = mel(K, lin("45301F"), O["patte"] * pas_(.60,.36,z)); K = mel(K, lin("C0A684"), O["tete"] * pas_(1.42,1.38,z) * .7); return mel(K, lin("16100C"), O["tete"] * pas_(-.935,-.945,y) + O["patte"] * pas_(.075,.06,z))
        e.poil = lambda p, n, os: ((1.6, .085, .32) if nom == "cerf" else (.4, .03, .14)) if os == "cou" else (.4, .035, .13) if os in ("torse","bassin") else (0,0,0)
    else:   # éléphant antique, Palaeoloxodon antiquus
        B = e.os; e.tronc(((0,.2,2.55),(0,1.15,2.5)), ((0,.2,2.55),(0,-.85,2.75)), ((0,-.95,2.85),(0,-1.45,3.05)), ((0,-1.45,3.05),(0,-1.85,2.75)), ((0,1.5,2.65),(0,1.72,1.4)))
        B("trompe1","tete",(0,-1.92,2.68),(0,-2.14,1.98)); B("trompe2","trompe1",(0,-2.14,1.98),(0,-2.14,1.25)); B("trompe3","trompe2",(0,-2.14,1.25),(0,-2.04,.62))
        c = e.cap; c("torse",(0,-.80,2.42),(0,.05,2.25),.82,.86,None,1.08); c("bassin",(0,.05,2.25),(0,1.0,2.34),.86,.74); c("bassin",(0,1.0,2.62),(0,1.36,2.42),.46,.30,.3); c("torse",(0,-.60,3.05),(0,.15,2.90),.30,.24,.3); c("bassin",(0,.15,2.90),(0,1.0,2.85),.24,.22,.3); c("cou",(0,-.95,2.78),(0,-1.45,2.98),.60,.48,.2)
        c("tete",(0,-1.48,3.06),(0,-1.78,2.82),.44,.33,.12); e.deux("tete",(.16,-1.42,3.42),(.19,-1.62,3.30),.215,.175,.1); c("tete",(0,-1.78,2.82),(0,-1.94,2.60),.28,.215,.08); e.deux("tete",(.24,-1.72,2.62),(.25,-1.88,2.44),.15,.12,.08); c("tete",(0,-1.55,2.52),(0,-1.80,2.22),.18,.075,.1)
        c("trompe1",(0,-1.92,2.68),(0,-2.14,1.98),.205,.140,.06); c("trompe2",(0,-2.14,1.98),(0,-2.14,1.25),.140,.098,.025); c("trompe3",(0,-2.14,1.25),(0,-2.04,.62),.098,.060,.02); c("queue",(0,1.5,2.62),(0,1.70,1.75),.09,.04,.05); c("queue",(0,1.70,1.75),(0,1.72,1.35),.055,.02,.03)
        e.pattes([(.50,-.70,2.2),(.55,-.62,1.38),(.52,-.70,.58),(.52,-.72,.02)], [(.46,.95,2.2),(.54,.84,1.34),(.50,1.02,.58),(.50,.98,.02)], (.44,.262,.205,.212),(.50,.290,.198,.205), .20, .28, 4)
        e.X = [("oeil",(.315,-1.835,2.86),.032,"2A1A0E"), ("ivoire",None,None,None), ("oreille",None,None,None)]; e.vox = .034; e.tri = 6500; e.broute = (9, 8)
        def peau(P, O):
            z = P[:,2]; K = mel(np.tile(lin("6E6459"),(len(P),1)), lin("6B5743"), pas_(.9,.2,z) * .8 + pas_(2.9,3.3,z) * .35); return mel(K, lin("241D17"), O["queue"] * pas_(1.8,1.7,z))
        e.poil = lambda p, n, os: (1.2, .30, .3) if os == "queue" and p[2] < 1.6 else (0,0,0)
    e.peau = peau; return e

def capsule(P, a, b, ra, rb, ap=1.):
    if ap != 1.: P = np.stack([a[0] + (P[..., 0] - a[0]) * ap, P[..., 1], P[..., 2]], -1); b = np.array([a[0] + (b[0] - a[0]) * ap, b[1], b[2]])
    ab = b - a; t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1); d = np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t); return d / (ap ** .5 if ap > 1 else 1)

def construire(nom):
    t0 = time.time(); random.seed(len(nom) * 17); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    e = espece(nom); B, C, vox = e.B, e.C, e.vox
    lo = np.min([np.minimum(a - ra, b - rb) for _, a, b, ra, rb, _, _ in C], axis=0) - 4 * vox; hi = np.max([np.maximum(a + ra, b + rb) for _, a, b, ra, rb, _, _ in C], axis=0) + 4 * vox
    ax = [np.arange(lo[i], hi[i], vox).astype(np.float32) for i in range(3)]; F = np.full([len(a) for a in ax], 9., np.float32)
    for o, a, b, ra, rb, k, ap in C:
        k = k if k is not None else min(ra, rb) * .55; m = k + 4 * vox; r = max(ra, rb) + m
        sl = [slice(max(0, int((min(a[i], b[i]) - r - lo[i]) / vox)), int((max(a[i], b[i]) + r - lo[i]) / vox) + 2) for i in range(3)]
        P = np.stack(np.meshgrid(*[ax[i][sl[i]] for i in range(3)], indexing="ij"), -1); d = capsule(P, a, b, ra, rb, ap); G = F[tuple(sl)]; h = np.clip(.5 + .5 * (G - d) / k, 0, 1); F[tuple(sl)] = G * (1 - h) + d * h - k * h * (1 - h)
    vs, fs, _, _ = measure.marching_cubes(F, 0, spacing=(vox,) * 3); vs = vs + lo; vs[:, 2] = np.maximum(vs[:, 2], 0)
    def objet(n, v, f):
        me = bpy.data.meshes.new(n); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
    def actif(o): bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    fin = objet("Fin", vs.tolist(), fs[:, ::-1].tolist()); actif(fin); m = fin.modifiers.new("s", "SMOOTH"); m.factor = .5; m.iterations = 3; bpy.ops.object.modifier_apply(modifier="s")
    bm = bmesh.new(); bm.from_mesh(fin.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(fin.data); bm.free(); fin.data.polygons.foreach_set("use_smooth", [True] * len(fin.data.polygons))
    noms = list(B)
    def poids(Q):
        D = np.full((len(Q), len(noms)), 9.)
        for oo, a, b, ra, rb, _, ap in C: i = noms.index(oo); D[:, i] = np.minimum(D[:, i], capsule(Q, a, b, ra, rb, ap))
        W = np.exp(-(D - D.min(1, keepdims=True)) / (max(C[0][3], .1) * .11))
        for i, n in enumerate(noms):
            if n[-2:] in (".L", ".R"): W[(Q[:, 0] * (1 if n[-1] == "L" else -1)) < 0, i] = 0
        idx = np.argsort(-W, 1)[:, :4]; K = np.zeros_like(W); np.put_along_axis(K, idx, np.take_along_axis(W, idx, 1), 1); return K / K.sum(1, keepdims=True), idx
    # ---- la peinture, sur le modèle fin
    Q = loupe.lire(fin.data); dom = np.array(noms)[poids(Q)[0].argmax(1)]
    O = {"corps": np.isin(dom, ["torse", "bassin"]), "cou": dom == "cou", "tete": np.char.startswith(dom, "tete") | np.char.startswith(dom, "trompe"), "queue": dom == "queue", "patte": np.char.startswith(dom, "a")}
    col = e.peau(Q, O); ech = 1 / max(C[0][3], .1); n1 = np.array([noise.fractal(Vector(p * ech * .9), 1, 2, 4) for p in Q]); col = np.clip(col * (1 + .24 * n1)[:, None], .002, 1)
    ca = fin.data.color_attributes.new("Couleur", "FLOAT_COLOR", "POINT"); ca.data.foreach_set("color", np.c_[col, np.ones(len(col))].astype(np.float32).ravel())
    pt = fin.data.attributes.new("patte", "FLOAT", "POINT"); pt.data.foreach_set("value", O["patte"].astype(np.float32))
    # ---- matière fine : poil en stries dans le sens du corps, ou rides pour l'éléphant
    mt = bpy.data.materials.new("Fin"); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes["Principled BSDF"]; N = nt.nodes.new; L = nt.links.new
    vc = N("ShaderNodeVertexColor"); vc.layer_name = "Couleur"; tc = N("ShaderNodeTexCoord"); f = ech * 9
    def stries(s, det=6):
        mp = N("ShaderNodeMapping"); mp.inputs["Scale"].default_value = s; L(tc.outputs["Object"], mp.inputs[0]); no = N("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 1; no.inputs["Detail"].default_value = det; no.inputs["Roughness"].default_value = .62; L(mp.outputs[0], no.inputs["Vector"]); return no.outputs[0]
    lourd = nom == "elephant"; corps = stries((f * 1.1, f * .22, f * .8) if not lourd else (f * .5, f * .9, f * .35)); jambe = stries((f * 1.3, f * 1.3, f * .25) if not lourd else (f * .5, f * .5, f * 1.6))
    at = N("ShaderNodeAttribute"); at.attribute_name = "patte"; mx = N("ShaderNodeMix"); L(at.outputs["Fac"], mx.inputs[0]); L(corps, mx.inputs[2]); L(jambe, mx.inputs[3])
    mr = N("ShaderNodeMapRange"); mr.inputs[1].default_value = .30; mr.inputs[2].default_value = .70; mr.inputs[3].default_value = .48 if not lourd else .72; mr.inputs[4].default_value = 1.5 if not lourd else 1.2; L(mx.outputs[0], mr.inputs[0])
    vm = N("ShaderNodeVectorMath"); vm.operation = "SCALE"; L(vc.outputs[0], vm.inputs[0]); L(mr.outputs[0], vm.inputs["Scale"]); L(vm.outputs[0], bs.inputs["Base Color"])
    bp = N("ShaderNodeBump"); bp.inputs["Strength"].default_value = .55 if not lourd else .8; bp.inputs["Distance"].default_value = .10 / ech if not lourd else .05; L(mx.outputs[0], bp.inputs["Height"]); L(bp.outputs[0], bs.inputs["Normal"]); fin.data.materials.append(mt)
    # ---- le modèle léger : la tête garde trois fois plus de triangles
    o = fin.copy(); o.data = fin.data.copy(); o.name = "Corps"; sc.collection.objects.link(o); th = B["tete"][1]; prof = -th.y; R0 = C[0][3]; lp = (prof - R0 * .5, prof - R0 * .1, 1.9)
    def tourne(me, s):
        P = loupe.lire(me); loupe.ecrire(me, np.stack([P[:, 0], P[:, 2] - th.z, -P[:, 1]], 1) if s > 0 else np.stack([P[:, 0], -P[:, 2], P[:, 1] + th.z], 1))
    tourne(o.data, 1); loupe.grossir(o.data, *lp); actif(o); m = o.modifiers.new("d", "DECIMATE"); m.ratio = e.tri / len(fs); bpy.ops.object.modifier_apply(modifier="d")
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004); bpy.ops.object.mode_set(mode="OBJECT"); loupe.remettre(o.data, *lp); tourne(o.data, -1); o.data.materials.clear()
    pm = bpy.data.materials.new("Pelage"); pm.use_nodes = True; pt_ = pm.node_tree; pb_ = pt_.nodes["Principled BSDF"]; pb_.inputs["Roughness"].default_value = .82; pb_.inputs["Specular IOR Level"].default_value = .2; o.data.materials.append(pm)
    sc.render.engine = "CYCLES"; sc.cycles.samples = 6; tx = {}
    for n_, kind, T in (("couleur", "DIFFUSE", 1024), ("relief", "NORMAL", 1024)):
        im = bpy.data.images.new(f"{nom}_{n_}", T, T, alpha=False)
        if kind == "NORMAL": im.colorspace_settings.name = "Non-Color"
        t = pt_.nodes.new("ShaderNodeTexImage"); t.image = im; pt_.nodes.active = t; bpy.ops.object.select_all(action="DESELECT"); fin.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
        kw = dict(type=kind, margin=8, use_clear=True, use_selected_to_active=True, cage_extrusion=R0 * .09, max_ray_distance=R0 * .25)
        if kind == "DIFFUSE": kw["pass_filter"] = {"COLOR"}
        bpy.ops.object.bake(**kw); tx[kind] = t
        if kind == "NORMAL": im.scale(512, 512)
        im.pack()
    pt_.links.new(tx["DIFFUSE"].outputs[0], pb_.inputs["Base Color"]); nn = pt_.nodes.new("ShaderNodeNormalMap"); pt_.links.new(tx["NORMAL"].outputs[0], nn.inputs["Color"]); pt_.links.new(nn.outputs[0], pb_.inputs["Normal"])
    me = o.data
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    Q = loupe.lire(me); K, idx = poids(Q); ca = me.color_attributes.new("Teinte", "FLOAT_COLOR", "POINT"); ca.data.foreach_set("color", np.ones(len(Q) * 4, np.float32))
    # ---- armature
    arm = bpy.data.armatures.new(nom); ar = bpy.data.objects.new(nom, arm); sc.collection.objects.link(ar); actif(ar); bpy.ops.object.mode_set(mode="EDIT")
    for n, (par, a, b) in B.items():
        eb = arm.edit_bones.new(n); eb.head = a; eb.tail = b
        if par: eb.parent = arm.edit_bones[par]
    bpy.ops.object.mode_set(mode="OBJECT")
    def lier(obj, L_):
        for n in noms: obj.vertex_groups.new(name=n)
        for i, w in enumerate(L_):
            for n, v in w: obj.vertex_groups[n].add([i], float(v), "REPLACE")
    Wc = [[(noms[j], K[i, j]) for j in idx[i] if K[i, j] > .004] for i in range(len(Q))]; lier(o, Wc)
    # ---- touffes : un brin par triangle, à la couleur exacte de la peau dessous, éclairé comme elle
    me.calc_loop_triangles(); uv = me.uv_layers.active.data; nv = [v.normal.copy() for v in me.vertices]; T = me.loop_triangles; aire = np.array([t.area for t in T]); dens = 2.1 / (R0 * .30) ** 2
    pts, fcs, uvs, tei, nor, wts = [], [], [], [], [], []; rnd = random.Random(3)
    for t in T:
        c = t.center; bone = max(Wc[t.vertices[0]], key=lambda w: w[1])[0]; pr, lg, lev = e.poil(c, t.normal, bone)
        if pr <= 0: continue
        x = pr * t.area * dens; k = int(x) + (rnd.random() < x % 1)
        for _ in range(k):
            u, v = rnd.random(), rnd.random()
            if u + v > 1: u, v = 1 - u, 1 - v
            w = (1 - u - v, u, v); p = sum((me.vertices[i].co * a for i, a in zip(t.vertices, w)), Vector()); n = sum((nv[i] * a for i, a in zip(t.vertices, w)), Vector()).normalized(); q = sum((uv[i].uv * a for i, a in zip(t.loops, w)), Vector((0, 0)))
            fl = V(0, .25, -1) if bone[0] == "a" or bone == "queue" else V(0, 1, -.45) if bone in ("torse", "bassin") else V(0, .8, -.6); fl += V(rnd.uniform(-.35, .35), rnd.uniform(-.2, .2), rnd.uniform(-.2, .2)); fl = (fl - n * fl.dot(n)).normalized(); cote = fl.cross(n).normalized(); lo_ = lg * rnd.uniform(.65, 1.3); la = lo_ * .17 + .0012
            s = len(pts); r = p - n * lo_ * .04; pts += [r - cote * la, r + cote * la, r + (fl * math.cos(lev) + n * math.sin(lev)) * lo_]; fcs.append((s, s + 1, s + 2)); uvs += [q] * 3; g = rnd.uniform(.72, 1.22); tei += [g * .82] * 2 + [g * 1.2]; nor += [n, n, (n + fl * .3).normalized()]; wts += [Wc[t.vertices[0]]] * 3
    parts = [o]
    if pts:
        h = objet("Touffes", [tuple(p) for p in pts], fcs); hm = h.data; f0 = sum(1 if hm.polygons[i].normal.dot(nor[i * 3]) > 0 else -1 for i in range(len(fcs)))
        ul = hm.uv_layers.new(name=me.uv_layers.active.name)
        for i, l in enumerate(hm.loops): ul.data[i].uv = uvs[l.vertex_index]
        hc = hm.color_attributes.new("Teinte", "FLOAT_COLOR", "POINT")
        for i, g in enumerate(tei): hc.data[i].color = (g, g, g, 1)
        if f0 < 0: hm.flip_normals()
        for p in hm.polygons: p.use_smooth = True
        hm.materials.append(pm); hm.normals_split_custom_set_from_vertices(nor); lier(h, wts); parts.append(h)
    # ---- yeux, cornes, bois, défenses, griffes : matière lisse
    dm = bpy.data.materials.new("Dur"); dm.use_nodes = True; dn = dm.node_tree; db = dn.nodes["Principled BSDF"]; db.inputs["Roughness"].default_value = .28; dv = dn.nodes.new("ShaderNodeVertexColor"); dv.layer_name = "Teinte"; dn.links.new(dv.outputs[0], db.inputs["Base Color"])
    mou = dm.copy(); mou.name = 'Cuir'; mou.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .92
    def extra(verts, faces, os_, couleur, matiere=None):
        ob = objet("Dur", [tuple(v) for v in verts], faces); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); m2 = ob.data; m2.uv_layers.new(name=me.uv_layers.active.name); c2 = m2.color_attributes.new("Teinte", "FLOAT_COLOR", "POINT")
        for i, v in enumerate(m2.vertices): c2.data[i].color = (*np.clip(couleur(v.co), 0, 1), 1)
        for p in m2.polygons: p.use_smooth = True
        m2.materials.append(matiere or dm); lier(ob, [[(os_, 1)]] * len(verts)); parts.append(ob)
    def tube(P_, r0, r1, sides=8, pw=1):
        Vt, Ft = [], []; prev = None
        for i, p in enumerate(P_):
            d = (P_[min(i + 1, len(P_) - 1)] - P_[max(i - 1, 0)]).normalized(); a = d.orthogonal().normalized() if prev is None else (prev - d * prev.dot(d)).normalized(); prev = a; b = d.cross(a); r = r1 + (r0 - r1) * (1 - i / (len(P_) - 1)) ** pw
            Vt += [p + (a * math.cos(k / sides * 6.2832) + b * math.sin(k / sides * 6.2832)) * r for k in range(sides)]
        for i in range(len(P_) - 1):
            for k in range(sides): x = i * sides + k; y = i * sides + (k + 1) % sides; Ft.append((x, y, y + sides, x + sides))
        Ft.append(tuple((len(P_) - 1) * sides + k for k in range(sides))); Ft.append(tuple(range(sides))[::-1]); return Vt, Ft
    def courbe(ctrl, n=12):
        def bez(t):
            q = [Vector(c) for c in ctrl]
            while len(q) > 1: q = [q[i].lerp(q[i + 1], t) for i in range(len(q) - 1)]
            return q[0]
        return [bez(i / (n - 1)) for i in range(n)]
    for quoi, pos, r, teinte in e.X:
        for sx in (1, -1):
            mi = lambda L_: [(p[0] * sx, p[1], p[2]) for p in L_]
            if quoi == "oeil":
                bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r); bm.verts.ensure_lookup_table(); vv = [Vector((pos[0] * sx, pos[1], pos[2])) + v.co for v in bm.verts]; ff = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
                axe = Vector((sx * .86, -.42, .18)).normalized(); c0 = Vector((pos[0] * sx, pos[1], pos[2])); extra(vv, ff, "tete", lambda v: lin("040302") if (v - c0).normalized().dot(axe) > .84 else lin(teinte) if (v - c0).normalized().dot(axe) > .35 else lin("0C0806"))
            elif quoi == "cornes":
                vv, ff = tube(courbe(mi([(.10,-1.36,1.62),(.46,-1.30,1.70),(.66,-1.62,1.72),(.44,-1.92,1.98)]), 16), .062, .006, 9, .8); extra(vv, ff, "tete", lambda v: mel(lin("BDB094")[None], lin("16110D"), np.array([(1.62 + .10 - v.z) * 0 + max(0, (-v.y - 1.60) * 5)]))[0] * (1 + .2 * noise.noise(v * 40)))
            elif quoi == "defenses":
                vv, ff = tube(courbe(mi([(.040,-.845,.462),(.085,-.88,.46),(.092,-.885,.52),(.074,-.86,.575)]), 7), .0125, .002, 6); extra(vv, ff, "tete", lambda v: lin("D8CDB2"))
            elif quoi == "ivoire":
                vv, ff = tube(courbe(mi([(.26,-1.86,2.42),(.40,-2.25,1.42),(.46,-2.95,1.02),(.44,-3.75,1.22)]), 24), .098, .014, 11); extra(vv, ff, "tete", lambda v: lin("CFC1A0") * (1 + .22 * noise.noise(v * 9)) * (.72 if v.y > -2.1 else 1))
            elif quoi == "griffes":
                for pre in ("av", "ar"):
                    P3 = B[f"{pre}3.{'L' if sx > 0 else 'R'}"][2]
                    for i in range(5):
                        u = (i - 2) * .046; y0 = P3.y - .13 * .95 * 1.35 - .028 + abs(u) * .4; vv, ff = tube(courbe([(P3.x + u, y0, .050), (P3.x + u, y0 - .045, .050), (P3.x + u, y0 - .062, .008)], 4), .0085, .002, 5); extra(vv, ff, f"{pre}3.{'L' if sx > 0 else 'R'}", lambda v: lin("2A211A"))
            elif quoi == "bois":
                Vt, Ft = [], []
                def add(c, r0, r1, n=9):
                    vv, ff = tube(courbe(mi(c), n), r0, r1, 7); s = len(Vt); Vt.extend(vv); Ft.extend(tuple(i + s for i in f) for f in ff)
                add([(.042,-.655,1.585),(.22,-.50,1.84),(.42,-.40,2.05),(.34,-.52,2.40)], .027, .007, 14); add([(.060,-.650,1.625),(.11,-.80,1.67),(.14,-.88,1.83)], .018, .004); add([(.105,-.615,1.70),(.17,-.76,1.76),(.20,-.82,1.90)], .015, .004); add([(.22,-.525,1.88),(.31,-.67,1.95),(.33,-.70,2.10)], .017, .004); add([(.315,-.478,2.06),(.46,-.38,2.17),(.50,-.40,2.34)], .015, .004); add([(.325,-.485,2.18),(.30,-.60,2.28),(.27,-.62,2.40)], .013, .003)
                extra(Vt, Ft, "tete", lambda v: mel(lin("7A6248")[None], lin("D2C4A4"), np.array([(v.z - 1.95) * 2.2]))[0] * (1 + .3 * noise.noise(v * 70)))
            elif quoi == "oreille":
                # une grande feuille souple, bombée, bord ondulé
                n_, m_ = 9, 7; Vt, Ft = [], []
                for i in range(n_):
                    for j in range(m_):
                        s = i / (n_ - 1); t = j / (m_ - 1); larg = .70 * math.sin(min(1, .25 + t * .95) * math.pi * .62) * (1 - .25 * t); z = 3.22 - .92 * t; x = .40 + larg * s * .72; y = -1.42 + larg * s * .62 + .05 * math.sin(t * 9 + s * 3) * s - .10 * math.sin(s * math.pi); Vt.append(V(x * sx, y, z - .10 * s * (1 - t)))
                k = len(Vt); Vt += [v + V(0, .022, 0) for v in Vt]
                for i in range(n_ - 1):
                    for j in range(m_ - 1): a = i * m_ + j; Ft += [(a, a + 1, a + m_ + 1, a + m_), (a + k, a + m_ + k, a + m_ + 1 + k, a + 1 + k)]
                bord = [j for j in range(m_)] + [i * m_ + m_ - 1 for i in range(1, n_)] + [(n_ - 1) * m_ + j for j in range(m_ - 2, -1, -1)] + [i * m_ for i in range(n_ - 2, 0, -1)]
                for a, b in zip(bord, bord[1:] + bord[:1]): Ft.append((a, a + k, b + k, b))
                extra(Vt, Ft, "tete", lambda v: lin("665B50") * (1 + .45 * noise.fractal(v * 5, 1, 2, 4)), mou)
        if quoi == "criniere":
            Vt, Ft = [], []
            for i in range(230):
                t = random.random(); p = Vector((random.uniform(-.022, .022), -.37 - .50 * t, 1.385 + .285 * t ** .85)); d = Vector((random.uniform(-.045, .045), random.uniform(-.02, .05), random.uniform(.065, .105))); c = Vector((random.uniform(-1, 1), random.uniform(-1, 1), 0)).normalized() * .011; s = len(Vt); Vt += [p - c - V(0, 0, .03), p + c - V(0, 0, .03), p + d]; Ft.append((s, s + 1, s + 2))
            extra(Vt, Ft, "cou", lambda v: lin("1E140D") * (1 + .5 * noise.noise(v * 70)), mou)
    actif(o)
    for p in parts: p.select_set(True)
    bpy.ops.object.join(); md = o.modifiers.new("a", "ARMATURE"); md.object = ar; o.parent = ar; bpy.data.objects.remove(fin); o.data.color_attributes.active_color = o.data.color_attributes["Teinte"]; o.data.color_attributes.render_color_index = 0
    animer(nom, ar, B, e); bpy.context.view_layer.update(); print(nom, "fin", len(fs), "triangles", sum(len(p.vertices) - 2 for p in o.data.polygons), "touffes", len(fcs), "s", round(time.time() - t0))
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/{nom}.blend", compress=True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{nom}.glb", export_format="GLB", export_animation_mode="NLA_TRACKS", export_vertex_color="ACTIVE", export_tangents=False)
    bpy.ops.export_scene.fbx(filepath=f"{OUT}/{nom}.fbx", path_mode="COPY", embed_textures=True, colors_type="SRGB", add_leaf_bones=False)

# ---------- les allures : reprises d'animaux.py, réglées par espèce ----------
X_ = V(1, 0, 0)
ALLURE = {"loup": (24, 60, 26, 15), "hyene": (23, 55, 28, 16), "lion": (22, 50, 34, 17), "ours": (19, 42, 40, 19), "aurochs": (17, 46, 42, 18), "sanglier": (23, 58, 24, 13), "cheval": (21, 55, 30, 15), "cerf": (21, 55, 30, 15), "biche": (21, 55, 30, 15), "elephant": (15, 34, 56, 34)}
def animer(nom, ar, B, e):
    lourd = nom == "elephant"; ar.animation_data_create(); bpy.context.scene.render.fps = 24; AMP, PLI, FM, FF = ALLURE[nom]; H = e.C[0][1][2]
    qx = lambda a: Quaternion(X_, math.radians(a)); qy = lambda a: Quaternion(V(0, 1, 0), math.radians(a)); qz = lambda a: Quaternion(V(0, 0, 1), math.radians(a))
    def action(n, frames, fn):
        act = bpy.data.actions.new(n); ar.animation_data.action = act; prev = {}
        for f in range(frames + 1):
            G, dz = fn(f / frames)
            for pb in ar.pose.bones:
                par = B[pb.name][0]; g = G.get(pb.name, Quaternion()); gp = G.get(par, Quaternion()) if par else Quaternion(); R = pb.bone.matrix_local.to_quaternion(); q = R.inverted() @ (gp.inverted() @ g) @ R
                if pb.name in prev: q.make_compatible(prev[pb.name])
                prev[pb.name] = q; pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = q; pb.keyframe_insert("rotation_quaternion", frame=f + 1)
                if pb.name == "bassin": pb.location = R.inverted() @ V(0, 0, dz); pb.keyframe_insert("location", frame=f + 1)
        ar.animation_data.action = None; tr = ar.animation_data.nla_tracks.new(); tr.name = n; s = tr.strips.new(n, 1, act); s.name = n; tr.mute = True
        for pb in ar.pose.bones: pb.rotation_quaternion = Quaternion(); pb.location = (0, 0, 0)
    def monde(rel):
        G = {}
        for n, (par, _, _) in B.items(): G[n] = (G[par] if par else Quaternion()) @ rel.get(n, Quaternion())
        return G
    def pas(t, off, amp, pli, duty):
        u = (t + off) % 1
        if u < duty: return -amp + 2 * amp * (u / duty), 0.
        s = (u - duty) / (1 - duty); x = s * s * (3 - 2 * s); return amp - 2 * amp * x, math.sin(math.pi * s) * pli
    def allure(t, offs, amp, pli, duty, rebond, tang, cou):
        R = {}
        for k, off in offs.items():
            pre, s = k.split("."); a, f = pas(t, off, amp * (1 if pre == "av" else .9), pli, duty)
            if pre == "av": R[f"av1.{s}"] = qx(a + f * .25); R[f"av2.{s}"] = qx(f * (.55 if lourd else 1)); R[f"av3.{s}"] = qx(f * (.35 if lourd else .7))
            else: R[f"ar1.{s}"] = qx(a - f * .35); R[f"ar2.{s}"] = qx(f * (.6 if lourd else .85)); R[f"ar3.{s}"] = qx(-f * (.25 if lourd else .45))
        tg = math.sin(t * 4 * math.pi) * tang; R["bassin"] = qx(tg) @ qz(2.2 * math.sin(t * 2 * math.pi)); R["torse"] = qx(-tg * .6) @ qz(-3 * math.sin(t * 2 * math.pi)); R["cou"] = qx(cou + math.sin(t * 4 * math.pi + 1) * 2.5) @ qz(1.5 * math.sin(t * 2 * math.pi)); R["tete"] = qx(-cou * .5); R["queue"] = qx(8 * math.sin(t * 2 * math.pi)) @ qy(6 * math.sin(t * 2 * math.pi + 1))
        if lourd: R["trompe1"] = qx(5 * math.sin(t * 2 * math.pi)); R["trompe2"] = qx(7 * math.sin(t * 2 * math.pi - .8)); R["trompe3"] = qx(9 * math.sin(t * 2 * math.pi - 1.6))
        return monde(R), abs(math.sin(t * 2 * math.pi)) * rebond - rebond * .5
    marche = {"ar.L": 0, "av.L": .75, "ar.R": .5, "av.R": .25}
    action("Marche", FM, lambda t: allure(t, marche, AMP, PLI, .64, H * .022, .8, {"loup": 14, "hyene": 10, "lion": 12, "ours": 14}.get(nom, 0)))
    if lourd: action("Fuite", FF, lambda t: allure(t, marche, 21, 45, .52, .06, 1.4, -6))
    else: action("Fuite", FF, lambda t: allure(t, {"ar.L": 0, "ar.R": .12, "av.L": .55, "av.R": .68}, AMP * 1.75, PLI * 1.5, .38, H * .14, 6.5, 10))
    def repos(t):
        s = math.sin(t * 2 * math.pi); R = {"cou": qx(2 * s) @ qz(10 * math.sin(t * 2 * math.pi + .6)), "tete": qz(14 * math.sin(t * 2 * math.pi)) @ qx(-2 * s), "queue": qy(14 * math.sin(t * 6 * math.pi)), "torse": qx(.5 * math.sin(t * 8 * math.pi))}
        if lourd: R.update({"trompe1": qx(6 * s), "trompe2": qx(9 * math.sin(t * 4 * math.pi)), "trompe3": qx(16 * math.sin(t * 4 * math.pi - 1))})
        return monde(R), 0.
    action("Attente", 120, repos)
    def broute(t):
        d = min(1, min(t, 1 - t) / .16); d = d * d * (3 - 2 * d); m = math.sin(t * 2 * math.pi * 9) * d; R = {"queue": qy(12 * math.sin(t * 10 * math.pi))}
        if lourd:
            h = max(0, math.sin(t * 2 * math.pi * 2 - 1.2)) * d; R.update({"cou": qx(9 * d), "tete": qx(8 * d), "trompe1": qx(-6 * d + 30 * h), "trompe2": qx(6 * d + 62 * h), "trompe3": qx(-30 * d * (1 - h) + 80 * h)})
        else: a, b = e.broute; R.update({"torse": qx(3 * d), "cou": qx(a * d + 2 * m), "tete": qx(b * d + 4 * m), "av1.L": qx(10 * d), "av1.R": qx(-8 * d)})
        return monde(R), 0.
    action("Broute", 168, broute)

for n in (sys.argv[1:] or ["loup", "hyene", "lion", "ours", "aurochs", "sanglier", "cheval", "cerf", "biche", "elephant"]): construire(n)
