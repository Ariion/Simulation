/* Sol modifiable + eau qui coule. Le sol est une grille de hauteurs.
   Rien n'est dessiné à la main : rivières, lacs, flaques et boue viennent de l'eau posée sur ce sol. */
import * as THREE from "three";
import { fbm } from "./moteur.js";

export const MATIERES = ["terre", "sable", "argile", "roche"];
/* Ce qu'un outil arrive à enlever (mètres de profondeur par coup). 0 = impossible. */
export const OUTILS = {
  mains:  { terre: .03, sable: .08, argile: .015, roche: 0, boue: .10 },
  baton:  { terre: .09, sable: .12, argile: .05,  roche: 0, boue: .13 },
  biface: { terre: .07, sable: .08, argile: .08,  roche: .004, boue: .08 },
};
const TALUS = { terre: .85, sable: .6, argile: 1.4, roche: 4, boue: .25 };   // pente maximale qui tient
const lim = t => t < 0 ? 0 : t > 1 ? 1 : t;

export class Sol {
  constructor(V, saison, N = 224) {
    this.V = V; this.N = N; this.T = V.TAILLE; this.l = V.TAILLE / (N - 1); const n = N * N;
    this.g = new Float32Array(n); this.g0 = new Float32Array(n); this.w = new Float32Array(n); this.m = new Float32Array(n);
    this.f = [0, 1, 2, 3].map(() => new Float32Array(n)); this.mat = new Uint8Array(n);
    this.base = new Float32Array(n * 3); this.journal = []; this.pluie = 0; this.sale = true; this.actifs = new Set(); this.saison = saison;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = this.x(i), z = this.x(j); this.g[k] = V.hauteur(x, z);
    }
    this.g0.set(this.g);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = this.x(i), z = this.x(j), y = this.g[k], p = V.pente(x, z), f = fbm(x * .11, 11, z * .11, V.graine);
      this.mat[k] = p > .75 + f * .3 || y > 11 + f * 4 ? 3 : y < V.EAU + .4 + f * .2 ? 1 : f > .32 ? 2 : 0;
      this.w[k] = Math.max(V.niveau(x, z) - y, 0); this.m[k] = this.w[k] > 0 ? 1 : lim((V.EAU + .45 - y) * 1.5 + V.humide);
    }
    this.#maillages();
  }
  x(i) { return -this.T / 2 + i * this.l; }
  idx(x, z) { const N = this.N, i = Math.round((x + this.T / 2) / this.l), j = Math.round((z + this.T / 2) / this.l);
    return Math.min(Math.max(j, 0), N - 1) * N + Math.min(Math.max(i, 0), N - 1); }
  #interp(a, x, z) {
    const N = this.N, u = Math.min(Math.max((x + this.T / 2) / this.l, 0), N - 1.001), v = Math.min(Math.max((z + this.T / 2) / this.l, 0), N - 1.001);
    const i = u | 0, j = v | 0, s = u - i, t = v - j, k = j * N + i;
    return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + N] * (1 - s) + a[k + N + 1] * s) * t;
  }
  hauteur(x, z) { return this.#interp(this.g, x, z); }
  eau(x, z) { return this.#interp(this.w, x, z); }
  matiere(x, z) { const k = this.idx(x, z); return this.m[k] > .55 && this.mat[k] !== 3 && this.mat[k] !== 1 ? "boue" : MATIERES[this.mat[k]]; }

  /* ----- terraformation ----- */
  #disque(x, z, R, fn) {
    const N = this.N, ci = Math.round((x + this.T / 2) / this.l), cj = Math.round((z + this.T / 2) / this.l), r = Math.ceil(R / this.l);
    for (let j = Math.max(cj - r, 1); j <= Math.min(cj + r, N - 2); j++) for (let i = Math.max(ci - r, 1); i <= Math.min(ci + r, N - 2); i++) {
      const d = Math.hypot(this.x(i) - x, this.x(j) - z) / R; if (d < 1) fn(j * N + i, Math.pow(1 - d * d, .8));
    }
  }
  /* Creuse avec un outil. Renvoie le volume de terre sorti (m3) : il faudra le poser quelque part. */
  creuser(x, z, R = 1, outil = "baton", plancher = -Infinity) {
    let vol = 0;
    this.#disque(x, z, R, (k, p) => {
      const nom = this.m[k] > .55 && this.mat[k] % 3 !== 0 ? MATIERES[this.mat[k]] : this.m[k] > .55 && this.mat[k] === 0 ? "boue" : MATIERES[this.mat[k]];
      const d = Math.max(Math.min(OUTILS[outil][nom] * p, this.g[k] - plancher), 0);
      this.g[k] -= d; vol += d * this.l * this.l; if (d > 0) this.actifs.add(k);
    });
    if (vol > 0) this.#noter("creuse", x, z, R, vol);
    return vol;
  }
  entasser(x, z, R = 1, vol = .3) {
    let somme = 0; this.#disque(x, z, R, (k, p) => somme += p); if (!somme) return 0;
    this.#disque(x, z, R, (k, p) => { this.g[k] += vol * p / somme / (this.l * this.l); this.actifs.add(k); });
    this.#noter("entasse", x, z, R, vol); return vol;
  }
  verser(x, z, R = 1.2, h = .15) { this.#disque(x, z, R, (k, p) => this.w[k] += h * p); }
  #noter(type, x, z, R, vol) {   // le serveur ne garde que la graine + ce journal
    const d = this.journal[this.journal.length - 1];
    if (d && d.type === type && Math.hypot(d.x - x, d.z - z) < .3) d.vol += vol; else this.journal.push({ type, x: +x.toFixed(2), z: +z.toFixed(2), R, vol });
    this.sale = true;
  }
  #eboulement() {               // les pentes trop raides s'écroulent : un tas s'étale, un trou dans le sable se referme
    const N = this.N, suite = new Set();
    for (const k of this.actifs) {
      if (k < N || k >= N * N - N) continue;
      const nom = this.m[k] > .75 && this.mat[k] === 0 ? "boue" : MATIERES[this.mat[k]];
      for (const o of [k - 1, k + 1, k - N, k + N]) {
        const dh = this.g[k] - this.g[o], max = TALUS[nom] * this.l;
        if (Math.abs(dh) > max && (Math.abs(this.g[k] - this.g0[k]) > .01 || Math.abs(this.g[o] - this.g0[o]) > .01)) {
          const t = (Math.abs(dh) - max) * .2 * Math.sign(dh); this.g[k] -= t; this.g[o] += t; suite.add(k); suite.add(o); this.sale = true;
        }
      }
    }
    this.actifs = suite;
  }

  /* ----- eau : modèle à tuyaux virtuels entre cases voisines ----- */
  pas(dt) {
    const { N, g, w, m, V } = this, [fo, fe, fn, fs] = this.f, l = this.l, k1 = dt * 9.8 * l * .9, a = l * l;
    for (let j = 1; j < N - 1; j++) for (let i = 1, k = j * N + 1; i < N - 1; i++, k++) {
      const h = g[k] + w[k];
      if (w[k] <= 0) { fo[k] = fe[k] = fn[k] = fs[k] = 0; continue; }
      let o = Math.max(0, fo[k] * .985 + k1 * (h - g[k - 1] - w[k - 1])), e = Math.max(0, fe[k] * .985 + k1 * (h - g[k + 1] - w[k + 1]));
      let n = Math.max(0, fn[k] * .985 + k1 * (h - g[k - N] - w[k - N])), s = Math.max(0, fs[k] * .985 + k1 * (h - g[k + N] - w[k + N]));
      const tot = (o + e + n + s) * dt;
      if (tot > w[k] * a) { const r = w[k] * a / tot; o *= r; e *= r; n *= r; s *= r; }
      fo[k] = o; fe[k] = e; fn[k] = n; fs[k] = s;
    }
    for (let j = 1; j < N - 1; j++) for (let i = 1, k = j * N + 1; i < N - 1; i++, k++) {
      const entre = fe[k - 1] + fo[k + 1] + fs[k - N] + fn[k + N], sort = fo[k] + fe[k] + fn[k] + fs[k];
      let v = w[k] + dt * (entre - sort) / a;
      if (this.pluie) v += this.pluie * dt;
      if (v > 0 && v < .12) v -= dt * (this.pluie ? 0 : .0006);          // les flaques sèchent, pas les lacs
      if (v < .012 && !this.pluie) v -= dt * .0008;                      // le sol boit les pellicules
      w[k] = v > 0 ? v : 0;
      if (w[k] > .006) m[k] = Math.min(1, m[k] + dt * 2); else if (m[k] > V.humide) m[k] -= dt * .006;
      if (this.pluie) m[k] = Math.min(1, m[k] + dt * .08);
    }
    // bords : la rivière entre d'un côté et sort de l'autre ; ailleurs l'eau quitte la carte
    for (let j = 0; j < N; j++) {
      for (const [bord, voisin, i, dn] of [[j * N, j * N + 1, 0, V.courant], [j * N + N - 1, j * N + N - 2, N - 1, -V.courant]]) {
        const z = this.x(j), dedans = Math.abs(z - V.riviere(this.x(i))) < V.largeur + 2;
        w[bord] = dedans ? Math.max(V.EAU + dn - g[bord], 0) : 0;
        if (dedans) w[voisin] = Math.max(V.EAU + dn - g[voisin], 0);
      }
      w[j] = 0; w[N * N - N + j] = 0;
    }
  }
  avancer(dt, pas = 2) { for (let i = 0; i < pas; i++) { this.pas(Math.min(dt, .033)); } if (this.actifs.size) this.#eboulement(); }

  /* ----- rendu ----- */
  #maillages() {
    const N = this.N, plan = () => { const g = new THREE.PlaneGeometry(this.T, this.T, N - 1, N - 1).rotateX(-Math.PI / 2); return g; };
    const gs = plan(), p = gs.attributes.position, V = this.V;
    gs.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * N * 3), 3));
    const C = h => new THREE.Color(h), h1 = C("#4c5a24"), h2 = C("#75782f"), sec = C("#9a8a4c"), terre = C("#6e5236"), sable = C("#a8936c"), argile = C("#9a6a46"), roc = C("#6f6a60"), neige = C("#c3ccd8"), roux = C("#8a6a2c");
    const c = new THREE.Color();
    for (let k = 0; k < N * N; k++) {
      const i = k % N, j = k / N | 0, x = this.x(i), z = this.x(j), y = this.g[k], n = fbm(x * .13, 2, z * .13, V.graine), f = fbm(x * .9, 4, z * .9, V.graine), mt = this.mat[k];
      c.copy(h1).lerp(h2, lim(n * 1.8 + .5)).lerp(sec, lim((fbm(x * .06, 6, z * .06, V.graine) - .15) * 3));
      if (this.saison === "automne") c.lerp(roux, .45 + f * .4);
      if (mt === 1) c.lerp(sable, .92); if (mt === 2) c.lerp(argile, lim(.5 + f));
      c.lerp(terre, lim((1 - Math.hypot(x - V.camp.x, z - V.camp.z) / 9 + f * .5) * 2));
      c.lerp(roc, mt === 3 ? .92 : lim((V.pente(x, z) - .55 + f * .25) * 3));
      if (this.saison === "hiver") c.lerp(neige, lim(.92 + f * .5 - Math.max(V.pente(x, z) - .5, 0)));
      c.multiplyScalar(1 + f * .22);
      this.base.set([c.r, c.g, c.b], k * 3);
    }
    const sm = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mesh = new THREE.Mesh(gs, sm); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    const ge = plan(); ge.setAttribute("prof", new THREE.BufferAttribute(new Float32Array(N * N), 1));
    this.matEau = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, ciel: { value: new THREE.Color(0x9fc0dd) }, jour: { value: 1 }, soleil: { value: new THREE.Vector3(0, 1, 0) }, gel: { value: this.saison === "hiver" ? 1 : 0 } }]),
      vertexShader: `attribute float prof; varying float vP; varying vec3 vM, vN;
        #include <fog_pars_vertex>
        void main(){ vP=prof; vN=normal; vM=(modelMatrix*vec4(position,1.)).xyz; vec4 mvPosition=viewMatrix*vec4(vM,1.); gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uT,jour,gel; uniform vec3 ciel,soleil; varying float vP; varying vec3 vM,vN;
        #include <fog_pars_fragment>
        void main(){ if(vP<.004) discard;
          vec2 q=vM.xz; vec2 r=vec2(sin(q.x*2.3-uT*2.2+sin(q.y*1.7))+.5*sin(q.x*5.1-uT*3.1+q.y*3.), cos(q.y*3.1+uT*1.3+q.x*.9)+.5*cos(q.y*6.7-uT*2.4));
          vec3 n=normalize(vN+vec3(r.x,0.,r.y)*.05); vec3 v=normalize(cameraPosition-vM);
          float fr=pow(1.-max(dot(n,v),0.),3.);
          vec3 peu=vec3(.13,.17,.08), fond=vec3(.012,.07,.085);
          vec3 c=mix(peu,fond,smoothstep(.04,.9,vP))*(.15+.85*jour);
          c=mix(c,ciel,.12+.75*fr);
          c+=pow(max(dot(reflect(-v,n),soleil),0.),120.)*jour*1.6;
          c=mix(c,vec3(.6,.7,.78)*(.2+.8*jour),gel*.3);
          float a=clamp(.35+vP*1.4+fr*.5,0.,.93)*smoothstep(.004,.03,vP);
          gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
    this.meshEau = new THREE.Mesh(ge, this.matEau); this.meshEau.frustumCulled = false; this.meshEau.renderOrder = 2;
    this.objet = new THREE.Group(); this.objet.add(this.mesh, this.meshEau); this.tour = 0; this.dessiner(true);
  }
  dessiner(force) {
    const { N, g, w, m, base, mat } = this; this.tour++;
    const pe = this.meshEau.geometry.attributes.position.array, pr = this.meshEau.geometry.attributes.prof.array, ne = this.meshEau.geometry.attributes.normal.array, deux = 2 * this.l;
    for (let k = 0; k < N * N; k++) {
      let y = g[k] + w[k], p = w[k];
      if (p < .004) {            // case sèche : on prolonge le niveau voisin pour un rivage net
        let s = 0, c = 0; for (const o of [k - 1, k + 1, k - N, k + N]) if (w[o] > .004) { s += g[o] + w[o]; c++; }
        y = c ? Math.min(s / c, g[k] - .004) : g[k] - .15; p = 0;
      }
      pe[k * 3 + 1] = y; pr[k] = p;
    }
    for (let j = 1; j < N - 1; j++) for (let i = 1, k = j * N + 1; i < N - 1; i++, k++) {
      let nx = pe[(k - 1) * 3 + 1] - pe[(k + 1) * 3 + 1], nz = pe[(k - N) * 3 + 1] - pe[(k + N) * 3 + 1];
      if (pr[k] < .03) nx = nz = 0;
      const d = Math.hypot(nx, deux, nz); ne[k * 3] = nx / d; ne[k * 3 + 1] = deux / d; ne[k * 3 + 2] = nz / d;
    }
    const a = this.meshEau.geometry.attributes; a.position.needsUpdate = a.prof.needsUpdate = a.normal.needsUpdate = true;
    const gm = this.mesh.geometry;
    if (force || this.sale) { const p = gm.attributes.position.array; for (let k = 0; k < N * N; k++) p[k * 3 + 1] = g[k]; gm.attributes.position.needsUpdate = true; gm.computeVertexNormals(); }
    if (force || this.sale || this.tour % 8 === 0) {
      const col = gm.attributes.color.array;
      for (let k = 0; k < N * N; k++) {
        let r = base[k * 3], v = base[k * 3 + 1], b = base[k * 3 + 2];
        const creuse = lim((this.g0[k] - g[k]) * 5), tas = lim((g[k] - this.g0[k]) * 5), frais = Math.max(creuse, tas);
        if (frais > 0 && mat[k] !== 3) { const t = mat[k] === 1 ? [.36, .27, .15] : mat[k] === 2 ? [.33, .13, .06] : [.15, .085, .042]; r += (t[0] - r) * frais; v += (t[1] - v) * frais; b += (t[2] - b) * frais; }
        const h = lim(m[k]);
        if (mat[k] !== 3 && mat[k] !== 1 && h > .45) { const t = lim((h - .45) * 2.2) * .85; r += (.060 - r) * t; v += (.036 - v) * t; b += (.020 - b) * t; }
        else { const t = 1 - h * .38; r *= t; v *= t; b *= t; }
        if (w[k] > .25) { const t = lim((w[k] - .25) * 1.2); r += (.025 - r) * t; v += (.032 - v) * t; b += (.022 - b) * t; }
        col[k * 3] = r; col[k * 3 + 1] = v; col[k * 3 + 2] = b;
      }
      gm.attributes.color.needsUpdate = true;
    }
    this.sale = false;
  }
  liberer() { this.mesh.geometry.dispose(); this.meshEau.geometry.dispose(); }
}
