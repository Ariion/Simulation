/* Les fauves et le gros gibier du plateau : loups, hyènes, lions, aurochs, sangliers, éléphants, et l'ours dans sa grotte.
   Leur territoire et leur présence viennent de la simulation (peuple.dur.bases) ; ici on les dessine et on les fait vivre :
   marche, flânerie, tête baissée. Les pattes sont des pièces séparées du modèle Blender, animées à la main. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { hasard } from "./bruit.js";
const VITESSE = { ours: .5, loup: 1.5, hyene: 1.2, lion: 1.0, aurochs: .8, sanglier: 1.0, elephant: .7 }, BROUTE = new Set(["aurochs", "sanglier", "elephant"]);
export const ESPECES = ["ours", "loup", "hyene", "lion", "aurochs", "sanglier", "elephant"];
export class Faune {
  constructor(scene, carte, modeles, peuple) {
    this.scene = scene; this.carte = carte; this.M = modeles; this.P = peuple; this.liste = []; const r = this.r = hasard(peuple.graine * 31 + 7);
    for (const b of peuple.dur?.bases ?? []) for (let i = 0; i < b.n; i++) this.liste.push({ b, i, e: b.e, x: b.x + (r() - .5) * b.R, z: b.z + (r() - .5) * b.R, cap: r() * 6.3, but: null, t: r() * 12, ph: r() * 6, ech: (.92 + r() * .16) * (b.e === "ours" ? 1.05 : 1), v: 0 });
    this.dessines = 0;
  }
  #monter(f) {
    const o = clone(this.M[f.e].scene); f.nd = {}; o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } if (m.name) f.nd[m.name.slice(f.e.length + 1)] = m; });
    o.scale.setScalar(f.ech); this.scene.add(o); f.o = o;
  }
  voir(frustum, cam, dt, vitesse) {
    this.dessines = 0; const s = this.s ??= new THREE.Sphere(new THREE.Vector3(), 3), C = this.carte, pas = dt * vitesse;
    for (const f of this.liste) {
      const b = f.b, on = this.P.dur.actif(b); if (!on) { if (f.o) f.o.visible = false; continue; }
      f.t -= pas;
      if (f.t < 0) { if (f.but) { f.but = null; f.t = (BROUTE.has(f.e) ? 10 : 6) + this.r() * 18; } else { const a = this.r() * 6.3, d = this.r() * b.R, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (C.hauteur(x, z) > .3) f.but = { x, z }; f.t = 14; } }
      let v = 0;
      if (f.but) { const dx = f.but.x - f.x, dz = f.but.z - f.z, d = Math.hypot(dx, dz); if (d < .4) f.t = 0; else { v = VITESSE[f.e] * (f.e === "ours" ? .6 : 1); const k = Math.min(v * pas, d) / d; f.x += dx * k; f.z += dz * k; const c = Math.atan2(dx, dz); let e = ((c - f.cap + 9.42) % 6.283) - 3.1416; f.cap += e * Math.min(1, dt * 4); } }
      f.v += (v - f.v) * Math.min(1, dt * 3);
      const y = C.hauteur(f.x, f.z); s.center.set(f.x, y + 1, f.z); const vu = frustum.intersectsSphere(s) && s.center.distanceTo(cam.position) < 230;
      if (vu && !f.o) this.#monter(f); if (!f.o) continue; f.o.visible = vu; if (!vu) continue; this.dessines++;
      f.ph += dt * Math.min(vitesse, 3) * (2 + f.v * 2.2); const a = f.v > .05 ? .55 * Math.min(1, f.v / 1.1) : 0, sw = Math.sin(f.ph) * a, N = f.nd;
      if (N.pavg) { N.pavg.rotation.x = sw; N.pard.rotation.x = sw; N.pavd.rotation.x = -sw; N.parg.rotation.x = -sw; }
      if (N.tete) { const brouter = BROUTE.has(f.e) && !f.but; N.tete.rotation.x += ((brouter ? .55 + Math.sin(f.ph * .5) * .08 : Math.sin(f.ph * .5) * .04 * (1 + f.v)) - N.tete.rotation.x) * Math.min(1, dt * 2); }
      if (N.queue) N.queue.rotation.z = Math.sin(f.ph * .8) * .25;
      f.o.position.set(f.x, y, f.z); f.o.rotation.y = f.cap;
    }
  }
}
