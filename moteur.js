/* Moteur de décors : quelques modèles de base, une infinité de variantes.
   Tout dépend d'une graine (un nombre) : même graine = même vallée sur tous les appareils. */
import * as THREE from "three";

export function hasard(graine) {            // générateur reproductible (mulberry32)
  let a = graine >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const grille = (x, y, z, g) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ g;
  h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function bruit(x, y, z, g) {         // bruit lissé entre -1 et 1
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = t => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi), w = s(z - zi), l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => grille(xi + i, yi + j, zi + k, g);
  return l(l(l(c(0,0,0), c(1,0,0), u), l(c(0,1,0), c(1,1,0), u), v), l(l(c(0,0,1), c(1,0,1), u), l(c(0,1,1), c(1,1,1), u), v), w) * 2 - 1;
}
export const fbm = (x, y, z, g) => bruit(x, y, z, g) * .6 + bruit(x * 2.1, y * 2.1, z * 2.1, g + 7) * .28 + bruit(x * 4.3, y * 4.3, z * 4.3, g + 13) * .12;

/* ---------- les recettes : ce que le moteur a le droit de changer ---------- */
export const RECETTES = {
  chene:       { arbre: true, feuille: "chene_touffe", tordre: .9, hauteur: [.8, 1.3], largeur: [.85, 1.2], perte: .22, caduc: true },
  pin:         { arbre: true, feuille: "pin_touffe", tordre: .5, hauteur: [.7, 1.25], largeur: [.8, 1.15], perte: .15, oriente: true },
  bouleau:     { arbre: true, feuille: "bouleau_touffe", tordre: 1.1, hauteur: [.75, 1.25], largeur: [.85, 1.15], perte: .2, caduc: true },
  noisetier:   { arbre: true, feuille: "noisetier_touffe", fruit: "noisettes", tordre: .3, hauteur: [.75, 1.25], largeur: [.8, 1.3], perte: .2, caduc: true },
  buisson:     { arbre: true, feuille: "buisson_touffe", fruit: "baies", tordre: .12, hauteur: [.7, 1.4], largeur: [.8, 1.4], perte: .18, caduc: true },
  rocher_rond: { deforme: .22, hauteur: [.6, 1.4], largeur: [.7, 1.4] },
  rocher_dalle:{ deforme: .22, hauteur: [.7, 1.5], largeur: [.7, 1.3] },
  rocher_bloc: { deforme: .2, hauteur: [.7, 1.4], largeur: [.7, 1.3] },
  silex:       { deforme: .03, hauteur: [.8, 1.3], largeur: [.7, 1.4] },
  tronc_couche:{ deforme: .07, hauteur: [.8, 1.2], largeur: [.7, 1.25] },
  arbre_mort:  { deforme: .16, hauteur: [.7, 1.3], largeur: [.8, 1.2] },
  herbe:       { deforme: .05, hauteur: [.6, 1.5], largeur: [.8, 1.4], vent: .09, herbe: true },
  roseau:      { deforme: .05, hauteur: [.75, 1.25], largeur: [.8, 1.3], vent: .06, herbe: true },
  fougere:     { deforme: .04, hauteur: [.75, 1.3], largeur: [.8, 1.3], vent: .05, herbe: true },
  stalagmite:  { deforme: .06, hauteur: [.7, 1.4], largeur: [.7, 1.4] },
  stalactite:  { deforme: .05, hauteur: [.8, 1.25], largeur: [.7, 1.3] },
  colonne:     { deforme: .07, hauteur: [.97, 1.05], largeur: [.8, 1.35] },
  abri:        { deforme: .12, hauteur: [1, 1.12], largeur: [1, 1.1] },
};
const SAISONS = {             // teinte des feuillages caducs, de l'herbe, part de feuilles gardées
  printemps: { f: [[1.25, 1.35, .9]], h: [1.1, 1.25, .9], garde: .85, fruits: 0 },
  ete:       { f: [[1, 1, 1]], h: [1, 1, 1], garde: 1, fruits: 1 },
  automne:   { f: [[4.2, 1.25, .35], [3.6, .75, .3], [2.4, 1.7, .35], [1.5, 1.2, .6]], h: [1.7, 1.15, .7], garde: .7, fruits: .8 },
  hiver:     { f: [[2.4, .9, .5]], h: [1.7, 1.6, 1.8], garde: .04, fruits: 0 },
};
export const vent = { value: 0 }, ventForce = { value: 1 };

