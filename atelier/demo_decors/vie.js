/* La vie autour d'eux (poissons, corbeaux) et trois activités : la chasse, la pêche, le silex et le bois.
   Les scènes sont écrites d'avance : elles montrent les gestes. Le choix de les faire viendra du cerveau. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { Scene } from "./scene.js";
import { Traineau, effort } from "./traine.js";
import { Halage } from "./haler.js";
import { montrer, fiche } from "./froid.js";
import { souvenir, veutEssayer, essayer } from "./cerveau.js";

const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
export class Atelier3D {          // les modèles de vie.blend
  constructor(modele) { this.s = modele.scene; this.s.traverse(m => { if (m.isMesh) { m.castShadow = true; m.material.side = THREE.DoubleSide; } }); }
  copie(nom) { const o = this.s.getObjectByName(nom).clone(true); o.position.set(0, 0, 0); o.quaternion.identity(); return o; }
  maillage(nom) { const o = this.copie(nom); let m = o; o.traverse(x => { if (x.isMesh && m === o) m = x; }); const c = new THREE.Mesh(m.geometry.clone(), m.material.clone()); c.castShadow = true; return c; }
  objet(objets, nom, x, y, z, cap, masse) { const m = this.maillage(nom); return objets.ajouter(m, new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, cap), masse); }
}

/* ---------------- les poissons ---------------- */
export class Poissons {
  constructor(V, S, atelier, n = 22) {
    this.V = V; this.S = S; this.groupe = new THREE.Group(); this.liste = []; this.temps = { value: 0 };
    const base = atelier.maillage("Poisson");
    for (let i = 0; i < n; i++) {
      const p = this.#eau(i < n * .7 ? V.camp.x : 0, i < n * .7 ? 16 : 60); if (!p) continue;
      const mat = base.material.clone(); mat.transparent = true; mat.opacity = .62; mat.depthWrite = false;     // vu à travers l'eau
      const phase = { value: Math.random() * 9 }, vif = { value: 1 };
      mat.onBeforeCompile = s => { s.uniforms.uT = this.temps; s.uniforms.uP = phase; s.uniforms.uV = vif;
        s.vertexShader = "uniform float uT, uP, uV;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n float q = clamp((.15 - position.z) / .45, 0., 1.); transformed.x += sin(uT * 9. * uV + uP + position.z * 16.) * .05 * q * q;"); };
      mat.customProgramCacheKey = () => "nage";
      const o = new THREE.Mesh(base.geometry, mat); o.scale.setScalar(.75 + Math.random() * .65); o.castShadow = false; o.renderOrder = 3; this.groupe.add(o);
      o.position.set(p.x, S.hauteur(p.x, p.z) + Math.max(S.eau(p.x, p.z) - .07, .04), p.z);
      this.liste.push({ o, vif, cap: Math.random() * 6.3, cible: null, but: null, libre: true });
    }
  }
  #eau(cx, R) { for (let k = 0; k < 120; k++) { const x = cx + (Math.random() - .5) * R * 2, z = this.V.riviere(x) + (Math.random() - .5) * this.V.largeur * 1.8; if (this.S.eau(x, z) > .14) return { x, z }; } return null; }
  avancer(dt, gens) {
    this.temps.value += dt; const S = this.S;
    for (const f of this.liste) {
      if (!f.libre) continue; const p = f.o.position; let peur = null;
      if (!f.but) for (const g of gens) if (!g.discret && Math.hypot(p.x - g.o.position.x, p.z - g.o.position.z) < 1.6) peur = g.o.position;
      if (peur) { f.cap = Math.atan2(p.x - peur.x, p.z - peur.z); f.vif.value = 2.4; f.cible = null; }
      else f.vif.value += (1 - f.vif.value) * dt;
      const but = f.but ?? f.cible;
      if (!peur && (!but || Math.hypot(but.x - p.x, but.z - p.z) < .15) && !f.but) { const x = p.x + (Math.random() - .5) * 7, z = this.V.riviere(x) + (Math.random() - .5) * this.V.largeur * 1.6; if (S.eau(x, z) > .14) f.cible = { x, z }; }
      if (but && !peur) { const a = Math.atan2(but.x - p.x, but.z - p.z); f.cap += Math.atan2(Math.sin(a - f.cap), Math.cos(a - f.cap)) * Math.min(dt * 4, 1); }
      const v = (f.but ? Math.min(.55, Math.hypot(f.but.x - p.x, f.but.z - p.z) * 2) : .35 * f.vif.value * f.vif.value), x = p.x + Math.sin(f.cap) * v * dt, z = p.z + Math.cos(f.cap) * v * dt;
      if (S.eau(x, z) > .07) { p.x = x; p.z = z; } else { f.cap += 2.2 + Math.random(); f.cible = null; }
      const h = S.hauteur(p.x, p.z), e = S.eau(p.x, p.z); p.y += (h + Math.max(e - .07, .04) - p.y) * Math.min(dt * 3, 1);
      f.o.rotation.y = f.cap;
    }
  }
  /* le plus proche d'un point, parmi les libres ; il viendra s'y promener */
  attirer(q) { const f = this.liste.filter(f => f.libre && !f.but).sort((a, b) => a.o.position.distanceTo(q) - b.o.position.distanceTo(q))[0]; if (!f) return null; if (f.o.position.distanceTo(q) > 3.5) f.o.position.set(q.x + 2.2, q.y, q.z + (Math.random() - .5)); f.but = { x: q.x, z: q.z }; return f; }
  prendre(f) { f.libre = false; this.groupe.remove(f.o); }
}

