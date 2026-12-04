/* hasard reproductible et bruit lissé, sans rien d'autre */
export function hasard(graine) {            // générateur reproductible (mulberry32)
  let a = graine >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const grille = (x, y, z, g) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ g;
  h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function bruit(x, y, z, g) {         // bruit lissé entre -1 et 1
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = t => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi), w = s(z - zi), l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => grille(xi + i, yi + j, zi + k, g);
  return l(l(l(c(0,0,0), c(1,0,0), u), l(c(0,1,0), c(1,1,0), u), v), l(l(c(0,0,1), c(1,0,1), u), l(c(0,1,1), c(1,1,1), u), v), w) * 2 - 1;
}
export const fbm = (x, y, z, g) => bruit(x, y, z, g) * .6 + bruit(x * 2.1, y * 2.1, z * 2.1, g + 7) * .28 + bruit(x * 4.3, y * 4.3, z * 4.3, g + 13) * .12;

