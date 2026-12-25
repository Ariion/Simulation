/* La vie autour des camps : le poteau de la tribu (crâne de cerf et lanières teintes), séchoir à viande, lances dressées, peaux tendues.
   Tout se déduit de ce que le camp possède vraiment (viande, lances, peaux), rien n'est décoratif au hasard. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PIGMENTS } from "./individus.js";
import { fondre } from "./fondre.js";

const bois = new THREE.MeshStandardMaterial({ color: 0x5b4330, roughness: 1 }), pierre = new THREE.MeshStandardMaterial({ color: 0x8c8a84, roughness: .9 });
const viande = new THREE.MeshStandardMaterial({ color: 0x6e2a1e, roughness: .8 }), cuir = new THREE.MeshStandardMaterial({ color: 0xb08a5c, roughness: 1, side: THREE.DoubleSide });
const poteau = new THREE.CylinderGeometry(.05, .07, 1, 6), tranche = new THREE.BoxGeometry(.09, .5, .035), pointe = new THREE.ConeGeometry(.026, .15, 4);

/* une vraie peau de bête, avec le cou, les pattes et la queue ; le poil est plus sombre sur l'échine */
const CONTOUR = [[0, .86], [.13, .80], [.16, .62], [.30, .60], [.56, .78], [.66, .68], [.46, .44], [.40, .20], [.42, -.12], [.50, -.36], [.70, -.62], [.58, -.74], [.30, -.56], [.16, -.64], [.05, -.82], [0, -.96]];
const bruit = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function geoPeau(L, H, ton = [.30, .19, .11]) {
  const T = [...CONTOUR, ...CONTOUR.slice(1, -1).reverse().map(([x, y]) => [-x, y])], pts = []; T.forEach(([ax, ay], i) => { const [bx, by] = T[(i + 1) % T.length]; for (let k = 0; k < 3; k++) { const t = k / 3, r = 1 + (bruit(i, k) - .5) * .07; pts.push([(ax + (bx - ax) * t) * r, (ay + (by - ay) * t) * r]); } });
  const pos = [], col = [], idx = [], N = pts.length, A = 5;
  for (let a = 0; a <= A; a++) for (let i = 0; i < N; i++) { const k = Math.max(a / A, .03), [x, y] = pts[i], X = x * k, Y = y * k; pos.push(X * L / 1.4, Y * H / 1.82, Math.sin(X * 7 + 1) * Math.cos(Y * 6) * .018 - .02 * k * k);
    const e = .55 + .75 * Math.min(1, Math.abs(X) * 2.2) + (bruit(i * .37, a) - .5) * .16 - (a === A ? .22 : 0); col.push(ton[0] * e, ton[1] * e, ton[2] * e); }
  for (let a = 0; a < A; a++) for (let i = 0; i < N; i++) { const p = a * N + i, q = a * N + (i + 1) % N; idx.push(p, p + N, q + N, p, q + N, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const pelage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), os = new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: .75 }), lien = new THREE.MeshStandardMaterial({ color: 0x2c1d12, roughness: 1 });
let cerf = null;
/* un crâne de cerf : boîte crânienne, museau, orbites creuses et bois ramifiés */
function crane() {
  if (cerf) return cerf; const L = [], ell = (x, y, z, a, b, c, rx = 0) => L.push(new THREE.SphereGeometry(1, 9, 7).scale(a, b, c).rotateX(rx).translate(x, y, z));
  ell(0, 0, 0, .075, .07, .09); ell(0, -.10, .075, .052, .13, .05, -.5); ell(0, -.21, .135, .034, .06, .032, -.5); for (const s of [1, -1]) { ell(s * .062, -.035, .05, .03, .034, .03);
    const tube = (P, r) => L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), 7, r, 5));
    tube([[.04, .05, -.02], [.14, .17, -.08], [.27, .34, -.08], [.30, .56, .0], [.25, .72, .07]], .015); tube([[.10, .12, -.06], [.14, .17, .06], [.15, .27, .13]], .010); tube([[.24, .29, -.08], [.36, .36, .0], [.40, .47, .05]], .010); tube([[.30, .52, -.01], [.39, .62, -.04], [.42, .72, -.03]], .009); }
  return cerf = mergeGeometries(L.map(g => { const h = g.toNonIndexed(); h.deleteAttribute("uv"); return h; }));
}

