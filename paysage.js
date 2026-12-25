/* Le paysage, fabriqué seulement là où la caméra regarde.
   La région est découpée en parcelles de 32 m. Chaque image, on garde celles qui tombent dans le champ
   (avec une marge), on les construit au compte-gouttes, les plus proches d'abord, et on cache le reste.
   Au fond, une maquette très grossière de toute la région évite les trous. */
import * as THREE from "three";
import { hasard, fbm } from "./bruit.js";
import { Bibliotheque } from "./moteur.js";
import { DEMI, lisse } from "./carte.js";
import { Prairie, arbresLoin } from "./prairie.js";

const C = 32, N = DEMI * 2 / C, V3 = THREE.Vector3;
const COL = Object.fromEntries(Object.entries({ herbe: 0x68813a, pre: 0x8d9448, sousbois: 0x41552a, sable: 0xb7a477, vase: 0x6d6044, roche: 0x8b857a, fond: 0x3b4a3c }).map(([k, v]) => [k, new THREE.Color(v)]));

const COL2 = Object.fromEntries(Object.entries({ sec: 0x9d9156, rouge: 0x97583a, calcaire: 0xd2cab6, galet: 0xc7c0aa }).map(([k, v]) => [k, new THREE.Color(v)]));
export function couleurSol(carte, x, z, h, pente, out) {
  const b = carte.bois(x, z), n = fbm(x * .05, 3, z * .05, carte.g + 5);
  out.copy(COL.herbe).lerp(COL.pre, lisse(-.1, .35, n)).lerp(COL.sousbois, lisse(.25, .8, b));
  out.lerp(COL.roche, lisse(.55, .85, pente) + lisse(24, 40, h) * .6);
  out.lerp(COL.vase, 1 - lisse(.25, .75, h)); out.lerp(COL.sable, (1 - lisse(30, 110, z - carte.cote(x))) * (1 - lisse(1.4, 2.4, h)));
  out.lerp(COL.fond, 1 - lisse(-1.1, .02, h));
  carte.teinte?.(out, x, z, h, pente, COL2);
  const k = 1 + fbm(x * .31, 8, z * .31, carte.g) * .16; return out.multiplyScalar(k);
}

