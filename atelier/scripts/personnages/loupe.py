"""Loupe : on agrandit la tête avant de simplifier ou de déplier, puis on la remet à sa taille.
Résultat : le visage reçoit bien plus de triangles et de pixels que le reste du corps."""
import numpy as np
def _tables(z0, z1, m):
    z = np.concatenate([[z0 - 5, z0], np.linspace(z0, z1, 200)[1:], [z1 + 5]]); f = np.interp(z, [z0, z1], [1, m])
    Z = np.concatenate([[0], np.cumsum(np.diff(z) * (f[1:] + f[:-1]) / 2)]); return z, f, Z - np.interp(z0, z, Z) + z0
def lire(me):
    P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", P); return P.reshape(-1, 3)
def ecrire(me, P): me.vertices.foreach_set("co", np.float32(P).ravel()); me.update()
def grossir(me, z0, z1, m):
    z, f, Z = _tables(z0, z1, m); P = lire(me); k = np.interp(P[:, 2], z, f); ecrire(me, np.stack([P[:, 0] * k, P[:, 1] * k, np.interp(P[:, 2], z, Z)], 1))
def remettre(me, z0, z1, m):
    z, f, Z = _tables(z0, z1, m); P = lire(me); q = np.interp(P[:, 2], Z, z); k = np.interp(q, z, f); ecrire(me, np.stack([P[:, 0] / k, P[:, 1] / k, q], 1))
