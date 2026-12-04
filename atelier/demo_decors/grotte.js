/* Grottes : un volume (champ de densité). Négatif = roche, positif = vide.
   Salles et boyaux tirés de la graine. On peut y creuser : on agrandit le vide et on recalcule la paroi. */
import * as THREE from "three";
import { hasard, bruit, fbm } from "./moteur.js";
import { Foyer } from "./feu.js";

const PAS = .3, MIN = [-13, -2.4, -34], MAX = [13, 8.4, 5];
export function creerGrotte(graine) {
  const r = hasard(graine * 13 + 1), e = (a, b) => a + (b - a) * r();
  const s1 = { c: [e(-1.5, 1.5), 1.2, -10], R: [e(5.2, 6.6), e(3.2, 4.2), e(4.8, 6)] };
  const cote = r() < .5 ? -1 : 1;
  const s2 = { c: [cote * e(3, 5.5), .5, -24], R: [e(4.5, 6), e(2.6, 3.4), e(4.2, 5.2)] };
  const s3 = { c: [-cote * e(6, 7.5), 1.1, e(-19, -15)], R: [e(2.4, 3.2), e(1.7, 2.2), e(2.4, 3)] };
  const boyaux = [[[0, 1, 4.8], [e(-1.5, 1.5), 1.1, -2], 1.9], [[e(-1, 1), 1.1, -4], s1.c, 1.8], [s1.c, [cote * 1, .7, -18], 1.35], [[cote * 1, .7, -18], s2.c, 1.45], [s1.c, s3.c, 1.15]];
  const ell = (x, y, z, s) => (1 - Math.hypot((x - s.c[0]) / s.R[0], (y - s.c[1]) / s.R[1], (z - s.c[2]) / s.R[2])) * Math.min(...s.R);
  const seg = (x, y, z, [a, b, R]) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
    return R - Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t); };
  const bassin = { x: s2.c[0] + cote * 1, z: s2.c[2] - .5, R: 3.2, niveau: -.42 };
  const sol = (x, z) => { const d = Math.hypot(x - bassin.x, z - bassin.z) / bassin.R; return -.05 + fbm(x * .5, 0, z * .5, graine) * .22 - (d < 1.25 ? (1.25 - d) ** 1.3 * 1.15 : 0); };
  const champ = (x, y, z) => {
    let v = Math.max(ell(x, y, z, s1), ell(x, y, z, s2), ell(x, y, z, s3), ...boyaux.map(b => seg(x, y, z, b)));
    if (v > -2.2) v += fbm(x * .42, y * .55, z * .42, graine) * 1.15 + bruit(x * 1.7, y * 3.1, z * 1.7, graine + 3) * .17;
    return Math.min(v, (y - sol(x, z)) * 1.3);
  };
  const n = [0, 1, 2].map(i => Math.round((MAX[i] - MIN[i]) / PAS) + 1), F = new Float32Array(n[0] * n[1] * n[2]);
  let q = 0; for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++, q++) {
    const x = MIN[0] + i * PAS, y = MIN[1] + j * PAS, z = MIN[2] + k * PAS;
    const bord = i === 0 || j === 0 || k === 0 || i === n[0] - 1 || j === n[1] - 1;
    F[q] = bord ? -1 : champ(x, y, z);
  }
  /* poches de terre dans la paroi : là, ils peuvent creuser. La roche, non. */
  const meuble = (x, y, z) => fbm(x * .23, y * .3, z * .23, graine + 77) > .17 || y < .5;
  const G = { graine, F, n, s1, s2, s3, bassin, sol, meuble, journal: [] };
  G.geometrie = () => surface(G);
  G.creuser = (p, R = .8) => {
    if (!meuble(p.x, p.y, p.z)) return false;
    const a = i => Math.max(Math.floor((p.getComponent(i) - R - MIN[i]) / PAS), 1), b = i => Math.min(Math.ceil((p.getComponent(i) + R - MIN[i]) / PAS), n[i] - 2);
    for (let k = a(2); k <= b(2); k++) for (let j = a(1); j <= b(1); j++) for (let i = a(0); i <= b(0); i++) {
      const x = MIN[0] + i * PAS, y = MIN[1] + j * PAS, z = MIN[2] + k * PAS, v = R - Math.hypot(x - p.x, y - p.y, z - p.z), t = k * n[0] * n[1] + j * n[0] + i;
      if (v > F[t] && meuble(x, y, z)) F[t] = v;
    }
    G.journal.push([+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), R]); return true;
  };
  /* plafond et sol à la verticale d'un point */
  G.colonne = (x, z) => {
    const i = Math.round((x - MIN[0]) / PAS), k = Math.round((z - MIN[2]) / PAS); if (i < 1 || k < 1 || i >= n[0] - 1 || k >= n[2] - 1) return null;
    const val = j => F[k * n[0] * n[1] + j * n[0] + i], y = j => MIN[1] + j * PAS;
    let j = Math.max(Math.round((sol(x, z) + .25 - MIN[1]) / PAS), 1); while (j < n[1] - 1 && val(j) <= 0 && y(j) < 1.5) j++;
    if (val(j) <= 0) return null; let bas = j; while (bas > 1 && val(bas - 1) > 0) bas--; let haut = j; while (haut < n[1] - 2 && val(haut + 1) > 0) haut++;
    const z0 = (a, b) => y(a) + (y(b) - y(a)) * val(a) / (val(a) - val(b));
    return { sol: z0(bas, bas - 1), plafond: z0(haut, haut + 1) };
  };
  return G;
}