/* ---------------- les corbeaux ---------------- */
export class Corbeaux {
  constructor(V, S, atelier, n = 7) {
    this.V = V; this.S = S; this.groupe = new THREE.Group(); this.liste = []; this.appat = null; this.t = 0;
    for (let i = 0; i < n; i++) {
      const o = atelier.copie("Corbeau"); o.scale.setScalar(.95 + Math.random() * .25); this.groupe.add(o);
      const b = { o, ailes: [o.getObjectByName("Aile_G"), o.getObjectByName("Aile_D")], k: i, a: i * 1.3, R: 9 + Math.random() * 12, h: 9 + Math.random() * 7, sol: null, repos: 4 + Math.random() * 20 };
      o.position.set(V.camp.x + Math.cos(b.a) * b.R, b.h, V.camp.z - 12 + Math.sin(b.a) * b.R); this.liste.push(b);
    }
  }
  avancer(dt, gens) {
    this.t += dt;
    for (const b of this.liste) {
      const p = b.o.position; b.repos -= dt; let but, auSol = false;
      if (b.sol) {
        but = b.sol; const peur = gens.some(g => Math.hypot(g.o.position.x - p.x, g.o.position.z - p.z) < 3.2);
        if (peur || b.repos < 0) { b.sol = null; b.repos = 6 + Math.random() * (this.appat ? 5 : 30); continue; }
        auSol = p.distanceTo(but) < .12;
      } else {
        const c = this.appat ?? { x: this.V.camp.x, z: this.V.camp.z - 12 };
        b.a += dt * (this.appat ? .55 : .32); const R = this.appat ? 3 + b.k * .5 : b.R;
        but = { x: c.x + Math.cos(b.a) * R, z: c.z + Math.sin(b.a) * R, y: this.S.hauteur(c.x, c.z) + (this.appat ? 3.5 + b.k * .35 : b.h) };
        if (b.repos < 0) { const m = this.appat ? 2.2 : 14, x = c.x + (Math.random() - .5) * m, z = c.z + (Math.random() - .5) * m;
          if (this.S.eau(x, z) < .01 && !gens.some(g => Math.hypot(g.o.position.x - x, g.o.position.z - z) < 4)) { b.sol = new THREE.Vector3(x, this.S.hauteur(x, z) + .14, z); b.repos = 8 + Math.random() * 12; } else b.repos = 3; }
      }
      if (auSol) {
        b.ailes[0].rotation.set(0, 1.4, .12); b.ailes[1].rotation.set(0, -1.4, -.12); b.ailes.forEach(a => a.scale.set(.6, 1, .7));
        const picore = Math.max(0, Math.sin(this.t * 5 + b.k * 2)) * (Math.sin(this.t * .9 + b.k) > 0 ? 1 : 0);
        b.o.rotation.set(picore * .8, b.o.rotation.y, 0, "YXZ"); p.y = b.sol.y - picore * .03;
      } else {
        const dx = but.x - p.x, dy = but.y - p.y, dz = but.z - p.z, d = Math.hypot(dx, dy, dz) || 1, v = Math.min(b.sol ? 4.5 : 6, d * 2.5);
        p.x += dx / d * v * dt; p.y += dy / d * v * dt; p.z += dz / d * v * dt;
        const cap = Math.atan2(dx, dz), e = Math.atan2(Math.sin(cap - b.o.rotation.y), Math.cos(cap - b.o.rotation.y));
        b.o.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)) * .5, b.o.rotation.y + e * Math.min(dt * 4, 1), -e * .5, "YXZ");
        const plane = !b.sol && Math.sin(this.t * .7 + b.k * 1.9) > .25, bat = plane ? .12 : Math.sin(this.t * 15 + b.k) * .85;
        b.ailes.forEach(a => a.scale.set(1, 1, 1)); b.ailes[0].rotation.set(0, 0, bat); b.ailes[1].rotation.set(0, 0, -bat);
      }
    }
  }
}

