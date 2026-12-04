/* Les objets ont un poids : ils tombent, roulent, butent sur les rochers et entre eux, se portent et se posent.
   Et les corps ne traversent plus rien : les obstacles sont relevés sur la vraie forme des rochers et des troncs. */
import * as THREE from "three";

const SOLIDES = ["rocher_rond", "rocher_dalle", "rocher_bloc", "abri", "tronc_couche", "arbre_mort", "chene", "pin", "bouleau", "noisetier"];
const PAS = .4;
const cle = (i, j) => i * 4096 + j;

export class Obstacles {
  constructor(V, S, bib) {
    this.S = S; this.cases = new Map(); this.ecrans = [];     // les gros blocs qui peuvent boucher la vue
    for (const o of V.liste) { if (!/^(rocher|abri)/.test(o.nom)) continue; const geo = bib.variante(o.nom, o.unique ?? (o.graine % 6) + 1).geo; geo.computeBoundingBox();
      const B = geo.boundingBox.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(o.x, o.y, o.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.rot), new THREE.Vector3(o.ech, o.ech, o.ech)));
      if (B.max.y - B.min.y > .7) { B.expandByVector(new THREE.Vector3((B.min.x - B.max.x) * .08, 0, (B.min.z - B.max.z) * .08)); this.ecrans.push(B); } }
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), M = new THREE.Matrix4();
    for (const o of V.liste) {
      if (!SOLIDES.includes(o.nom)) continue;
      const geo = bib.variante(o.nom, o.unique ?? (o.graine % 6) + 1).geo, p = geo.attributes.position, ix = geo.index;
      M.compose(new THREE.Vector3(o.x, o.y, o.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.rot), new THREE.Vector3(o.ech, o.ech, o.ech));
      const n = ix ? ix.count : p.count;
      for (let t = 0; t < n; t += 3) {
        const i = ix ? [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)] : [t, t + 1, t + 2];
        a.fromBufferAttribute(p, i[0]).applyMatrix4(M); b.fromBufferAttribute(p, i[1]).applyMatrix4(M); c.fromBufferAttribute(p, i[2]).applyMatrix4(M);
        const k = Math.min(Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (PAS * .7)), 24);
        for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) {
          q.set(0, 0, 0).addScaledVector(a, u / k).addScaledVector(b, v / k).addScaledVector(c, (k - u - v) / k);
          const h = q.y - S.hauteur(q.x, q.z); if (h < .14 || h > 1.25) continue;
          const i0 = Math.round(q.x / PAS), j0 = Math.round(q.z / PAS), K = cle(i0, j0), e = this.cases.get(K);
          if (!e) this.cases.set(K, { i: i0, j: j0, haut: q.y }); else if (q.y > e.haut) e.haut = q.y;
        }
      }
    }
  }
  /* la vue est-elle libre entre la caméra et ce qu'elle regarde ? */
  voit(de, vers) { const q = new THREE.Vector3(); for (let u = .06; u < .97; u += .025) { q.lerpVectors(vers, de, u); if (q.y < this.S.hauteur(q.x, q.z) + .05 || this.ecrans.some(B => B.containsPoint(q))) return false; } return true; }
  pris(x, z) { return this.cases.has(cle(Math.round(x / PAS), Math.round(z / PAS))); }
  /* repousse un cercle (x, z, rayon) hors des cases pleines. y = bas du corps */
  repousser(v, rayon, y) {
    const R = rayon + PAS * .55, i0 = Math.round(v.x / PAS), j0 = Math.round(v.z / PAS), n = Math.ceil(R / PAS); let touche = false;
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const e = this.cases.get(cle(i, j)); if (!e || e.haut < y + .08) continue;
      const dx = v.x - i * PAS, dz = v.z - j * PAS, d = Math.hypot(dx, dz);
      if (d < R && d > 1e-4) { v.x += dx / d * (R - d) * .6; v.z += dz / d * (R - d) * .6; touche = true; }
    }
    return touche;
  }
  place(x, z, R = .6) { for (let dx = -R; dx <= R; dx += PAS * .8) for (let dz = -R; dz <= R; dz += PAS * .8) if (this.pris(x + dx, z + dz)) return false; return this.S.eau(x, z) < .03; }
  #droit(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .2); for (let k = 1; k < n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n; if (Math.hypot(x - b.x, z - b.z) > .6 && this.#gene(Math.round(x / PAS), Math.round(z / PAS))) return false; } return true; }
  #gene(i, j) { return this.cases.has(cle(i, j)) || this.cases.has(cle(i + 1, j)) || this.cases.has(cle(i - 1, j)) || this.cases.has(cle(i, j + 1)) || this.cases.has(cle(i, j - 1)); }
  /* chemin qui contourne (A*) ; renvoie des points de passage */
  chemin(a, b) {
    if (this.#droit(a, b)) return [b];
    const s = [Math.round(a.x / PAS), Math.round(a.z / PAS)], f = [Math.round(b.x / PAS), Math.round(b.z / PAS)];
    const ouvert = [{ i: s[0], j: s[1], g: 0, f: 0, p: null }], vu = new Map([[cle(...s), 0]]); let fin = null;
    for (let tours = 0; ouvert.length && tours < 5000; tours++) {
      let m = 0; for (let k = 1; k < ouvert.length; k++) if (ouvert[k].f < ouvert[m].f) m = k;
      const n = ouvert.splice(m, 1)[0]; if (Math.abs(n.i - f[0]) <= 1 && Math.abs(n.j - f[1]) <= 1) { fin = n; break; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const i = n.i + di, j = n.j + dj, g = n.g + (di && dj ? 1.41 : 1), K = cle(i, j);
        const loin = Math.abs(i - f[0]) > 2 || Math.abs(j - f[1]) > 2, depart = Math.abs(i - s[0]) <= 1 && Math.abs(j - s[1]) <= 1;
        if (loin && !depart && this.#gene(i, j)) continue; if (this.S.eau(i * PAS, j * PAS) > .35) continue;
        if (vu.has(K) && vu.get(K) <= g) continue; vu.set(K, g); ouvert.push({ i, j, g, f: g + Math.hypot(i - f[0], j - f[1]), p: n });
      }
    }
    if (!fin) return [b];
    const pts = [b]; for (let n = fin.p; n && n.p; n = n.p) pts.unshift({ x: n.i * PAS, z: n.j * PAS });
    const court = []; let ici = a; while (pts.length > 1) { let k = Math.min(pts.length - 1, 14); while (k > 0 && !this.#droit(ici, pts[k])) k--; ici = pts[k]; court.push(ici); pts.splice(0, k + 1); }
    return court.concat(pts);
  }
  /* le prochain point vers lequel marcher */
  guider(p, but) {
    if (!p.route || Math.hypot(p.route.but.x - but.x, p.route.but.z - but.z) > .3) p.route = { but: { x: but.x, z: but.z }, pts: this.chemin(p.o.position, but) };
    const r = p.route.pts; while (r.length > 1 && Math.hypot(r[0].x - p.o.position.x, r[0].z - p.o.position.z) < .25) r.shift();
    return r.length > 1 ? r[0] : but;
  }
  /* les corps entre eux et contre le décor */
  corps(gens, buts) {
    gens.forEach((p, k) => {
      if (p.courant === "Dormir") return;
      const q = p.o.position, b = buts?.get(p);
      if (!b || Math.hypot(b.x - q.x, b.z - q.z) > .55) this.repousser(q, .16, q.y);
      for (let j = k + 1; j < gens.length; j++) { const o = gens[j]; if (o.courant === "Dormir") continue; const dx = q.x - o.o.position.x, dz = q.z - o.o.position.z, d = Math.hypot(dx, dz);
        if (d < .56 && d > 1e-4) { const e = (.56 - d) * .25; q.x += dx / d * e; q.z += dz / d * e; o.o.position.x -= dx / d * e; o.o.position.z -= dz / d * e; } }
    });
  }
}

const os = (p, nom) => p.o.getObjectByName(nom.replace(".", "")) || p.o.getObjectByName(nom);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), om = new THREE.Vector3(), tmp = new THREE.Vector3(), qq = new THREE.Quaternion(), mm = new THREE.Matrix4(), r0 = new THREE.Vector3(), r1 = new THREE.Vector3(), r2 = new THREE.Vector3();

class Objet {
  constructor(o, demi, masse, geo, ech) {
    this.o = o; this.masse = masse; this.porteur = null; this.fixe = false; this.calme = 0; this.demi = demi;
    const h = demi.map(d => Math.max(d, .014)), petit = Math.min(...h); this.r = Math.min(petit * .6, .045);
    // les points d'appui : les sommets les plus saillants de la vraie forme, rentrés de leur rayon
    const p = geo.attributes.position, v = new THREE.Vector3(), pris = new Map();
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) !== 1 && !(dx && dy && dz)) continue; let m = -1e9, k = 0;
      for (let i = 0; i < p.count; i++) { const d = p.getX(i) * dx / h[0] + p.getY(i) * dy / h[1] + p.getZ(i) * dz / h[2]; if (d > m) { m = d; k = i; } }
      pris.set(k, v.fromBufferAttribute(p, k).clone().multiply(ech));
    }
    this.q = [...pris.values()].map(q => q.addScaledVector(q.clone().normalize(), -Math.min(this.r, q.length() * .5)));
    const centre = this.q.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1 / this.q.length); this.q.forEach(q => q.sub(centre)); this.centre = centre;
    this.x = this.q.map(() => new THREE.Vector3()); this.p = this.q.map(() => new THREE.Vector3()); this.rayon = Math.max(...this.q.map(q => q.length())) + this.r;
    const ordre = [0, 1, 2].sort((i, j) => h[j] - h[i]); this.long = ordre[0]; this.moyen = ordre[1]; this.court = ordre[2];
    this.relancer();
  }
  relancer(vit) { this.q.forEach((q, i) => { this.x[i].copy(q).applyQuaternion(this.o.quaternion).add(this.o.position); this.p[i].copy(this.x[i]); if (vit) this.p[i].addScaledVector(vit, -1 / 60); }); this.calme = 0; }
  accorder() {                       // la forme reprend sa rigidité : on retrouve position et orientation
    const c = this.o.position.set(0, 0, 0); this.x.forEach(x => c.add(x)); c.multiplyScalar(1 / this.x.length);
    a0.set(0, 0, 0); a1.set(0, 0, 0); a2.set(0, 0, 0);
    this.x.forEach((x, i) => { tmp.subVectors(x, c); const q = this.q[i]; a0.addScaledVector(tmp, q.x); a1.addScaledVector(tmp, q.y); a2.addScaledVector(tmp, q.z); });
    const R = this.o.quaternion;
    for (let k = 0; k < 6; k++) {
      mm.makeRotationFromQuaternion(R); mm.extractBasis(r0, r1, r2);
      const den = Math.abs(r0.dot(a0) + r1.dot(a1) + r2.dot(a2)) + 1e-9;
      om.crossVectors(r0, a0).add(v1.crossVectors(r1, a1)).add(v2.crossVectors(r2, a2)).multiplyScalar(1 / den);
      const w = om.length(); if (w < 1e-7) break; R.premultiply(qq.setFromAxisAngle(om.multiplyScalar(1 / w), w)).normalize();
    }
    this.q.forEach((q, i) => this.x[i].copy(q).applyQuaternion(R).add(c));
  }
}

