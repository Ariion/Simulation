/* Les fauves et le gros gibier du plateau : loups, hyènes, lions, aurochs, sangliers, éléphants, et l'ours dans sa grotte.
   Leur territoire et leur présence viennent de la simulation (peuple.dur.bases) ; ici on les dessine et on les fait vivre :
   marche, course, repos, tête au sol. Modèles et allures : atelier/scripts/animaux/betes.py. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { hasard } from "./bruit.js";
const VITESSE = { ours: .55, loup: 1.1, hyene: .9, lion: .85, aurochs: .7, sanglier: .8, elephant: .75 }, COURSE = { ours: 3.6, loup: 6, hyene: 5, lion: 5, aurochs: 5, sanglier: 5, elephant: 2.4 }, BROUTE = new Set(["aurochs", "sanglier", "elephant"]);
/* la vitesse à laquelle les pattes ne glissent pas, pour chaque allure du modèle */
const PAS = { loup: [.68, 4.6], hyene: [.70, 4.7], lion: [.98, 6.2], ours: [.72, 4.4], aurochs: [.72, 5.2], sanglier: [.72, 4.4], elephant: [.83, 2.4] };
export const ESPECES = ["ours", "loup", "hyene", "lion", "aurochs", "sanglier", "elephant"];
export class Faune {
  constructor(scene, carte, modeles, peuple) {
    this.scene = scene; this.carte = carte; this.M = modeles; this.P = peuple; this.liste = []; const r = this.r = hasard(peuple.graine * 31 + 7);
    for (const b of peuple.dur?.bases ?? []) for (let i = 0; i < b.n; i++) this.liste.push({ b, i, e: b.e, x: b.x + (r() - .5) * b.R, z: b.z + (r() - .5) * b.R, cap: r() * 6.3, but: null, t: r() * 12, ph: r() * 6, ech: (.9 + r() * .18) * (b.e === "elephant" && i % 3 === 2 ? .55 : 1), v: 0, court: false, peur: 0 });
    this.dessines = 0;
  }
  #monter(f) {
    const M = this.M[f.e], o = clone(M.scene), ton = .82 + ((f.i * 37 + Math.round(f.b.x)) % 10) * .036; o.traverse(m => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; if (m.material.name === "Pelage") { m.material = m.material.clone(); m.material.color.setScalar(ton); } });
    f.mix = new THREE.AnimationMixer(o); f.act = {}; M.animations.forEach(a => f.act[a.name] = f.mix.clipAction(a)); o.scale.setScalar(f.ech); this.scene.add(o); f.o = o;
  }
  #jouer(f, n, fondu = .5) { if (f.courant === n || !f.act[n]) return; const a = f.act[n].reset().play(); if (f.courant) a.crossFadeFrom(f.act[f.courant], fondu, false); else a.time = this.r() * a.getClip().duration; f.courant = n; }
  voir(frustum, cam, dt, vitesse) {
    this.dessines = 0; const s = this.s ??= new THREE.Sphere(new THREE.Vector3(), 4), C = this.carte, pas = dt * vitesse;
    for (const f of this.liste) {
      const b = f.b, on = this.P.dur.actif(b); if (!on) { if (f.o) f.o.visible = false; continue; }
      f.t -= pas; f.peur -= pas;
      // les hommes approchent : on s'écarte au galop (pas l'ours, chez lui)
      if (f.o?.visible && f.e !== "ours" && f.peur < 0) { f.peur = 1.2; for (const p of this.P.vivants) { if (p.abri) continue; const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz); if (d < (f.e === "elephant" ? 9 : 15)) { const a = Math.atan2(dx, dz) + (this.r() - .5) * .8, x = f.x + Math.sin(a) * 34, z = f.z + Math.cos(a) * 34; if (C.hauteur(x, z) > .3) { f.but = { x, z }; f.court = true; f.t = 12; f.peur = 6; } break; } } }
      if (f.t < 0) { if (f.but) { f.but = null; f.court = false; f.t = (BROUTE.has(f.e) ? 10 : 6) + this.r() * 18; } else { const a = this.r() * 6.3, d = this.r() * b.R, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (C.hauteur(x, z) > .3) f.but = { x, z }; f.court = !BROUTE.has(f.e) && f.e !== "ours" && this.r() < .14; f.t = 14; } }
      let v = 0;
      if (f.but) { const dx = f.but.x - f.x, dz = f.but.z - f.z, d = Math.hypot(dx, dz); if (d < .5) f.t = 0; else { v = f.court ? COURSE[f.e] : VITESSE[f.e]; const c = Math.atan2(dx, dz), e = ((c - f.cap + 9.42) % 6.283) - 3.1416; f.cap += e * Math.min(1, pas * (f.court ? 3.5 : 1.8)); const k = Math.max(.15, Math.cos(e)) * f.v * pas; f.x += Math.sin(f.cap) * Math.min(k, d); f.z += Math.cos(f.cap) * Math.min(k, d); } }
      f.v += (v - f.v) * Math.min(1, pas * 2.5);
      const y = C.hauteur(f.x, f.z); s.center.set(f.x, y + 1, f.z); const vu = frustum.intersectsSphere(s) && s.center.distanceTo(cam.position) < 260;
      if (vu && !f.o) this.#monter(f); if (!f.o) continue; f.o.visible = vu; if (!vu) continue; this.dessines++;
      const R = PAS[f.e], galop = f.v > (R[0] + R[1]) * .42; this.#jouer(f, f.v > .12 ? (galop ? "Fuite" : "Marche") : Math.floor((f.t + f.i * 3) / 7) % (BROUTE.has(f.e) ? 4 : 5) < (BROUTE.has(f.e) ? 3 : 1) ? "Broute" : "Attente", galop ? .25 : .6);
      f.mix.timeScale = Math.min(vitesse, 3) * (f.v > .12 ? Math.max(.5, f.v / (R[galop ? 1 : 0] * f.ech)) : 1); f.mix.update(dt);
      // le corps suit la pente
      const l = f.e === "elephant" ? 1.6 : .7, sx = Math.sin(f.cap), sz = Math.cos(f.cap), pente = Math.atan2(C.hauteur(f.x - sx * l, f.z - sz * l) - C.hauteur(f.x + sx * l, f.z + sz * l), 2 * l); f.pente = (f.pente ?? pente) + (pente - (f.pente ?? pente)) * Math.min(1, dt * 5);
      f.o.position.set(f.x, y, f.z); f.o.rotation.set(Math.max(-.5, Math.min(.5, f.pente)), f.cap, 0, "YXZ");
    }
  }
}
