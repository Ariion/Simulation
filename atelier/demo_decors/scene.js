/* La base commune des démonstrations : des gestes élémentaires que chaque personnage enchaîne.
   Chaque "yield" rend la main jusqu'à l'image suivante. */
import * as THREE from "three";
import { frisson } from "./froid.js";

export class Scene {
  constructor(ctx) { Object.assign(this, ctx); this.t = 0; this.fait = {}; this.outil = {}; this.fini = false; }
  lancer_(scripts) { this.scripts = scripts; scripts.forEach(s => s.next()); }
  raconter(p, t) { this.acteur = p; this.dire(t); }
  tourner(p, v, dt) { const a = Math.atan2(v.x - p.o.position.x, v.z - p.o.position.z), r = p.o.rotation.y; p.o.rotation.y += Math.atan2(Math.sin(a - r), Math.cos(a - r)) * Math.min(dt * 6, 1); }
  mettre(p, q, vers) { p.o.position.set(q.x, this.S.hauteur(q.x, q.z), q.z); p.route = null; p.but = q; if (vers) p.o.rotation.y = Math.atan2(vers.x - q.x, vers.z - q.z); }
  *aller(p, but, anim = "Marche", v = 1.15, droit = false) {
    let t = 0;
    for (;;) { const dt = yield; t += dt; const q = p.o.position, d = Math.hypot(but.x - q.x, but.z - q.z); if (d < .13 || t > 30) return;
      const w = droit ? but : this.obst.guider(p, but), dw = Math.hypot(w.x - q.x, w.z - q.z) || 1, k = Math.min(v * dt / dw, 1); q.x += (w.x - q.x) * k; q.z += (w.z - q.z) * k; p.but = but; this.tourner(p, w, dt);
      this.jouer(p, anim); p.act[anim].timeScale = 1; }
  }
  *faire(p, anim, duree, vers) { for (let t = 0; t < duree;) { const dt = yield; t += dt; this.jouer(p, anim); p.act[anim].timeScale = 1; if (vers) this.tourner(p, typeof vers === "function" ? vers() : vers, dt); } }
  /* un cycle complet de l'animation ; "a" reçoit la fraction écoulée à chaque image */
  *cycle(p, anim, a, vers) {
    if (p.courant === anim) p.act[anim].reset().play(); else this.jouer(p, anim);
    const act = p.act[anim]; act.timeScale = 1; act.time = 0; const dur = act.getClip().duration;
    for (let t = 0; t < dur - .03;) { const dt = yield; t += dt; this.jouer(p, anim); if (vers) this.tourner(p, typeof vers === "function" ? vers() : vers, dt); a?.(t / dur, dt); }
  }
  *attendre(p, quand, vers) { while (!quand()) { const dt = yield; this.jouer(p, frisson(p, "Attente", this.t)); if (vers) this.tourner(p, typeof vers === "function" ? vers() : vers, dt); } }
  *pause(p, s, vers) { let t = 0; const fin = this.t + s; yield* this.attendre(p, () => this.t >= fin, vers); }
  *ramasser(p, b, mode) {
    const o = b.o.position, q = p.o.position, d = Math.hypot(q.x - o.x, q.z - o.z) || 1, devant = { x: o.x + (q.x - o.x) / d * .5, z: o.z + (q.z - o.z) / d * .5 };
    yield* this.aller(p, devant);
    let pris = false; p.sansPousser = true; const pos = { x: o.x, z: o.z }; if (p.courant === "Ramasser") p.courant = null;
    yield* this.cycle(p, "Ramasser", f => { if (!pris && f > .48) { pris = true; this.objets.porter(b, p, mode ?? (b.masse > 9 ? "epaule" : "bras")); } }, pos);
    p.sansPousser = false;
  }
  *porterA(p, b, but) {
    const anim = b.mode === "epaule" ? "PorterEpaule" : "Porter", v = 1.15 * (1 - Math.min(b.masse, 20) / 40);
    yield* this.aller(p, but, anim, v);
    let lache = false; p.sansPousser = true; if (p.courant === "Ramasser") p.courant = null;
    yield* this.cycle(p, "Ramasser", f => { if (!lache && f > .45) { lache = true; this.objets.lacher(b); } });
    p.sansPousser = false;
  }
  assis(i, R = 1.35) { const f = this.foyer.objet.position; for (const d of [R, R + .5, R + 1]) for (const k of [0, .5, -.5, 1, -1, 1.7]) { const a = [-1.9, -2.9, -1][i] + k, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (this.obst.place(x, z, .3)) return { x, z }; } return { x: f.x, z: f.z - R }; }
  entretenirFeu() { if (this.foyer.chaleur < .6) this.foyer.allume(.8); this.foyer.reserve = 1; this.foyer.humidite = 0; }
  avancer(dt) { this.t += dt; this.scripts.forEach(s => s.next(dt)); }
  /* où regarder */
  point(v) { const p = this.acteur.o.position; return v.set(p.x, p.y + .4, p.z); }
}
