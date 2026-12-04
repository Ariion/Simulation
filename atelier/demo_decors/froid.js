/* Le froid : la température du monde, ce que chaque corps en ressent, et les peaux. */
import * as THREE from "three";
import { veutSeCouvrir, observer } from "./cerveau.js";
import { Corde } from "./traine.js";

const MOYENNE = { printemps: 11, ete: 19, automne: 8, hiver: -1 };     // °C, valeurs de jeu
export const temperature = (saison, h, pluie) => MOYENNE[saison] + 5 * Math.cos((h - 15) / 24 * 2 * Math.PI) - (pluie ? 3 : 0);
const CONFORT = 16, GEL = 3, CAPE = 10, FEU = 14, PORTEE = 5;

export function equiper(GENS) {
  for (const p of GENS) { p.cape = false; p.chaud = 1; p.sait = { peau: false, silex: false }; p.memoire = {}; p.capeVue = p.o.getObjectByName("Cape"); if (p.capeVue) p.capeVue.visible = false; }
}
export function oublier(GENS) { for (const p of GENS) { p.cape = false; p.sait.peau = false; p.sait.silex = false; p.memoire = {}; if (p.capeVue) p.capeVue.visible = false; } }
export const fiche = p => ({ nom: p.nom, froid: 1 - p.chaud, cape: p.cape, sait: p.sait, memoire: p.memoire });
export function couvrir(p, oui) { p.cape = oui; if (p.capeVue) p.capeVue.visible = oui; }

/* chaleur du corps : elle suit lentement ce qu'il ressent. libre = la démonstration ne tient pas ce personnage */
export function sentir(p, dt, T, foyer, pluie, libre = true) {
  let ressenti = T + (p.cape ? CAPE : 0) - (pluie && !p.cape ? 2 : 0);
  if (foyer) { const d = Math.hypot(p.o.position.x - foyer.objet.position.x, p.o.position.z - foyer.objet.position.z); ressenti += FEU * foyer.chaleur * Math.max(0, 1 - d / PORTEE); }
  const but = THREE.MathUtils.clamp((ressenti - GEL) / (CONFORT - GEL), 0, 1);
  p.chaud += (but - p.chaud) * Math.min(dt * .12, 1); p.ressenti = ressenti;
  if (libre) { const veut = !!veutSeCouvrir(fiche(p), { temperature: T }); if (veut !== p.cape && p.sait.peau) couvrir(p, veut); }
}
/* le geste que le froid impose : il grelotte par accès */
export function frisson(p, action, t) {
  if (p.chaud > .38 || action === "Dormir" || !p.act.Grelotter) return action;
  return p.chaud < .12 || (t + p.nom.length * 2.3) % 12 < 7 ? "Grelotter" : action;
}
export function montrer(GENS, acteur, geste) {
  for (const q of GENS) if (q !== acteur) observer(fiche(q), fiche(acteur), geste, q.o.position.distanceTo(acteur.o.position));
}

/* la peau étendue au sol : crue, raclée, puis fourrure */
const ETATS = { crue: [3.6, 1.9, 1.6], raclee: [4.2, 3.2, 2.0], seche: [1.5, 1.35, 1.2] };
export function peauAuSol(modele, S) {
  const o = modele.scene.clone(true), mats = [];
  o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; mats.push(m.material); } });
  o.scale.setScalar(.85);
  return { o, etat: e => mats.forEach(m => m.color.setRGB(...ETATS[e])),
    poser(x, z, a = 0) { o.position.set(x, S.hauteur(x, z) + .02, z);
      const n = new THREE.Vector3(S.hauteur(x - .5, z) - S.hauteur(x + .5, z), 1, S.hauteur(x, z - .5) - S.hauteur(x, z + .5)).normalize();
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a)); } };
}

