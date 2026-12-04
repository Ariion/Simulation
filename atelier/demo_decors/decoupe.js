/* La découpe d'un cerf, geste par geste. Démonstration écrite d'avance : elle montre les gestes,
   le poids des morceaux et les traces. Qui fait quoi, un jour, ce sera à leur tête de le décider. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { peauAuSol } from "./froid.js";
import { Scene } from "./scene.js";

const GRILLE = new THREE.Color(.42, .27, .18);
const POIDS = { cuisse: 14, epaule: 8, cotes: 7, filet: 2.5, bois: 1.6, os: .6, os_a: .3, os_b: .3, percuteur: 1.2, eclat: .1, enclume: 22, tete: 7 };

export class Pieces {
  constructor(modele) { modele.scene.updateMatrixWorld(true); this.m = {}; modele.scene.traverse(o => { if (o.isMesh) { const n = (o.name.startsWith("P_") ? o : o.parent).name.slice(2); const g = o.geometry.clone().applyMatrix4(o.matrixWorld); const mat = o.material.clone(); mat.side = THREE.DoubleSide; (this.m[n] ??= []).push([g, mat]); } }); }
  /* à sa place dans la bête entière */
  assemblee(n) { const [g, mat] = this.m[n][0], m = new THREE.Mesh(g.clone(), mat.clone()); m.castShadow = m.receiveShadow = true; m.name = n; return m; }
  /* centrée sur elle-même */
  seule(n) { const m = this.assemblee(n); m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(new THREE.Vector3()); m.geometry.translate(-c.x, -c.y, -c.z); return { m, c }; }
  poser(objets, n, x, y, z, cap = 0) { const { m } = this.seule(n); return objets.ajouter(m, new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), cap), POIDS[n.replace(/_[GD]$/, "")] ?? 1); }
}