/* ---------------- la chasse ---------------- */
export class Chasse extends Scene {
  constructor(ctx) {
    super(ctx); const { GENS, V, S, foyer, obst, faune, atelier, corbeaux } = ctx; const [h, fm, e] = GENS, f = foyer.objet.position;
    // un coin de pré, à une quinzaine de mètres du camp, assez plat et sec sur toute l'approche
    const libre = (x, z) => S.eau(x, z) < .01 && obst.place(x, z, .5) && V.pente(x, z) < .35;
    let choix = null, note = -1e9;
    for (let k = 0; k < 48; k++) for (const d of [17, 20, 23]) { const a = k / 48 * 6.283, c = { x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d }; let n = 0; for (let u = 0; u <= 1.12; u += .04) if (libre(f.x + (c.x - f.x) * u, f.z + (c.z - f.z) * u)) n++; for (let i = 0; i < 12; i++) if (libre(c.x + Math.cos(i * .52) * 3, c.z + Math.sin(i * .52) * 3)) n++; n -= Math.abs(d - 18) * .2; if (n > note) { note = n; choix = c; } }
    const C = this.C = choix, L = Math.hypot(C.x - f.x, C.z - f.z), u = this.u = { x: (C.x - f.x) / L, z: (C.z - f.z) / L }, w = this.w = { x: -u.z, z: u.x };
    const loin = (d, c) => ({ x: C.x - u.x * d + w.x * c, z: C.z - u.z * d + w.z * c }); this.loin = loin;
    // le troupeau de cerfs broute là ; celui qu'ils visent est un mâle adulte
    const T = this.T = faune.troupeaux.find(t => t.nom === "cerf"); T.centre = { ...C }; T.duree = 999; T.alerte = 0;
    this.proie = T.betes.shift();
    const poser = (b, p, cap) => { b.o.position.set(p.x, S.hauteur(p.x, p.z), p.z); b.o.rotation.set(0, cap, 0, "YXZ"); b.vers = cap; b.etat = "Broute"; b.t = 999; b.peur = 0; b.cible = null; };
    const travers = Math.atan2(w.x, w.z);
    poser(this.proie, C, travers); this.brouter(this.proie, "Broute");
    T.betes.forEach((b, i) => poser(b, { x: C.x + u.x * (2.5 + i * 1.3) + w.x * (i % 2 ? 2.6 : -2.4) * (1 + i * .2), z: C.z + u.z * (2.5 + i * 1.3) + w.z * (i % 2 ? 2.6 : -2.4) * (1 + i * .2) }, travers + (i - 1.5) * .7));
    this.mettre(h, loin(15, .8), C); this.mettre(fm, loin(15.5, -1.4), C); this.mettre(e, this.assis(2), C);
    GENS[0].discret = GENS[1].discret = true;
    this.epieux = []; this.renforts = [];
    corbeaux.appat = null;
    this.lancer_([this.#homme(h), this.#femme(fm), this.#enfant(e)]); this.acteur = h;
    this.dire("Des cerfs broutent près du camp. L'homme et la femme prennent chacun un épieu. L'enfant reste au feu.");
  }
  brouter(b, n) { if (b.courant === n) return; const a = b.act[n]; a.reset().play(); if (b.courant) a.crossFadeFrom(b.act[b.courant], .25, false); b.courant = n; }
  *jeter(p, vise, rate) {
    let parti = false; if (p.courant === "Lancer") p.courant = null;
    yield* this.cycle(p, "Lancer", f => {
      if (parti || f < .56) return; parti = true;
      p.o.updateMatrixWorld(true); const main = p.o.getObjectByName("handR") || p.o.getObjectByName("hand.R"), d0 = main.getWorldPosition(new THREE.Vector3());
      const cible = vise(); if (rate) cible.add(new THREE.Vector3(this.u.x * 1.8 + this.w.x * .7, -cible.y + this.S.hauteur(cible.x, cible.z) + .15, this.u.z * 1.8 + this.w.z * .7));
      const T = d0.distanceTo(cible) / 13, vit = cible.clone().sub(d0).divideScalar(T); vit.y += 9.81 * T / 2;
      const o = this.atelier.copie("Epieu"); o.position.copy(d0); this.monde.add(o); this.epieux.push({ o, vit, t: 0, T, rate, cible: vise, p });
    }, () => vise());
  }
  *#homme(h) {
    const A = this, vers = () => A.proie.o.position;
    yield; A.raconter(h, "Ils approchent courbés, contre le vent, sans un bruit.");
    yield* A.aller(h, A.loin(8.5, .6), "Affut", .85, true);
    A.fait.place = true; yield* A.faire(h, "Affut", .1, vers); yield* A.pause(h, 1.5, vers);
    yield* A.attendre(h, () => A.fait.femme, vers);
    A.raconter(h, "Un mâle se présente de côté. L'homme arme son épieu et le jette de tout son corps.");
    yield* A.jeter(h, () => A.proie.o.position.clone().add(new THREE.Vector3(0, .85 * A.proie.ech, 0)), false);
    yield* A.attendre(h, () => A.fait.touche, vers);
    A.raconter(h, "Touché. Le cerf bondit avec les autres, mais il ne va pas loin.");
    yield* A.pause(h, 1.2, vers); yield* A.attendre(h, () => A.fait.tombe, vers);
    h.discret = false;
    const b0 = A.proie, corps = () => A.centreProie();
    yield* A.aller(h, A.pres(1.1), "Marche", 1.3);
    A.raconter(h, "Ils s'assurent qu'il est mort. L'épieu est repris : il a demandé des heures de travail.");
    yield* A.faire(h, "Ramasser", 2.2, corps); A.reprendre(0);
    A.fait.pret = true; yield* A.pause(h, 1.5, corps);
    if (!A.avecTraineau) {                              // au début : ni corde ni traîneau, des bras
      A.raconter(h, "Trop lourd pour deux. L'homme appelle : deux adultes montent du camp.");
      yield* A.faire(h, "Attente", 2.5, A.foyer.objet.position);
      const f0 = A.foyer.objet.position, renforts = ["homme", "femme"].map((g, i) => { const p = A.recruter(g); A.mettre(p, { x: f0.x + A.u.x * 1.8 + A.w.x * (i ? 1 : -1), z: f0.z + A.u.z * 1.8 + A.w.z * (i ? 1 : -1) }, A.C); return p; });
      A.halage = new Halage(A, A.proie, [h, A.GENS[1], ...renforts], { x: f0.x + A.u.x * 3.4, z: f0.z + A.u.z * 3.4 }); A.recul = 6.2; A.fait.halage = true;
      while (A.halage.etat !== "fini") yield;
      A.recul = null; A.fait.rentre = true;
      A.raconter(h, "Ils sont au camp, les bras morts. Reste à découper. (Bouton « Voir la découpe ».)");
      renforts.forEach((p, i) => { const g = (function* () { yield; yield* A.pause(p, 5 + i, f0); yield* A.aller(p, { x: f0.x - A.w.x * (i ? 1.5 : -1.5), z: f0.z - A.w.z * (i ? 1.5 : -1.5) }); for (;;) { const dt = yield; A.jouer(p, "Attente"); A.tourner(p, f0, dt); } })(); g.next(); A.scripts.push(g); A.renforts.push(p); });
      yield* A.pause(h, 5, () => A.centreProie());
      yield* A.aller(h, A.assis(0)); for (;;) yield* A.faire(h, "Manger", 5, A.foyer.objet.position);
    }
    // un cerf pèse trop lourd pour être porté : deux perches, des traverses liées, et on tire à deux
    const c = A.centreProie(), f = A.foyer.objet.position, vc = Math.atan2(f.x - c.x, f.z - c.z);
    const cote = { x: c.x + Math.cos(vc) * 1.25, z: c.z - Math.sin(vc) * 1.25 };
    const T = A.traineau = new Traineau(A.atelier, A.monde, A.S); T.poser(cote.x, cote.z, vc); T.montrer(0);
    yield* A.aller(h, { x: cote.x + Math.cos(vc) * .85, z: cote.z - Math.sin(vc) * .85 }, "Marche", 1.1);
    A.raconter(h, "Trop lourd pour être porté. Il couche deux perches côte à côte, puis lie des traverses avec des lanières.");
    A.corbeaux.appat = null;
    for (let t = 0; t < 8;) { const dt = yield; t += dt; A.jouer(h, "Racler"); h.act.Racler.timeScale = 1; A.tourner(h, T.o.position, dt); T.montrer(Math.min(t / 7.5, 1)); }
    A.fait.traineau = true; yield* A.attendre(h, () => A.fait.aide, () => A.centreProie());
    yield* A.aller(h, { x: A.centreProie().x - Math.sin(vc) * 1.4, z: A.centreProie().z - Math.cos(vc) * 1.4 }, "Marche", 1);
    A.raconter(h, "À deux, ils font rouler la bête sur les perches. Les épieux se glissent dessous.");
    // on la hisse
    const de = A.centreProie(), cap0 = b0.o.rotation.y, tour = Math.atan2(Math.sin(vc - cap0), Math.cos(vc - cap0));
    yield* A.cycle(h, "Ramasser", f_ => { const k = Math.min(Math.max((f_ - .3) / .6, 0), 1), u = k * k * (3 - 2 * k), ct = T.centre; A.coucher(cap0 + tour * u, de.x + (ct.x - de.x) * u, de.z + (ct.z - de.z) * u, .17 * u + Math.sin(u * Math.PI) * .12); A.charge = u; }, () => T.o.position);
    A.charge = 1; A.poserEpieux();
    // devant, chacun sa lanière
    const place = s => ({ x: T.avant.x + Math.sin(T.cap) * 1.2 + Math.cos(T.cap) * .48 * s, z: T.avant.z + Math.cos(T.cap) * 1.2 - Math.sin(T.cap) * .48 * s });
    A.fait.charge = true; yield* A.aller(h, place(1), "Marche", 1);
    yield* A.attendre(h, () => A.fait.prete, f);
    T.atteler(A.monde, [h, A.GENS[1]]); A.sillon = {};
    A.raconter(h, "La lanière sur l'épaule, ils tirent. Le poids ne vient que par à-coups.");
    A.fait.depart = true; A.recul = 6.8;
    const but = A.assis(0, 4.4);
    for (let t = 0; t < 70;) { const dt = yield; t += dt; const q = h.o.position, d = Math.hypot(but.x - q.x, but.z - q.z); if (d < .25) break;
      A.jouer(h, "Tirer"); h.act.Tirer.timeScale = .85; const w = A.obst.guider(h, but), dw = Math.hypot(w.x - q.x, w.z - q.z) || 1, k = Math.min(.8 * effort(h) * dt / dw, 1); q.x += (w.x - q.x) * k; q.z += (w.z - q.z) * k; h.but = but; A.tourner(h, w, dt * .5); }
    T.lacher(); A.recul = null; A.fait.rentre = true;
    A.raconter(h, "Ils sont au camp, à bout de souffle. Reste à découper, avant que les hyènes ne sentent la bête. (Bouton « Voir la découpe ».)");
    yield* A.pause(h, 3, () => A.centreProie());
    yield* A.aller(h, A.assis(0)); for (;;) yield* A.faire(h, "Manger", 5, A.foyer.objet.position);
  }
  *#femme(p) {
    const A = this, vers = () => A.proie.o.position;
    yield; yield* A.aller(p, A.loin(9.2, -2.6), "Affut", .85, true); yield* A.attendre(p, () => A.fait.place, vers);
    A.raconter(p, "La femme jette la première, d'un peu trop loin. L'épieu passe à côté et se plante.");
    yield* A.jeter(p, () => A.T.betes[0].o.position.clone().add(new THREE.Vector3(0, .8, 0)), true);
    A.fait.femme = true; yield* A.attendre(p, () => A.fait.tombe, vers); p.discret = false;
    const e = A.epieux.find(x => x.rate); yield* A.aller(p, { x: e.o.position.x - A.u.x * .5, z: e.o.position.z - A.u.z * .5 }, "Marche", 1.3);
    yield* A.faire(p, "Ramasser", 2.2, e.o.position); A.reprendre(1);
    if (!A.avecTraineau) { yield* A.aller(p, A.pres(-1.2), "Marche", 1.2); yield* A.attendre(p, () => A.fait.halage, () => A.centreProie()); while (A.halage.etat !== "fini") yield; yield* A.pause(p, 6.5, () => A.centreProie()); yield* A.aller(p, A.assis(1)); for (;;) yield* A.faire(p, "Manger", 5, A.foyer.objet.position); }
    yield* A.aller(p, A.pres(-1.2), "Marche", 1.2); yield* A.attendre(p, () => A.fait.traineau, () => A.centreProie());
    const T = A.traineau, vc = T.cap;
    yield* A.aller(p, { x: A.centreProie().x - Math.cos(vc) * 1.0, z: A.centreProie().z + Math.sin(vc) * 1.0 }, "Marche", 1.1);
    A.fait.aide = true; yield* A.attendre(p, () => A.charge > 0, () => A.centreProie());
    yield* A.cycle(p, "Ramasser", null, () => T.o.position);
    yield* A.attendre(p, () => A.fait.charge, () => T.o.position);
    yield* A.aller(p, { x: T.avant.x + Math.sin(T.cap) * 1.2 - Math.cos(T.cap) * .48, z: T.avant.z + Math.cos(T.cap) * 1.2 + Math.sin(T.cap) * .48 }, "Marche", 1);
    A.fait.prete = true; yield* A.attendre(p, () => A.fait.depart, A.foyer.objet.position);
    while (!A.fait.rentre) { const dt = yield, g = A.GENS[0].o.position, a = A.GENS[0].o.rotation.y, b = { x: g.x - Math.cos(a) * .95, z: g.z + Math.sin(a) * .95 }, o = p.o.position, d = Math.hypot(b.x - o.x, b.z - o.z);
      A.jouer(p, "Tirer"); p.act.Tirer.timeScale = .85; if (d > .06) { const k = Math.min(Math.min(d * 2.5, 1.2) * dt / d, 1); o.x += (b.x - o.x) * k; o.z += (b.z - o.z) * k; } p.but = b; const r = Math.atan2(Math.sin(a - p.o.rotation.y), Math.cos(a - p.o.rotation.y)); p.o.rotation.y += r * Math.min(dt * 4, 1); }
    yield* A.pause(p, 2.5, () => A.centreProie());
    yield* A.aller(p, A.assis(1)); for (;;) yield* A.faire(p, "Manger", 5, A.foyer.objet.position);
  }
  *#enfant(p) { const A = this; yield; yield* A.attendre(p, () => A.fait.rentre, () => A.GENS[0].o.position); yield* A.aller(p, A.assis(2, 2.6)); for (;;) yield* A.faire(p, "Attente", 5, () => A.centreProie()); }
  reprendre(i) { const e = this.epieux.find(x => x.rate === (i === 1)); if (e) { e.o.removeFromParent(); e.repris = true; } }
  centreProie() { const b = this.proie; return new THREE.Vector3(-.98 * b.ech * (this.proie.couche || 0), .2, 0).applyAxisAngle(Y, b.o.rotation.y).add(b.o.position); }
  coucher(cap, x, z, haut) { const b = this.proie; b.o.rotation.y = cap; const o = new THREE.Vector3(-.98 * b.ech, .2, 0).applyAxisAngle(Y, cap); b.o.position.set(x - o.x, this.S.hauteur(x, z) + .2 * b.ech + haut, z - o.z); }
  poserEpieux() { for (const s of [1, -1]) { const e = this.atelier.copie("Epieu"); e.position.set(.3 * s, .1, -.25); this.traineau.o.add(e); } this.epieux.forEach(e => { e.o.removeFromParent(); e.repris = true; }); }
  pres(k) { const c = this.centreProie(), a = this.proie.o.rotation.y; return { x: c.x + Math.cos(a) * k * .8, z: c.z - Math.sin(a) * k * .8 }; }
  menaces(m) { return this.fait.touche ? m : []; }          // tant qu'ils se cachent, les cerfs ne se doutent de rien
  avancer(dt) {
    this.entretenirFeu(); this.T.duree = 999;
    super.avancer(dt);
    const b = this.proie, S = this.S, p = b.o.position;
    for (const e of this.epieux) {                       // les épieux en vol
      if (e.fiche || e.repris) continue; e.t += dt;
      e.vit.y -= 9.81 * dt; e.o.position.addScaledVector(e.vit, dt); e.o.quaternion.setFromUnitVectors(Z, e.vit.clone().normalize());
      if (!e.rate && e.t >= e.T * .94) { e.fiche = true; const d = e.vit.clone().normalize(); e.o.position.copy(e.cible()).addScaledVector(d, -.8); b.o.attach(e.o); this.fait.touche = true; this.course = 0; this.fuir(); }
      else if (e.rate) { const d = e.vit.clone().normalize(), bout = e.o.position.clone().addScaledVector(d, 1.05); if (e.vit.y < 0 && bout.y < S.hauteur(bout.x, bout.z) - .06) { e.fiche = true; this.fuirUnPeu(); } }
    }
    if (this.fait.touche && !this.fait.tombe) {          // la proie court, faiblit, tombe
      this.course += dt;
      if (this.course < 2.1) { const a = Math.atan2(this.u.x + this.w.x * .35, this.u.z + this.w.z * .35), v = 4.2 * (1 - this.course / 2.6), x = p.x + Math.sin(a) * v * dt, z = p.z + Math.cos(a) * v * dt; if (S.eau(x, z) < .2) { p.x = x; p.z = z; } b.o.rotation.y = a; this.brouter(b, "Fuite"); b.act.Fuite.timeScale = 1 - this.course / 3; p.y = S.hauteur(p.x, p.z); }
      else { b.couche = Math.min((b.couche || 0) + dt * 1.1, 1); const k = b.couche * b.couche; b.o.rotation.z = Math.PI / 2 * k; p.y = S.hauteur(p.x, p.z) + .2 * b.ech * k; b.act[b.courant].timeScale = Math.max(1 - b.couche * 1.4, 0); if (b.couche >= 1) { this.fait.tombe = true; this.corbeaux.appat = this.centreProie(); } }
    } else if (!this.fait.touche) p.y = S.hauteur(p.x, p.z);
    if (this.traineau) {
      const T = this.traineau; T.suivre(dt);
      if (T.gens) { const c = T.centre; this.coucher(T.cap, c.x, c.z, T.o.position.y - S.hauteur(c.x, c.z) + .17); b.o.rotation.x = T.pente; T.tracer(this.traces, this.sillon); }
    }
    if (this.halage) { this.halage.avancer(dt); if (this.halage.etat !== "fini") this.corbeaux.appat = this.halage.c; }
    b.mix.update(dt);
  }
  apres(dt) { if (this.halage && this.halage.etat !== "fini") { this.halage.apres(dt); this.panneau({ html: this.halage.tableau() }); } else if (this.halage) { this.halage.apres(dt); this.panneau(); } }
  fuir() { const T = this.T; T.centre = this.fuite(26); T.alerte = 8; for (const b of T.betes) { b.etat = "Attente"; b.t = .1 + Math.random() * .4; b.peur = 1; } }
  fuirUnPeu() { for (const b of this.T.betes) { b.etat = "Attente"; b.t = 60; } this.proie && this.brouter(this.proie, "Attente"); }
  fuite(d) { for (let k = 0; k < 10; k++) { const a = Math.atan2(this.u.z, this.u.x) + (k % 2 ? 1 : -1) * k * .25, x = this.C.x + Math.cos(a) * d, z = this.C.z + Math.sin(a) * d; if (this.S.eau(x, z) < .05) return { x, z }; } return this.C; }
  point(v) { if (this.halage && this.halage.etat !== "fini") { const H = this.halage, f = H.avant; return v.set(H.c.x + f.x * .7, this.S.hauteur(H.c.x, H.c.z) + .5, H.c.z + f.z * .7); } if (this.fait.depart && !this.fait.rentre) { const T = this.traineau; return v.set(T.o.position.x + Math.sin(T.cap) * 1.2, T.o.position.y + .5, T.o.position.z + Math.cos(T.cap) * 1.2); } if (this.fait.touche && !this.fait.tombe) return v.copy(this.proie.o.position); if (!this.fait.touche) { const p = this.GENS[0].o.position; return v.set((p.x * .55 + this.C.x * .45), p.y + .5, (p.z * .55 + this.C.z * .45)); } return super.point(v); }
}