function baton(a, b, r = 1, mat = bois) { const m = new THREE.Mesh(poteau, mat), v = new THREE.Vector3().subVectors(b, a), L = v.length(); m.scale.set(r, L, r); m.position.copy(a).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return m; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function fabrique(id) {
  const g = new THREE.Group(), tr = ((id * 2654435761) >>> 0) / 4294967296, rot = tr * 6.283;
  const seche = new THREE.Group(); seche.position.set(Math.cos(rot) * 5.2, 0, Math.sin(rot) * 5.2); seche.rotation.y = rot + 1.57;
  seche.add(baton(V(-1.1, 0, 0), V(-1.1, 1.65, .05)), baton(V(1.1, 0, 0), V(1.1, 1.65, -.05)), baton(V(-1.18, 1.52, 0), V(1.18, 1.56, 0), .8));
  const bandes = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(tranche, viande); m.position.set(-.9 + i * .26, 1.28, 0); m.rotation.z = (i % 3 - 1) * .08; seche.add(m); bandes.push(m); }
  const lances = new THREE.Group(); lances.position.set(Math.cos(rot + 2.2) * 4.3, 0, Math.sin(rot + 2.2) * 4.3);
  const piles = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, haut = V(Math.cos(a) * .06, 1.95, Math.sin(a) * .06), bas = V(Math.cos(a) * .3, 0, Math.sin(a) * .3), s = new THREE.Group(); s.add(baton(bas, haut, .27)); const p = new THREE.Mesh(pointe, pierre); p.position.copy(haut).addScaledVector(haut.clone().sub(bas).normalize(), .06); p.quaternion.setFromUnitVectors(V(0, 1, 0), haut.clone().sub(bas).normalize()); s.add(p); lances.add(s); piles.push(s); }
  const peaux = new THREE.Group(); peaux.position.set(Math.cos(rot + 4.1) * 5.8, 0, Math.sin(rot + 4.1) * 5.8); peaux.rotation.y = rot;
  const cadres = []; for (let k = 0; k < 2; k++) { const c = new THREE.Group(); c.position.x = k * 1.35 - .6; c.rotation.x = -.22;
    c.add(baton(V(-.55, 0, 0), V(-.55, 1.5, 0), .7), baton(V(.55, 0, 0), V(.55, 1.5, 0), .7), baton(V(-.55, 1.45, 0), V(.55, 1.45, 0), .6), baton(V(-.55, .2, 0), V(.55, .2, 0), .6));
    const p = new THREE.Mesh(k ? PEAU2 : PEAU1, pelage); p.position.set(0, .84, .03); p.castShadow = true; c.add(p);
    for (const [ax, ay, bx, by] of [[-.36, 1.30, -.55, 1.42], [.36, 1.30, .55, 1.42], [-.38, .48, -.55, .28], [.38, .48, .55, .28], [0, 1.38, 0, 1.46], [-.24, .92, -.54, .95], [.24, .92, .54, .95]]) c.add(baton(V(ax, ay, .03), V(bx, by, 0), .12, lien));
    { const F = fondre(c.children.slice(), c); c.remove(...c.children.slice()); c.add(F); } peaux.add(c); cadres.push(c); }
  const banniere = new THREE.Group(); banniere.position.set(Math.cos(rot + 5.3) * 8.5, 0, Math.sin(rot + 5.3) * 8.5);
  banniere.add(baton(V(0, 0, 0), V(.05, 1.4, .03), 1.0), baton(V(.05, 1.36, .03), V(-.02, 2.75, 0), .8));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, side: THREE.DoubleSide }), bandeaux = [];
  for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(LANIERE, mat); l.scale.y = .7 + bruit(i, id) * .55; l.position.set(Math.cos(i * 1.26) * .07, 2.46 - (i % 2) * .1, Math.sin(i * 1.26) * .07); l.rotation.y = -i * 1.26 + 1.57; banniere.add(l); bandeaux.push(l); }
  for (const y of [.9, 1.08, 1.26]) { const m = new THREE.Mesh(poteau, mat); m.scale.set(1.12, .09, 1.12); m.position.set(.045, y, .025); banniere.add(m); }      // trois anneaux peints
  const tete = new THREE.Mesh(crane(), os); tete.position.set(-.02, 2.78, .06); tete.castShadow = true; banniere.add(tete); banniere.rotation.y = Math.PI / 2 - (rot + 5.3) + Math.PI;
  g.add(seche, lances, peaux, banniere); return { g, seche, bandes, lances, piles, peaux, cadres, banniere, bandeaux, mat, teinte: -1, t: tr * 10 };
}

