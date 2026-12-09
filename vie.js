/* La vie autour des camps : bannière de la tribu, séchoir à viande, lances dressées, peaux tendues.
   Tout se déduit de ce que le camp possède vraiment (viande, lances, peaux), rien n'est décoratif au hasard. */
import * as THREE from "three";
import { tribuTeinte } from "./dur.js";

const bois = new THREE.MeshStandardMaterial({ color: 0x5b4330, roughness: 1 }), pierre = new THREE.MeshStandardMaterial({ color: 0x8c8a84, roughness: .9 });
const viande = new THREE.MeshStandardMaterial({ color: 0x6e2a1e, roughness: .8 }), cuir = new THREE.MeshStandardMaterial({ color: 0xb08a5c, roughness: 1, side: THREE.DoubleSide });
const poteau = new THREE.CylinderGeometry(.05, .07, 1, 6), tranche = new THREE.BoxGeometry(.09, .5, .035), pointe = new THREE.ConeGeometry(.04, .16, 5), voile = new THREE.PlaneGeometry(1, .62, 6, 1);

function baton(a, b, r = 1, mat = bois) { const m = new THREE.Mesh(poteau, mat), v = new THREE.Vector3().subVectors(b, a), L = v.length(); m.scale.set(r, L, r); m.position.copy(a).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return m; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function fabrique(id) {
  const g = new THREE.Group(), tr = ((id * 2654435761) >>> 0) / 4294967296, rot = tr * 6.283;
  const seche = new THREE.Group(); seche.position.set(Math.cos(rot) * 5.2, 0, Math.sin(rot) * 5.2); seche.rotation.y = rot + 1.57;
  seche.add(baton(V(-1.1, 0, 0), V(-1.1, 1.65, .05)), baton(V(1.1, 0, 0), V(1.1, 1.65, -.05)), baton(V(-1.18, 1.52, 0), V(1.18, 1.56, 0), .8));
  const bandes = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(tranche, viande); m.position.set(-.9 + i * .26, 1.28, 0); m.rotation.z = (i % 3 - 1) * .08; seche.add(m); bandes.push(m); }
  const lances = new THREE.Group(); lances.position.set(Math.cos(rot + 2.2) * 4.3, 0, Math.sin(rot + 2.2) * 4.3);
  const piles = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, haut = V(Math.cos(a) * .06, 1.95, Math.sin(a) * .06), bas = V(Math.cos(a) * .3, 0, Math.sin(a) * .3), s = new THREE.Group(); s.add(baton(bas, haut, .55)); const p = new THREE.Mesh(pointe, pierre); p.position.copy(haut).addScaledVector(haut.clone().sub(bas).normalize(), .06); p.quaternion.setFromUnitVectors(V(0, 1, 0), haut.clone().sub(bas).normalize()); s.add(p); lances.add(s); piles.push(s); }
  const peaux = new THREE.Group(); peaux.position.set(Math.cos(rot + 4.1) * 5.8, 0, Math.sin(rot + 4.1) * 5.8); peaux.rotation.y = rot;
  const cadres = []; for (let k = 0; k < 2; k++) { const c = new THREE.Group(); c.position.x = k * 1.35 - .6; c.rotation.x = -.22;
    c.add(baton(V(-.55, 0, 0), V(-.55, 1.5, 0), .7), baton(V(.55, 0, 0), V(.55, 1.5, 0), .7), baton(V(-.55, 1.45, 0), V(.55, 1.45, 0), .6), baton(V(-.55, .2, 0), V(.55, .2, 0), .6));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.2), cuir); p.position.set(0, .82, .03); c.add(p); peaux.add(c); cadres.push(c); }
  const banniere = new THREE.Group(); banniere.position.set(Math.cos(rot + 5.3) * 8.5, 0, Math.sin(rot + 5.3) * 8.5);
  banniere.add(baton(V(0, 0, 0), V(0, 3.6, 0), 1.1)); const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide }), tissu = new THREE.Mesh(voile, mat); tissu.position.set(.5, 3.2, 0); banniere.add(tissu);
  const crane = new THREE.Mesh(new THREE.IcosahedronGeometry(.14, 0), new THREE.MeshStandardMaterial({ color: 0xe3dccb, roughness: .8 })); crane.position.set(0, 3.7, 0); banniere.add(crane);
  g.add(seche, lances, peaux, banniere); return { g, seche, bandes, lances, piles, peaux, cadres, banniere, tissu, mat, teinte: -1, t: tr * 10 };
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
      const t = c.tribu ?? c.id; if (v.teinte !== t) { v.teinte = t; v.mat.color.setHSL(tribuTeinte(t) / 360, .55, .42); }
      v.tissu.rotation.y = Math.sin(v.t * 1.7 + c.id) * .3 + .1 + (P.m?.vent ?? 0) * .4; v.tissu.rotation.z = Math.sin(v.t * 2.3) * .05;
    }
    for (const [id, v] of this.camps) if (!vus.has(id)) v.g.visible = false;
  }
  vider() { this.scene.remove(this.racine); }
}
const SEC = new THREE.MeshStandardMaterial({ color: 0x3d2218, roughness: .9 });