/* ----- démonstration : la première peau. Scène écrite d'avance, pour voir les gestes. ----- */
export class PremierePeau {
  constructor({ GENS, V, S, foyer, cerf, peau, monde, dire, SkeletonClone }) {
    Object.assign(this, { GENS, V, S, foyer, dire });
    const f = foyer.objet.position;
    const libre = (a, d) => ({ x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d });
    const sec = p => S.eau(p.x, p.z) < .03 && V.pente(p.x, p.z) < .35;
    this.bete = [-2.2, -1.2, -2.8, -.4, 3.9].flatMap(a => [libre(a, 7), libre(a, 5.5)]).find(sec) || libre(-1.57, 5);
    this.atelier = [-1.9, -1.3, -2.5, -.6].map(a => libre(a, 2.6)).find(sec) || libre(-1.57, 2.4);
    // un cerf trouvé mort, couché sur le flanc
    const c = SkeletonClone(cerf.scene); c.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (/^Bois/.test(m.name)) m.visible = false; } });
    this.carcasse = c; c.rotation.z = Math.PI / 2; c.position.set(this.bete.x + .95, S.hauteur(this.bete.x, this.bete.z) + .2, this.bete.z + .75); monde.add(c);
    this.peau = peauAuSol(peau, S); this.peau.etat("crue"); this.peau.o.visible = false; monde.add(this.peau.o);
    const [h, fm, e] = GENS;
    const place = (p, q) => p.o.position.set(q.x, S.hauteur(q.x, q.z), q.z);
    place(h, { x: this.atelier.x + 1.4, z: this.atelier.z + .8 }); place(fm, { x: f.x - 1.3, z: f.z - .2 }); place(e, { x: f.x - .4, z: f.z - 1.6 });
    for (const p of GENS) { couvrir(p, false); p.sait.peau = false; p.memoire = {}; p.chaud = .15; }
    this.n = 0; this.t = 0; this.fini = false; this.centre = { x: (this.bete.x + f.x) / 2, z: (this.bete.z + f.z) / 2 };
    dire("Hiver. Ils grelottent. Un cerf est mort près du camp.");
  }
  depouiller() { const vus = new Map(); this.carcasse.traverse(m => { if (!m.isMesh) return; if (!vus.has(m.material)) { const c = m.material.clone(); c.color.setRGB(.55, .4, .42); vus.set(m.material, c); } m.material = vus.get(m.material); }); }
  suivant(texte) { this.n++; this.t = 0; if (texte) this.dire(texte); }
  aller(p, x, z, dt, jouer, v = 1.1) {
    const q = p.o.position, d = Math.hypot(x - q.x, z - q.z);
    if (d < .08) return true;
    const k = Math.min(v * dt / d, 1); q.x += (x - q.x) * k; q.z += (z - q.z) * k; this.tourner(p, x, z, dt); jouer(p, "Marche"); return false;
  }
  tourner(p, x, z, dt) { const a = Math.atan2(x - p.o.position.x, z - p.o.position.z), r = p.o.rotation.y; p.o.rotation.y += Math.atan2(Math.sin(a - r), Math.cos(a - r)) * Math.min(dt * 6, 1); }
  /* renvoie les personnages tenus par la scène */
  avancer(dt, jouer, t) {
    const [h, fm, e] = this.GENS, b = this.bete, a = this.atelier, f_ = this.foyer.objet.position; this.t += dt;
    const attendre = (p, vers) => { this.tourner(p, vers.x, vers.z, dt); jouer(p, frisson(p, "Attente", t)); };
    if (this.n === 0) { if (this.aller(h, b.x - .45, b.z - .35, dt, jouer)) this.suivant("Il détache la peau avec un éclat de silex."); attendre(fm, b); attendre(e, b); }
    else if (this.n === 1) { this.tourner(h, b.x + .4, b.z + .3, dt); jouer(h, "Racler"); attendre(fm, b); attendre(e, b);
      if (this.t > 9) { this.peau.o.visible = true; this.depouiller(); const q = h.o.position; this.va = Math.atan2(a.x - f_.x, a.z - f_.z) + Math.PI / 2; const vq = Math.atan2(a.x - q.x, a.z - q.z); this.peau.poser(q.x - Math.sin(vq) * .6, q.z - Math.cos(vq) * .6, vq); this.suivant("Il passe une lanière dans la peau et la tire jusqu'au camp."); } }
    else if (this.n === 2) { const q = h.o.position, pq = this.peau.o.position;
      // la peau suit au bout de sa lanière : elle ne bouge que quand la lanière est tendue
      this.corde ??= new Corde(this.peau.o.parent); this.tire ??= { x: pq.x, z: pq.z, cap: 0, sillon: {} };
      const T = this.tire, dx = q.x - T.x, dz = q.z - T.z, d = Math.hypot(dx, dz); if (d > 1.7) { T.x += dx / d * (d - 1.7); T.z += dz / d * (d - 1.7); } T.cap = Math.atan2(q.x - T.x, q.z - T.z);
      this.peau.poser(T.x, T.z, T.cap); if (this.traces) this.traces.trainer(this.S, T.sillon, T.x, T.z, .65);
      attendre(fm, q); attendre(e, q);
      const but = { x: a.x + Math.sin(this.va) * 1.7, z: a.z + Math.cos(this.va) * 1.7 }, reste = Math.hypot(but.x - q.x, but.z - q.z);
      let fini = reste < .1;
      if (!fini) { jouer(h, "Tirer"); h.act.Tirer.timeScale = .85; const u = h.act.Tirer.time / h.act.Tirer.getClip().duration, k = Math.min(.75 * (.35 + .65 * Math.abs(Math.sin(u * 6.283))) * dt / reste, 1); q.x += (but.x - q.x) * k; q.z += (but.z - q.z) * k; this.tourner(h, but.x, but.z, dt);
        const attache = new THREE.Vector3(T.x + Math.sin(T.cap) * .72, this.S.hauteur(T.x, T.z) + .1, T.z + Math.cos(T.cap) * .72); this.corde.tendre(h, attache, THREE.MathUtils.clamp((1.7 - d) * .6, .01, .4), this.S); }
      else { this.corde.retirer(); this.peau.poser(a.x, a.z, .4); this.suivant("Elle racle la peau pour enlever la graisse."); } }
    else if (this.n === 3) { attendre(h, a); attendre(e, a);
      if (this.aller(fm, a.x - .72, a.z - .1, dt, jouer)) { this.tourner(fm, a.x, a.z, dt); jouer(fm, "Racler"); this.s = (this.s || 0) + dt; if (this.s > 4 && !this.mi) { this.mi = true; this.peau.etat("raclee"); montrer(this.GENS, fm, "racler"); }
        if (this.s > 10) { this.peau.etat("seche"); this.suivant("Elle a froid. Elle la jette sur ses épaules."); } } }
    else if (this.n === 4) { attendre(h, fm.o.position); attendre(e, fm.o.position); jouer(fm, "Attente");
      if (this.t > 1.6) { this.peau.o.visible = false; couvrir(fm, true); fm.sait.peau = true; montrer(this.GENS, fm, "se couvrir"); this.suivant("Elle ne grelotte plus. Pour la première fois, quelqu'un porte une peau."); } }
    else { attendre(h, fm.o.position); attendre(e, fm.o.position); jouer(fm, "Attente"); this.tourner(fm, e.o.position.x, e.o.position.z, dt);
      if (this.t > 7 && !this.fini) { this.fini = true; this.dire(e.sait.peau ? "L'enfant a regardé, et il a retenu." : "L'enfant n'a vu le geste qu'une fois. Il lui faudra le revoir, puis essayer."); } }
  }
}
