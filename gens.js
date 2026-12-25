/* Ce qu'on voit des habitants et de leurs camps. Un modèle 3D n'est créé que la première fois qu'on regarde
   quelqu'un d'assez près ; hors champ il n'est ni dessiné ni animé, mais sa vie continue dans peuple.js. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { naitre, incarner, taille, murir, tailleEre, peinture } from "./individus.js";
import { hasard } from "./bruit.js";
import { geoPeau } from "./vie.js";
import { fondre } from "./fondre.js";

const Y = new THREE.Vector3(0, 1, 0);
export function surnom(g) {
  const f = g.forme, F = g.genre !== "homme", t = [
    [f.Nez, "au grand nez", "au petit nez"], [f.Arcade, "aux gros sourcils", null], [f.Pommettes, "aux pommettes hautes", null], [f.Menton, "au menton fort", "au menton fuyant"], [f.Corpulence, g.genre === "femme" ? "la ronde" : "le rond", F && g.genre === "femme" ? "la maigre" : "le maigre"],
    [f.Muscle - .2, g.genre === "femme" ? "la forte" : "le fort", null], [g.grandeur * 14, g.genre === "femme" ? "la grande" : "le grand", g.genre === "femme" ? "la petite" : "le petit"], [f.Cheveux, "aux longs cheveux", "aux cheveux courts"], [f.Barbe, "à la grande barbe", null], [f.VisageLong, "au long visage", "au visage rond"]];
  const tri = t.map(([v, p, m]) => [Math.abs(v), v > 0 ? p : m]).filter(x => x[1]).sort((a, b) => b[0] - a[0]);
  return tri.map(x => x[1]);
}

const BASES = { homme: "L'homme", femme: "La femme", enfant: "L'enfant" };
function nommer(g, i, pris) {
  const dire = m => /^(le|la) /.test(m) ? `${BASES[g.genre]} ${m.replace(/^(le|la) /, "")}` : `${BASES[g.genre]} ${m}`;
  const mots = surnom(g); for (const m of mots) if (!pris.has(dire(m))) return dire(m);
  return `${dire(mots[0] ?? "sans surnom")} (${i + 1})`;
}

export function faireTraits(graine) {
  const r = hasard(graine * 13 + 5), genes = [], pris = new Set();
  const f = (i, genre, parents) => { const g = naitre(r, genre, parents?.map(k => genes[k])); genes[i] = g;
    const mot = surnom(g).find(m => !pris.has(genre + m)) ?? String(i + 1); pris.add(genre + mot);
    const base = genre === "homme" ? "L'homme" : genre === "femme" ? "La femme" : "L'enfant";
    return { genes: g, nom: /^(le|la) /.test(mot) ? `${base} ${mot.replace(/^(le|la) /, "")}` : `${base} ${mot}` }; };
  // ceux qui naissent ensuite : le tirage dépend de leur numéro, pas de ce qui est encore en mémoire
  f.nouveau = (i, parents, gens) => { const g = naitre(hasard(graine * 13 + 5 + i * 977), "enfant", parents); return { genes: g, nom: nommer(g, i, new Set(gens.filter(p => !p.mort).map(p => p.nom))) }; };
  f.etranger = (i, sexe, gens) => { const g = murir(naitre(hasard(graine * 13 + 5 + i * 977), "enfant"), sexe); return { genes: g, nom: nommer(g, i, new Set(gens.filter(p => !p.mort).map(p => p.nom))) }; };
  f.adulte = (p, gens) => { const g = murir(p.genes, p.sexe); return { genes: g, nom: nommer(g, p.id, new Set(gens.filter(q => q !== p && !q.mort).map(q => q.nom))) }; };
  return f;
}
/* la taille d'un enfant selon son âge, rapportée au modèle (environ six ans) ; un jeune adulte finit de grandir */
const CROIT = [[1.5, .74], [3, .86], [6, 1], [9, 1.17], [14, 1.4]];
export function croissance(sexe, age) {
  if (sexe !== "enfant") return age < 18 ? .91 + Math.max(0, age - 14) / 4 * .09 : 1;
  let i = 1; while (i < CROIT.length - 1 && CROIT[i][0] < age) i++; const [a, A] = CROIT[i - 1], [b, B] = CROIT[i];
  return A + (B - A) * Math.max(0, Math.min(1, (age - a) / (b - a)));
}

const DIRE = e => { const d = document.createElement("div"); d.className = e; document.getElementById("etiquettes").append(d); return d; };