export class Paysage {
  constructor(scene, carte, glb, ancres) {
    this.scene = scene; this.carte = carte; this.bib = new Bibliotheque(glb.scene, ancres); this.parcelles = new Map(); this.file = []; this.vues = 0; this.faites = 0;
    this.sol = new THREE.MeshLambertMaterial({ vertexColors: true });
    const grain = document.createElement("canvas"); grain.width = grain.height = 256; { const x = grain.getContext("2d"), r = hasard(77); x.fillStyle = "#808080"; x.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 5200; k++) { const v = r() < .5 ? 40 + r() * 60 : 150 + r() * 80, u = r() * 256, w = r() * 256, a = r() * 6.3, l = 2 + r() * 7; x.strokeStyle = `rgba(${v},${v},${v},${.25 + r() * .45})`; x.lineWidth = .8 + r() * 1.6;
        for (const du of [-256, 0, 256]) for (const dw of [-256, 0, 256]) { x.beginPath(); x.moveTo(u + du, w + dw); x.lineTo(u + du + Math.cos(a) * l, w + dw + Math.sin(a) * l); x.stroke(); } } }
    const tg = new THREE.CanvasTexture(grain); tg.wrapS = tg.wrapT = THREE.RepeatWrapping; tg.anisotropy = 4;
    this.uCave = { value: [0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(() => new THREE.Vector4(0, 0, 0, 0)) }; this.uNC = { value: 0 };
    this.sol.onBeforeCompile = s => { s.uniforms.tG = { value: tg }; s.uniforms.uCave = this.uCave; s.uniforms.uNC = this.uNC;
      s.vertexShader = "varying vec2 vSol;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vSol = (modelMatrix * vec4(position,1.)).xz;");
      s.fragmentShader = "uniform sampler2D tG; uniform vec4 uCave[14]; uniform int uNC; varying vec2 vSol;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n for (int i = 0; i < 14; i++) { if (i < uNC && distance(vSol, uCave[i].xy) < uCave[i].z) discard; }\n diffuseColor.rgb *= (.35 + 1.3*texture2D(tG, vSol*.19).r) * (.5 + texture2D(tG, vSol.yx*.031).r) * (.72 + .56*texture2D(tG, vSol*.0057).r);"); };
    this.formes = arbresLoin(); this.loin = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.prairie = new Prairie(scene, carte, matchMedia("(pointer: coarse)").matches);
    this.finesse = 1; this.frustum = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.boite = new THREE.Box3(); this.t = 0;
    this.#fond(); this.#eau();
  }
  /* la coupe : le terrain disparaît au-dessus de la galerie qu'on regarde (liste de cercles x, z, rayon) */
  coupe(cercles, ouvert = false) { cercles.slice(0, 14).forEach((c, i) => this.uCave.value[i].set(c.x, c.z, c.r, 0)); this.uNC.value = Math.min(14, cercles.length); }
  #fond() {
    const n = 256, g = new THREE.PlaneGeometry(DEMI * 2, DEMI * 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const H = new Float32Array(p.count), W1 = n + 1; for (let i = 0; i < p.count; i++) H[i] = this.carte.hauteur(p.getX(i), p.getZ(i));
    // sur les pentes, la maquette prend le point le plus bas des alentours : elle ne perce plus à travers les falaises
    const bas = i => { const a = i % W1, b = Math.floor(i / W1); let m = H[i]; for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) { const c = a + u, d = b + w; if (c >= 0 && d >= 0 && c < W1 && d < W1) m = Math.min(m, H[d * W1 + c]); } return H[i] - m > 2.2 ? m : H[i]; };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = H[i], b = this.carte.bois(x, z), hb = bas(i);
      couleurSol(this.carte, x, z, h, 0, c); if (h > .5 && b > .35) c.lerp(new THREE.Color(0x33471f), .55 * lisse(.35, .7, b));
      p.setY(i, h < 0 ? h - .4 : Math.max(hb - 1.6, .04)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); this.maquette = new THREE.Mesh(g, this.sol); this.scene.add(this.maquette);
    const jupe = new THREE.Mesh(new THREE.RingGeometry(DEMI * .99, 5200, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2).scale(1.414, 1, 1.414), new THREE.MeshLambertMaterial({ color: 0x4a5b33 })); jupe.position.y = -.2; this.scene.add(jupe);
  }
  #eau() {
    this.uEau = { value: 0 }; this.uCiel = { value: this.scene.background?.isColor ? this.scene.background : new THREE.Color(0xa9c4dc) };
    const m = new THREE.MeshStandardMaterial({ color: 0x24504f, roughness: .13, metalness: .05, transparent: true, opacity: .86 });
    m.onBeforeCompile = s => { s.uniforms.uT = this.uEau;
      s.vertexShader = "varying vec3 vM;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vM = (modelMatrix * vec4(position,1.)).xyz;");
      s.uniforms.uCiel = this.uCiel; s.uniforms.uCave = this.uCave; s.uniforms.uNC = this.uNC; s.fragmentShader = "uniform vec4 uCave[14]; uniform int uNC; uniform float uT; uniform vec3 uCiel; varying vec3 vM;\n" + s.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n for (int i = 0; i < 14; i++) if (i < uNC && distance(vM.xz, uCave[i].xy) < uCave[i].z + .6) discard;").replace("#include <opaque_fragment>", "float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 4.); outgoingLight = mix(outgoingLight, uCiel, .06 + .72 * fr); diffuseColor.a = mix(diffuseColor.a, 1., fr);\n#include <opaque_fragment>").replace("#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n vec2 q = vM.xz; float a = sin(q.x*1.7+uT*1.3)+sin(q.y*2.3-uT*1.1)+sin((q.x+q.y)*.9+uT*.7); float b = cos(q.y*1.9+uT)+cos((q.x-q.y)*2.7-uT*1.6); float f = 1.-smoothstep(40.,220.,length(vM-cameraPosition)); normal = normalize(normal + (viewMatrix*vec4(a*.025*f,0.,b*.03*f,0.)).xyz);"); };
    const e = new THREE.Mesh(new THREE.PlaneGeometry(10400, 10400).rotateX(-Math.PI / 2), m); e.position.y = -.02; e.receiveShadow = true; this.scene.add(e); this.eauMesh = e;
  }
  #semis(i, j, niveau) {
    const { carte } = this, r = hasard((i * 73856093) ^ (j * 19349663) ^ (carte.g * 83492791)), x0 = i * C - DEMI, z0 = j * C - DEMI, liste = [], loin = [];
    const libre = (x, z) => !this.degages?.some(d => Math.hypot(x - d.x, z - d.z) < d.R);
    const jeter = (n, fn) => { for (let k = 0; k < n; k++) { const x = x0 + r() * C, z = z0 + r() * C, u = r(), rot = r() * 6.3, e = r(), gr = Math.floor(r() * 1e6); const h = carte.hauteur(x, z), o = fn(x, z, h, u, e); if (o && libre(x, z)) liste.push({ x, y: h - .04, z, rot, ech: .85 + e * .35, graine: gr, ...o }); } };
    // les arbres sont les mêmes à toutes les distances : seule leur finesse change
    jeter(21, (x, z, h, u) => { if (h < .55 || h > (carte.hmax ?? 34) || u > carte.bois(x, z) * .95 + .025) return null; if (carte.arbre) return { nom: carte.arbre(x, z, h, u) }; const v = fbm(x * .018, 21, z * .018, carte.g); return { nom: h > 13 || v > .22 ? "pin" : v < -.2 ? "bouleau" : u < .04 ? "noisetier" : "chene" }; });
    if (niveau >= 2) { if (niveau === 2) { for (const o of liste) loin.push(o); return { liste: [], loin }; } }
    jeter(5, (x, z, h, u) => h > .3 && u < .12 + lisse(10, 30, h) * .4 ? { nom: ["rocher_rond", "rocher_bloc", "rocher_dalle"][Math.floor(u * 97) % 3], ech: .45 + u * 1.2 } : null);
    if (niveau === 1) return { liste, loin };
    jeter(16, (x, z, h, u) => { const b = carte.bois(x, z); return h > .5 && u < .12 + (1 - Math.abs(b - .45) * 2) * .35 ? { nom: u < .11 ? "noisetier" : "buisson", ech: .6 + u } : null; });
    jeter(3, (x, z, h, u) => h > .4 && u < carte.bois(x, z) * .5 ? { nom: u < .15 ? "arbre_mort" : "tronc_couche" } : null);
    jeter(330, (x, z, h, u, e) => h > .16 && u > carte.bois(x, z) * .65 && fbm(x * .12, 2, z * .12, carte.g) > -.22 ? { nom: "herbe", ech: .85 + e * .8 } : null);
    jeter(34, (x, z, h) => h > .18 && carte.bois(x, z) > .35 ? { nom: "fougere" } : null);
    jeter(60, (x, z, h) => h > -.28 && h < .38 ? { nom: "roseau" } : null);
    return { liste, loin };
  }
  #construire(i, j, niveau, cle) {
    const { carte } = this, x0 = i * C - DEMI, z0 = j * C - DEMI;
    let berge = false; for (let a = 0; a <= 8 && !berge; a++) for (let b = 0; b <= 8; b++) if (carte.hauteur(x0 + a * 4, z0 + b * 4) < .1) { berge = true; break; }   // les rives gardent leur finesse de loin
    const n = niveau === 0 ? 32 : niveau === 1 ? (berge ? 32 : 16) : berge ? 16 : 8, pas = C / n, groupe = new THREE.Group();
    const g = new THREE.PlaneGeometry(C, C, n + 2, n + 2).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), c = new THREE.Color(), nv = new V3();
    let haut = 0;
    for (let k = 0; k < p.count; k++) {
      const a = k % (n + 3), b = Math.floor(k / (n + 3)), bord = a === 0 || b === 0 || a === n + 2 || b === n + 2;          // une petite jupe cache les raccords
      const x = x0 + Math.min(Math.max(a - 1, 0), n) * pas, z = z0 + Math.min(Math.max(b - 1, 0), n) * pas, h = carte.hauteur(x, z), e = Math.max(pas, 1);
      nv.set(carte.hauteur(x - e, z) - carte.hauteur(x + e, z), 2 * e, carte.hauteur(x, z - e) - carte.hauteur(x, z + e)).normalize();
      couleurSol(carte, x, z, h, Math.hypot(nv.x, nv.z) / nv.y, c); haut = Math.max(haut, h);
      p.setXYZ(k, x, h - (bord ? 1.6 : 0), z); col.set([c.r, c.g, c.b], k * 3); nor.set([nv.x, nv.y, nv.z], k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.sol); m.receiveShadow = true; groupe.add(m);
    if (niveau < 3) {
      const { liste, loin } = this.#semis(i, j, niveau);
      if (liste.length) { const v = this.bib.planter(liste, this.saison ?? "ete", 4); if (niveau) v.children.forEach(o => o.castShadow = false); groupe.add(v); }
      // les arbres du fond : même essence, même saison que de près
      const FEUILLES = { printemps: [0x5f8238, 0x587a35], ete: [0x44602a, 0x3f5a2c], automne: [0xa86a22, 0x8f4a1c, 0x9a7a2a, 0x5c6a2c], hiver: [0x4c4238, 0x554a3f] }[this.saison ?? "ete"];
      for (const nom of ["pin", "chene", "bouleau", "noisetier"]) {
        const quels = loin.filter(o => o.nom === nom); if (!quels.length) continue; const nu = this.saison === "hiver" && nom !== "pin", im = new THREE.InstancedMesh(nu ? this.formes.nu : this.formes[nom], this.loin, quels.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), t = new V3(), cc = new THREE.Color(), haut = new V3(0, 1, 0);
        quels.forEach((o, k) => { const e = o.ech * (nu && nom === "noisetier" ? .45 : 1), v = (o.graine % 97) / 97; im.setMatrixAt(k, M.compose(t.set(o.x, o.y, o.z), q.setFromAxisAngle(haut, o.rot), s.set(e * (.88 + v * .3), e * (1.12 - v * .26), e * (.88 + v * .3)))); im.setColorAt(k, cc.set(nom === "pin" ? 0x2f4a30 : FEUILLES[o.graine % FEUILLES.length]).multiplyScalar(.82 + (o.graine % 100) / 270)); }); im.frustumCulled = false; groupe.add(im); }
    }
    return { i, j, niveau, cle, groupe, haut, vu: this.t };
  }
  #jeter(P) { this.scene.remove(P.groupe); P.groupe.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); }
  refaire() { for (const P of this.parcelles.values()) this.#jeter(P); this.parcelles.clear(); }
  /* à chaque image */
  voir(cam, foyer, dt, budget = 7) {
    this.t += dt; this.uEau.value += dt;
    cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.prairie.voir(cam, this.saison, this.finesse, this.foules ?? this.degages ?? [], false);
    const veut = [], portee = 640, p = cam.position;
    const i0 = Math.max(0, Math.floor((p.x - portee + DEMI) / C)), i1 = Math.min(N - 1, Math.floor((p.x + portee + DEMI) / C)), j0 = Math.max(0, Math.floor((p.z - portee + DEMI) / C)), j1 = Math.min(N - 1, Math.floor((p.z + portee + DEMI) / C));
    for (const P of this.parcelles.values()) P.groupe.visible = false;
    this.vues = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = i * C - DEMI, z = j * C - DEMI, cle = i * 1000 + j, P = this.parcelles.get(cle);
      const d = Math.hypot(x + 16 - p.x, z + 16 - p.z, (P?.haut ?? 6) - p.y); if (d > portee) continue;
      this.boite.min.set(x - 12, -4, z - 12); this.boite.max.set(x + C + 12, (P?.haut ?? 30) + 12, z + C + 12);
      const pres = Math.hypot(x + 16 - foyer.x, z + 16 - foyer.z) < 40;                    // une petite réserve autour du point regardé
      const champ = this.frustum.intersectsBox(this.boite); if (!champ && !pres) continue;
      const k = this.finesse, seuils = [0, 62 * k, 118 * k, 430 * k];
      let niveau = d < seuils[1] ? 0 : d < seuils[2] ? 1 : d < seuils[3] ? 2 : 3;
      if (P && P.niveau >= 0 && Math.abs(d - seuils[Math.max(niveau, P.niveau)]) < 8) niveau = P.niveau;            // pas de clignotement à la frontière
      if (P) { P.groupe.visible = champ; P.vu = this.t; if (champ) this.vues++; if (P.niveau === niveau) continue; }
      veut.push({ i, j, niveau, cle, score: d + (champ ? 0 : 500) + (P ? 60 : 0) });
    }
    veut.sort((a, b) => a.score - b.score); this.attente = veut.length;
    const debut = performance.now(); this.faites = 0;
    for (const v of veut) {
      if (this.faites && performance.now() - debut > budget) break;
      const vieux = this.parcelles.get(v.cle), P = this.#construire(v.i, v.j, v.niveau, v.cle);
      if (vieux) this.#jeter(vieux); else P.leve = 0;
      this.parcelles.set(v.cle, P); this.scene.add(P.groupe); this.faites++;
    }
    for (const P of this.parcelles.values()) if (P.leve !== undefined) { P.leve = Math.min(P.leve + dt * 2.4, 1); P.groupe.position.y = -1.4 * (1 - P.leve) ** 2; if (P.leve === 1) delete P.leve; }
    // la mémoire : on oublie ce qu'on n'a pas regardé depuis longtemps
    if (this.parcelles.size > 520) { const vieilles = [...this.parcelles.values()].filter(P => this.t - P.vu > 4).sort((a, b) => a.vu - b.vu).slice(0, this.parcelles.size - 460); for (const P of vieilles) { this.#jeter(P); this.parcelles.delete(P.cle); } }
  }
}
