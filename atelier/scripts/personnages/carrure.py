# Carrure Homo heidelbergensis : bassin large, poitrine profonde, membres épais. k = force (1 = adulte)
import numpy as np, math
from mathutils import Vector
def I(z, pts): return float(np.interp(z, [a for a, _ in pts], [b for _, b in pts]))
SX = ((0, 1), (.6, 1.05), (.8, 1.09), (.95, 1.14), (1.08, 1.12), (1.22, 1.09), (1.36, 1.09), (1.46, 1.075), (1.50, 1.03), (1.55, 1), (2, 1))
SY = ((0, 1), (.9, 1.06), (1.1, 1.09), (1.30, 1.15), (1.42, 1.12), (1.50, 1.04), (1.56, 1), (2, 1))
BRAS = ((.66, .43), (.70, .42), (.845, .375), (1.095, .292), (1.385, .17), (1.5, .17))
BRAS_Y = ((.70, -.025), (.845, -.012), (1.095, .028), (1.385, .018))
JAMBE = ((.0, .13), (.082, .122), (.50, .108), (.93, .085))
def carrure(p, k=1.0):
    p = Vector(p); x, y, z = p; s = 1 if x >= 0 else -1; ax = abs(x)
    sx = 1 + (I(z, SX) - 1) * k; sy = 1 + (I(z, SY) - 1) * k
    nx = x * sx; ny = .012 + (y - .012) * sy
    if z < .9:                                   # jambes : épaissies autour de leur axe
        a = I(z, JAMBE); g = 1 + .08 * k * min(max((.9 - z) / .15, 0), 1) * min(max((z - .03) / .06, 0), 1)
        nx = s * (a * sx + (ax - a) * g); ny = .005 + (y - .005) * g
    bord = I(z, ((.6, .25), (.9, .25), (1.0, .20), (1.15, .165), (1.5, .165)))
    w = min(max((ax - bord) / .045, 0), 1) if .6 < z < 1.47 else 0
    if w:
        a = I(z, BRAS); b = I(z, BRAS_Y); g = 1 + .12 * k
        bx = s * (a + .17 * .09 * k + (ax - a) * g); by = b + (y - b) * g
        nx = nx * (1 - w) + bx * w; ny = ny * (1 - w) + by * w
    return Vector((nx, ny, z))