export class Decoupe extends Scene {
  constructor(ctx) {
    super(ctx); const { GENS, V, S, foyer, monde, objets, obst, pieces, cerf, peau, dire } = ctx;
    const f = foyer.objet.position;
    const autour = (R, angles, marge) => { for (const d of [R, R + 1.2, R - .8, R + 2.5]) for (const a of angles) { const p = { x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d }; if (obst.place(p.x, p.z, marge) && V.pente(p.x, p.z) < .3) return p; } return { x: f.x + Math.cos(angles[0]) * R, z: f.z + Math.sin(angles[0]) * R }; };
    const B = this.B = autour(6.2, [-2.1, -1.6, -2.6, -1.1, -.6, 3.7], 1.4);
    this.T = autour(1.9, [-2.5, -2.9, -.5, -.2, -1.6], .55);                           // le tas de viande, près du feu
    this.E = autour(2.4, [-.35, -.8, 3.5, 3.9, -1.2], .6);                            // l'enclume
    // la bête couchée sur le flanc
    const yB = S.hauteur(B.x, B.z), cap = this.cap = Math.atan2(f.x - B.x, f.z - B.z) + .6;
    this.G = new THREE.Group(); this.G.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), cap).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
    this.G.position.set(B.x, yB + .21, B.z).sub(new THREE.Vector3(0, 1.0, 0).applyQuaternion(this.G.quaternion)); monde.add(this.G);
    this.entiere = clone(cerf.scene); this.entiere.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (/^Bois/.test(m.name)) m.visible = false; } }); this.G.add(this.entiere);
    this.parts = {};
    for (const n of ["bois_G", "bois_D", "tete"]) this.joindre(n);
    this.parts.tete.visible = false;
    this.peau = peauAuSol(peau, S); this.peau.etat("crue"); this.peau.o.visible = false; monde.add(this.peau.o);
    this.enclume = pieces.poser(objets, "enclume", this.E.x, S.hauteur(this.E.x, this.E.z) + .1, this.E.z); this.enclume.fixe = true;
    pieces.poser(objets, "percuteur", this.E.x + .35, yB + .5, this.E.z + .2);
    const [h, fm, e] = GENS;
    const mettre = (p, q) => { p.o.position.set(q.x, S.hauteur(q.x, q.z), q.z); p.route = null; };
    mettre(h, this.pres(.62, -.95)); mettre(fm, { x: f.x - .9, z: f.z - .5 }); mettre(e, { x: f.x + .2, z: f.z - 1.1 });
    foyer.allume(.8);
    this.scripts = [this.#homme(h), this.#femme(fm), this.#enfant(e)]; this.scripts.forEach(s => s.next());
    this.acteur = h;
    dire("Un cerf a été abattu près du camp. Il faut le découper avant la nuit et les hyènes.");
  }
  /* un point autour de la bête : le long du corps (z de l'animal) et sur le côté (x) */
  pres(z, x) { const v = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.cap); return { x: this.B.x + v.x, z: this.B.z + v.z }; }
  joindre(n) { const m = this.pieces.assemblee(n); this.G.add(m); this.parts[n] = m; return m; }
  /* le morceau quitte la bête et se met à peser */
  detacher(n, ecarte = 0, masse) {
    const m = this.parts[n]; delete this.parts[n]; this.G.updateMatrixWorld(true);
    m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(new THREE.Vector3()); m.geometry.translate(-c.x, -c.y, -c.z);
    const pos = c.applyMatrix4(this.G.matrixWorld), q = this.G.quaternion.clone(); this.G.remove(m);
    if (ecarte) { const d = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.cap); pos.addScaledVector(d, ecarte); }
    pos.y = Math.max(pos.y, this.S.hauteur(pos.x, pos.z) + .16) + .05;
    const b = this.objets.ajouter(m, pos, q, masse ?? POIDS[n.replace(/_[GD]$/, "")] ?? 2); b.nom = n;
    const v = new THREE.Vector3(pos.x - this.B.x, 0, pos.z - this.B.z).normalize().multiplyScalar(.45); b.relancer(v); return b;
  }
  prendreOutil(p, n) { this.rendreOutil(p); const b = this.pieces.poser(this.objets, n, 0, 0, 0); this.objets.porter(b, p, "main"); this.outil[p.nom] = b; }
  rendreOutil(p) { if (this.outil[p.nom]) { this.objets.retirer(this.outil[p.nom]); delete this.outil[p.nom]; } }

  /* ----- qui fait quoi ----- */
  *#homme(h) {
    const A = this, ventre = () => A.pres(.05, -.82), centre = A.B;
    yield; yield* A.aller(h, ventre()); A.prendreOutil(h, "eclat");
    A.raconter(h, "Avec un éclat de silex, il ouvre la peau du cou jusqu'à la queue, sans percer le ventre.");
    yield* A.faire(h, "Decouper", 7, centre);
    A.raconter(h, "Il décolle la peau : une main tire, l'autre tranche les fibres blanches.");
    yield* A.faire(h, "Decouper", 7, centre);
    A.G.remove(A.entiere); for (const n of ["tronc", "cuisse_G", "cuisse_D", "epaule_G", "epaule_D"]) A.joindre(n); A.parts.tete.visible = true;
    const d = A.pres(.1, -1.75); A.peau.poser(d.x, d.z, A.cap); A.peau.o.visible = true; A.fait.peau = true;
    A.raconter(h, "La peau est enlevée d'un seul tenant. La femme la prend."); yield* A.faire(h, "Attente", 3.5, centre);
    A.rendreOutil(h); A.prendreOutil(h, "percuteur"); yield* A.aller(h, A.pres(.95, -.75));
    A.raconter(h, "Les bois d'abord, à coups de pierre. Ils serviront à tailler le silex.");
    yield* A.faire(h, "Percuter", 3.6, A.pres(.95, 0)); A.bois = A.detacher("bois_G", .15); A.detacher("bois_D", .35); A.fait.bois = true;
    A.rendreOutil(h); A.prendreOutil(h, "eclat"); yield* A.aller(h, A.pres(.35, -.8));
    A.raconter(h, "L'épaule ne tient au corps que par des muscles : quelques coups de tranchant suffisent.");
    yield* A.faire(h, "Decouper", 7, A.pres(.3, 0)); A.epaule = A.detacher("epaule_G", -.1); A.fait.epaule = true;
    yield* A.aller(h, A.pres(-.45, -.8));
    A.raconter(h, "La cuisse : il suit l'articulation de la hanche, inutile de casser l'os.");
    yield* A.faire(h, "Decouper", 8, A.pres(-.4, 0)); const cuisse = A.detacher("cuisse_G", -.1); A.rendreOutil(h);
    yield* A.faire(h, "Attente", 1.6, cuisse.o.position);
    A.raconter(h, "Le plus gros morceau. Il le charge sur son épaule ; avec ce poids, il marche moins vite.");
    yield* A.ramasser(h, cuisse); yield* A.porterA(h, cuisse, A.T);
    yield* A.aller(h, ventre()); A.prendreOutil(h, "eclat");
    A.raconter(h, "Dessous, l'échine apparaît. Il lève le filet, la viande la plus tendre.");
    yield* A.faire(h, "Decouper", 4, centre);
    A.G.remove(A.parts.tronc); delete A.parts.tronc; for (const n of ["squelette", "cotes_G", "cotes_D", "filet_G", "filet_D"]) A.joindre(n);
    yield* A.faire(h, "Decouper", 4, centre); A.filet = A.detacher("filet_G", -.35); A.fait.filet = true;
    A.rendreOutil(h); A.prendreOutil(h, "percuteur");
    A.raconter(h, "Les côtes : il les casse au ras de l'échine et détache le tout d'un bloc.");
    yield* A.faire(h, "Percuter", 5, centre); A.cotes = A.detacher("cotes_G", -.2); A.fait.cotes = true;
    A.raconter(h, "Il retourne ce qui reste et recommence de l'autre côté."); yield* A.faire(h, "Decouper", 6, centre);
    const c2 = A.detacher("cuisse_D", .5); A.detacher("epaule_D", .6); A.detacher("cotes_D", .35); A.detacher("filet_D", -.5); A.rendreOutil(h);
    yield* A.faire(h, "Attente", 1.5, c2.o.position); yield* A.ramasser(h, c2); yield* A.porterA(h, c2, { x: A.T.x + .45, z: A.T.z + .2 });
    // la moelle
    const os = A.pieces.poser(A.objets, "os", A.E.x - .5, A.S.hauteur(A.E.x - .5, A.E.z) + .2, A.E.z - .2, 1);
    const poste = A.devantEnclume(); yield* A.aller(h, poste);
    os.fixe = true; os.o.position.set(A.E.x, A.enclume.o.position.y + .1, A.E.z); os.o.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), A.capEnclume); A.prendreOutil(h, "percuteur");
    A.raconter(h, "Il pose un os long sur l'enclume et frappe au milieu.");
    yield* A.faire(h, "Percuter", 6, A.E);
    const y = os.o.position.y + .05; A.objets.retirer(os);
    for (const [n, k] of [["os_a", -1], ["os_b", 1]]) { const b = A.pieces.poser(A.objets, n, A.E.x + Math.cos(A.capEnclume) * .09 * k, y, A.E.z - Math.sin(A.capEnclume) * .09 * k, A.capEnclume); b.relancer(new THREE.Vector3(Math.cos(A.capEnclume) * k * .9, .7, -Math.sin(A.capEnclume) * k * .9)); }
    A.raconter(h, "L'os éclate. La moelle, c'est la graisse la plus riche de toute la bête.");
    yield* A.faire(h, "Attente", 4, A.E); A.rendreOutil(h);
    A.fait.moelle = true; yield* A.aller(h, A.assis(0));
    for (;;) yield* A.faire(h, "Manger", 5, A.foyer.objet.position);
  }
  *#femme(p) {
    const A = this; yield; yield* A.attendre(p, () => A.fait.peau, A.B);
    const o = A.peau.o.position; yield* A.aller(p, { x: o.x, z: o.z });
    const but = A.assis(1, 3.3); let e = {};
    const marche = A.aller(p, but, "Marche", .75); marche.next();
    for (;;) { const dt = yield; const r = marche.next(dt); const q = p.o.position, a = p.o.rotation.y, x = q.x - Math.sin(a) * .75, z = q.z - Math.cos(a) * .75; A.peau.poser(x, z, a); A.traces.trainer(A.S, e, x, z, .46); if (r.done) break; }
    A.raconter(p, "Elle étale la peau près du feu et la racle avant que la graisse fige.");
    yield* A.faire(p, "Racler", 8, A.peau.o.position); A.peau.etat("raclee");
    yield* A.attendre(p, () => A.fait.epaule, A.B);
    yield* A.ramasser(p, A.epaule); yield* A.porterA(p, A.epaule, { x: A.T.x - .5, z: A.T.z });
    yield* A.attendre(p, () => A.fait.cotes, A.B);
    yield* A.ramasser(p, A.cotes); yield* A.porterA(p, A.cotes, { x: A.T.x, z: A.T.z - .45 });
    const f = A.foyer.objet.position;
    yield* A.ramasser(p, A.filet); const bord = { x: f.x - .75, z: f.z - .1 }; yield* A.porterA(p, A.filet, bord);
    A.raconter(p, "Le filet va au bord des braises. Il brunit doucement."); A.griller = A.filet;
    yield* A.aller(p, A.assis(1));
    for (;;) yield* A.faire(p, "Manger", 5, f);
  }
  *#enfant(p) {
    const A = this; yield; yield* A.aller(p, A.pres(1.9, -1.4), "Marche", .85);
    yield* A.attendre(p, () => A.fait.bois, () => A.acteur.o.position);
    yield* A.faire(p, "Attente", 2, A.B); const b = A.bois; yield* A.ramasser(p, b); yield* A.porterA(p, b, { x: A.T.x + .2, z: A.T.z + .6 });
    yield* A.aller(p, A.pres(2.1, -1.3), "Marche", .85);
    yield* A.attendre(p, () => A.fait.moelle, () => A.acteur.o.position);
    yield* A.aller(p, A.assis(2), "Marche", .85);
    for (;;) yield* A.faire(p, "Manger", 5, A.foyer.objet.position);
  }
  devantEnclume() { const f = this.foyer.objet.position, a = Math.atan2(this.E.x - f.x, this.E.z - f.z); this.capEnclume = a; return { x: this.E.x + Math.sin(a) * .5, z: this.E.z + Math.cos(a) * .5 }; }

  avancer(dt) {
    this.entretenirFeu(); super.avancer(dt);
    if (this.fait.moelle && this.corbeaux) this.corbeaux.appat = this.B;
    if (this.griller && !this.griller.porteur) this.griller.o.children[0].material.color.lerp(GRILLE, Math.min(dt * .07, 1));
    if (!this.fini && this.fait.moelle) { this.fini = true; setTimeout(() => this.dire("Tout est partagé. Il reste le squelette, que les charognards finiront."), 4000); }
  }
}