export class Objets {
  constructor(S, obstacles) { this.S = S; this.obst = obstacles; this.liste = []; this.groupe = new THREE.Group(); this.reste = 0; }
  /* maillage centré sur son milieu, posé dans le monde avec position et orientation */
  ajouter(mesh, pos, quat, masse = 3) {
    mesh.geometry.computeBoundingBox(); const t = mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5).multiply(mesh.scale);
    const o = new THREE.Group(); o.add(mesh); o.position.copy(pos); if (quat) o.quaternion.copy(quat); this.groupe.add(o);
    const b = new Objet(o, [t.x, t.y, t.z], masse, mesh.geometry, mesh.scale);
    mesh.position.sub(b.centre); o.position.add(b.centre.clone().applyQuaternion(o.quaternion)); b.relancer(); this.liste.push(b); return b;
  }
  retirer(b) { this.groupe.remove(b.o); this.liste.splice(this.liste.indexOf(b), 1); }
  #sol(b) {
    const S = this.S;
    b.x.forEach((x, i) => {
      const h = S.hauteur(x.x, x.z), p = b.p[i];
      if (x.y - b.r < h) { const prof = h + b.r - x.y; x.y = h + b.r;
        const nx = S.hauteur(x.x - .3, x.z) - S.hauteur(x.x + .3, x.z), nz = S.hauteur(x.x, x.z - .3) - S.hauteur(x.x, x.z + .3);
        x.x += nx * prof * .5; x.z += nz * prof * .5; p.x += (x.x - p.x) * .45; p.z += (x.z - p.z) * .45; if (x.y - p.y > .02) p.y = x.y - .02 * .3; }
      this.obst.repousser(x, b.r * .6, x.y - b.r);
      if (S.eau(x.x, x.z) > x.y - h) p.lerp(x, .12);
    });
  }
  avancer(dt, gens = []) {
    this.reste += Math.min(dt, .1); const h = 1 / 60;
    while (this.reste >= h) {
      this.reste -= h; const actifs = this.liste.filter(b => !b.porteur && !b.fixe);
      for (const b of actifs) {
        if (b.calme > 45) continue;
        b.x.forEach((x, i) => { v1.subVectors(x, b.p[i]).multiplyScalar(.995); b.p[i].copy(x); x.add(v1); x.y -= 9.81 * h * h; });
        for (let k = 0; k < 2; k++) { this.#sol(b); b.accorder(); }
        let m = 0; b.x.forEach((x, i) => m = Math.max(m, x.distanceTo(b.p[i]))); b.calme = m < .0022 ? b.calme + 1 : 0;
      }
      for (let i = 0; i < actifs.length; i++) for (let j = i + 1; j < actifs.length; j++) this.#entre(actifs[i], actifs[j]);
      for (const b of actifs) for (const g of gens) {                 // un pied qui passe pousse ce qui traîne
        const q = g.o.position; if (Math.hypot(b.o.position.x - q.x, b.o.position.z - q.z) > b.rayon + .2 || g.sansPousser) continue; let t = false;
        for (const x of b.x) { const dx = x.x - q.x, dz = x.z - q.z, d = Math.hypot(dx, dz), R = .16 + b.r; if (d < R && d > 1e-4 && x.y < q.y + .6) { const e = (R - d) * Math.min(.25, 1.2 / b.masse); x.x += dx / d * e; x.z += dz / d * e; t = true; } }
        if (t) { b.calme = 0; b.accorder(); }
      }
    }
  }
  #entre(A, B) {
    if (A.calme > 45 && B.calme > 45) return;
    if (A.o.position.distanceTo(B.o.position) > A.rayon + B.rayon) return;
    const R = A.r + B.r, ka = B.masse / (A.masse + B.masse); let t = false;
    for (const a of A.x) for (const b of B.x) { v1.subVectors(a, b); const d = v1.length(); if (d < R && d > 1e-4) { v1.multiplyScalar((R - d) / d * .35); a.addScaledVector(v1, ka); b.addScaledVector(v1, ka - 1); t = true; } }
    if (t) { A.accorder(); B.accorder(); if (A.calme > 45) A.calme = 30; if (B.calme > 45) B.calme = 30; }
  }
  /* mode : "bras", "epaule" ou "main" */
  porter(b, p, mode) { b.porteur = p; b.mode = mode; }
  lacher(b, vit) { b.porteur = null; b.relancer(vit); }
  /* à appeler après l'animation : ce qui est porté suit le corps */
  suivre() {
    for (const b of this.liste) {
      const p = b.porteur; if (!p) continue; p.o.updateMatrixWorld(true);
      const cap = qq.setFromAxisAngle(v2.set(0, 1, 0), p.o.rotation.y).clone(), avant = new THREE.Vector3(0, 0, 1).applyQuaternion(cap), cote = new THREE.Vector3(1, 0, 0).applyQuaternion(cap), haut = new THREE.Vector3(0, 1, 0);
      const axes = []; if (b.mode === "epaule") { axes[b.long] = avant.clone().addScaledVector(haut, .35).normalize(); axes[b.court] = cote.clone(); } else { axes[b.long] = cote.clone(); axes[b.court] = haut.clone(); }
      const u = axes[b.long], w = axes[b.court]; w.addScaledVector(u, -w.dot(u)).normalize();
      axes[b.moyen] = new THREE.Vector3().crossVectors(axes[(b.moyen + 1) % 3], axes[(b.moyen + 2) % 3]);
      b.o.quaternion.setFromRotationMatrix(mm.makeBasis(axes[0], axes[1], axes[2]));
      if (b.mode === "bras") { os(p, "hand.L").getWorldPosition(v1).add(os(p, "hand.R").getWorldPosition(v2)).multiplyScalar(.5); b.o.position.copy(v1).addScaledVector(haut, b.demi[b.court] * .8).addScaledVector(avant, .02); }
      else if (b.mode === "epaule") { os(p, "upperarm.R").getWorldPosition(v1); b.o.position.copy(v1).addScaledVector(haut, b.demi[b.court] + .04).addScaledVector(avant, -.04); }
      else { os(p, "hand.R").getWorldPosition(v1); b.o.position.copy(v1).addScaledVector(avant, .05).addScaledVector(haut, -.05); b.o.quaternion.copy(cap); }
    }
  }
}
