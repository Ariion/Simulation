/* La prairie : un seul carré d'herbe qui suit le regard. Chaque touffe se replace toute seule quand on avance (le carré se répète),
   et lit la hauteur et la couleur du sol dans deux petites images de 64 x 64 m tenues à jour colonne par colonne.
   Résultat : des dizaines de milliers de brins en un seul dessin. */
import * as THREE from "three";
import { hasard } from "./bruit.js";
import { vent, ventForce } from "./moteur.js";
import { couleurSol } from "./paysage.js";
const L = 46, T = 64, SAISON = {
  printemps: { h: [1.0, 1.16, .80], haut: .85, fleurs: .10 }, ete: { h: [1.04, 1.02, .84], haut: 1, fleurs: .045 },
  automne: { h: [1.26, 1.02, .70], haut: .82, fleurs: 0 }, hiver: { h: [1.16, 1.04, .92], haut: .55, fleurs: 0 } };
export class Prairie {
  constructor(scene, carte, mobile = false) {
    this.carte = carte; this.N = mobile ? 9000 : 20000; const r = hasard(carte.g * 13 + 1), g = new THREE.InstancedBufferGeometry(), pos = [], ab = [];
    for (let b = 0; b < 4; b++) { const a = b * 1.7 + .3, x = Math.cos(a) * .11 * (b ? 1 : .2), z = Math.sin(a) * .12 * (b ? 1 : .2); for (const [c, h] of [[-1, 0], [1, 0], [0, 1]]) { pos.push(x, h * (.72 + .28 * ((b * 7) % 4) / 3), z); ab.push(c, a, 0); } }
    for (const [c, h] of [[-1, 1.18], [1, 1.18], [0, 1.0]]) { pos.push(.02, h, .02); ab.push(c, .8, 1); }                                                       // la fleur
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aB", new THREE.Float32BufferAttribute(ab, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const o = new Float32Array(this.N * 4); for (let i = 0; i < o.length; i++) o[i] = r(); g.setAttribute("aO", new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = this.N;
    this.dH = new Uint16Array(T * T * 4); this.dC = new Uint8Array(T * T * 4); this.cle = new Int32Array(T * T).fill(-1e9);
    const tex = (d, type) => { const t = new THREE.DataTexture(d, T, T, THREE.RGBAFormat, type); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.tH = tex(this.dH, THREE.HalfFloatType); this.tC = tex(this.dC, THREE.UnsignedByteType);
    const u = this.u = { tH: { value: this.tH }, tC: { value: this.tC }, uC: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector3(1, 1, 1) }, uH: { value: new THREE.Vector3(1, .05, 1) }, uT: vent, uW: ventForce };
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = `attribute vec3 aB; attribute vec4 aO; uniform sampler2D tH, tC; uniform vec2 uC; uniform vec3 uS, uH; uniform float uT, uW; varying vec3 vP;\n` + s.vertexShader.replace("#include <begin_vertex>", `
        vec2 o = aO.xy * ${L}.; vec2 q = o + floor((uC - o) / ${L}. + .5) * ${L}.; vec4 S = texture2D(tC, (q + .5) / ${T}.); S.rgb *= S.rgb; float sol = texture2D(tH, (q + .5) / ${T}.).r;
        float loin = distance(q, uC) / ${L / 2}., vue = distance(vec3(q.x, sol, q.y), cameraPosition), taille = (1. - smoothstep(.72, 1., loin)) * smoothstep(aO.z - .08, aO.z + .08, S.a) * uH.z;
        float fleur = step(1. - uH.y, fract(aO.w * 7.31)), brin = 1. - aB.z, H = (.15 + .34 * aO.w * aO.w + .16 * S.a) * uH.x * taille;
        float rot = aO.w * 40., c = cos(rot), s = sin(rot), larg = max(.015, vue * .0021) * (1. + aO.z) * taille; vec3 p = position; float k = brin * p.y;
        vec2 cote = vec2(cos(aB.y), sin(aB.y)) * aB.x * (brin * larg * (1. - p.y) + aB.z * fleur * taille * max(.022, vue * .0016));
        vec2 pl = vec2(p.x, p.z) * (1. + p.y * 1.5) + cote; pl = vec2(pl.x * c - pl.y * s, pl.x * s + pl.y * c);
        float ph = q.x * .33 + q.y * .27; vec2 v = vec2(sin(uT * 1.7 + ph) + .5 * sin(uT * 3.9 + ph * 2.3), .6 * cos(uT * 1.3 + ph * 1.4)) * uW * .16 * p.y * p.y * H;
        vec3 transformed = vec3(q.x + pl.x + v.x, sol + p.y * H - .02, q.y + pl.y + v.y);
        if (aB.z > .5 && fleur < .5) transformed.y = sol - 9.;
        vec3 herbe = S.rgb * uS * mix(.42, 1.95, k) * (.72 + .56 * fract(aO.w * 13.7)); float t = fract(aO.w * 91.7);
        herbe = mix(herbe, S.rgb * uS * 1.05, smoothstep(.35, .95, loin) * .8); vP = mix(herbe, t < .45 ? vec3(.82, .80, .70) : t < .75 ? vec3(.80, .58, .05) : vec3(.34, .20, .55), aB.z);`);
      s.fragmentShader = "varying vec3 vP;\n" + s.fragmentShader.replace("#include <color_fragment>", "diffuseColor.rgb *= vP;").replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", "")); };
    m.customProgramCacheKey = () => "prairie";
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh); this.c = new THREE.Color(); this.f = new THREE.Vector3(); this.camps = "";
  }
  /* cam : la caméra ; foules : les endroits piétinés {x, z, R} */
  voir(cam, saison, finesse, foules, cache) {
    const f = cam.getWorldDirection(this.f), n = Math.hypot(f.x, f.z) || 1, alt = cam.position.y - this.carte.hauteur(cam.position.x, cam.position.z), av = Math.min(L * .36, Math.max(4, alt * 1.1 + 10)), cx = cam.position.x + f.x / n * av, cz = cam.position.z + f.z / n * av;
    const fondu = 1 - Math.min(1, Math.max(0, (alt - 16) / 22)); this.mesh.visible = fondu > .02 && !cache; if (!this.mesh.visible) return;
    const S = SAISON[saison] ?? SAISON.ete; this.u.uS.value.fromArray(S.h); this.u.uH.value.set(S.haut, S.fleurs, fondu); this.u.uC.value.set(cx, cz); this.mesh.geometry.instanceCount = Math.floor(this.N * Math.min(1, .35 + .65 * finesse));
    const k = foules.map(q => (q.x | 0) + "," + (q.z | 0)).join(";"); if (k !== this.camps) { this.camps = k; this.cle.fill(-1e9); }
    const x0 = Math.floor(cx) - T / 2, z0 = Math.floor(cz) - T / 2, C = this.carte; let neuf = 0;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const x = x0 + i, z = z0 + j, a = ((x % T) + T) % T, b = ((z % T) + T) % T, t = b * T + a, cle = x * 4099 + z; if (this.cle[t] === cle) continue; this.cle[t] = cle; neuf++;
      const h = C.hauteur(x, z), p = Math.hypot(C.hauteur(x + 1, z) - h, C.hauteur(x, z + 1) - h); this.dH[t * 4] = THREE.DataUtils.toHalfFloat(h); couleurSol(C, x, z, h, p, this.c);
      let d = h < .4 ? 0 : Math.min(1, (h - .4) / .7) * (1 - Math.min(1, Math.max(0, (p - .28) / .3))) * (1 - .62 * C.bois(x, z)); for (const q of foules) d *= Math.min(1, Math.max(.06, (Math.hypot(x - q.x, z - q.z) - q.R * .35) / (q.R * .65)));
      this.dC[t * 4] = Math.sqrt(Math.min(1, this.c.r)) * 255; this.dC[t * 4 + 1] = Math.sqrt(Math.min(1, this.c.g)) * 255; this.dC[t * 4 + 2] = Math.sqrt(Math.min(1, this.c.b)) * 255; this.dC[t * 4 + 3] = d * 255; }
    if (neuf) { this.tH.needsUpdate = true; this.tC.needsUpdate = true; }
  }
}
/* ---------- les arbres vus de loin : la vraie silhouette, en peu de triangles ---------- */
export function arbresLoin() {
  const r = hasard(4242), faire = (blobs, tronc, cones, branches) => {
    const P = [], N = [], C = [], v = new THREE.Vector3(), centre = new THREE.Vector3(0, blobs?.length ? blobs.reduce((s, b) => s + b[1], 0) / blobs.length - .8 : 0, 0);
    const poser = (g, col, nor) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); P.push(v.x, v.y, v.z); const c = col(v); C.push(...c); if (nor) { v.sub(centre).normalize(); N.push(v.x, v.y, v.z); } else N.push(n.getX(i), n.getY(i), n.getZ(i)); } };
    if (tronc) poser(new THREE.CylinderGeometry(tronc[1] * .6, tronc[1], tronc[0], 5, 1, true).translate(0, tronc[0] / 2, 0), () => tronc[2]);
    for (const [x, y, z, R] of blobs ?? []) { const g = new THREE.IcosahedronGeometry(R, 0), p = g.attributes.position; g.rotateY(r() * 6); for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 91 + p.getY(i) * 47 + p.getZ(i) * 13 + R * 7) * .16 + 1; p.setXYZ(i, p.getX(i) * h, p.getY(i) * h * .82, p.getZ(i) * h); } g.translate(x, y, z); const bas = y - R, ombre = .82 + r() * .3; poser(g, q => { const k = (.5 + .65 * Math.min(1, Math.max(0, (q.y - bas) / (2 * R)))) * ombre; return [k, k, k]; }, true); }
    for (const [y, R, h] of cones ?? []) { const g = new THREE.ConeGeometry(R, h, 8, 1, true).rotateY(r() * 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const j = .78 + .4 * ((Math.sin(p.getX(i) * 31 + p.getZ(i) * 17 + y) + 1) / 2); p.setXYZ(i, p.getX(i) * j, p.getY(i) - (j - 1) * .5, p.getZ(i) * j); } g.translate(0, y + h / 2, 0); poser(g, q => { const k = q.y > y + h * .5 ? .55 : 1.12; return [k, k, k]; }); }
    for (let i = 0; i < (branches ?? 0); i++) { const a = i * 2.4, L = 1.5 + r() * 1.3, g = new THREE.ConeGeometry(.07, L, 3, 1, true).translate(0, L / 2, 0).rotateZ(.45 + r() * .55).rotateY(a).translate(0, 1.7 + i * .22, 0); poser(g, () => [1, 1, 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); return g; };
  const brun = [1.5, .62, .8], T = [[0, 5.2, 0, 1.35], [1.5, 4.5, .3, 1.25], [-1.4, 4.3, .6, 1.3], [.3, 4.2, 1.5, 1.2], [-.3, 4.4, -1.5, 1.25], [1.1, 3.6, -1.1, 1.0], [-1.2, 3.5, -.8, 1.0], [.9, 3.5, 1.2, .95]];
  return { chene: faire(T, [3.4, .30, brun]), bouleau: faire([[0, 6.0, 0, .85], [.45, 5.0, .2, .95], [-.45, 4.8, -.1, .95], [.1, 3.9, .4, .85], [0, 4.1, -.5, .85]], [5, .13, [4, 3.2, 6]]), noisetier: faire([[0, 1.7, 0, .8], [.7, 1.3, .2, .7], [-.6, 1.3, .4, .7], [0, 1.25, -.7, .7]], null),
    pin: faire(null, [7.6, .20, [2.2, 1.2, 1.4]], [[1.3, 1.95, 1.5], [2.4, 1.75, 1.5], [3.5, 1.5, 1.4], [4.6, 1.2, 1.35], [5.7, .88, 1.3], [6.8, .55, 1.4]]), nu: faire(null, [3.6, .24, [1, 1, 1]], null, 11) };
}