/* « surface nets » : une paroi lisse à partir du champ */
function surface(G) {
  const { F, n, graine } = G, [nx, ny, nz] = n, P = [], C = [], I = [], id = new Int32Array(nx * ny * nz).fill(-1);
  const pas = [1, nx, nx * ny], coin = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const aretes = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]], val = new Float64Array(8);
  const c = new THREE.Color(), a1 = new THREE.Color("#6a655c"), a2 = new THREE.Color("#a29a88"), a3 = new THREE.Color("#4b4540"), terre = new THREE.Color("#4e4236"), argile = new THREE.Color("#8a5c3c");
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = k * nx * ny + j * nx + i; let m = 0;
    for (let t = 0; t < 8; t++) { val[t] = F[q + coin[t]]; if (val[t] > 0) m |= 1 << t; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, s = 0;
    for (const [a, b] of aretes) if ((val[a] > 0) !== (val[b] > 0)) { const t = val[a] / (val[a] - val[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; s++; }
    const x = MIN[0] + (i + sx / s) * PAS, y = MIN[1] + (j + sy / s) * PAS, z = MIN[2] + (k + sz / s) * PAS;
    id[q] = P.length / 3; P.push(x, y, z);
    c.copy(a1).lerp(a2, Math.max(0, Math.min(1, fbm(x * .35, y * 2.2, z * .35, graine + 5) * 1.8 + .45)));
    c.lerp(a3, Math.max(0, fbm(x * .8, y * .8, z * .8, graine + 9) * 1.7));
    if (G.meuble(x, y, z)) c.lerp(argile, .35);
    const dsol = y - G.sol(x, z); if (dsol < .35) c.lerp(terre, Math.min(1, (.35 - dsol) * 4));
    if (y < G.bassin.niveau + .35) c.multiplyScalar(.55);
    c.multiplyScalar(1 + bruit(x * 4, y * 4, z * 4, graine) * .18);
    C.push(c.r, c.g, c.b);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = k * nx * ny + j * nx + i, dedans = F[q] > 0;
    for (let d = 0; d < 3; d++) {
      if ((F[q + pas[d]] > 0) === dedans) continue;
      const u = pas[(d + 1) % 3], v = pas[(d + 2) % 3], a = id[q], b = id[q - u], cc = id[q - u - v], e = id[q - v];
      if (a < 0 || b < 0 || cc < 0 || e < 0) continue;
      if (dedans) I.push(a, cc, b, a, e, cc); else I.push(a, b, cc, a, cc, e);   // faces tournées vers le vide
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/* Scène complète : paroi, concrétions (modèles de base variés), mare, foyer, lumière du dehors. */
export function sceneGrotte(G, bib, mobile) {
  const gr = new THREE.Group(), r = hasard(G.graine * 5 + 3);
  const paroi = new THREE.Mesh(G.geometrie(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0 }));
  paroi.receiveShadow = true; paroi.castShadow = true; gr.add(paroi);
  const foyer = { x: G.s1.c[0] + .6, z: G.s1.c[2] + .8 }; foyer.y = G.sol(foyer.x, foyer.z);
  const liste = [];
  const poser = (nom, x, y, z, ech) => liste.push({ nom, x, y, z, rot: r() * 6.3, ech, graine: Math.floor(r() * 1e6) });
  let colonnes = 0;
  for (let t = 0; t < 1400 && liste.length < 150; t++) {
    const x = -11 + r() * 22, z = -31 + r() * 31, col = G.colonne(x, z); if (!col) continue;
    const h = col.plafond - col.sol, loin = Math.hypot(x - foyer.x, z - foyer.z) > 3.4 && Math.abs(x) > 1.2;
    if (h < 1) continue;
    if (loin && colonnes < 4 && h > 2.2 && h < 3.8 && r() < .08) { poser("colonne", x, col.sol - .12, z, (h + .3) / 3); colonnes++; }
    else if (r() < .62) { if (col.plafond > 2) poser("stalactite", x, col.plafond + .3, z, .2 + r() * r() * .9); const l = liste[liste.length - 1]; if (l?.nom === "stalactite") l.y -= 1.2 * l.ech; }
    else if (loin) poser("stalagmite", x, col.sol - .08, z, .2 + r() * r() * .9);
  }
  for (let i = 0; i < 40; i++) { const x = -10 + r() * 20, z = -30 + r() * 29, c = G.colonne(x, z); if (c && Math.hypot(x - foyer.x, z - foyer.z) > 2.6) poser(r() < .3 ? "silex" : "rocher_bloc", x, c.sol - .06, z, r() < .3 ? .6 : .12 + r() * .3); }
  gr.add(bib.planter(liste, "ete"));
  const feu = new Foyer(!mobile); feu.objet.position.set(foyer.x, foyer.y, foyer.z); feu.allume(1); feu.avancer(1.5, false); gr.add(feu.objet);
  const jour = new THREE.PointLight(0xbcd4ff, 26, 20, 1.5); jour.position.set(0, 2, 2.6); gr.add(jour);
  const fond = new THREE.PointLight(0x4f86a8, 12, 13, 1.6); fond.position.set(G.bassin.x, 2, G.bassin.z); gr.add(fond);
  const amb = new THREE.HemisphereLight(0x95a0bc, 0x4a3c30, .6); gr.add(amb);
  const mare = new THREE.Mesh(new THREE.CircleGeometry(G.bassin.R * 1.15, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x12333a, roughness: .06, metalness: .35, transparent: true, opacity: .82 }));
  mare.position.set(G.bassin.x, G.bassin.niveau, G.bassin.z); gr.add(mare);
  return { groupe: gr, paroi, foyer, amb,
    animer(t, heure, dt = .016) { feu.reserve = 1; feu.avancer(dt, false);
      jour.intensity = 4 + 24 * Math.max(0, Math.sin((heure - 6) / 14 * Math.PI)); },
    refaire() { paroi.geometry.dispose(); paroi.geometry = G.geometrie(); } };
}
