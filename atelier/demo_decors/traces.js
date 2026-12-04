/* Les traces dans la neige : pieds nus, sabots, pattes d'éléphant, sillon de ce qu'on traîne.
   La neige qui retombe les efface peu à peu. */
import * as THREE from "three";

function dessin(forme) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  // le pied gauche a sa propre image : une instance retournée serait éclairée par-dessous, donc noire
  if (forme === "piedm") { g.translate(128, 0); g.scale(-1, 1); forme = "pied"; }
  const ovale = (x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
  const trace = (dx, dy, coul, flou, gonfle) => { g.save(); g.translate(dx, dy); g.filter = `blur(${flou}px)`; g.fillStyle = coul; const k = gonfle;
    if (forme === "pied") { ovale(64, 82, 17 + k, 30 + k); ovale(62, 52, 21 + k, 20 + k); [[47, 24, 8], [60, 19, 6.5], [71, 21, 6], [80, 26, 5.5], [87, 33, 5]].forEach(([x, y, r]) => ovale(x, y, r + k * .6, r * 1.2 + k * .6)); }
    if (forme === "cerf") { ovale(47, 64, 13 + k, 36 + k, .16); ovale(81, 64, 13 + k, 36 + k, -.16); }
    if (forme === "cheval") { g.beginPath(); g.ellipse(64, 62, 34 + k, 38 + k, 0, 0, 7); g.fill(); }
    if (forme === "elephant") { ovale(64, 66, 44 + k, 46 + k); [[34, 22], [64, 14], [94, 22]].forEach(([x, y]) => ovale(x, y, 12 + k, 10 + k)); }
    if (forme === "sillon") g.fillRect(26 - k, -20, 76 + 2 * k, 168);
    g.restore(); };
  trace(0, 6, "rgba(255,255,255,.85)", 5, 5);            // le bourrelet éclairé
  trace(0, -3, "rgba(70,90,128,.75)", 3, 2);             // le bord dans l'ombre
  trace(0, 1, "rgba(112,132,168,.8)", 4, -2);            // le fond tassé
  if (forme === "cheval") { g.filter = "blur(2px)"; g.fillStyle = "rgba(215,225,240,.85)"; ovale(64, 76, 13, 24); }
  if (forme === "sillon") { g.filter = "blur(3px)"; g.fillStyle = "rgba(80,100,140,.4)"; [38, 55, 73, 90].forEach(x => g.fillRect(x, -20, 5, 168)); g.globalCompositeOperation = "destination-in";
    const f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, "transparent"); f.addColorStop(.2, "#000"); f.addColorStop(.8, "#000"); f.addColorStop(1, "transparent"); g.filter = "none"; g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const TAILLES = { pied: [.15, .29], piedm: [.15, .29], cerf: [.12, .14], cheval: [.17, .18], elephant: [.62, .66], sillon: [1, .42] };
const PLACES = { pied: 500, piedm: 500, cerf: 700, cheval: 900, elephant: 300, sillon: 600 };

export class Traces {
  constructor() {
    this.groupe = new THREE.Group(); this.neige = { value: 0 }; this.lots = {};
    for (const [nom, [l, L]] of Object.entries(TAILLES)) {
      const n = PLACES[nom], g = new THREE.PlaneGeometry(l, L).rotateX(-Math.PI / 2).rotateY(Math.PI), age = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute("age", age);
      const m = new THREE.MeshLambertMaterial({ map: dessin(nom), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: nom === "sillon" ? .45 : 1 });
      m.onBeforeCompile = s => { s.uniforms.uNeige = this.neige;
        s.vertexShader = "attribute float age; varying float vAge;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vAge = age;");
        s.fragmentShader = "uniform float uNeige; varying float vAge;\n" + s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.a *= clamp(1. - (uNeige - vAge), 0., 1.);"); };
      const im = new THREE.InstancedMesh(g, m, n); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.renderOrder = 1;
      this.lots[nom] = { im, age, k: 0, n }; this.groupe.add(im);
    }
    this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion();
  }
  poser(S, nom, x, z, cap, ech = 1, miroir = 1, large = 1) {
    if (S.saison !== "hiver" || S.eau(x, z) > .015 || S.matiere(x, z) === "roche") return;
    if (nom === "pied" && miroir < 0) nom = "piedm";
    const L = this.lots[nom], e = .18, n = new THREE.Vector3(S.hauteur(x - e, z) - S.hauteur(x + e, z), 2 * e, S.hauteur(x, z - e) - S.hauteur(x, z + e)).normalize();
    this.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(this.q2.setFromAxisAngle(new THREE.Vector3(0, 1, 0), cap));
    this.M.compose(new THREE.Vector3(x, S.hauteur(x, z) + .016 + (L.k % 7) * .0004, z), this.q, new THREE.Vector3(ech * large, ech, ech));
    L.im.setMatrixAt(L.k % L.n, this.M); L.age.setX(L.k % L.n, this.neige.value); L.k++; L.im.count = Math.min(L.k, L.n); L.im.instanceMatrix.needsUpdate = L.age.needsUpdate = true;
  }
  /* un marcheur : une empreinte tous les "pas" mètres, à gauche puis à droite */
  marcher(S, e, o, nom, pas, ecart, ech) {
    const q = o.position; e.avant ??= { x: q.x, z: q.z, d: 0, c: 1 };
    const a = e.avant, d = Math.hypot(q.x - a.x, q.z - a.z); a.x = q.x; a.z = q.z; if (d > 1) return; a.d += d; if (a.d < pas) return; a.d = 0; a.c = -a.c;
    const y = o.rotation.y, px = q.x + Math.cos(y) * ecart * a.c, pz = q.z - Math.sin(y) * ecart * a.c;
    this.poser(S, nom, px, pz, y, ech, nom === "pied" ? a.c : 1);
    if (nom !== "pied") this.poser(S, nom, q.x - Math.cos(y) * ecart * a.c * .8 - Math.sin(y) * pas * .9, q.z + Math.sin(y) * ecart * a.c * .8 - Math.cos(y) * pas * .9, y, ech * .94);
  }
  trainer(S, e, x, z, large) {
    e.sillon ??= { x, z }; const a = e.sillon, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < .17) return; a.x = x; a.z = z; if (d > 1) return;
    this.poser(S, "sillon", x - dx / 2, z - dz / 2, Math.atan2(dx, dz), 1, 1, large);
  }
}