function matiere(opts) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: opts.double ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = vent; sh.uniforms.uW = ventForce;
    if (opts.double)   // les deux faces d'une feuille reçoivent la même lumière
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""));
    if (opts.vent) sh.vertexShader = "uniform float uT, uW;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
       float ph = instanceMatrix[3].x*.37 + instanceMatrix[3].z*.29;
       float amp = uW * ${opts.vent.toFixed(3)} * ${opts.souple ? "max(position.y,0.0)*1.6" : "1.0"};
       transformed.x += sin(uT*1.6+ph+position.y*2.0)*amp; transformed.z += cos(uT*1.1+ph*1.7)*amp*.6;
       #endif`);
  };
  m.customProgramCacheKey = () => JSON.stringify(opts);
  return m;
}

export class Bibliotheque {
  constructor(scene3d, ancres) {
    this.base = {}; this.ancres = ancres; this.cache = new Map();
    scene3d.updateMatrixWorld(true);
    scene3d.traverse(o => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const c = g.attributes.color, f = new Float32Array(c.count * 3);
      for (let i = 0; i < c.count; i++) f.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(f, 3)); g.computeBoundingBox(); this.base[o.name] = g; } });
    for (const n of Object.keys(this.base)) if (/touffe/.test(n)) this.#arrondir(this.base[n]);
    this.mats = {};
  }
  #arrondir(g) {
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).multiplyScalar(.9); v.y += .45; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }
  mat(nom, opts) { return this.mats[nom] ||= matiere(opts); }

  /* Une variante géométrique : même modèle, autre individu. */
  variante(nom, graine) {
    const cle = nom + ":" + graine; if (this.cache.has(cle)) return this.cache.get(cle);
    const R = RECETTES[nom], r = hasard(graine * 7919 + nom.length * 131), ent = ([a, b]) => a + (b - a) * r();
    const g = this.base[nom + (R.arbre ? "_bois" : "")].clone();
    const sy = ent(R.hauteur), sx = ent(R.largeur), sz = sx * (.85 + r() * .3);
    const H = Math.max(g.boundingBox.max.y, .5);
    const ax = (r() - .5) * 2 * (R.tordre || 0), az = (r() - .5) * 2 * (R.tordre || 0), ph = r() * 6.3, ondule = (R.tordre || 0) * .22;
    const deplacer = (v) => {
      const t = Math.max(v.y, 0) / H;
      if (R.arbre) { v.x += ax * t * t + Math.sin(t * 5 + ph) * ondule * t; v.z += az * t * t + Math.cos(t * 4 + ph) * ondule * t; }
      if (R.deforme) { const k = nom === "abri" ? .45 : 1.3, d = R.deforme;
        const dx = fbm(v.x * k, v.y * k, v.z * k, graine), dy = fbm(v.x * k, v.y * k, v.z * k, graine + 50), dz = fbm(v.x * k, v.y * k, v.z * k, graine + 99);
        v.x += dx * d * 1.6; v.y += dy * d * (R.herbe ? .5 : 1.1) * (nom === "abri" ? .6 : 1); v.z += dz * d * 1.6; }
      v.x *= sx; v.y *= sy; v.z *= sz; return v;
    };
    const p = g.attributes.position, c = g.attributes.color, v = new THREE.Vector3();
    const teinte = [1 + (r() - .5) * .3, 1 + (r() - .5) * .22, 1 + (r() - .5) * .22], clair = .85 + r() * .3;
    for (let i = 0; i < p.count; i++) { deplacer(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z);
      c.setXYZ(i, c.getX(i) * teinte[0] * clair, c.getY(i) * teinte[1] * clair, c.getZ(i) * teinte[2] * clair); }
    if (!R.herbe) g.computeVertexNormals();
    g.computeBoundingSphere();
    const out = { geo: g, touffes: [], fruits: [] };
    if (R.arbre) {
      const liste = this.ancres[nom];
      liste.forEach((a, i) => {
        if (r() < R.perte && i < liste.length - 2) return;
        const pos = deplacer(new THREE.Vector3(...a.p));
        const e = a.s * (.75 + r() * .55);
        const rot = new THREE.Euler((r() - .5) * .35, R.oriente ? a.a + (r() - .5) * .4 : r() * 6.3, (r() - .5) * .35);
        const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(e, e * (.8 + r() * .4), e));
        out.touffes.push({ m, tri: r(), choix: r() });
        if (R.fruit && r() < .55) out.fruits.push(new THREE.Matrix4().compose(pos.clone().add(new THREE.Vector3(0, -.06, 0)), new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(1, 1, 1)));
      });
    }
    this.cache.set(cle, out); return out;
  }

  /* Pose une liste d'objets {nom, x, y, z, rot, ech, graine} dans un groupe, en instances. */
  planter(liste, saison = "ete", nbVariantes = 6) {
    const S = SAISONS[saison], lots = new Map(), groupe = new THREE.Group();
    const ajoute = (cle, geo, mat, m, col, ombre) => { let l = lots.get(cle); if (!l) lots.set(cle, l = { geo, mat, ms: [], cs: [], ombre }); l.ms.push(m); l.cs.push(col); };
    for (const o of liste) {
      const R = RECETTES[o.nom], num = o.unique ?? (o.graine % nbVariantes) + 1, V = this.variante(o.nom, num), r = hasard(o.graine * 31 + 5);
      const M = new THREE.Matrix4().compose(new THREE.Vector3(o.x, o.y, o.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.rot), new THREE.Vector3(o.ech, o.ech, o.ech));
      const l = .85 + r() * .3, base = new THREE.Color(l, l, l);
      if (R.herbe) { base.setRGB(l * S.h[0], l * S.h[1], l * S.h[2]); }
      else if (saison === "hiver" && !R.arbre) base.multiplyScalar(1.15);
      ajoute(o.nom + num, V.geo, R.herbe ? this.mat("h" + o.nom, { double: true, vent: R.vent, souple: true }) : this.mat("solide", {}), M, base, !R.herbe);
      if (!R.arbre) continue;
      const ton = S.f[Math.floor(r() * S.f.length)];
      V.touffes.forEach((t, i) => {
        if (R.caduc && t.tri > S.garde) return;
        const k = Math.floor(t.choix * 3) + 1, f = this.#feuillage(R.feuille, k);
        const lf = l * (.85 + hasard(o.graine + i)() * .3);
        const col = R.caduc ? new THREE.Color(lf * ton[0], lf * ton[1], lf * ton[2]) : new THREE.Color(lf, lf, saison === "hiver" ? lf * 1.5 : lf);
        ajoute(R.feuille + k, f, this.mat("feuilles", { double: true, vent: .035 }), M.clone().multiply(t.m), col, true);
      });
      if (R.fruit && S.fruits) V.fruits.forEach((fm, i) => { if (hasard(o.graine * 3 + i)() < S.fruits) ajoute(R.fruit, this.base[R.fruit], this.mat("feuilles", { double: true, vent: .035 }), M.clone().multiply(fm), new THREE.Color(1, 1, 1), false); });
    }
    for (const l of lots.values()) {
      const im = new THREE.InstancedMesh(l.geo, l.mat, l.ms.length);
      l.ms.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, l.cs[i]); });
      im.castShadow = l.ombre; im.receiveShadow = true; im.frustumCulled = false; groupe.add(im);
    }
    return groupe;
  }
  #feuillage(nom, k) {
    const cle = "F" + nom + k; if (this.cache.has(cle)) return this.cache.get(cle);
    const g = this.base[nom].clone(), p = g.attributes.position, r = hasard(k * 977);
    const s = [.85 + r() * .35, .8 + r() * .4, .85 + r() * .35];
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * s[0], p.getY(i) * s[1], p.getZ(i) * s[2]);
    this.cache.set(cle, g); return g;
  }
}

