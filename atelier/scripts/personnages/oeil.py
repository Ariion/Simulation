"""Un œil à anneaux nets : pupille, iris, bord sombre, blanc. Assez peu de triangles pour le jeu, assez net de près."""
import math
ANNEAUX = [(0, "p"), (9.5, "p"), (10.5, "i"), (18, "j"), (24.5, "k"), (27, "b"), (30, "s"), (48, "t"), (100, "t")]
def oeil(R, lin, seg=16):
    C = {"p": lin("050302"), "i": lin("7A4A24"), "j": lin("5A3318"), "k": lin("2E190C"), "b": lin("1C110B"), "s": lin("BFAE9C"), "t": lin("8E6A5C")}
    V, F, K = [(0, -R, 0)], [], [C["p"]]
    for a, c in ANNEAUX[1:]:
        t = math.radians(a)
        for i in range(seg):
            u = 2 * math.pi * i / seg; V.append((R * math.sin(t) * math.cos(u), -R * math.cos(t), R * math.sin(t) * math.sin(u))); K.append(C[c] * (1 + (.18 * math.sin(i * 2.4) if c in "ij" else 0)))
    for i in range(seg): F.append((0, 1 + i, 1 + (i + 1) % seg))
    for r in range(len(ANNEAUX) - 2):
        for i in range(seg):
            a = 1 + r * seg + i; b = 1 + r * seg + (i + 1) % seg; F.append((a, a + seg, b + seg, b))
    return V, F, K
