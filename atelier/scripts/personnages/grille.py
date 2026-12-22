"""Grille du champ de distance : fine sur le visage (1,5 mm), plus large sur le corps (3,4 mm)."""
import numpy as np
def axe(morceaux):
    """morceaux : (debut, fin, pas)"""
    L = []
    for a, b, p in morceaux:
        n = max(1, int(round((b - a) / p))); L += list(a + (b - a) * np.arange(n) / n)
    L.append(morceaux[-1][1]); return np.float32(L)
G, f = .0034, .0015
def axes(zbas=-.01):
    return [axe([(-.56, -.1, G), (-.1, .1, f), (.1, .56, G)]), axe([(-.26, -.135, G), (-.135, -.045, f), (-.045, .22, .0028)]), axe([(zbas, 1.455, G), (1.455, 1.625, f), (1.625, 1.74, .0024)])]
