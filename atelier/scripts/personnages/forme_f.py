"""Corps d'un Homo heidelbergensis en champ de distance (SDF). Unités : mètres, Z en haut, face vers -Y."""
import numpy as np
from skimage import measure

VOX = 0.0032
LO = np.array([-0.56, -0.26, -0.01]); HI = np.array([0.56, 0.22, 1.74])
N = ((HI - LO) / VOX).astype(int) + 1
axes = [np.float32(LO[i] + np.arange(N[i]) * VOX) for i in range(3)]
F = np.full(tuple(N), 1.0, np.float32)

def box(lo, hi, pad):
    sl = []
    for i in range(3):
        a = max(0, int((lo[i] - pad - LO[i]) / VOX)); b = min(N[i], int((hi[i] + pad - LO[i]) / VOX) + 2)
        sl.append(slice(a, b))
    g = np.meshgrid(axes[0][sl[0]], axes[1][sl[1]], axes[2][sl[2]], indexing="ij")
    return tuple(sl), g

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

def apply(sl, d, k, sub):
    if sub:
        F[sl] = -smin(-F[sl], d, k)
    else:
        F[sl] = smin(F[sl], d, k)

def cone(a, b, r1, r2, k=0.02, sub=False, mirror=False, sy=1.0):
    """capsule effilée, sy écrase en profondeur"""
    for s in ((1, -1) if mirror else (1,)):
        A = np.array(a, np.float32) * [s, 1, 1]; B = np.array(b, np.float32) * [s, 1, 1]
        R = max(r1, r2)
        sl, (x, y, z) = box(np.minimum(A, B) - R, np.maximum(A, B) + R, k * 2 + 0.02)
        y2 = A[1] + (y - A[1]) / sy
        ab = (B - A) * [1, 1 / sy, 1]
        px, py, pz = x - A[0], y2 - A[1], z - A[2]
        t = np.clip((px * ab[0] + py * ab[1] + pz * ab[2]) / max(float(ab @ ab), 1e-9), 0, 1)
        d = np.sqrt((px - t * ab[0])**2 + (py - t * ab[1])**2 + (pz - t * ab[2])**2) - (r1 + (r2 - r1) * t)
        apply(sl, np.float32(d * min(1.0, sy)), k, sub)

def ell(c, r, k=0.02, sub=False, mirror=False, rot=(0, 0, 0)):
    for s in ((1, -1) if mirror else (1,)):
        C = np.array(c, np.float32) * [s, 1, 1]
        R = max(r)
        sl, (x, y, z) = box(C - R, C + R, k * 2 + 0.02)
        p = np.stack([x - C[0], y - C[1], z - C[2]])
        rx, ry, rz = np.radians(rot) * [1, s, s]
        Mx = np.array([[1,0,0],[0,np.cos(rx),-np.sin(rx)],[0,np.sin(rx),np.cos(rx)]])
        My = np.array([[np.cos(ry),0,np.sin(ry)],[0,1,0],[-np.sin(ry),0,np.cos(ry)]])
        Mz = np.array([[np.cos(rz),-np.sin(rz),0],[np.sin(rz),np.cos(rz),0],[0,0,1]])
        M = np.float32((Mz @ My @ Mx).T)
        q = np.tensordot(M, p, 1)
        rr = np.array(r, np.float32)[:, None, None, None]
        k0 = np.sqrt(((q / rr)**2).sum(0)); k1 = np.sqrt(((q / rr**2)**2).sum(0))
        d = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
        apply(sl, np.float32(d), k, sub)

M = True
# ---------- tronc, trapu ----------
ell((0, 0.005, 1.285), (0.158, 0.112, 0.17), 0.04)            # cage thoracique en tonneau
ell((0, 0.008, 1.13), (0.138, 0.102, 0.15), 0.06)             # taille
ell((0, 0.012, 0.955), (0.145, 0.102, 0.105), 0.05)           # bassin large
ell((0.068, -0.062, 1.325), (0.07, 0.026, 0.05), 0.025, mirror=M, rot=(0, 12, 12))  # pectoraux
ell((0.068, 0.062, 1.33), (0.072, 0.045, 0.09), 0.035, mirror=M)   # omoplates
ell((0.068, 0.062, 0.915), (0.075, 0.068, 0.085), 0.03, mirror=M)  # fessiers
for zz in (1.185, 1.125, 1.065):
    ell((0.028, -0.077 + (1.185 - zz) * 0.03, zz), (0.030, 0.009, 0.029), 0.026, mirror=M)
