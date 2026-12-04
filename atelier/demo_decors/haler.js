/* Au début : ni corde ni traîneau. Quatre adultes empoignent la bête et la halent sur le sol.
   La force vient de chacun (selon sa carrure et sa fatigue), par à-coups. Le sol résiste selon la saison,
   la pente, les pierres et le bois mort. Quand ils tirent ensemble, ça passe mieux. */
import * as THREE from "three";
import { Scene } from "./scene.js";

const Y = new THREE.Vector3(0, 1, 0), V3 = () => new THREE.Vector3();
const SOLS = { hiver: ["neige", .40, 0xeef2f8], ete: ["herbe sèche", .60, 0x9a7f58], automne: ["feuilles mortes", .54, 0x8a6236], printemps: ["terre grasse", .72, 0x55402c] };
const GESTES = ["Haler", "Forcer", "Pousser", "Souffler"];
const lisse = k => k * k * (3 - 2 * k), borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* fait vraiment arriver les deux mains sur la prise : on replie bras et avant-bras jusqu'à la cible */
function viser(p, cote, cible) {
  const B = n => p.o.getObjectByName(n + cote), a = B("upperarm"), c = B("forearm"), m = B("hand");
  a.updateWorldMatrix(true, true);
  const S = a.getWorldPosition(V3()), E = c.getWorldPosition(V3()), H = m.getWorldPosition(V3());
  const l1 = S.distanceTo(E), l2 = E.distanceTo(H), d = cible.clone().sub(S), D = borne(d.length(), Math.abs(l1 - l2) + .01, l1 + l2 - .004); d.normalize();
  const coude = E.clone().sub(S); coude.addScaledVector(d, -coude.dot(d)).normalize();
  const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), E2 = S.clone().addScaledVector(d, l1 * ca).addScaledVector(coude, l1 * Math.sqrt(Math.max(0, 1 - ca * ca)));
  tourne(a, E.sub(S), E2.clone().sub(S)); a.updateWorldMatrix(false, true);
  c.getWorldPosition(E); m.getWorldPosition(H); tourne(c, H.sub(E), S.addScaledVector(d, D).sub(E)); c.updateWorldMatrix(false, true);
}
function tourne(os, de, vers) {
  const q = new THREE.Quaternion().setFromUnitVectors(de.normalize(), vers.normalize()), mien = os.getWorldQuaternion(new THREE.Quaternion()), pere = os.parent.getWorldQuaternion(new THREE.Quaternion());
  os.quaternion.copy(pere.invert().multiply(q).multiply(mien));
}