export class Vie {
  constructor(scene, carte, peuple) { this.scene = scene; this.C = carte; this.P = peuple; this.camps = new Map(); this.racine = new THREE.Group(); scene.add(this.racine); }
  voir(cam, dt) {
    const P = this.P, vus = new Set();
    for (const c of P.camps) {
      if (c.voyage || !c.gens.length) { const v = this.camps.get(c.id); if (v) v.g.visible = false; continue; }
      let v = this.camps.get(c.id); const d = Math.hypot(cam.position.x - c.x, cam.position.z - c.z);
      if (!v) { if (d > 420) continue; v = fabrique(c.id); this.camps.set(c.id, v); this.racine.add(v.g); }
      v.g.visible = d < 420; if (!v.g.visible) continue; vus.add(c.id);
      v.g.position.set(c.x, this.C.hauteur(c.x, c.z), c.z); v.t += dt;
      const nb = Math.round(Math.min(8, (c.viande ?? 0) / 1.6)), seche = P.dur?.e?.savoir?.seche ?? 0;
      v.seche.visible = (c.viande ?? 0) > 1.5 || seche > .2; v.bandes.forEach((m, i) => { m.visible = i < Math.max(nb, seche > .2 ? 2 : 0); m.material = seche > .5 ? SEC : viande; });
      const nl = Math.min(6, Math.round(c.lances ?? 0)); v.lances.visible = nl > 0; v.piles.forEach((s, i) => s.visible = i < nl);
      const np = (c.peaux ?? 0) >= 3 ? 2 : (c.peaux ?? 0) >= 1 ? 1 : 0; v.peaux.visible = np > 0; v.cadres.forEach((f, i) => f.visible = i < np);
      const t = c.tribu ?? c.id; if (v.teinte !== t) { v.teinte = t; v.mat.color.setRGB(...PIGMENTS[t % 4]); }
      const ve = .12 + (P.m?.vent ?? 0) * .9; v.bandeaux.forEach((l, i) => { l.rotation.x = -ve * .5 + Math.sin(v.t * (1.9 + i * .23) + i) * ve * .45; l.rotation.z = Math.sin(v.t * 1.3 + i * 2) * ve * .3; });
    }
    for (const [id, v] of this.camps) if (!vus.has(id)) v.g.visible = false;
  }
  vider() { this.scene.remove(this.racine); }
}
const SEC = new THREE.MeshStandardMaterial({ color: 0x3d2218, roughness: .9 });
const PEAU1 = geoPeau(.95, 1.15), PEAU2 = geoPeau(.9, 1.2, [.42, .28, .16]), LANIERE = new THREE.PlaneGeometry(.055, .85, 1, 4).translate(0, -.42, 0);