cone((0, -0.105, 1.22), (0, -0.098, 1.02), 0.004, 0.004, 0.012, sub=True)   # ligne blanche
ell((0, -0.09, 1.025), (0.007, 0.012, 0.008), 0.006, sub=True)                # nombril
cone((0, 0.125, 1.43), (0, 0.112, 1.03), 0.006, 0.006, 0.02, sub=True)        # sillon dorsal
# ---------- cou épais, trapèzes ----------
cone((0, 0.025, 1.37), (0, -0.008, 1.51), 0.050, 0.042, 0.045)
cone((0.03, 0.03, 1.49), (0.155, 0.025, 1.405), 0.026, 0.026, 0.05, mirror=M)
cone((0.040, 0.0, 1.50), (0.012, -0.062, 1.41), 0.0095, 0.008, 0.024, mirror=M)   # sterno-cléido
cone((0.015, -0.066, 1.404), (0.14, -0.034, 1.42), 0.0062, 0.0070, 0.04, mirror=M)
ell((0.05, -0.04, 1.385), (0.08, 0.038, 0.045), 0.045, mirror=M)  # clavicules
# ---------- bras (pose en A) ----------
S = (0.19, 0.018, 1.378); E = (0.292, 0.028, 1.095); W = (0.375, -0.012, 0.845)
ell((0.188, 0.012, 1.372), (0.054, 0.056, 0.070), 0.036, mirror=M, rot=(0, -22, 0))
cone(S, E, 0.044, 0.032, 0.025, mirror=M)
ell((0.234, -0.008, 1.255), (0.028, 0.033, 0.075), 0.022, mirror=M, rot=(0, -20, 0))   # biceps
ell((0.248, 0.052, 1.245), (0.029, 0.030, 0.080), 0.022, mirror=M, rot=(0, -20, 0))    # triceps
cone(E, W, 0.040, 0.023, 0.018, mirror=M)
ell((0.313, 0.012, 1.03), (0.035, 0.036, 0.086), 0.025, mirror=M, rot=(10, -19, 0))    # avant-bras
ell((0.292, 0.058, 1.095), (0.013, 0.012, 0.016), 0.015, mirror=M)                      # coude
# mains larges
ell((0.395, -0.020, 0.795), (0.026, 0.044, 0.05), 0.016, mirror=M, rot=(0, -20, 0))
for i, (dy, L) in enumerate(((-0.047, .072), (-0.025, .082), (-0.003, .076), (0.019, .060))):
    a = (0.405, dy, 0.768); b = (0.428, dy - 0.006, 0.768 - L * 0.58); c = (0.427, dy - 0.01, 0.768 - L)
    cone(a, b, 0.0125, 0.0108, 0.006, mirror=M); cone(b, c, 0.0108, 0.0088, 0.003, mirror=M)
cone((0.380, -0.045, 0.815), (0.382, -0.078, 0.775), 0.018, 0.0135, 0.012, mirror=M)
cone((0.382, -0.078, 0.775), (0.392, -0.087, 0.737), 0.0135, 0.0095, 0.005, mirror=M)
# ---------- jambes puissantes ----------
H = (0.085, 0.015, 0.93); K = (0.108, -0.002, 0.50); A = (0.122, 0.028, 0.082)
cone(H, K, 0.085, 0.048, 0.03, mirror=M)
ell((0.108, -0.032, 0.70), (0.058, 0.052, 0.16), 0.035, mirror=M, rot=(0, -3, 0))  # quadriceps
ell((0.092, 0.045, 0.72), (0.052, 0.045, 0.15), 0.035, mirror=M)
ell((0.090, -0.028, 0.56), (0.028, 0.028, 0.05), 0.025, mirror=M)
ell((0.108, -0.045, 0.503), (0.027, 0.018, 0.031), 0.018, mirror=M)                # rotule
cone(K, A, 0.047, 0.029, 0.022, mirror=M)
ell((0.112, 0.042, 0.372), (0.046, 0.047, 0.105), 0.032, mirror=M)                 # mollet
ell((0.122, 0.03, 0.09), (0.036, 0.035, 0.038), 0.015, mirror=M)
cone((0.122, 0.045, 0.045), (0.133, -0.075, 0.032), 0.040, 0.034, 0.03, mirror=M, sy=1.0)
ell((0.122, 0.052, 0.035), (0.036, 0.037, 0.034), 0.02, mirror=M)
for dx, r, ln in ((-0.032, .019, .05), (-0.005, .0125, .042), (0.014, .0118, .036), (0.031, .011, .030), (0.046, .0102, .022)):
    cone((0.133 + dx * .8, -0.075, 0.024), (0.136 + dx, -0.085 - ln, r * 0.95), r * 1.05, r, 0.005, mirror=M)