/* ---------- la vallée ---------- */
export const PAYSAGES = {
  ruisseau: { nom: "Ruisseau", largeur: .9,  prof: 1.0,  courant: .1,  lacs: 0, humide: 0,   relief: 1,   bois: 1 },
  riviere:  { nom: "Rivière",  largeur: 3.2, prof: 1.35, courant: .12, lacs: 1, humide: 0,   relief: 1,   bois: 1 },
  fleuve:   { nom: "Fleuve",   largeur: 12,  prof: 2.6,  courant: .1,  lacs: 0, humide: 0,   relief: .8,  bois: .9 },
  lacs:     { nom: "Lacs",     largeur: 1.4, prof: 1.1,  courant: .05, lacs: 5, humide: 0,   relief: 1,   bois: 1 },
  marais:   { nom: "Marais",   largeur: 2,   prof: .9,   courant: .03, lacs: 2, humide: .5,  relief: .35, bois: .6 },
};
export function vallee(graine, densite = 1, type = "riviere") {
  const P = PAYSAGES[type];
  const r = hasard(graine), p1 = r() * 6.3, p2 = r() * 6.3, a1 = 7 + r() * 7, a2 = 2 + r() * 4;
  const TAILLE = 150, EAU = -.55, large = P.largeur;
  const riviere = x => Math.sin(x * .035 + p1) * a1 + Math.sin(x * .09 + p2) * a2;
  const lisse = (a, b, t) => { t = Math.min(Math.max((t - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const camp = { x: (r() - .5) * 20 }; camp.z = riviere(camp.x) + 14 + large;
  const lacs = [];
  for (let i = 0; i < P.lacs; i++) { const x = (r() - .5) * 100, cote = r() < .6 ? -1 : 1, R = 4 + r() * (type === "lacs" ? 8 : 4);
    const z = riviere(x) + cote * (R + 8 + r() * 14); if (Math.hypot(x - camp.x, z - camp.z) < R + 12) { i--; continue; } lacs.push({ x, z, R }); }
  const brut = (x, z) => {
    const d = Math.max(Math.abs(z - riviere(x)) - large + 3.2, 0), vrai = Math.abs(z - riviere(x));
    let h = fbm(x * .045, 0, z * .045, graine) * 2.6 * P.relief * lisse(4, 20, d) + Math.pow(lisse(14, 70, d), 1.4) * (13 + fbm(x * .02, 3, z * .02, graine) * 9) * P.relief;
    h += fbm(x * .25, 1, z * .25, graine) * .12;
    if (type === "marais") h -= lisse(.05, .45, fbm(x * .13, 8, z * .13, graine)) * .9 * (1 - lisse(18, 40, d));
    h -= (1 - lisse(large * .4, large + 2.2, vrai)) * P.prof;
    return h;
  };
  for (const q of lacs) { q.niveau = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => brut(q.x + Math.cos(i * .785) * q.R, q.z + Math.sin(i * .785) * q.R))) - .12; }
  const rayon = (q, x, z) => Math.hypot(x - q.x, z - q.z) / q.R / (1 + fbm(x * .2, 5, z * .2, graine) * .35);
  const creuse = (x, z) => { let h = brut(x, z);
    for (const q of lacs) { const t = rayon(q, x, z); if (t < 1.5) { const fond = q.niveau - 1.4 * (1 - Math.min(t, 1) ** 2) + .1; h = h * lisse(.95, 1.5, t) + Math.min(h, fond + lisse(.8, 1.5, t) * .6) * (1 - lisse(.95, 1.5, t)); if (t >= .95) h = Math.max(h, q.niveau + .06 * (1 - lisse(1.2, 1.5, t))); } }
    return h; };
  const h0 = Math.max(creuse(camp.x, camp.z), .25);
  // une cuvette sèche près du camp : le chantier de démonstration y amène l'eau
  const cuvette = { x: camp.x - 11, z: riviere(camp.x - 11) + large + 8.5, R: 3.4 };
  const hauteur = (x, z) => { const k = 1 - lisse(7, 13, Math.hypot(x - camp.x, z - camp.z)); let h = creuse(x, z) * (1 - k) + h0 * k;
    const zr = riviere(cuvette.x), t = Math.hypot(x - cuvette.x, z - cuvette.z) / cuvette.R;
    const bande = (1 - lisse(2.2, 6, Math.abs(x - cuvette.x))) * (z > zr + large + 1.5 && z < cuvette.z + 5 ? 1 : 0);
    h = h * (1 - bande * .85) + .12 * bande * .85;
    if (t < 1.4) h = Math.min(h, EAU - .5 + lisse(.45, 1.4, t) * .9);
    return h; };
  const niveau = (x, z) => { let n = Math.abs(z - riviere(x)) < large + 5 || type === "marais" && Math.hypot(x - cuvette.x, z - cuvette.z) > 6 ? EAU : -99;
    for (const q of lacs) if (rayon(q, x, z) < 1.05) n = Math.max(n, q.niveau); return n; };
  const pente = (x, z) => Math.hypot(hauteur(x + .6, z) - hauteur(x - .6, z), hauteur(x, z + .6) - hauteur(x, z - .6)) / 1.2;

  const liste = [], pris = [];
  const reserve = (x, z) => Math.hypot(x - cuvette.x, z - cuvette.z) < 6 || Math.abs(x - cuvette.x) < 4 && z < cuvette.z && z > riviere(cuvette.x);
  const libre = (x, z, e) => pris.every(q => (q.x - x) ** 2 + (q.z - z) ** 2 > (q.e + e) ** 2);
  const semer = (nom, n, test, esp, ech = [.8, 1.2], enfonce = 0) => {
    let fait = 0;
    for (let i = 0; i < n * 30 && fait < n; i++) {
      const x = (r() - .5) * (TAILLE - 8), z = (r() - .5) * (TAILLE - 8), d = Math.max(Math.abs(z - riviere(x)) - large + 3.2, 0), dc = Math.hypot(x - camp.x, z - camp.z);
      const y = hauteur(x, z);
      if (!test(x, z, d, y, dc) || (esp && (!libre(x, z, esp) || reserve(x, z)))) continue;
      if (nom !== "roseau" && nom !== "silex" && nom !== "rocher_dalle" && y < niveau(x, z) + .05) continue;
      if (esp) pris.push({ x, z, e: esp });
      liste.push({ nom, x, y: y - enfonce, z, rot: r() * 6.3, ech: ech[0] + r() * (ech[1] - ech[0]), graine: Math.floor(r() * 1e6) }); fait++;
    }
  };
  const bois = (x, z) => fbm(x * .035, 9, z * .035, graine);
  pris.push({ x: camp.x, z: camp.z, e: 8 });
  semer("chene", Math.round(46 * densite * P.bois), (x, z, d, y) => d > 8 && y < 9 && bois(x, z) > -.05, 2.1);
  semer("bouleau", Math.round(42 * densite * P.bois), (x, z, d) => d > 6 && d < 40 && bois(x + 40, z) > .02, 1.3);
  semer("pin", Math.round(60 * densite * P.bois), (x, z, d, y) => y > 3.5, 1.6);
  semer("noisetier", Math.round(30 * densite * P.bois), (x, z, d, y, dc) => d > 6 && d < 32 && dc > 11, 1.5);
  semer("buisson", Math.round(55 * densite * P.bois), (x, z, d, y, dc) => d > 5.5 && d < 38 && dc > 9, .8);
  semer("rocher_rond", Math.round(28 * densite), (x, z, d) => d > 3 && (pente(x, z) > .25 || d < 9), 1, [.4, 1.4], .15);
  semer("rocher_dalle", Math.round(18 * densite), (x, z, d) => d > 2.5 && d < 25, 1.2, [.4, 1.2], .1);
  semer("rocher_bloc", Math.round(20 * densite), (x, z) => pente(x, z) > .22, 1, [.5, 1.9], .25);
  semer("silex", 12, (x, z, d) => d > 4.4 && d < 6.5, .5, [.8, 1.3]);
  semer("tronc_couche", 8, (x, z, d, y) => d > 7 && y < 7, 1.5, [.7, 1.1], .06);
  semer("arbre_mort", 7, (x, z, d) => d > 7, 1);
  semer("roseau", Math.round((type === "marais" ? 650 : 190) * densite), (x, z, d, y) => y < Math.max(niveau(x, z), EAU) + .35 && y > Math.max(niveau(x, z), EAU) - .35, 0, [.6, 1.05]);
  semer("fougere", Math.round(260 * densite), (x, z, d) => d > 7 && bois(x, z) > .1, 0, [.6, 1.2]);
  semer("herbe", Math.round(4200 * densite), (x, z, d, y, dc) => y > Math.max(niveau(x, z), EAU) + .2 && !reserve(x, z) && pente(x, z) < .6 && dc > 4.5 + r() * 5 && Math.hypot(x - camp.x, z - camp.z) < 55, 0, [.6, 1.25]);
  const face = Math.PI;       // l'abri regarde la rivière
  liste.push({ nom: "abri", x: camp.x, y: h0 - .25, z: camp.z + 1, rot: face, ech: 1, graine: graine % 97, unique: 100 + (graine % 50) });
  return { graine, TAILLE, EAU, riviere, hauteur, pente, niveau, liste, lacs, cuvette, type, largeur: large, courant: P.courant, humide: P.humide, camp: { x: camp.x, z: camp.z + 1, y: h0 } };
}