/* une flamme : des langues de feu qui montent, tordues par du bruit et couchées par le vent */
function flamme() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, f: { value: 0 } },
    vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 u; uniform float t, f; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3. - 2. * g); return mix(mix(h(i), h(i + vec2(1., 0.)), g.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1.)), g.x), g.y); }
      float b(vec2 p) { return n(p) * .55 + n(p * 2.1) * .3 + n(p * 4.3) * .15; }
      void main() { float y = u.y, x = (u.x - .5) * 2.; x -= f * y * y * .55; x += (b(vec2(x * 1.6 + 3., y * 2.2 - t * 1.9)) - .5) * (.25 + y * 1.25);
        float L = .60 * (1. - y * .72) * smoothstep(-.06, .12, y) * (.62 + .55 * b(vec2(x * 3. + 9., t * 1.3))), c = 1. - smoothstep(0., L, abs(x)); float langue = b(vec2(x * 4.2, y * 3.2 - t * 2.7)); float a = c * smoothstep(y * .92, y * .92 + .34, langue + .30 * c);
        a *= 1. - smoothstep(.72, 1., y); vec3 k = mix(vec3(.95, .16, .02), vec3(1., .52, .08), smoothstep(.15, .6, a)); k = mix(k, vec3(1., .86, .42), smoothstep(.55, 1., a * (1.15 - y * .7))); gl_FragColor = vec4(k * a * 1.55, a);
        #include <colorspace_fragment>
      }` });
}
export class Figures {
  constructor(scene, carte, peuple, modeles, nouveaune) {
    this.nn = nouveaune;
    this.scene = scene; this.carte = carte; this.P = peuple; this.M = modeles; this.corps = new Map(); this.camps = new Map(); this.dessines = 0; this.t = 0;
    const c = document.createElement("canvas"); c.width = c.height = 64; let x = c.getContext("2d"); x.fillStyle = "#1c120b"; x.strokeStyle = "#f4dcb4"; x.lineWidth = 5;
    x.beginPath(); x.arc(32, 15, 9, 0, 7); x.stroke(); x.fill(); x.beginPath(); x.roundRect(22, 26, 20, 34, 9); x.stroke(); x.fill();
    this.pion = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false });
    const d = document.createElement("canvas"); d.width = d.height = 64; x = d.getContext("2d"); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.rond = new THREE.CanvasTexture(d);
    this.feux = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff8a3a, 0, 26, 1.6); scene.add(l); return l; });
    this.noms = new Map(); this.titres = new Map(); this.frustum = new THREE.Frustum(); this.mx = new THREE.Matrix4(); this.sph = new THREE.Sphere();
  }
  #vu(x, y, z, R) { this.sph.center.set(x, y, z); this.sph.radius = R; return this.frustum.intersectsSphere(this.sph); }
  /* vu de loin, un corps six fois plus léger prend le relais : même squelette, mêmes couleurs */
  #alleger(f, i) {
    const M = this.loin?.[i]; if (!M) return; const pres = {}; f.o.traverse(m => { if (m.isSkinnedMesh && ["Peau_PBR", "Poils", "Oeil"].includes(m.material.name)) pres[m.material.name] = m; }); if (!pres.Peau_PBR) return;
    f.pres = Object.values(pres); f.leger = []; const L = []; M.scene.traverse(l => { if (l.isSkinnedMesh) L.push(l); });
    for (const l of L) { const n = pres[l.material.name]; if (!n) continue; let mat = n.material; if (l.material.name === "Peau_PBR") { mat = new THREE.MeshStandardMaterial({ map: n.material.map, roughness: .62 }); mat.color = n.material.color; }
      const os = l.skeleton.bones.map(b => f.o.getObjectByName(b.name)); if (os.some(b => !b)) { f.leger = []; f.pres = null; return; }
      const m = new THREE.SkinnedMesh(l.geometry, mat); m.bind(new THREE.Skeleton(os, l.skeleton.boneInverses), l.bindMatrix); m.castShadow = l.material.name !== "Oeil"; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; n.parent.add(m); f.leger.push(m); }
  }
  #creer(p) {
    const i = p.sexe === "homme" ? 0 : p.sexe === "femme" ? 1 : 2, o = clone(this.M[i].scene);
    o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; if (m.name === "Cape") m.visible = false; } });
    const mix = new THREE.AnimationMixer(o), act = {}; this.M[i].animations.forEach(a => act[a.name] = mix.clipAction(a));
    const f = { o, mix, act, courant: null, sexe: p.sexe, os: o.getObjectByName("chest"), ventres: [] }; incarner(f, p.genes); this.#alleger(f, i);
    o.traverse(m => { const i = m.morphTargetDictionary?.Grossesse; if (i !== undefined) f.ventres.push([m.morphTargetInfluences, i]); }); f.poils = []; o.traverse(m => { const u = m.isMesh && m.material.userData?.u; if (u) f.poils.push(u); }); o.position.set(p.x, this.carte.hauteur(p.x, p.z), p.z); o.rotation.y = p.cap; this.scene.add(o); return f;
  }
  /* le nouveau-né dans son écharpe (modelé dans Blender sur la femme au repos), accroché au torse de sa mère */
  #bebe(p, mere) {
    const base = this.M[1].scene; if (!this.repos) { base.updateMatrixWorld(true); this.repos = base.getObjectByName("chest").matrixWorld.clone().invert(); }
    const g = new THREE.Group(), o = this.nn.scene.clone(true), centre = new THREE.Vector3(-.015, 1.12, .215), petit = new THREE.Group(); petit.position.copy(centre);
    for (const m of [...o.children]) { m.traverse(x => { if (!x.isMesh) return; x.castShadow = x.receiveShadow = true; x.frustumCulled = false; if (x.material.name === "BebePeau") { x.material = x.material.clone(); x.material.color.setScalar(.92 + p.genes.teinte); } });
      if (!/echarpe/i.test(m.name)) { m.position.sub(centre); petit.add(m); } }
    g.add(o, petit); this.repos.decompose(g.position, g.quaternion, g.scale); mere.os.add(g); g.userData.petit = petit; return g;
  }
  #oublier(id) { const f = this.corps.get(id); f.paquet?.removeFromParent(); if (f.o) this.scene.remove(f.o); if (f.pion) this.scene.remove(f.pion); this.corps.delete(id); }
  #jouer(f, n) { if (!f.act[n]) n = "Attente"; if (f.courant === n) return f.act[n]; const a = f.act[n]; a.reset().play(); if (f.courant) a.crossFadeFrom(f.act[f.courant], .35, false); else a.time = Math.random() * a.getClip().duration; f.courant = n; return a; }
  /* le visage vit : on cligne, on dort les yeux fermés, on parle, on mâche, on tourne la tête vers celui qui parle */
  #visage(f, p, d, dt) {
    if (f.pres) { const s = this.seuil ?? 24, l = d > (f.auLoin ? s - 3 : s); if (l !== f.auLoin) { f.auLoin = l; for (const m of f.pres) m.visible = !l; for (const m of f.leger) m.visible = l; } }
    if (!f.visage) { f.visage = []; f.o.traverse(m => { const D = m.morphTargetDictionary; if (D?.Paupieres !== undefined) f.visage.push([m.morphTargetInfluences, D.Paupieres, D.Parole]); }); f.tete = f.o.getObjectByName("head"); f.clin = Math.random() * 4; f.regard = 0; f.levre = 0; }
    if (d > 45) return;
    const dort = p.anim === "Dormir"; f.clin -= dt; if (f.clin < -.17) f.clin = Math.random() < .15 ? .12 : 1.6 + Math.random() * 4.5;
    const oeil = dort ? 1 : f.clin < 0 ? Math.sin(Math.min(1, -f.clin / .17) * Math.PI) : 0, paup = Math.max(oeil, p.sexe === "homme" ? .1 : .2);
    const pl = p.camp && this.parole?.get(p.camp.id), parle = pl?.id === p.id && !dort;
    const but = parle ? Math.max(0, Math.sin(this.t * 13.7 + p.id)) * (.45 + .55 * Math.abs(Math.sin(this.t * 3.3))) : p.anim === "Manger" ? .3 + .3 * Math.sin(this.t * 8.5 + p.id) : 0; f.levre += (but - f.levre) * Math.min(1, dt * 22);
    for (const [t, a, b] of f.visage) { t[a] = paup; t[b] = f.levre; }
    let vers = 0; if (pl && !dort && !parle && /^(Attente|Choyer|Manger|Bercer)$/.test(p.anim)) { const q = this.P.gens[pl.id], L = q && Math.hypot(q.x - p.x, q.z - p.z); if (q && L > .4 && L < 9) { const a = Math.atan2(q.x - p.x, q.z - p.z) - f.o.rotation.y; vers = Math.max(-.95, Math.min(.95, Math.atan2(Math.sin(a), Math.cos(a)))); } }
    f.regard += (vers - f.regard) * Math.min(1, dt * 3.2); if (f.tete && Math.abs(f.regard) > .01) f.tete.rotateY(f.regard);
  }
  /* dans chaque camp, quelqu'un a la parole ; elle passe de l'un à l'autre, avec des silences */
  #conversations(dt) {
    this.parole ??= new Map();
    for (const c of this.P.camps) { if (!c.gens.length) { this.parole.delete(c.id); continue; } let v = this.parole.get(c.id); if (!v) this.parole.set(c.id, v = { id: -1, t: Math.random() * 4 }); v.t -= dt; if (v.t > 0) continue;
      const L = c.gens.filter(q => !q.mort && !q.abri && !this.P.porteur(q) && this.P.age(q) > 3 && /^(Attente|Choyer|Bercer)$/.test(q.anim)), silence = v.id !== -1 && Math.random() < .4;
      v.id = L.length > 1 && !silence ? L[Math.floor(Math.random() * L.length)].id : -1; v.t = v.id === -1 ? 1 + Math.random() * 5 : 1.4 + Math.random() * 4; }
  }
  #hutte(a, graine) {
    const g = new THREE.Group(), r = hasard(graine), bois = this.bois ??= new THREE.MeshLambertMaterial({ color: 0x6b4a2c }), feuille = this.chaume ??= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    const geo = this.perche ??= new THREE.CylinderGeometry(.018, .034, 1, 5).translate(0, .5, 0), perches = [];
    const ouverture = Math.atan2(0, 1);
    for (let i = 0; i < 22; i++) { const t = .55 + i / 22 * (6.283 - 1.1), m = new THREE.Mesh(geo, bois), pied = new THREE.Vector3(Math.sin(t) * (1.35 + r() * .15), 0, Math.cos(t) * (1.35 + r() * .15)), haut = new THREE.Vector3((r() - .5) * .25, 1.75 + r() * .15, (r() - .5) * .25), d = haut.clone().sub(pied);
      m.position.copy(pied); m.scale.set(1, d.length() * 1.12, 1); m.quaternion.setFromUnitVectors(Y, d.normalize()); m.castShadow = true; perches.push(m); }
    perches.sort(() => r() - .5); perches.forEach(m => g.add(m));
    // le toit : des brassées de roseaux et de branchages posées en rangs qui se recouvrent, du bas vers le haut
    const pos = [], col = [], idx = [], RG = 6, SG = 46, a0 = .5, a1 = 6.283 - .5;
    for (let k = 0; k < RG; k++) { const h0 = k / RG, base = pos.length / 3; for (let i = 0; i <= SG; i++) { const an = a0 + (a1 - a0) * i / SG, brin = r();
        for (const [t, ec] of [[Math.min(1, h0 + 1.55 / RG), 0], [h0 + .4 / RG, .02], [h0 - (k ? .12 : .02) / RG * (1 + brin * 2.2), .055 + brin * .05]]) { const R = Math.max(.02, 1.36 * (1 - t) + ec + (r() - .5) * .03), T = t * 1.6; pos.push(Math.sin(an) * R, T - .775, Math.cos(an) * R);
          const u = (.62 + brin * .5) * (ec > .05 ? 1.25 : ec ? 1 : .55), v = r() < .16 ? .72 : 1; col.push(.36 * u, .285 * u * (.95 + .1 * v), .135 * u * v); } }
      for (let i = 0; i < SG; i++) for (let q = 0; q < 2; q++) { const A = base + i * 3 + q, B = A + 3; idx.push(A, A + 1, B + 1, A, B + 1, B); } }
    const toit = new THREE.BufferGeometry(); toit.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); toit.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); toit.setIndex(idx); toit.computeVertexNormals();
    const t = new THREE.Mesh(toit, feuille.clone()); t.position.y = .775; t.castShadow = true; g.add(t);
    const caillou = this.caillou ??= new THREE.IcosahedronGeometry(.16, 0), gris = this.pierres ??= [0x7d786d, 0x8b8579, 0x6a665e].map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
    for (let i = 0; i < 20; i++) { const t = .75 + i / 20 * (6.283 - 1.5), m = new THREE.Mesh(caillou, gris[i % 3]), R = 1.42 + r() * .12; m.position.set(Math.sin(t) * R, .06, Math.cos(t) * R); m.scale.set(.8 + r() * .7, .55 + r() * .5, .8 + r() * .6); m.rotation.set(r() * 3, r() * 3, 0); m.castShadow = true; g.add(m); }   // le cercle de pierres qui cale les perches
    const dedans = this.#interieur(r); g.add(dedans); g.scale.setScalar(1.8);
    g.position.set(a.x, this.carte.hauteur(a.x, a.z) - .05, a.z); g.userData = { perches, toit: t, dedans }; return g;
  }
  /* ce qu'il y a dans la hutte : quatre couchages au fond, un petit foyer, des réserves, des outils, des peaux. Visible quand on s'approche. */
  #interieur(r) {
    const M = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o }), G = new THREE.Group(), boite = (w, h, d, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = m.castShadow = true; return m; };
    const herbe = M(0x9a9150), peaux = [M(0x6e4a32), M(0x8a6a4a), M(0x4a382c), M(0x9b7a55)], bois = this.bois, pierre = M(0x6f6a62);
    for (let k = 0; k < 4; k++) { const ph = Math.PI + (k - 1.5) * .75, lit = new THREE.Group(); lit.position.set(Math.sin(ph) * .66, 0, Math.cos(ph) * .66); lit.rotation.y = ph;
      lit.add(boite(.54, .07, 1.04, herbe, 0, .035, 0), boite(.46, .05, .92, peaux[(k + Math.floor(r() * 4)) % 4], 0, .09, -.02));
      const oreiller = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .4, 8).rotateZ(Math.PI / 2), peaux[(k + 2) % 4]); oreiller.position.set(0, .15, .4); lit.add(oreiller); G.add(lit); }
    const foyer = new THREE.Group(); foyer.position.set(0, 0, .12);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.07, 0), pierre), a = i / 8 * 6.283; m.position.set(Math.cos(a) * .19, .04, Math.sin(a) * .19); m.rotation.set(i, i * 2, 0); foyer.add(m); }
    const braise = new THREE.Mesh(new THREE.CircleGeometry(.15, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc23c10 })); braise.position.y = .035; foyer.add(braise); G.add(foyer);
    // à gauche de l'entrée : le panier de baies, un pot, une outre
    const panier = new THREE.Mesh(new THREE.CylinderGeometry(.19, .14, .2, 10, 1, true), M(0x8b6b3e, { side: THREE.DoubleSide })); panier.position.set(-.82, .1, .62); G.add(panier);
    for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(this.gf ??= new THREE.IcosahedronGeometry(.07, 0), this.fruit ??= new THREE.MeshLambertMaterial({ color: 0x8c3b2a })); const a = r() * 6.3, d = Math.sqrt(r()) * .14; b.position.set(-.82 + Math.cos(a) * d, .16 + r() * .05, .62 + Math.sin(a) * d); G.add(b); }
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(.1, .13, .24, 10), M(0x9c6b4a)); pot.position.set(-.55, .12, .9); G.add(pot);
    const outre = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6).scale(1, 1.35, .8), peaux[3]); outre.position.set(-1.0, .16, .25); outre.rotation.z = .5; G.add(outre);
    // à droite : une dalle avec des silex, des sagaies adossées, un petit tas de bois
    G.add(boite(.4, .05, .3, pierre, .85, .025, .7, .4));
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.06, 7, 5).scale(.6, .25, 1.2), M(0x9a9586)); s.position.set(.78 + i * .07, .08, .68 + (i % 2) * .08); s.rotation.y = i * 1.3; G.add(s); }
    for (let i = 0; i < 2; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.018, .025, 1.6, 5), bois), p = new THREE.Mesh(new THREE.ConeGeometry(.035, .16, 5), M(0x8e8a80)); l.position.set(1.12 + i * .08, .78, .05 + i * .1); l.rotation.z = -.18; p.position.set(1.12 + i * .08 + .15, 1.62, .05 + i * .1); p.rotation.z = -.18; G.add(l, p); }
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .6, 6).rotateZ(Math.PI / 2), bois); b.position.set(-1.0, .05 + Math.floor(i / 3) * .09, -.05 + (i % 3) * .1); G.add(b); }
    // des peaux qui sèchent, accrochées aux perches du fond
    for (let i = 0; i < 3; i++) { const a = Math.PI + (i - 1) * .95, p = new THREE.Mesh(this.geoP ??= geoPeau(.5, .78), this.matP ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); p.position.set(Math.sin(a) * 1.0, 1.0, Math.cos(a) * 1.0); p.rotation.y = a + Math.PI; p.rotation.x = -.12; G.add(p); }
    G.visible = false; return G;
  }
  #camp(c) {
    const g = new THREE.Group(), r = hasard(c.id * 91), roc = this.roc ??= new THREE.MeshStandardMaterial({ color: 0x6f6a62, roughness: .95, flatShading: true });
    const foyer = new THREE.Group(); const pierre = this.gp ??= new THREE.IcosahedronGeometry(.14, 0).scale(1, .7, 1);
    for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(pierre, roc); const a = i / 11 * 6.283; m.position.set(Math.cos(a) * .55, .05, Math.sin(a) * .55); m.rotation.set(r() * 3, r() * 3, 0); m.scale.setScalar(.8 + r() * .5); foyer.add(m); }
    const buche = this.gb ??= new THREE.CylinderGeometry(.055, .07, .8, 6), brun = this.brun ??= new THREE.MeshLambertMaterial({ color: 0x3d2a1a });
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(buche, brun); m.rotation.set(0, i * .8, 1.35); m.position.y = .12; foyer.add(m); }
    const flammes = new THREE.Group(); flammes.add(new THREE.Mesh(this.geoFeu ??= new THREE.PlaneGeometry(1.25, 1.55, 1, 1).translate(0, .70, 0), flamme(c.id)));
    flammes.position.y = .08; foyer.add(flammes);
    const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.rond, color: 0xff7a22, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); lueur.position.y = .45; foyer.add(lueur);
    const fumee = Array.from({ length: 16 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.rond, color: 0xd9d4cc, transparent: true, depthWrite: false })); foyer.add(s); return s; });
    g.add(foyer);
    const baies = this.gf ??= new THREE.IcosahedronGeometry(.07, 0), vivres = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(baies, this.fruit ??= new THREE.MeshLambertMaterial({ color: 0x8c3b2a })); const a = r() * 6.3, d = Math.sqrt(r()) * .38; m.position.set(1.25 + Math.cos(a) * d, .05 + (1 - d / .4) * r() * .2, .7 + Math.sin(a) * d); g.add(m); vivres.push(m); }
    const tas = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(buche, brun); m.rotation.set(0, (r() - .5) * .5, Math.PI / 2); m.position.set(-1.35 + (r() - .5) * .15, .07 + Math.floor(i / 4) * .11, -.5 + (i % 4) * .13); g.add(m); tas.push(m); }
    this.scene.add(g); return { g, foyer, flammes, lueur, fumee, vivres, tas, huttes: [] };
  }
  /* on efface tout ce qui est dessiné (retour d'un aperçu en avance) : cela se recrée à la première image */
  raz() {
    for (const [id] of this.corps) this.#oublier(id);
    for (const m of [this.noms, this.titres]) { for (const e of m.values()) e.remove(); m.clear(); }
    for (const v of this.camps.values()) this.scene.remove(v.g); this.camps.clear();
  }
  titre(map, cle, classe) { let e = map.get(cle); if (!e) { e = DIRE(classe); map.set(cle, e); } return e; }
  #poser(e, cam, x, y, z, texte) { const v = this.v ??= new THREE.Vector3(); v.set(x, y, z).project(cam); const ok = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && texte; e.hidden = !ok; if (!ok) return; if (e.textContent !== texte) e.textContent = texte; e.style.transform = `translate(-50%,-100%) translate(${(v.x + 1) * innerWidth / 2}px,${(1 - v.y) * innerHeight / 2}px)`; }
  voir(cam, dt, vitesse, nuit, choisi) {
    this.t += dt; this.frustum.setFromProjectionMatrix(this.mx.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const P = this.P, carte = this.carte; this.dessines = 0;
    const al = Math.min(1, P.reste / .5); this.#conversations(dt);
    for (const [id] of this.corps) if (!P.gens[id] || P.gens[id].mort) this.#oublier(id);
    for (const [id, e] of this.noms) if (!P.gens[id] || P.gens[id].mort) { e.remove(); this.noms.delete(id); }
    for (const p of P.gens) {
      if (p.mort) continue;
      const px = p.ax == null ? p.x : p.ax + (p.x - p.ax) * al, pz = p.az == null ? p.z : p.az + (p.z - p.az) * al;    // entre deux pas du monde
      let f = this.corps.get(p.id);
      if (f?.o && f.sexe !== p.sexe) { this.scene.remove(f.o); f.o = null; f.courant = null; }
      const mere = P.porteur(p), age = P.age(p), gr = croissance(p.sexe, age);
      if (mere) {                                              // porté : pas de corps à lui, un paquet contre sa mère
        const m = this.corps.get(mere.id), vu = !!m?.o?.visible && !mere.abri;
        if (f?.o) f.o.visible = false;
        if (f?.paquet && f.chez !== m?.o) { f.paquet.removeFromParent(); f.paquet = null; }
        if (vu && !f?.paquet) { f ??= {}; f.paquet = this.#bebe(p, m); f.chez = m.o; this.corps.set(p.id, f); }
        if (f?.paquet) { f.paquet.visible = vu; f.paquet.userData.petit.scale.setScalar(1 + Math.min(age, 1.5) * .2); }
        if (f?.pion) f.pion.visible = false; const e = this.noms.get(p.id); if (e) e.hidden = true; continue;
      }
      if (f?.paquet) { f.paquet.removeFromParent(); f.paquet = null; }
      const h = carte.sol(px, pz), d = Math.hypot(px - cam.position.x, h - cam.position.y, pz - cam.position.z), champ = this.#vu(px, h + .8, pz, 1.6);
      const dedans = p.abri && Math.hypot(px - cam.position.x, cam.position.y - h - 1, pz - cam.position.z) < 12, pres = champ && d < 120 && (!p.abri || dedans), loin = champ && d >= 120 && d < 900;
      if (pres && !f?.o) { f = { ...f, ...this.#creer(p) }; this.corps.set(p.id, f); }
      if (loin && !f?.pion) { f ??= {}; f.pion = new THREE.Sprite(this.pion); this.scene.add(f.pion); this.corps.set(p.id, f); }
      if (f?.o) { f.o.visible = pres; if (pres) { this.dessines++;
          const q = f.o.position, saut = Math.hypot(q.x - px, q.z - pz) > 3, k = saut ? 1 : Math.min(dt * 12, 1); q.x += (px - q.x) * k; q.z += (pz - q.z) * k; q.y = Math.max(carte.sol(q.x, q.z), -.5);
          const a = Math.atan2(Math.sin(p.cap - f.o.rotation.y), Math.cos(p.cap - f.o.rotation.y)); f.o.rotation.y += a * Math.min(dt * 8, 1);
          const act = this.#jouer(f, !p.bebe ? p.anim : /^(Attente|Choyer)$/.test(p.anim) ? "Bercer" : p.anim === "Porter" ? "Marche" : p.anim); act.timeScale = Math.min(vitesse, 3); f.mix.update(dt); this.#visage(f, p, d, dt);
          f.o.scale.setScalar((1 + p.genes.grandeur + tailleEre()) * gr); const v = P.ventre(p); for (const [t, i] of f.ventres) t[i] = v * 1.2;
          if (age > 36) { const gris = Math.max(p.genes.gris, Math.min(.85, (age - 36) / 11)); for (const u of f.poils) u.uGris.value = gris; } } }
      if (f?.o && P.dur) { const t = p.camp?.tribu ?? p.camp?.id ?? 0; const cle = t * 100 + Math.min(20, Math.floor(age)); if (f.ornT !== cle) { f.ornT = cle; peinture(f.o, t, age < 9 ? 0 : age < 15 ? .45 : .8 + ((p.id * 7) % 5) * .05, p.sexe === "homme" ? 1 : p.sexe === "femme" ? .945 : .86); }
        const mouille = Math.min(1, P.m.pluie * 1.6); if (Math.abs((f.mouille ?? 0) - mouille) > .04) { f.mouille = mouille; f.o.traverse(m => { if (m.isMesh && m.material.userData?.peinture) m.material.roughness = .55 - .27 * mouille; }); } }
      if (f?.o && P.dur) { const cp = f.cape ??= f.o.getObjectByName("Cape"); if (cp) { const c = p.camp, tp = P.m.temp, peau = (c?.peaux ?? 0) >= .8; cp.visible = !p.abri && peau && (tp < .42 || (c.voyage && tp < .55) || P.m.pluie > .5 || P.heure < 8.5 || P.heure > 19.5); } }
      if (f?.pion) { f.pion.visible = loin; if (loin) { const s = Math.max(1.7, d * .022); f.pion.scale.set(s, s, 1); f.pion.position.set(px, h + s * .5, pz); } }
      const e = this.titre(this.noms, p.id, "nom");
      const ou = p.abri ? "à l'abri" : p.grosse && P.jours(p) > 80 ? `${p.quoi} · ${P.moisDe(p)}e mois` : p.quoi;
      this.#poser(e, cam, px, h + (p.abri ? 2.2 : taille(p.genes) * gr + .22), pz, (pres || (p.abri && champ && d < 60)) && (d < 17 || choisi === p) ? (choisi === p || d < 9 ? `${p.nom} · ${ou}` : ou) : "");
    }
    const allumes = [];
    for (const c of P.camps) {
      let v = this.camps.get(c.id); const actif = c.gens.length || c.abris.length; if (!actif && !v) continue;
      const h = carte.hauteur(c.x, c.z), d = Math.hypot(c.x - cam.position.x, h - cam.position.y, c.z - cam.position.z), champ = this.#vu(c.x, h + 8, c.z, 16);
      if (!v) { if (c.voyage || !champ || d > 900) { this.#poser(this.titre(this.titres, c.id, "camp"), cam, c.x, h + 3, c.z, champ && c.voyage ? `En route · ${c.gens.length}` : ""); continue; } v = this.#camp(c); this.camps.set(c.id, v); }
      const route = !!c.voyage; v.g.visible = champ && d < 900 && !route;
      const t = this.titre(this.titres, c.id, "camp");
      this.#poser(t, cam, c.x, h + (route ? 2.8 : 3.4), c.z, champ && d > (route ? 18 : 22) && c.gens.length ? (route ? `En route · ${c.gens.length}` : `Camp ${c.id} · ${c.gens.length}`) : "");
      if (c.feu && c.gens.length && !route) allumes.push({ c, d, h });
      if (!v.g.visible) continue;
      v.g.position.set(0, 0, 0); v.foyer.position.set(c.x, h, c.z);
      v.vivres.forEach((m, i) => { m.visible = i < c.reserve; m.position.y ??= 0; }); v.tas.forEach((m, i) => m.visible = i < c.bois);
      if (!v.pose) { v.pose = true; for (const m of [...v.vivres, ...v.tas]) { m.position.x += c.x; m.position.z += c.z; m.position.y += h; } }
      v.huttes.forEach((H, i) => H.visible = i < c.abris.length && !c.abris[i]?.grotte != null && c.abris[i]?.grotte == null);
      c.abris.forEach((a, i) => { if (a.grotte != null) return; let H = v.huttes[i]; if (!H) { H = v.huttes[i] = this.#hutte(a, c.id * 17 + i); H.rotation.y = Math.atan2(c.x - a.x, c.z - a.z); v.g.add(H); }
        const n = H.userData.perches.length; const U = H.userData; if (a.f >= 1 && !U.fondu) { U.perches.forEach(m => m.visible = true); const reste = H.children.filter(m => m !== U.toit && m !== U.dedans), F = fondre(reste, H); if (F) { U.fondu = F; U.reste = reste; H.add(F); const D = fondre(U.dedans.children.slice(), U.dedans); if (D) { for (const m of U.dedans.children.slice()) U.dedans.remove(m); U.dedans.add(D); } } }
        if (U.fondu) { const fini = a.f >= 1; if (U.fini !== fini) { U.fini = fini; U.fondu.visible = fini; U.reste.forEach(m => m.visible = !fini); } } if (!U.fini) U.perches.forEach((m, k) => m.visible = k < a.f / .75 * n); H.userData.toit.visible = a.f > .78; H.userData.toit.scale.setScalar(a.f >= 1 ? 1 : .985);
        const dc = Math.hypot(cam.position.x - a.x, cam.position.y - H.position.y - 1, cam.position.z - a.z), op = Math.min(1, Math.max(.1, (dc - 5) / 7)), T = H.userData.toit;
        H.userData.dedans.visible = a.f >= 1 && dc < 24; T.material.transparent = op < .99; T.material.opacity = op; T.material.depthWrite = op > .6; T.castShadow = op > .6; });
      v.flammes.visible = !!c.feu; v.lueur.visible = !!c.feu;
      { const m = v.flammes.children[0]; m.rotation.y = Math.atan2(cam.position.x - c.x, cam.position.z - c.z); m.material.uniforms.t.value = this.t + c.id * 7.3; m.material.uniforms.f.value = P.m.vent; }
      v.lueur.scale.setScalar((nuit ? 3.6 : 1.5) + Math.sin(this.t * 17) * .15); v.lueur.material.opacity = nuit ? .55 : .25;
      // la fumée monte haut : c'est elle qui trahit, de loin, les nouveaux camps
      v.fumee.forEach((s, i) => { const k = (this.t * .055 + i / v.fumee.length) % 1; s.visible = !!c.feu; s.position.set(Math.sin(k * 5 + i) * k * .9 + k * k * 5, .8 + k * 15, Math.cos(k * 4 + i * 2) * k * .8); s.scale.setScalar(.35 + k * 3.4); s.material.opacity = Math.min(k * 9, 1) * (1 - k) * (nuit ? .16 : .42); });
    }
    allumes.sort((a, b) => a.d - b.d); this.feux.forEach((l, i) => { const a = allumes[i]; l.intensity = a ? (nuit ? 22 : 5) * (1 + Math.sin(this.t * 15 + i) * .08) : 0; if (a) l.position.set(a.c.x, a.h + 1, a.c.z); });
  }
}

/* les hardes de cerfs et de chevaux. Où elles sont et combien il en reste vient de la simulation (peuple.hardes) ;
   ici on ne fait que les dessiner, les faire paître, fuir devant les chasseurs, et poser la bête abattue. */
export class Betes {
  constructor(scene, carte, modeles, peuple) {
    this.scene = scene; this.carte = carte; this.M = modeles; this.P = peuple; const r = this.r = hasard(peuple.graine * 51 + 9); this.liste = [];
    peuple.hardes.forEach((h, hi) => { for (let i = 0; i < h.max; i++) this.liste.push({ hi, i, e: h.e, x: h.x + (r() - .5) * 14, z: h.z + (r() - .5) * 14, cap: r() * 6.3, but: null, t: r() * 20, ech: .85 + r() * .25, fuite: 0 }); });
    this.dessines = 0; this.corps = {};
  }
  #modele(b) { const M = this.M[b.e === "cerf" && (b.i ?? 0) % 3 ? "biche" : b.e], o = clone(M.scene), ton = .84 + (((b.i ?? 1) * 7 + (b.hi ?? 0) * 3) % 10) * .034;      // un mâle pour deux biches
    o.traverse(m => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; if (m.material.name === "Pelage") { m.material = m.material.clone(); m.material.color.setScalar(ton); } }); return { o, M }; }
  voir(frustum, cam, dt, vitesse) {
    this.dessines = 0; const s = this.s ??= new THREE.Sphere(new THREE.Vector3(), 2), C = this.carte, P = this.P, actives = new Map();
    for (const H of P.chasses) actives.set(H.k.k, H);
    for (const b of this.liste) {
      const h = P.hardes[b.hi], vivant = b.i < h.n, pas = dt * vitesse; b.t -= pas;
      if (!vivant) { if (b.o) b.o.visible = false; continue; }
      const H = actives.get(b.hi);
      if (H) { let dm = 1e9, q0 = null; for (const q of H.membres) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < dm) { dm = d; q0 = q; } }
        if (dm < 13 && H.fait) { b.fuite = 14; const a = Math.atan2(b.x - q0.x, b.z - q0.z) + (b.i - 2) * .25; b.but = { x: h.x + Math.sin(a) * 60 + (b.i - 2) * 4, z: h.z + Math.cos(a) * 60 }; } }
      if (b.fuite > 0) { b.fuite -= pas; if (b.fuite <= 0) { b.but = null; b.t = 2; } }
      if (b.t < 0 && b.fuite <= 0) { if (b.but) { b.but = null; b.t = 8 + this.r() * 25; } else { const x = h.x + (this.r() - .5) * 22, z = h.z + (this.r() - .5) * 22; if (C.hauteur(x, z) > .3) b.but = { x, z }; b.t = 15; } }
      if (b.but) { const d = Math.hypot(b.but.x - b.x, b.but.z - b.z), v = b.fuite > 0 ? 5.5 : .8; if (d < .3) b.t = 0; else { b.x += (b.but.x - b.x) / d * Math.min(v * pas, d); b.z += (b.but.z - b.z) / d * Math.min(v * pas, d); { const c = Math.atan2(b.but.x - b.x, b.but.z - b.z), e = ((c - b.cap + 9.42) % 6.283) - 3.1416; b.cap += e * Math.min(1, pas * 5); } } }
      s.center.set(b.x, C.hauteur(b.x, b.z) + .8, b.z); const vu = frustum.intersectsSphere(s) && s.center.distanceTo(cam.position) < 170;
      if (vu && !b.o) { const { o, M } = this.#modele(b); b.o = o; b.mix = new THREE.AnimationMixer(o); b.act = {}; M.animations.forEach(a => b.act[a.name] = b.mix.clipAction(a)); o.scale.setScalar(b.ech); this.scene.add(o); }
      if (!b.o) continue; b.o.visible = vu; if (!vu) continue; this.dessines++;
      const n = b.fuite > 0 && b.act.Fuite ? "Fuite" : b.but ? (b.act.Marche ? "Marche" : "Attente") : (b.act.Broute && Math.floor(b.t / 6) % 3 ? "Broute" : "Attente");
      if (b.courant !== n && b.act[n]) { b.act[n].reset().play(); if (b.courant) b.act[n].crossFadeFrom(b.act[b.courant], .4, false); b.courant = n; }
      b.o.position.set(b.x, C.hauteur(b.x, b.z), b.z); b.o.rotation.y = b.cap; b.mix.timeScale = Math.min(vitesse, 3) * (b.fuite > 0 ? 1.15 : 1); b.mix.update(dt);
    }
    // la bête abattue, couchée sur le flanc, le temps qu'on la dépèce
    const tue = P.chasses.find(H => H.tue)?.tue;
    for (const e of ["cerf", "cheval"]) { let c = this.corps[e]; if (!c && tue?.e === e) { c = this.corps[e] = this.#modele({ e }).o; c.scale.setScalar(.95); this.scene.add(c); } if (!c) continue;
      c.visible = !!tue && tue.e === e; if (c.visible) { c.position.set(tue.x, C.hauteur(tue.x, tue.z) + .42, tue.z); c.rotation.set(0, tue.x * 3.1, 1.5, "YXZ"); } }
  }
}