/* ---------------- la pêche ---------------- */
export class Peche extends Scene {
  constructor(ctx) {
    super(ctx); const { GENS, V, S, foyer, obst, poissons } = ctx; const [h, fm, e] = GENS, f = foyer.objet.position;
    // un endroit où l'on a de l'eau aux chevilles ou aux genoux, au plus près du camp
    const spot = (prof0, prof1, x0) => { for (let i = 0; i < 60; i++) { const x = x0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .7; for (let z = V.riviere(x) + V.largeur * 1.6; z > V.riviere(x) - 1; z -= .12) { const w = S.eau(x, z); if (w > prof1) break; if (w >= prof0) return { x, z }; } } return { x: x0, z: V.riviere(x0) + V.largeur }; };
    this.H = spot(.18, .34, V.camp.x + 2.5); this.F = spot(.025, .09, V.camp.x - 2.5);
    this.bord = q => { for (let z = q.z; z < q.z + 14; z += .2) if (S.eau(q.x, z) < .005) return { x: q.x, z: z + .55 }; return { x: q.x, z: q.z + 3 }; };
    const bh = this.bord(this.H), bf = this.bord(this.F);
    this.mettre(h, { x: bh.x, z: bh.z + 1.6 }, this.H); this.mettre(fm, { x: bf.x, z: bf.z + 1.4 }, this.F); this.mettre(e, { x: (bh.x + bf.x) / 2, z: Math.max(bh.z, bf.z) + 1.8 }, this.H);
    h.discret = fm.discret = true; this.prises = []; this.cuits = [];
    this.lancer_([this.#homme(h), this.#femme(fm), this.#enfant(e)]); this.acteur = h;
    this.dire("La rivière donne aussi. Lui entre dans l'eau avec son épieu, elle s'accroupit là où il y a trois doigts d'eau.");
  }
  vers(q, p) { return { x: q.x, z: q.z - .01 }; }
  *#homme(h) {
    const A = this, large = { x: A.H.x, z: A.H.z - 3 };
    yield; yield* A.aller(h, A.bord(A.H)); yield* A.aller(h, A.H, "Marche", .5, true); A.fait.eau = true;
    for (let essai = 0; essai < 3; essai++) {
      const pointe = () => { const b = h.o.getObjectByName("lance"); h.o.updateMatrixWorld(true); return b.localToWorld(new THREE.Vector3(0, 1.02, 0)); };
      yield* A.faire(h, "Harpon", .02, large);
      const a = h.o.rotation.y, q = new THREE.Vector3(A.H.x + Math.sin(a) * 1.05, h.o.position.y + .08, A.H.z + Math.cos(a) * 1.05), poisson = A.poissons.attirer(q);
      if (essai === 0) A.raconter(h, "Il ne bouge plus. L'eau se calme, les poissons reviennent.");
      yield* A.faire(h, "Harpon", 2.5, large);
      let coup = false, pris = null;
      yield* A.cycle(h, "Harpon", (f) => {
        if (poisson?.libre && f < .72) { const t = pointe(); poisson.but = { x: t.x + (essai === 0 ? .4 : 0), z: t.z }; if (f > .66 && essai > 0) { poisson.o.position.x += (t.x - poisson.o.position.x) * .3; poisson.o.position.z += (t.z - poisson.o.position.z) * .3; } }
        if (!coup && f > .73) { coup = true;
          if (essai === 0) { if (poisson) { poisson.but = null; poisson.vif.value = 3; poisson.cap = a + 1; } A.raconter(h, "Raté. Dans l'eau, le poisson n'est pas là où l'œil le voit : il faut viser dessous."); }
          else if (poisson) { A.poissons.prendre(poisson); pris = poisson.o; A.monde.add(pris); A.raconter(h, "Cette fois il l'a. Un beau barbeau."); } }
        if (pris) { const t = pointe(); pris.position.copy(t); pris.rotation.set(Math.sin(A.t * 17) * .5, a + 1.57 + Math.sin(A.t * 23) * .4, 0); if (f > .93) { A.monde.remove(pris); const b = A.bord(A.H); A.jeterPrise(pris, { x: t.x, y: t.y + .1, z: t.z }, { x: b.x + .3, z: b.z + .2 }); pris = null; } }
      }, large);
    }
    A.fait.homme = true; yield* A.aller(h, A.bord(A.H), "Marche", .6, true);
    yield* A.aller(h, A.assis(0)); for (;;) yield* A.faire(h, A.fait.cuit ? "Manger" : "Attente", 4, A.foyer.objet.position);
  }
  *#femme(p) {
    const A = this, large = { x: A.F.x, z: A.F.z - 3 };
    yield; yield* A.aller(p, A.bord(A.F)); yield* A.aller(p, A.F, "Marche", .6, true);
    A.raconter(p, "Elle attend les mains dans l'eau, sans remuer un doigt.");
    for (let essai = 0; essai < 3; essai++) {
      const a = Math.atan2(large.x - A.F.x, large.z - A.F.z), q = new THREE.Vector3(A.F.x + Math.sin(a) * .6, p.o.position.y + .05, A.F.z + Math.cos(a) * .6);
      yield* A.faire(p, "Attraper", .02, large); const poisson = A.poissons.attirer(q); yield* A.faire(p, "Attraper", 3, large);
      let saisi = false;
      yield* A.cycle(p, "Attraper", f => { if (poisson?.libre && f < .6) poisson.but = { x: q.x, z: q.z };
        if (!saisi && f > .72) { saisi = true; if (essai === 1 && poisson) { A.poissons.prendre(poisson); const o = poisson.o, b = A.bord(A.F); A.jeterPrise(o, { x: q.x, y: q.y + .5, z: q.z }, { x: b.x - .2, z: b.z + .5 }); A.raconter(p, "D'un seul geste, elle le sort de l'eau et le jette sur la berge, derrière elle."); }
          else if (poisson) { poisson.but = null; poisson.vif.value = 3; poisson.cap = a + (essai ? -1 : 1); } } }, large);
    }
    A.fait.femme = true; yield* A.aller(p, A.bord(A.F), "Marche", .6, true);
    yield* A.aller(p, A.assis(1)); for (;;) yield* A.faire(p, A.fait.cuit ? "Manger" : "Attente", 4, A.foyer.objet.position);
  }
  *#enfant(p) {
    const A = this, f = A.foyer.objet.position; let n = 0;
    yield;
    for (;;) {
      yield* A.attendre(p, () => A.prises.some(b => b.calme > 20 || b.age > 5) || (A.fait.homme && A.fait.femme && !A.prises.length), () => A.acteur.o.position);
      const b = A.prises.find(b => b.calme > 20 || b.age > 5); if (!b) break;
      A.prises.splice(A.prises.indexOf(b), 1); if (A.fait.homme && A.fait.femme) { A.fixe = false; A.acteur = p; }
      if (!n) A.raconter(p, "L'enfant ramasse les prises et les porte au feu. À Gesher Benot Ya'aqov, on cuisait déjà du poisson il y a 780 000 ans.");
      yield* A.ramasser(p, b, "bras"); const k = n++; yield* A.porterA(p, b, { x: f.x - .62 + k * .1, z: f.z - .55 - k * .22 }); A.cuits.push(b);
    }
    A.fait.cuit = true; A.fixe = false; A.raconter(p, "Les poissons cuisent près des braises."); yield* A.aller(p, A.assis(2)); for (;;) yield* A.faire(p, "Manger", 4, f);
  }
  jeterPrise(o, de, vers) {
    const m = new THREE.Mesh(o.geometry.clone(), o.material.clone()); m.material.transparent = false; m.material.opacity = 1; m.material.depthWrite = true; m.material.color.multiplyScalar(.75); m.material.onBeforeCompile = () => {}; m.material.customProgramCacheKey = () => "fixe"; m.scale.copy(o.scale); m.castShadow = true;
    const b = this.objets.ajouter(m, new THREE.Vector3(de.x, de.y, de.z), new THREE.Quaternion().setFromAxisAngle(Z, 1.57), .7);
    const T = .8; b.relancer(new THREE.Vector3((vers.x - de.x) / T, (this.S.hauteur(vers.x, vers.z) - de.y) / T + 4.9 * T, (vers.z - de.z) / T)); b.age = 0; b.nom = "poisson"; this.prises.push(b);
  }
  avancer(dt) {
    this.entretenirFeu(); super.avancer(dt);
    for (const b of this.prises) { b.age += dt; if (b.age > 1.2 && b.age < 6 && Math.random() < dt * 1.6 && !b.porteur) b.relancer(new THREE.Vector3((Math.random() - .5) * .5, 1.3, (Math.random() - .5) * .5)); }
    for (const b of this.cuits) if (!b.porteur) b.o.children[0].material.color.lerp(CUIT, Math.min(dt * .06, 1));
  }
}
const CUIT = new THREE.Color(.5, .3, .16);

