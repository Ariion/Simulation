/* Les grottes et abris sous roche : un dôme de calcaire ouvert vers l'aval, des blocs autour, un sol de peaux au fond.
   Leur place vient de la carte (carte.grottes()), la même pour tous. */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { hasard, fbm } from "./bruit.js";
import { fondre } from "./fondre.js";
/* des blocs de calcaire : une boule taillée par quelques plans, puis usée ; clairs dessus, sombres dessous, un peu de lichen */
const BLOCS = [];
function bloc(k) {
  k = ((k % 6) + 6) % 6; if (BLOCS[k]) return BLOCS[k]; const r = hasard(k * 131 + 9); let g = new THREE.IcosahedronGeometry(1, 4); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = mergeVertices(g, 1e-3);
  const p = g.attributes.position, v = new THREE.Vector3(), plans = Array.from({ length: 9 }, () => [new THREE.Vector3(r() - .5, (r() - .5) * .9, r() - .5).normalize(), .62 + r() * .26]), col = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of plans) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * .92); } const b = fbm(v.x * 1.7, v.y * 1.7, v.z * 1.7, k + 3) * .20 + fbm(v.x * 5, v.y * 9, v.z * 5, k + 8) * .055; v.multiplyScalar(1.12 + b); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = (.60 + .34 * n.getY(i)) * (1 + fbm(v.x * 3, v.y * 7, v.z * 3, k) * .45), l = Math.max(0, fbm(v.x * 4, v.y * 4, v.z * 4, k + 20) - .12) * 2.2 * Math.max(0, n.getY(i) + .3); col.push(.60 * c * (1 - l * .3), .55 * c * (1 - l * .12), .45 * c * (1 - l * .75)); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); return BLOCS[k] = g;
}
const calcaire = new THREE.MeshLambertMaterial({ vertexColors: true });
calcaire.onBeforeCompile = s => { s.vertexShader = "varying vec3 vR;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vR = (modelMatrix * vec4(position, 1.)).xyz;");
  s.fragmentShader = `varying vec3 vR; float hR(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float nR(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hR(i), hR(i + vec3(1,0,0)), f.x), mix(hR(i + vec3(0,1,0)), hR(i + vec3(1,1,0)), f.x), f.y), mix(mix(hR(i + vec3(0,0,1)), hR(i + vec3(1,0,1)), f.x), mix(hR(i + vec3(0,1,1)), hR(i + vec3(1,1,1)), f.x), f.y), f.z); }
  ` + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
    { vec3 q = vR * vec3(2.6, 5.2, 2.6); float g = nR(q) * .5 + nR(q * 2.7) * .3 + nR(q * 7.3) * .2; diffuseColor.rgb *= (.42 + 1.16 * g); }`); };
export class GrottesDome {
  constructor(scene, carte) {
    this.carte = carte; this.liste = [];
    const clair = new THREE.MeshLambertMaterial({ color: 0xa8a191, flatShading: true }), sombre = new THREE.MeshLambertMaterial({ color: 0x3a342b, flatShading: true, side: THREE.BackSide }),
      bloc = [0x9b9484, 0xb0a998, 0x8a8476].map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true })), peaux = [0x6e4a32, 0x8a6a4a, 0x4a382c].map(c => new THREE.MeshLambertMaterial({ color: c })), herbe = new THREE.MeshLambertMaterial({ color: 0x9a9150 });
    carte.grottes().forEach((gr, i) => {
      const G = new THREE.Group(), y = carte.hauteur(gr.x, gr.z), al = Math.atan2(gr.cap.z, -gr.cap.x), moitie = .95;
      let s = i * 7 + 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const geo = new THREE.SphereGeometry(4.1, 16, 9, moitie, Math.PI * 2 - 2 * moitie, 0, Math.PI / 2), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), yy = p.getY(k), z = p.getZ(k), f = 1 + Math.sin(x * 2.3 + z * 1.7 + i) * .09 + Math.sin(yy * 3.1 + x) * .07; p.setXYZ(k, x * f, yy * f * .8, z * f); }
      geo.computeVertexNormals();
      const dome = new THREE.Mesh(geo, clair), dedans = new THREE.Mesh(geo, sombre); dome.castShadow = dome.receiveShadow = true; dome.rotation.y = dedans.rotation.y = al; G.add(dome, dedans);
      for (let k = 0; k < 14; k++) { const ang = Math.atan2(gr.cap.z, gr.cap.x) + Math.PI + (r() - .5) * 5.4, R = 3.1 + r() * 1.8, m = new THREE.Mesh(new THREE.IcosahedronGeometry(.7 + r() * .9, 0), bloc[k % 3]);
        m.position.set(Math.cos(ang) * R, .2 + r() * 2, Math.sin(ang) * R); m.scale.set(1, .6 + r() * .6, 1); m.rotation.set(r() * 3, r() * 3, 0); m.castShadow = true; G.add(m); }
      // les deux gros blocs qui encadrent l'entrée
      for (const sg of [-1, 1]) { const a = Math.atan2(gr.cap.z, gr.cap.x) + sg * 1.15, m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 0), bloc[1]); m.position.set(Math.cos(a) * 3.9, 1, Math.sin(a) * 3.9); m.scale.y = 1.4; m.rotation.set(sg, 2, 0); m.castShadow = true; G.add(m); }
      // les couchages au fond
      for (let k = 0; k < 6; k++) { const q = carte.couchage(i, k + 1), L = new THREE.Group(); L.position.set(q.x - gr.x, carte.hauteur(q.x, q.z) - y + .05, q.z - gr.z); L.rotation.y = Math.atan2(gr.cap.x, gr.cap.z) + (k - 2.5) * .4;
        const a = new THREE.Mesh(new THREE.BoxGeometry(.7, .07, 1.35), herbe), b = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, 1.2), peaux[k % 3]); b.position.y = .06; L.add(a, b); G.add(L); }
      G.position.set(gr.x, y, gr.z); G.visible = false; scene.add(G); this.liste.push(G);
    });
  }
  voir(cam) { this.carte.grottes().forEach((g, i) => { const G = this.liste[i]; G.visible = Math.hypot(g.x - cam.position.x, g.z - cam.position.z) < 700; }); }
}

/* ---------- l'Ardèche : de vraies galeries. Une façade de roche, un tube qui s'enfonce dans la colline, une salle au fond.
   Le terrain, lui, est un simple relief : on y perce une bouche, et si l'on s'approche on ouvre la colline en tranchée pour voir dedans. */
const bruit = (x, y, z) => Math.sin(x * 2.9 + y * 1.7) * Math.cos(z * 2.3 - x * 1.1) * .5 + Math.sin(z * 5.1 + y * 3.3) * .25;
const pierre = (g, s) => { const m = new THREE.Mesh(g, calcaire); m.scale.setScalar(s); m.receiveShadow = true; return m; };
export class GrottesArdeche {
  constructor(scene, carte) {
    this.carte = carte; this.liste = []; this.scene = scene;
    const voute = this.voute = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.BackSide }), pleine = this.pleine = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), sol = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      roche = [0xa49c8a, 0xb7b09d, 0x908a7a].map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true })), peaux = [0x6e4a32, 0x8a6a4a, 0x4a382c].map(c => new THREE.MeshLambertMaterial({ color: c })), herbe = new THREE.MeshLambertMaterial({ color: 0x7a6a3c }),
      conc = new THREE.MeshLambertMaterial({ color: 0xb8b09c, flatShading: true }), os = new THREE.MeshLambertMaterial({ color: 0xcfc7b0, flatShading: true });
    this.lampes = [0, 1].map(() => { const l = new THREE.PointLight(0xff9a45, 0, 18, 1.5); scene.add(l); return l; });
    carte.grottes().forEach((gr, i) => {
      const G = new THREE.Group(), E = gr.galerie, N = E.length; let sd = i * 7 + 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      // le tube : des anneaux le long de la galerie, vus de l'intérieur seulement
      const M = 14, pos = [], col = [], idx = [], fl = [], fcol = [], fidx = [];
      E.forEach((p, k) => {
        const a = E[Math.min(k + 1, N - 1)], b = E[Math.max(k - 1, 0)]; let tx = a.x - b.x, tz = a.z - b.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const nx = -tz, nz = tx, sombre = .95 - .55 * (k / (N - 1));
        for (let m = 0; m <= M; m++) { const t = m / M, px = -Math.cos(Math.PI * t) * p.w * (k >= 5 ? 1 + .12 * Math.sin(t * 9 + k) : 1), py = Math.pow(Math.sin(Math.PI * t), .75) * p.haut, br = bruit(p.x + px, p.y + py, p.z) * .22;
          pos.push(p.x + nx * (px + br), p.y + py + br * .5, p.z + nz * (px + br)); const c = sombre * (.8 + .4 * bruit(m, k, i)); col.push(.62 * c, .57 * c, .5 * c); }
        for (const sg of [-2, -1, 0, 1, 2]) { const ext = Math.abs(sg) === 2, w = sg === 0 ? 0 : ext ? p.w + 1.4 : p.w * .98; fl.push(p.x + nx * Math.sign(sg) * w, p.y + (ext ? -.2 : .02 + (sg === 0 ? .03 : 0)), p.z + nz * Math.sign(sg) * w); const c = sombre * (.8 + .2 * bruit(k, sg, i)); if (ext) fcol.push(.14 * c, .12 * c, .1 * c); else fcol.push(.40 * c, .32 * c, .24 * c); }
      });
      for (let k = 0; k < N - 1; k++) for (let m = 0; m < M; m++) { const a = k * (M + 1) + m, b = a + 1, c = a + M + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      for (let k = 0; k < N - 1; k++) for (let m = 0; m < 4; m++) { const a = k * 5 + m, b = a + 1, c = a + 5, d = c + 1; fidx.push(a, c, b, b, c, d); }
      const g1 = new THREE.BufferGeometry(); g1.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g1.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g1.setIndex(idx); g1.computeVertexNormals();
      const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(fl, 3)); g2.setAttribute("color", new THREE.Float32BufferAttribute(fcol, 3)); g2.setIndex(fidx); g2.computeVertexNormals();
      G.userData.tube = new THREE.Mesh(g1, pleine); G.add(G.userData.tube, new THREE.Mesh(g2, sol));
      // la salle du fond : un dôme vu de l'intérieur, un sol de terre, des concrétions
      const C = gr.chambre, R = C.R, dome = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), dp = dome.attributes.position, dc = [];
      for (let k = 0; k < dp.count; k++) { const x = dp.getX(k), y = dp.getY(k), z = dp.getZ(k), f = 1 + bruit(x * 4, y * 4, z * 4) * .12; dp.setXYZ(k, x * R * 1.12 * f, y * 4.6 * f, z * R * 1.12 * f); const c = .34 + .12 * bruit(k, 1, i); dc.push(.62 * c, .56 * c, .5 * c); }
      dome.setAttribute("color", new THREE.Float32BufferAttribute(dc, 3)); dome.computeVertexNormals(); const d = new THREE.Mesh(dome, voute); d.position.set(C.x, C.y, C.z); G.add(d);
      const disque = new THREE.CircleGeometry(R + 1.6, 20); disque.rotateX(-Math.PI / 2); const dcol = []; for (let k = 0; k < disque.attributes.position.count; k++) dcol.push(.16, .13, .1); disque.setAttribute("color", new THREE.Float32BufferAttribute(dcol, 3)); const dm = new THREE.Mesh(disque, sol); dm.position.set(C.x, C.y + .04, C.z); G.add(dm);
      for (let k = 0; k < 14; k++) { const a = r() * 6.3, q = R * (.3 + r() * .75), h = .5 + r() * 1.3, cone = new THREE.Mesh(new THREE.ConeGeometry(.12 + r() * .16, h, 5), conc); cone.position.set(C.x + Math.cos(a) * q, C.y + 4.0 * (1 - (q / (R * 1.12)) ** 2) - h * .5, C.z + Math.sin(a) * q); cone.rotation.x = Math.PI; G.add(cone); }
      for (let k = 0; k < 7; k++) { const a = r() * 6.3, q = R * (.4 + r() * .6), h = .3 + r() * .9, cone = new THREE.Mesh(new THREE.ConeGeometry(.12 + r() * .14, h, 5), conc); cone.position.set(C.x + Math.cos(a) * q, C.y + h * .5, C.z + Math.sin(a) * q); G.add(cone); }
      // les couchages, et parfois les os de ce qui a vécu là avant
      for (let k = 0; k < 7; k++) { const q = carte.couchage(i, k), L = new THREE.Group(); L.position.set(q.x, C.y + .07, q.z); L.rotation.y = Math.atan2(gr.cap.x, gr.cap.z) + (k - 3) * .45;
        const a = new THREE.Mesh(new THREE.BoxGeometry(.7, .06, 1.35), herbe), b = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, 1.2), peaux[k % 3]); b.position.y = .06; L.add(a, b); G.add(L); }
      // la façade : deux piliers, un linteau, des blocs éboulés autour de la bouche
      const p0 = E[0], tx = E[1].x - p0.x, tz = E[1].z - p0.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
      for (const sg of [-1, 1]) { const x = p0.x + nx * sg * (p0.w + .75), z = p0.z + nz * sg * (p0.w + .75), m = pierre(bloc(1 * 7 + (typeof k === 'number' ? k : 0) + (typeof sg === 'number' ? sg : 0) + i), 1.15); m.position.set(x, carte.hauteur(x, z) + .9, z); m.scale.multiply(new THREE.Vector3(1.05, 1.75, 1.1)); m.rotation.set(sg, 2, 0); m.castShadow = true; G.add(m); }
      const lin = pierre(bloc(2 * 7 + (typeof k === 'number' ? k : 0) + (typeof sg === 'number' ? sg : 0) + i), 1.3); lin.position.set(p0.x + tx / l * .4, p0.y + p0.haut + .22, p0.z + tz / l * .4); lin.scale.multiply(new THREE.Vector3(2.1, .62, 1.35)); lin.rotation.y = Math.atan2(nx, nz); lin.castShadow = true; G.add(lin);
      for (let k = 0; k < 9; k++) { const a = r() * 6.3, q = 2.2 + r() * 3.4, x = p0.x - tx / l * 1.5 + Math.cos(a) * q, z = p0.z - tz / l * 1.5 + Math.sin(a) * q, m = pierre(bloc(3 * 7 + (typeof k === 'number' ? k : 0) + (typeof sg === 'number' ? sg : 0) + i), .4 + r() * .7); m.position.set(x, carte.hauteur(x, z) + .15, z); m.scale.y *= .55 + r() * .5; m.rotation.set(r() * 3, r() * 3, 0); m.castShadow = true; if (Math.hypot(x - gr.cx, z - gr.cz) > 4.6) G.add(m); }
      // le seuil : de la terre battue sous la bouche, là où le terrain est percé
      { const Rs = p0.w + 1.9, seuil = new THREE.CircleGeometry(Rs, 28, 0, Math.PI * 2); const sg = new THREE.RingGeometry(.01, Rs, 28, 6).rotateX(-Math.PI / 2), sp = sg.attributes.position, sc = []; seuil.dispose();
        for (let k = 0; k < sp.count; k++) { const x = p0.x + sp.getX(k), z = p0.z + sp.getZ(k); sp.setXYZ(k, x, Math.min(carte.hauteur(x, z) - .05, p0.y - .015), z); const c = .85 + .3 * bruit(x * 2, 1, z * 2); sc.push(.23 * c, .17 * c, .11 * c); }
        sg.setAttribute("color", new THREE.Float32BufferAttribute(sc, 3)); sg.computeVertexNormals(); const m = new THREE.Mesh(sg, sol); m.receiveShadow = true; G.add(m); }
      { const L = G.children.filter(m => m !== G.userData.tube), F = fondre(L, G); if (F) { G.remove(...L); G.add(F); } }
      G.visible = false; scene.add(G); this.liste.push(G);
    });
  }
  /* à chaque image : on n'affiche que les grottes proches, on perce leur bouche, on ouvre la colline si l'on s'approche, on allume le feu */
  voir(cam, paysage, P) {
    const gs = this.carte.grottes(), cercles = []; let proche = -1, dm = 1e9; const t = performance.now() / 1000;
    gs.forEach((g, i) => { const d = Math.hypot(g.ex - cam.position.x, g.ez - cam.position.z), G = this.liste[i]; G.visible = d < 520;
      if (d < 160 && cercles.length < 8) { cercles.push({ x: g.galerie[0].x, z: g.galerie[0].z, r: g.galerie[0].w + .75 }, { x: g.galerie[1].x, z: g.galerie[1].z, r: g.galerie[1].w + .6 }); }
      if (d < dm) { dm = d; proche = i; } });
    if (proche >= 0 && dm < 46) { const E = gs[proche].galerie; E.forEach((p, k) => { if (k > 1) cercles.push({ x: p.x, z: p.z, r: p.w + (k >= 5 ? .9 : .55) }); }); }
    this.liste.forEach((G, i) => { const m = i === proche && dm < 46 ? this.voute : this.pleine; if (G.userData.tube.material !== m) G.userData.tube.material = m; });
    paysage.coupe(cercles, proche >= 0 && dm < 46);
    // le feu du camp qui dort là
    let n = 0; for (const c of P.camps) if (c.grotte != null && c.gens.length && c.feu && n < 2) { const g = gs[c.grotte], C = g.chambre, d = Math.hypot(C.x - cam.position.x, C.z - cam.position.z); if (d > 140) continue; const L = this.lampes[n++]; L.position.set(C.x, C.y + 1.1, C.z); L.intensity = 38 * (1 + .12 * Math.sin(t * 13 + c.id) + .08 * Math.sin(t * 7.3)); }
    for (; n < 2; n++) this.lampes[n].intensity = 0;
  }
}
export class Grottes { constructor(scene, carte) { return carte.grottes()[0]?.galerie ? new GrottesArdeche(scene, carte) : new GrottesDome(scene, carte); } }