export class Halage {
  constructor(sc, bete, equipe, but) {
    Object.assign(this, { sc, bete, equipe, but }); const { S, obst, monde, saison } = sc;
    const o = bete.o, cap = o.rotation.y;
    this.c = new THREE.Vector3(-.98 * bete.ech, 0, 0).applyAxisAngle(Y, cap).add(o.position); this.cap = cap;
    this.etat = "venir"; this.v = 0; this.t = 0; this.horloge = 0; this.ensemble = .15; this.F = 0; this.R = 0; this.parcouru = 0; this.dit = {};
    this.sol = SOLS[saison] ?? SOLS.ete; this.masse = 118 * bete.ech;
    // chacun sa prise : les bois, l'encolure, les pattes de devant, et un qui pousse à la croupe
    this.eq = equipe.map((p, i) => ({ p, role: ["bois", "pattes", "cou", "croupe"][i], fat: 0, decale: [0, .31, .62, .47][i], ph: 0, force: 0 }));
    for (const m of this.eq) { const f = m.p.genes?.forme ?? {}; m.S = (m.p.nom === "femme" ? 255 : 335) * (1 + .22 * (f.Muscle ?? 0) + .08 * (f.Carrure ?? 0) + .1 * (f.Corpulence ?? 0) + 1.5 * (m.p.genes?.grandeur ?? 0)) * (m.role === "croupe" ? .85 : 1); m.p.sansPousser = true; m.p.route = null; }
    this.mannequin = { o: { position: this.c } };
    this.#semer(); this.#poussiere(); this.#sillonDeTerre(); this.memo = [{}, {}];
  }
  /* les pierres et le bois mort sur le trajet */
  #semer() {
    const { S, monde, obst, atelier, objets, hasard: r } = this.sc;
    const pts = [{ x: this.c.x, z: this.c.z }, ...obst.chemin(this.c, this.but)]; this.mannequin.route = null;
    const long = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.z - pts[i].z), 0); this.long = long;
    const sur = d => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (d <= l) return { x: a.x + (b.x - a.x) * d / l, z: a.z + (b.z - a.z) * d / l, ax: (b.x - a.x) / l, az: (b.z - a.z) / l }; d -= l; } return { ...pts.at(-1), ax: 0, az: 1 }; };
    const gris = new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: .95, flatShading: true });
    const pierre = (R, graine) => { const g = new THREE.IcosahedronGeometry(R, 1), p = g.attributes.position, v = V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .28 * Math.sin(v.x * 31 / R * .2 + graine) * Math.sin(v.y * 23 / R * .2 + graine * 2) + .14 * Math.sin(v.z * 57 + v.x * 41 + graine); v.multiplyScalar(k); v.y *= .68; p.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals(); const m = new THREE.Mesh(g, gris); m.castShadow = m.receiveShadow = true; return m; };
    this.durs = []; this.petites = [];
    const poser = (d, ecart, R, genre) => { const q = sur(long * d), x = q.x - q.az * ecart, z = q.z + q.ax * ecart; if (S.eau(x, z) > .05) return;
      if (genre === "petite") { const m = pierre(R, r() * 9); const b = objets.ajouter(m, new THREE.Vector3(x, S.hauteur(x, z) + R * .6, z), new THREE.Quaternion().setFromAxisAngle(Y, r() * 6), 5 + R * 40); this.petites.push({ b, R, vue: false }); return; }
      let m, h;
      if (genre === "pierre") { m = pierre(R, r() * 9); h = R * .62; m.position.set(x, S.hauteur(x, z) + R * .12, z); m.rotation.y = r() * 6; }
      else { m = atelier.maillage("Branche"); m.scale.set(1.5, 2.2, 1.5); h = .2; m.position.set(x, S.hauteur(x, z) + .09, z); m.rotation.y = Math.atan2(q.ax, q.az) + .25; }
      monde.add(m); this.durs.push({ x, z, R: genre === "pierre" ? R : .22, h, genre, m, passe: false, coince: false }); };
    poser(.2, .12, .11, "petite"); poser(.23, -.3, .09, "petite"); poser(.38, .06, .31, "pierre"); poser(.55, .2, .12, "petite"); poser(.57, -.08, .08, "petite"); poser(.6, .34, .1, "petite"); poser(.72, 0, .2, "bois"); poser(.86, -.1, .25, "pierre");
  }
  #poussiere() {
    const n = 150; this.grains = { n, k: 0, pos: new Float32Array(n * 3).fill(-999), vit: Array.from({ length: n }, V3), age: new Float32Array(n) };
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(this.grains.pos, 3));
    this.nuage = new THREE.Points(g, new THREE.PointsMaterial({ color: this.sol[2], size: .065, transparent: true, opacity: .85, depthWrite: false })); this.nuage.frustumCulled = false; this.sc.monde.add(this.nuage);
  }
  #gicler(x, y, z, force) { const G = this.grains, i = G.k++ % G.n; G.pos.set([x + (Math.random() - .5) * .35, y + .03, z + (Math.random() - .5) * .35], i * 3); G.vit[i].set((Math.random() - .5) * force, .4 + Math.random() * force, (Math.random() - .5) * force); G.age[i] = 0; }
  /* hors de la neige, la bête laisse une bande de terre raclée et d'herbe couchée */
  #sillonDeTerre() {
    if (this.sc.saison === "hiver") return;
    const g = new THREE.PlaneGeometry(.62, .46).rotateX(-Math.PI / 2), c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
    for (let i = 0; i < 240; i++) { const px = 32 + (Math.random() + Math.random() - 1) * 25, py = 32 + (Math.random() + Math.random() - 1) * 26, bord = Math.max(0, 1 - Math.hypot((px - 32) / 27, (py - 32) / 29));
      x.fillStyle = `rgba(${Math.random() < .2 ? "120,96,60" : "55,38,22"},${(.1 + Math.random() * .38) * Math.min(1, bord * 2.2)})`; x.beginPath(); x.ellipse(px, py, .6 + Math.random() * 2.2, 2 + Math.random() * 7, (Math.random() - .5) * .35, 0, 7); x.fill(); }
    const m = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.terre = new THREE.InstancedMesh(g, m, 260); this.terre.count = 0; this.terre.frustumCulled = false; this.terre.userData.k = 0; this.sc.monde.add(this.terre);
  }
  #racler(x, z, cap) {
    const T = this.terre, S = this.sc.S, e = .18, n = new THREE.Vector3(S.hauteur(x - e, z) - S.hauteur(x + e, z), 2 * e, S.hauteur(x, z - e) - S.hauteur(x, z + e)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(Y, n).multiply(new THREE.Quaternion().setFromAxisAngle(Y, cap));
    T.setMatrixAt(T.userData.k++ % 260, new THREE.Matrix4().compose(new THREE.Vector3(x + (Math.random() - .5) * .07, S.hauteur(x, z) + .02, z + (Math.random() - .5) * .07), q.multiply(new THREE.Quaternion().setFromAxisAngle(Y, (Math.random() - .5) * .25 + (Math.random() < .5 ? Math.PI : 0))), new THREE.Vector3(.8 + Math.random() * .35, 1, .85 + Math.random() * .4))); T.count = Math.min(T.userData.k, 260); T.instanceMatrix.needsUpdate = true;
  }
  get avant() { return { x: Math.sin(this.cap), z: Math.cos(this.cap) }; }
  #os(n) { return this.bete.o.getObjectByName(n).getWorldPosition(V3()); }
  /* où sont la prise et les pieds de chacun */
  #place(m) {
    const f = this.avant, s = { x: f.z, z: -f.x }, S = this.sc.S, k = m.p.o.scale.y; let g, pos;
    const aller = (g, df, ds) => ({ x: g.x + f.x * df + s.x * ds, z: g.z + f.z * df + s.z * ds });
    if (m.role === "bois") { g = this.#os("tete"); g.y += .2; pos = aller(g, .54 * k, -.08); }
    if (m.role === "cou") { g = this.#os("cou"); g.y += .12; pos = aller(g, .34, -.56); }
    if (m.role === "pattes") { g = this.#os("av2L").add(this.#os("av2R")).multiplyScalar(.5); pos = aller(g, .4, .38); }
    if (m.role === "croupe") { g = this.#os("bassin"); g.y += .2; pos = aller(g, -.66 * k, -.04); }
    g.y = borne(g.y, S.hauteur(g.x, g.z) + .3, S.hauteur(g.x, g.z) + .72);
    return { g, pos, face: Math.atan2(g.x - pos.x, g.z - pos.z) };
  }
  #bosse(x, z) { let h = 0; for (const d of this.durs) { const u = 1 - Math.hypot(x - d.x, z - d.z) / (d.R + .24); if (u > 0) h = Math.max(h, d.h * lisse(Math.min(u * 1.5, 1))); } return h; }
  #coucher(secousse) {
    const S = this.sc.S, b = this.bete, f = this.avant, h = k => { const x = this.c.x + f.x * k, z = this.c.z + f.z * k; return S.hauteur(x, z) + this.#bosse(x, z); };
    const hf = h(.7), hr = h(-.7), y = Math.max((hf + hr) / 2, h(0) * .6 + (hf + hr) * .2) + (this.lever ?? 0);
    const o = new THREE.Vector3(-.98 * b.ech, 0, 0).applyAxisAngle(Y, this.cap);
    b.o.rotation.set(-Math.atan2(hf - hr, 1.4), this.cap, Math.PI / 2 + Math.sin(this.horloge * 23) * secousse, "YXZ");
    b.o.position.set(this.c.x - o.x, y + .2 * b.ech, this.c.z - o.z); b.o.updateMatrixWorld(true); this.c.y = y;
  }
  #changer(etat) { this.etat = etat; this.t = 0; }
  #raconte(cle, qui, texte) { if (this.dit[cle]) return; this.dit[cle] = true; this.sc.raconter(qui ?? this.equipe[0], texte); }
  #geste(m, anim, u, dt) { this.sc.jouer(m.p, anim); const a = m.p.act[anim]; a.timeScale = 0; a.time = (u % 1) * a.getClip().duration * .999; }
  avancer(dt) {
    this.#mener(dt);
    for (const { p } of this.eq) if (p.renfort) { p.o.position.y = this.sc.S.hauteur(p.o.position.x, p.o.position.z); p.mix.update(dt); this.sc.traces.marcher(this.sc.S, p.trace, p.o, "pied", .48, .1, 1); }
  }
  #mener(dt) {
    const sc = this.sc, S = sc.S; this.t += dt;
    if (this.etat === "venir") {
      let prets = 0;
      for (const m of this.eq) { const P = this.#place(m), q = m.p.o.position, d = Math.hypot(P.pos.x - q.x, P.pos.z - q.z);
        if (d > .22 && this.t < 40) { const w = d > 1.4 ? sc.obst.guider(m.p, P.pos) : P.pos, dw = Math.hypot(w.x - q.x, w.z - q.z) || 1, v = Math.min((d > 5 ? 2.4 : 1.2) * dt / dw, 1); q.x += (w.x - q.x) * v; q.z += (w.z - q.z) * v; sc.tourner(m.p, w, dt); sc.jouer(m.p, "Marche"); m.p.act.Marche.timeScale = d > 5 ? 1.7 : 1; }
        else { prets++; sc.tourner(m.p, P.g, dt); sc.jouer(m.p, "Attente"); m.p.act.Marche.timeScale = 1; } m.p.but = P.pos; }
      this.#coucher(0);
      if (prets === this.eq.length) { this.#changer("prise"); this.#raconte("prise", this.equipe[0], "Pas de corde, pas d'outil : l'un prend les bois, un autre l'encolure, elle les pattes, le dernier pousse à la croupe."); }
      return;
    }
    if (this.etat === "fini") return;
    this.horloge += dt;
    const f = this.avant, front = { x: this.c.x + f.x * .75, z: this.c.z + f.z * .75 };
    // la fatigue et l'entente
    const fat = this.eq.reduce((s, m) => s + m.fat, 0) / this.eq.length;
    if (this.etat !== "prise") this.ensemble = Math.min(this.ensemble + dt * .006, 1);
    if (this.etat === "tire" && fat > .72) { this.#changer("souffle"); this.#raconte("souffle", this.equipe[1], "Les bras ne répondent plus. Ils lâchent et reprennent leur souffle."); }
    if (this.etat === "souffle" && fat < .34 && this.t > 4) this.#changer("tire");
    if (this.etat === "prise" && this.t > 3) { this.#changer("pivoter"); this.#raconte("pivot", this.equipe[0], "D'abord la tourner : la tête vers le camp."); }
    if (this.etat === "pivoter") { const v = Math.atan2(this.but.x - this.c.x, this.but.z - this.c.z), e = Math.atan2(Math.sin(v - this.cap), Math.cos(v - this.cap)); this.cap += Math.sign(e) * Math.min(Math.abs(e), dt * .42 * (this.pousseMoy ?? .4)); if (Math.abs(e) < .25 || this.t > 14) { this.#changer("tire"); this.#raconte("depart", this.equipe[0], "Puis ils halent. Le sol retient tout, la bête ne vient que par à-coups."); } }
    // ce qui bloque : une grosse pierre ou une branche juste devant le poitrail
    const mur = this.durs.find(d => !d.passe && Math.hypot(d.x - front.x, d.z - front.z) < d.R + .34);
    if (this.etat === "tire" && mur) { this.#changer("bloque"); this.mur = mur; this.#raconte(mur.genre, this.equipe[0], mur.genre === "bois" ? "Une branche morte arrête les épaules de la bête." : "Une pierre prise dans le sol : la bête vient buter dessus."); }
    if (this.etat === "bloque" && this.t > 7.5) { this.#changer("franchir"); this.ensemble = Math.min(this.ensemble + .22, 1); this.#raconte("ensemble", this.equipe[0], "Il crie, et cette fois tous tirent au même instant. L'avant se soulève."); }
    if (this.etat === "franchir" && (this.mur.x - this.c.x) * f.x + (this.mur.z - this.c.z) * f.z < -.75) { this.mur.passe = true; this.#changer("tire"); this.#raconte("passe", this.equipe[3], "Ça passe. Ils ont compris quelque chose : ensemble, au même rythme, la bête vient mieux."); }
    if (this.etat === "franchir" && this.t > 14) { this.mur.passe = true; this.#changer("tire"); }
    // chacun tire à sa cadence ; plus ils s'entendent, plus les à-coups se superposent
    const repos = this.etat === "souffle", cale = this.etat === "bloque", saute = this.etat === "franchir";
    const periode = cale ? 2.4 : saute ? 1.9 : 1.55; this.cycle = (this.cycle ?? 0) + dt / periode;
    let F = 0;
    for (const m of this.eq) {
      const u = (this.cycle + m.decale * (1 - (saute ? 1 : this.ensemble))) % 1; m.ph = u;
      const pousse = cale ? .5 - .5 * Math.cos(u * 6.283) : Math.pow(Math.max(0, Math.sin(u * 6.283)), .8);
      m.force = repos || this.etat === "prise" ? 0 : m.S * (.42 + .58 * pousse) * (1 - .38 * m.fat) * (saute ? 1.12 : 1); F += m.force;
      m.fat = borne(m.fat + dt * (repos ? -.11 : this.etat === "prise" ? -.05 : cale ? .02 + .02 * pousse : .006 + .016 * pousse));
      m.pousse = pousse;
    }
    // la résistance du sol
    const ici = sc.saison === "hiver" ? this.sol : S.matiere(this.c.x, this.c.z) === "boue" ? ["boue", .8] : S.matiere(this.c.x, this.c.z) === "roche" ? ["rocaille", .78] : this.sol;
    const mouille = S.eau(this.c.x, this.c.z) > .08, pente = borne((S.hauteur(front.x, front.z) - S.hauteur(this.c.x - f.x * .75, this.c.z - f.z * .75)) / 1.5, -.35, .35);
    this.nomSol = mouille ? "dans l'eau" : ici[0]; this.pente = pente;
    let R = this.masse * 9.81 * (Math.max((mouille ? .45 : ici[1]) + pente, .15));
    if (cale) R += 900; if (saute) R += 60;
    if (this.v < .03) R *= 1.07;                                     // le départ coûte plus que la glisse
    this.pousseMoy = this.eq.reduce((s, m) => s + (m.pousse ?? 0), 0) / this.eq.length;
    this.F += (F - this.F) * Math.min(dt * 9, 1); this.R = R;
    const attend = this.etat === "prise" || this.etat === "pivoter";
    let voulu = repos || cale || attend ? 0 : Math.max(0, F - R) * .0024;
    if (saute) voulu = Math.max(voulu, .5 * this.eq[0].pousse);
    if (this.etat === "tire") voulu = Math.max(voulu, .09 * this.eq[0].pousse);          // même à bout, quelques doigts à chaque effort
    this.v += (Math.min(voulu, 1.05) - this.v) * Math.min(dt * 7, 1);
    // la bête avance, pivote lentement vers le chemin du camp
    const reste = Math.hypot(this.but.x - this.c.x, this.but.z - this.c.z);
    if (reste < .6) { this.finir(); return; }
    const w = sc.obst.guider(this.mannequin, this.but), veut = Math.atan2(w.x - this.c.x, w.z - this.c.z), e = Math.atan2(Math.sin(veut - this.cap), Math.cos(veut - this.cap));
    if (!cale) this.cap += borne(e, -.5, .5) * Math.min((this.v * 1.4 + (this.etat === "tire" ? .12 : 0)) * dt, 1);
    const pas = this.v * dt * (Math.abs(e) > 1.3 ? .35 : 1); this.c.x += Math.sin(this.cap) * pas; this.c.z += Math.cos(this.cap) * pas; this.parcouru += pas;
    this.lever = saute ? .07 * this.eq[0].pousse : cale ? .025 * this.eq[0].pousse : 0;
    this.#coucher(this.v * .045 * (ici[1] > .5 ? 1.4 : .7) + (cale ? .018 * this.eq[0].pousse : 0));
    // les petites pierres sont bousculées au passage
    for (const p of this.petites) { const q = p.b.o.position; for (const k of [.75, 0, -.7]) { const x = this.c.x + f.x * k, z = this.c.z + f.z * k, d = Math.hypot(q.x - x, q.z - z);
      if (d < p.R + .3 && this.v > .05 && (p.t ?? -9) < this.horloge - .7) { p.t = this.horloge; const cote = (q.x - x) * f.z - (q.z - z) * f.x > 0 ? 1 : -1; p.b.relancer(new THREE.Vector3(f.x * this.v + f.z * cote * (.8 + Math.random()), .8 + Math.random() * .6, f.z * this.v - f.x * cote * (.8 + Math.random()))); this.v *= .6; this.#raconte("petite", this.equipe[1], "Les petits cailloux roulent sous le flanc. Chacun freine un peu."); } } }
    // ce qui gicle et ce qui reste au sol
    const grat = Math.min(this.v * 1.6 + (cale ? .25 * this.eq[0].pousse : 0), 1);
    if (Math.random() < grat * dt * 70) { const k = cale || Math.random() < .4 ? .8 : -.75, x = this.c.x + f.x * k, z = this.c.z + f.z * k; this.#gicler(x, S.hauteur(x, z), z, .35 + grat * .7); }
    const rx = this.c.x - f.x * .6, rz = this.c.z - f.z * .6;
    if (this.terre) { const a = this.dernier ??= { x: rx, z: rz }; if (Math.hypot(rx - a.x, rz - a.z) > .17) { this.#racler((rx + a.x) / 2, (rz + a.z) / 2, this.cap); a.x = rx; a.z = rz; } }
    else { sc.traces.trainer(S, this.memo[0], rx, rz, .66); sc.traces.trainer(S, this.memo[1], rx + f.z * .72, rz - f.x * .72, .17); }
    // les corps
    for (const m of this.eq) {
      const P = this.#place(m), q = m.p.o.position;
      if (repos) { const d = { x: P.pos.x + (P.pos.x - this.c.x) * .12, z: P.pos.z + (P.pos.z - this.c.z) * .12 }, k = Math.min(dt * 2, 1); q.x += (d.x - q.x) * k; q.z += (d.z - q.z) * k; this.#geste(m, "Souffler", this.t / 4 + m.decale, dt); }
      else { const k = Math.min(dt * 9, 1); q.x += (P.pos.x - q.x) * k; q.z += (P.pos.z - q.z) * k;
        const a = Math.atan2(Math.sin(P.face - m.p.o.rotation.y), Math.cos(P.face - m.p.o.rotation.y)); m.p.o.rotation.y += a * Math.min(dt * 8, 1);
        if (m.role === "croupe") this.#geste(m, "Pousser", this.etat === "prise" ? 0 : m.ph, dt); else if (cale) this.#geste(m, "Forcer", m.ph, dt); else this.#geste(m, "Haler", this.etat === "prise" ? 0 : m.ph, dt);
        m.prise = P.g; }
      m.p.but = { x: q.x, z: q.z };
    }
  }
  /* après les animations : les mains vont chercher la prise */
  apres(dt) {
    const G = this.grains;
    for (let i = 0; i < G.n; i++) { if (G.age[i] > 1) continue; G.age[i] += dt; const v = G.vit[i]; v.y -= 4.5 * dt; G.pos[i * 3] += v.x * dt; G.pos[i * 3 + 1] += v.y * dt; G.pos[i * 3 + 2] += v.z * dt; if (G.age[i] > 1) G.pos[i * 3 + 1] = -999; }
    this.nuage.geometry.attributes.position.needsUpdate = true;
    if (this.etat === "venir" || this.etat === "fini" || this.etat === "souffle") return;
    const f = this.avant;
    for (const m of this.eq) { if (!m.prise) continue;
      const large = m.role === "croupe" ? .12 : .06, r = m.p.o.rotation.y, g = new THREE.Vector3(Math.cos(r) * large, 0, -Math.sin(r) * large);
      viser(m.p, "L", m.prise.clone().add(g)); viser(m.p, "R", m.prise.clone().sub(g)); }
  }
  finir() { this.#changer("fini"); this.v = 0; this.F = 0; for (const m of this.eq) { m.p.sansPousser = false; m.p.route = null; GESTES.forEach(n => m.p.act[n] && (m.p.act[n].timeScale = 1)); this.sc.jouer(m.p, "Souffler"); } }
  tableau() {
    const barre = (nom, v, c) => `<div class="l"><span>${nom}</span><i><b style="width:${Math.round(borne(v) * 100)}%;${c ? "background:" + c : ""}"></b></i></div>`;
    const fat = this.eq.reduce((s, m) => s + m.fat, 0) / this.eq.length, ETAT = { venir: "ils arrivent", prise: "chacun assure sa prise", pivoter: "ils la tournent", tire: "ça glisse", bloque: "ça coince !", franchir: "tous ensemble", souffle: "ils soufflent", fini: "au camp" };
    return `<strong>Haler la bête · ${Math.round(this.masse)} kg</strong>${barre("Force de la bande", this.F / 1500)}${barre("Résistance du sol", this.R / 1500, "#8d9db5")}${barre("Entente", this.ensemble, "#9bb47a")}${barre("Fatigue", fat, "#b0664c")}<small>${this.nomSol ?? this.sol[0]}${Math.abs(this.pente ?? 0) > .05 ? (this.pente > 0 ? " · ça monte" : " · ça descend") : ""} · reste ${Math.max(0, Math.hypot(this.but.x - this.c.x, this.but.z - this.c.z) - .6).toFixed(0)} m</small><small>${ETAT[this.etat]}</small>`;
  }
}

/* la démonstration directe : la bête est à terre, on la ramène */
export class Halee extends Scene {
  constructor(ctx) {
    super(ctx); const { GENS, S, foyer, obst, V, faune, recruter } = ctx; const [h, fm, e] = GENS, f = foyer.objet.position;
    const sec = (x, z) => S.eau(x, z) < .01 && obst.place(x, z, .7) && V.pente(x, z) < .35;
    let choix = null, note = -1e9;
    for (let k = 0; k < 48; k++) for (const d of [14, 16]) { const a = k / 48 * 6.283, c = { x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d }; let n = 0; for (let u = .2; u <= 1.1; u += .04) for (const l of [-.9, 0, .9]) if (sec(f.x + (c.x - f.x) * u - Math.sin(a) * l, f.z + (c.z - f.z) * u + Math.cos(a) * l)) n++; if (n > note) { note = n; choix = c; } }
    const C = choix, L = Math.hypot(C.x - f.x, C.z - f.z), u = { x: (C.x - f.x) / L, z: (C.z - f.z) / L };
    const T = faune.troupeaux.find(t => t.nom === "cerf"), b = this.proie = T.betes.shift(); T.duree = 999;
    Object.values(b.act).forEach(a => a.stop()); b.act.Attente.reset().play(); b.mix.update(.5); b.act.Attente.timeScale = 0; b.courant = "Attente"; this.T = T;
    const cap = Math.atan2(-u.x, -u.z) + .5, o = new THREE.Vector3(-.98 * b.ech, 0, 0).applyAxisAngle(Y, cap);
    b.o.rotation.set(0, cap, Math.PI / 2, "YXZ"); b.o.position.set(C.x - o.x, S.hauteur(C.x, C.z) + .2 * b.ech, C.z - o.z);
    const autres = [recruter("homme"), recruter("femme")];
    const but = { x: f.x + u.x * 3.4, z: f.z + u.z * 3.4 };
    [h, fm, autres[0], autres[1]].forEach((p, i) => this.mettre(p, { x: C.x - u.x * 2 + u.z * (i - 1.5) * 1.1, z: C.z - u.z * 2 - u.x * (i - 1.5) * 1.1 }, C));
    this.mettre(e, this.assis(2, 2), C);
    this.halage = new Halage(this, b, [h, fm, autres[0], autres[1]], but); this.u = u; this.w = { x: -u.z, z: u.x }; this.recul = 6.2;
    this.lancer_([this.#enfant(e)]); this.acteur = h;
    this.dire("La bête est tombée loin du camp. Ils sont quatre adultes, avec leurs seuls bras.");
  }
  *#enfant(p) { yield; yield* this.attendre(p, () => this.halage.etat === "fini", () => this.halage.c); this.raconter(this.GENS[0], "Ils sont au camp, vidés. (Bouton « Voir la découpe ».)"); yield* this.aller(p, { x: this.halage.c.x + this.u.z * 1.5, z: this.halage.c.z - this.u.x * 1.5 }, "Marche", 1); yield* this.attendre(p, () => false, () => this.halage.c); }
  avancer(dt) {
    this.entretenirFeu(); this.T.duree = 999; super.avancer(dt); this.halage.avancer(dt); this.proie.mix.update(0);
    this.corbeaux.appat = this.halage.c;
  }
  apres(dt) { this.halage.apres(dt); this.panneau({ html: this.halage.tableau() }); }
  point(v) { const H = this.halage, f = H.avant; return v.set(H.c.x + f.x * .7, this.S.hauteur(H.c.x, H.c.z) + .5, H.c.z + f.z * .7); }
}