/* ---------------- le silex et le bois ---------------- */
export class Silex extends Scene {
  constructor(ctx) {
    super(ctx); const { GENS, V, S, foyer, obst, objets, atelier } = ctx; const [h, fm, e] = GENS, f = foyer.objet.position;
    this.P = this.assis(0, 1.9);
    this.mettre(h, this.P, f); this.mettre(fm, this.assis(1, 2), f); this.mettre(e, this.assis(2, 2.4), this.P);
    this.bois = [];
    for (let i = 0; i < 40 && this.bois.length < 5; i++) { const a = -1.57 + (Math.random() - .5) * 3.4, d = 4 + Math.random() * 5, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (!obst.place(x, z, .6) || this.bois.some(b => Math.hypot(b.o.position.x - x, b.o.position.z - z) < 1.6)) continue;
      const b = atelier.objet(objets, "Branche", x, S.hauteur(x, z) + .25, z, Math.random() * 6, 3 + Math.random() * 3); this.bois.push(b); }
    foyer.allume(.45); this.eclats = [];
    this.lancer_([this.#homme(h), this.#femme(fm), this.#enfant(e)]); this.acteur = h;
    this.dire("Le feu baisse et les tranchants sont usés. Chacun a de quoi faire.");
  }
  *#homme(h) {
    const A = this, f = A.foyer.objet.position; yield;
    const bloc = A.atelier.objet(A.objets, "Nucleus", 0, 0, 0, 0, .8); bloc.fixe = true;
    const pierre = A.pieces.poser(A.objets, "percuteur", 0, 0, 0); pierre.porteur = h; pierre.mode = "main";
    A.bloc = bloc; A.tailleur = h;
    yield* A.faire(h, "Tailler", 1.5, f);
    A.raconter(h, "Le tailleur frappe le bord du bloc, de biais. Chaque bon coup détache un éclat coupant comme du verre.");
    for (let tour = 0; tour < 4; tour++) {
      const faits = new Set();
      yield* A.cycle(h, "Tailler", fr => { for (const k of [0, 1, 2]) if (!faits.has(k) && fr > k * .25 + .165) { faits.add(k); if (k !== 1 || tour % 2) A.eclat(); } }, f);
      if (tour === 1) A.raconter(h, "Entre les coups, il tourne le bloc et regarde où frapper ensuite.");
    }
    A.raconter(h, "Il lui reste des éclats pour découper, et un tas de déchets : c'est ce que les archéologues retrouvent.");
    A.objets.retirer(pierre); A.objets.retirer(bloc); A.bloc = null; A.fait.silex = true;
    for (;;) yield* A.faire(h, "Manger", 5, f);
  }
  *#femme(p) {
    const A = this, f = A.foyer.objet.position; yield;
    A.raconter(p, "Elle part chercher du bois mort. Le bois vert fume, le bois sec flambe.");
    let k = 0;
    for (const b of A.bois.slice(0, 4)) { yield* A.ramasser(p, b, "bras"); yield* A.porterA(p, b, A.tas(k++)); if (k === 2) { A.raconter(p, "Une branche sur les braises : la flamme remonte."); A.nourrir(); } }
    A.nourrir(); A.fait.bois = true; yield* A.aller(p, A.assis(1)); for (;;) yield* A.faire(p, "Manger", 5, f);
  }
  *#enfant(p) {
    const A = this; yield; const q = { x: A.P.x + .95, z: A.P.z - .35 };
    yield* A.aller(p, q, "Marche", .85); yield* A.faire(p, "Attente", 9, A.P);
    A.raconter(p, "L'enfant regarde les mains de près. Il faudra qu'il voie ça bien des fois.");
    montrer(A.GENS, A.GENS[0], "tailler");
    yield* A.faire(p, "Attente", 6, A.P);
    const b = A.bois[4]; if (b) { yield* A.ramasser(p, b, "bras"); yield* A.porterA(p, b, A.tas(4)); }
    yield* A.aller(p, q, "Marche", .85); yield* A.attendre(p, () => A.fait.silex, A.P); for (;;) yield* A.faire(p, "Manger", 5, A.foyer.objet.position);
  }
  tas(k) { const f = this.foyer.objet.position, a = -.35; return { x: f.x + Math.cos(a) * 1.25 + (k % 3) * .12, z: f.z + Math.sin(a) * 1.25 + (k % 2) * .1 - k * .06 }; }
  nourrir() { this.foyer.allume(1); }
  eclat() {
    const o = this.bloc.o.position, a = this.tailleur.o.rotation.y, x = o.x + Math.sin(a) * .05, z = o.z + Math.cos(a) * .05;
    const b = this.atelier.objet(this.objets, "Eclat_chute", x, o.y - .03, z, Math.random() * 6, .08);
    b.relancer(new THREE.Vector3((Math.random() - .5) * 1.1 - Math.cos(a) * .4, .7, (Math.random() - .5) * 1.1 + Math.sin(a) * .4)); this.eclats.push(b);
  }
  avancer(dt) {
    this.foyer.reserve = Math.max(this.foyer.reserve, .5); this.foyer.humidite = 0;
    super.avancer(dt);
    if (this.bloc) { const p = this.tailleur.o; p.updateMatrixWorld(true); const m = p.getObjectByName("handL") || p.getObjectByName("hand.L"); m.getWorldPosition(this.bloc.o.position); this.bloc.o.position.y += .02; this.bloc.o.position.x += Math.sin(p.rotation.y) * .05; this.bloc.o.position.z += Math.cos(p.rotation.y) * .05; }
  }
  point(v) { const p = this.acteur.o.position; return v.set(p.x, p.y + .4, p.z); }
}