# ---------- tête : crâne long et bas, face large ----------
ell((0, 0.002, 1.598), (0.077, 0.100, 0.072), 0.02, rot=(-9, 0, 0))       # voûte
ell((0, 0.052, 1.575), (0.070, 0.060, 0.058), 0.025)                       # occiput
ell((0, -0.047, 1.555), (0.064, 0.052, 0.062), 0.025)                      # massif facial
cone((0, 0.0, 1.50), (0, -0.01, 1.55), 0.05, 0.05, 0.03)
ell((0, -0.074, 1.521), (0.038, 0.030, 0.030), 0.022)                      # museau (prognathisme)
ell((0.045, -0.062, 1.556), (0.023, 0.023, 0.016), 0.022, mirror=M)        # pommettes
ell((0.047, -0.090, 1.527), (0.013, 0.011, 0.017), 0.016, sub=True, mirror=M) # joue creusée
# mandibule robuste, menton fuyant
cone((0.057, -0.002, 1.542), (0.044, -0.026, 1.501), 0.0105, 0.0115, 0.022, mirror=M)
cone((0.052, -0.022, 1.497), (0.012, -0.081, 1.481), 0.015, 0.0135, 0.02, mirror=M)
ell((0, -0.074, 1.482), (0.022, 0.017, 0.015), 0.018)
# front fuyant puis bourrelet sus-orbitaire
ell((0, -0.056, 1.657), (0.070, 0.040, 0.013), 0.024, sub=True, rot=(34, 0, 0))
ell((0, -0.062, 1.617), (0.046, 0.030, 0.020), 0.022)
cone((0.007, -0.1000, 1.6015), (0.036, -0.0975, 1.6085), 0.0103, 0.0106, 0.015, mirror=M)
cone((0.036, -0.0975, 1.6085), (0.058, -0.069, 1.596), 0.0102, 0.0075, 0.018, mirror=M)
# orbites
ell((0.0295, -0.105, 1.5798), (0.0192, 0.021, 0.0112), 0.008, sub=True, mirror=M)
EYE = (0.0292, -0.0795, 1.5795); ER = 0.0128
ell(EYE, (ER + 0.0004,) * 3, 0.002, sub=True, mirror=M)
def lid(z, dz, r):
    pts = [(0.0155, -0.0905, z), (0.023, -0.0937, z + dz * .8), (0.032, -0.0937, z + dz), (0.043, -0.087, z + dz * .15)]
    for p, q in zip(pts, pts[1:]): cone(p, q, r, r, 0.0035, mirror=M)
lid(1.5806, 0.0056, 0.0033)
cone((0.015, -0.089, 1.5895), (0.030, -0.0925, 1.5915), 0.0042, 0.0046, 0.006, mirror=M)
cone((0.030, -0.0925, 1.5915), (0.047, -0.083, 1.5875), 0.0046, 0.0038, 0.006, mirror=M)
lid(1.5782, -0.0050, 0.0027)
cone((0.018, -0.089, 1.5665), (0.042, -0.083, 1.5685), 0.0025, 0.0025, 0.007, mirror=M)  # cerne
# nez large et plat
cone((0, -0.100, 1.589), (0, -0.1155, 1.549), 0.0072, 0.0105, 0.012)
ell((0, -0.1135, 1.5465), (0.0125, 0.0115, 0.0105), 0.008)
ell((0.0152, -0.104, 1.5445), (0.0112, 0.0115, 0.0095), 0.007, mirror=M)
ell((0.0105, -0.115, 1.5375), (0.0054, 0.0068, 0.0040), 0.0025, sub=True, mirror=M, rot=(15, 0, 25))
# bouche : lèvres fines, fente large
ell((0, -0.0985, 1.5155), (0.025, 0.0095, 0.0063), 0.008)
ell((0, -0.0955, 1.5025), (0.022, 0.0095, 0.0068), 0.008)
for p, q in (((0, -0.1085, 1.5093), (0.015, -0.1045, 1.5096)), ((0.015, -0.1045, 1.5096), (0.0285, -0.0930, 1.5065))):
    cone(p, q, 0.0019, 0.0014, 0.0032, sub=True, mirror=M)
cone((0, -0.113, 1.536), (0, -0.109, 1.522), 0.0015, 0.0015, 0.004, sub=True)           # philtrum
cone((0.0205, -0.102, 1.543), (0.035, -0.089, 1.512), 0.0017, 0.0017, 0.007, sub=True, mirror=M)  # sillon nasogénien
# oreilles
ell((0.0765, 0.012, 1.566), (0.0085, 0.019, 0.029), 0.006, mirror=M, rot=(-12, 0, -18))
ell((0.0845, 0.009, 1.568), (0.0055, 0.010, 0.018), 0.003, sub=True, mirror=M, rot=(-12, 0, -18))
ell((0.0795, 0.002, 1.560), (0.004, 0.004, 0.005), 0.003, mirror=M)
# poitrine (couverte par la peau de bête)
ell((0.068, -0.082, 1.272), (0.052, 0.046, 0.050), 0.030, mirror=M, rot=(0, 0, 14))
# hanches
ell((0.082, 0.018, 0.915), (0.078, 0.078, 0.095), 0.04, mirror=M)

def mesh():
    # corps plus épais (mains et tête exclues)
    x, y, z = np.meshgrid(*axes, indexing="ij")
    w = np.clip((1.46 - z) / .05, 0, 1) * np.clip((0.355 - np.abs(x)) / .04 + np.clip((z - .87) / .08, 0, 1), 0, 1) * np.clip((z - .09) / .08, 0, 1)
    F[...] -= np.float32(.0035 * w)
    del x, y, z, w
    v, f, _, _ = measure.marching_cubes(F, 0.0, spacing=(VOX,) * 3)
    return np.float32(v + LO), f[:, ::-1] if False else f