/* ---------------- apprendre : voir, essayer, rater, recommencer ---------------- */
export class Apprendre extends Scene {
  constructor(ctx) {
    super(ctx); const { GENS, S, foyer, objets, atelier, pieces, hasard, panneau } = ctx; const [h, fm, e] = GENS, f = foyer.objet.position;
    this.P = this.assis(0, 1.9);
    // l'enfant s'installe à côté de son père, là où il y a de la place
    this.Q = [[1.15, -.2], [-1.15, -.2], [.9, -.9], [-.9, -.9], [.2, -1.3], [1.4, .5]].map(([x, z]) => ({ x: this.P.x + x, z: this.P.z + z })).find(q => this.obst.place(q.x, q.z, .3)) ?? { x: this.P.x + 1.15, z: this.P.z };
    this.mettre(h, this.P, f); this.mettre(e, this.Q, this.P); this.mettre(fm, this.assis(1, 2), f);
    e.memoire = {}; e.sait.silex = false; this.jour = 1; this.eclats = []; this.blocs = {}; this.de = hasard; this.dernier = "il regarde";
    for (const p of [h, e]) { const bloc = atelier.objet(objets, "Nucleus", 0, 0, 0, 0, .8); bloc.fixe = true; bloc.o.scale.setScalar(p === e ? .8 : 1); this.blocs[p.nom] = { bloc, p }; }
    this.lancer_([this.#pere(h), this.#enfant(e), this.#mere(fm)]); this.acteur = e; this.tour = "pere";
    this.dire("Le père taille. L'enfant s'assoit près de lui. Il ne sait encore rien faire.");
  }
  *#pere(h) {
    const A = this, f = A.foyer.objet.position; yield; A.prendre(h);
    for (;;) {
      if (A.tour !== "pere") { if (A.fini) { yield* A.faire(h, "Manger", .1, A.Q); continue; }
        yield; A.jouer(h, "Tailler"); h.act.Tailler.timeScale = 0; h.act.Tailler.time = 0; continue; }
      let vu = false;
      yield* A.cycle(h, "Tailler", fr => { A.coups(h, fr, () => true); if (!vu && fr > .7) { vu = true; montrer(A.GENS, h, "tailler"); A.dernier = "il regarde son père"; } }, A.Q);
      const s = souvenir(fiche(A.GENS[2]), "tailler");
      if (s.vu === 1) A.raconter(A.GENS[2], "Une première fois. Il n'en retient presque rien.");
      if (veutEssayer(fiche(A.GENS[2]), "tailler")) { if (!A.fait.ose) { A.fait.ose = true; A.raconter(A.GENS[2], `Après l'avoir vu ${s.vu} fois, il ose prendre un caillou à son tour.`); } A.tour = "enfant"; }
      else A.jour++;
    }
  }
  *#enfant(e) {
    const A = this; yield; A.prendre(e);
    for (;;) {
      if (A.tour !== "enfant") { yield; A.jouer(e, "Tailler"); e.act.Tailler.timeScale = 0; e.act.Tailler.time = 0; A.tourner(e, A.P, .05); continue; }
      let fait = false, reussi = false;
      yield* A.cycle(e, "Tailler", fr => {
        if (!fait && fr > .15) { fait = true; reussi = essayer(fiche(e), "tailler", A.de()); A.dernier = reussi ? "réussi !" : "raté"; }
        A.coups(e, fr, () => reussi);
      }, A.P);
      const s = souvenir(fiche(e), "tailler");
      if (s.essais === 1) A.raconter(e, reussi ? "Premier essai, et un éclat part. La chance du débutant." : "Premier essai : le caillou glisse, rien ne vient. Il regarde encore son père.");
      else if (reussi && !A.fait.eclat) { A.fait.eclat = true; A.raconter(e, "Un éclat ! Son premier vrai tranchant."); }
      if (e.sait.silex) break;
      A.jour++; A.tour = "pere";
    }
    const s = souvenir(fiche(e), "tailler"); A.fini = true; A.tour = "fini";
    A.raconter(e, `Il sait tailler. Il aura fallu ${s.vu} démonstrations et ${s.essais} essais, dont ${s.essais - s.reussis} ratés.`);
    for (;;) yield* A.cycle(e, "Tailler", fr => A.coups(e, fr, () => A.de() < .85), A.P);
  }
  *#mere(p) { const A = this; yield; for (;;) yield* A.faire(p, "Manger", 5, A.foyer.objet.position); }
  prendre(p) { const pierre = this.pieces.poser(this.objets, "percuteur", 0, 0, 0); pierre.porteur = p; pierre.mode = "main"; if (p.nom === "enfant") pierre.o.scale.multiplyScalar(.75); }
  /* trois chocs par cycle ; un éclat ne tombe que si le coup est bon */
  coups(p, fr, bon) {
    const c = this.blocs[p.nom]; if (fr < .1) c.faits = 0;
    for (let k = c.faits ?? 0; k < 3; k++) if (fr > k * .25 + .165) { c.faits = k + 1; if (bon() && (k !== 1 || this.de() < .5)) this.eclat(c); }
  }
  eclat(c) {
    const o = c.bloc.o.position, a = c.p.o.rotation.y;
    const b = this.atelier.objet(this.objets, "Eclat_chute", o.x + Math.sin(a) * .05, o.y - .03, o.z + Math.cos(a) * .05, this.de() * 6, .08); if (c.p.nom === "enfant") b.o.scale.setScalar(.8);
    b.relancer(new THREE.Vector3((this.de() - .5) * 1.1 - Math.cos(a) * .4, .7, (this.de() - .5) * 1.1 + Math.sin(a) * .4)); this.eclats.push(b);
    while (this.eclats.length > 60) this.objets.retirer(this.eclats.shift());
  }
  avancer(dt) {
    this.foyer.reserve = Math.max(this.foyer.reserve, .5); this.foyer.humidite = 0; if (this.foyer.chaleur < .3) this.foyer.allume(.5);
    super.avancer(dt);
    for (const { bloc, p } of Object.values(this.blocs)) { p.o.updateMatrixWorld(true); const m = p.o.getObjectByName("handL") || p.o.getObjectByName("hand.L"); m.getWorldPosition(bloc.o.position); bloc.o.position.y += .02; bloc.o.position.x += Math.sin(p.o.rotation.y) * .05; bloc.o.position.z += Math.cos(p.o.rotation.y) * .05; }
    const e = this.GENS[2], s = souvenir(fiche(e), "tailler");
    this.panneau({ jour: this.jour, ...s, sait: e.sait.silex, dernier: this.dernier });
  }
  point(v) { const a = this.GENS[0].o.position, b = this.GENS[2].o.position; return v.set((a.x + b.x) / 2, b.y + .35, (a.z + b.z) / 2); }
}
