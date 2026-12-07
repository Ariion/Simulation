/* La Terre vue de l'espace, et la plongée vers la région. */
import * as THREE from "three";
const rad = THREE.MathUtils.degToRad;
export const REGION = { lat: 49.2, lon: -.3 };
export const direction = (lat, lon) => new THREE.Vector3(Math.cos(rad(lat)) * Math.cos(rad(lon)), Math.sin(rad(lat)), -Math.cos(rad(lat)) * Math.sin(rad(lon)));
const lisse = (a, b, t) => { t = Math.min(Math.max((t - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

const VERT = "varying vec2 vUv; varying vec3 vN, vP; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }";
const FRAG = `
uniform sampler2D tC, tN, tM, tR; uniform vec3 uS; uniform float uNu, uProche, uRegion; varying vec2 vUv; varying vec3 vN, vP;
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  vec3 T = normalize(cross(vec3(0.,1.,0.), N)), B = cross(N, T);
  vec3 t = texture2D(tN, vUv).xyz*2.-1.; vec3 n = normalize(T*t.x*.8 + B*t.y*.8 + N*t.z);
  vec3 col = texture2D(tC, vUv).rgb; float eau = texture2D(tM, vUv).r;
  #ifdef LOUPE
  vec2 u = vec2((vUv.x*360.-180.+9.)/20., (vUv.y*180.-90.-41.)/17.5); vec4 r = texture2D(tR, u);
  col = mix(col, r.rgb, r.a*uRegion*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.)); eau *= 1. - r.a*uRegion*.6;
  #endif
  float s = dot(N, uS), jour = smoothstep(-.12, .22, s), d = max(dot(n, uS), 0.);
  vec2 un = vUv + vec2(uNu, 0.);
  float ombre = texture2D(tM, un + vec2(-.0022, .0012)).g*(1.-uProche);
  vec3 c = col*(d*1.45*(1.-ombre*.45))*jour + col*vec3(.018,.03,.07);
  vec3 H = normalize(uS+V); c += vec3(1.,.88,.66)*pow(max(dot(N,H),0.), 90.)*eau*.9*jour + vec3(.3,.45,.6)*pow(max(dot(N,H),0.), 12.)*eau*.12*jour;
  float nu = texture2D(tM, un).g*(1.-uProche);
  vec3 cn = mix(vec3(1.,.55,.34), vec3(1.,.99,.97), smoothstep(0.,.45,s))*(max(s,0.)*1.1+.03*jour) + vec3(.012,.018,.04);
  c = mix(c, cn, nu*.94);
  float bord = pow(1.-max(dot(N,V),0.), 2.6);
  c = mix(c, vec3(.28,.55,1.)*(jour*.95+.02), bord*.85*(1.-uProche*.6));
  c += vec3(1.,.42,.2)*bord*smoothstep(.28,0.,abs(s-.04))*.45;
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Espace {
  constructor(rendu) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .002, 400); this.t = 0; this.p = -1; this.rendu = rendu;
    const L = new THREE.TextureLoader(), tx = (f, srgb) => new Promise(ok => L.load(f, t => { t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; ok(t); }));
    this.pret = Promise.all([tx("terre.jpg", 1), tx("terre_n.jpg"), tx("terre_masques.jpg"), tx("region.webp", 1)]).then(([C, N, M, R]) => { R.wrapS = THREE.ClampToEdgeWrapping; this.#monter(C, N, M, R); });
    this.d = direction(REGION.lat, REGION.lon);
    this.soleil = this.d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), .85).add(new THREE.Vector3(0, -.12, 0)).normalize();
    this.#etoiles();
  }
  #monter(C, N, M, R) {
    this.u = { tC: { value: C }, tN: { value: N }, tM: { value: M }, tR: { value: R }, uS: { value: this.soleil }, uNu: { value: 0 }, uProche: { value: 0 }, uRegion: { value: 0 } };
    this.terre = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, defines: { LOUPE: 1 } })); this.scene.add(this.terre);
    const halo = new THREE.ShaderMaterial({ uniforms: { uS: { value: this.soleil }, uF: { value: 1 } }, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      vertexShader: VERT,
      fragmentShader: "uniform vec3 uS; uniform float uF; varying vec3 vN, vP; varying vec2 vUv; void main(){ vec3 V = normalize(cameraPosition - vP); float k = dot(-normalize(vN), V); float a = pow(clamp(k/.42,0.,1.), 2.4); float j = smoothstep(-.35,.45,dot(normalize(vN),uS)); vec3 c = mix(vec3(1.,.4,.18), vec3(.3,.58,1.), smoothstep(-.05,.35,dot(normalize(vN),uS))); gl_FragColor = vec4(c*a*j*1.35*uF, 1.); }" });
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(1.11, 96, 64), halo); this.scene.add(this.halo);
    // le repère : deux anneaux qui battent sur la région
    this.repere = new THREE.Group(); this.anneaux = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffb054, transparent: true, side: THREE.DoubleSide, depthWrite: false })); this.repere.add(m); return m; });
    this.repere.position.copy(this.d).multiplyScalar(1.004); this.repere.lookAt(this.d.clone().multiplyScalar(2)); this.scene.add(this.repere);
    const lune = new THREE.Mesh(new THREE.SphereGeometry(.2, 40, 30), new THREE.MeshStandardMaterial({ color: 0x9b9890, roughness: 1 }));
    const p = lune.geometry.attributes.position, v = new THREE.Vector3(), col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = .78 + .22 * Math.sin(v.x * 7 + Math.sin(v.y * 9)) * Math.sin(v.z * 11 + v.y * 4) + .1 * Math.sin(v.x * 23) * Math.sin(v.y * 19 + v.z * 17); col.set([k, k, k * .97], i * 3); }
    lune.geometry.setAttribute("color", new THREE.BufferAttribute(col, 3)); lune.material.vertexColors = true; this.lune = lune; this.scene.add(lune);
    const l = new THREE.DirectionalLight(0xfff2de, 2.6); l.position.copy(this.soleil); this.scene.add(l, new THREE.AmbientLight(0x223048, .35));
  }
  #etoiles() {
    let g = 12345; const r = () => (g = (g * 16807) % 2147483647) / 2147483647;
    const couche = (n, taille, force, bande) => { const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.9, .3, .55)), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) { const a = r() * 6.283, y = bande ? (r() + r() + r() - 1.5) * .24 : r() * 2 - 1, k = Math.sqrt(1 - y * y); v.set(Math.cos(a) * k, y, Math.sin(a) * k); if (bande) v.applyQuaternion(q); v.multiplyScalar(150 + r() * 20); pos.set([v.x, v.y, v.z], i * 3);
        const t = r(), f = force * (.25 + r() ** 3 * .9); col.set(t < .15 ? [f, f * .8, f * .62] : t < .3 ? [f * .7, f * .8, f] : [f, f, f], i * 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      this.scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: taille, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); };
    const dpr = Math.min(devicePixelRatio, 2);
    couche(2600, 1.25 * dpr, .9); couche(120, 2.6 * dpr, 1); couche(9000, 1 * dpr, .3, true);
    // la lueur de la Voie lactée
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), d = x.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, "rgba(150,165,215,.5)"); d.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = d; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.9, .3, .55));
    for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283 + r() * .1, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, opacity: .07 + r() * .1, color: i % 5 ? 0xaab8e8 : 0xe8c9a8, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.position.set(Math.cos(a), (r() - .5) * .09, Math.sin(a)).applyQuaternion(q).multiplyScalar(140); s.scale.setScalar(22 + r() * 34); this.scene.add(s); }
  }
  /* tourne le globe vers une autre région (net : tout de suite) */
  viser(lat, lon, net) {
    this.cible = direction(lat, lon); if (this.p >= 0) return;
    if (net || !this.terre) { this.d.copy(this.cible); this.#poser(); }
  }
  #poser() {
    this.soleil.copy(this.d).applyAxisAngle(new THREE.Vector3(0, 1, 0), .85).add(new THREE.Vector3(0, -.12, 0)).normalize();
    if (!this.repere) return; this.repere.position.copy(this.d).multiplyScalar(1.004); this.repere.lookAt(this.d.clone().multiplyScalar(2));
  }
  taille(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.large = w / h; }
  plonger() { if (this.p < 0) { this.p = 0; this.depart = this.cam.position.clone(); this.vise0 = this.vise.clone(); this.haut0 = this.cam.up.clone(); } }
  /* renvoie l'avancement de la plongée (-1 tant qu'on est au menu) */
  avancer(dt) {
    this.t += dt; if (!this.terre) return -1;
    this.u.uNu.value = this.t * .0016;
    this.anneaux.forEach((a, i) => { const k = (this.t * .55 + i * .5) % 1; a.scale.setScalar(.008 + k * .03); a.material.opacity = (1 - k) * .95; });
    const la = this.t * .016 + 1.9; this.lune.position.set(Math.cos(la) * 4.4, .9 + Math.sin(la * .7) * .3, Math.sin(la) * 4.4);
    const Y = new THREE.Vector3(0, 1, 0), etroit = this.large < 1;
    if (this.p < 0) {                                                   // au menu : on tourne lentement autour
      if (this.cible && this.d.distanceTo(this.cible) > .0005) { this.d.lerp(this.cible, 1 - Math.exp(-dt * 2.4)).normalize(); this.#poser(); }
      const dist = etroit ? 6.1 : 4.6, balance = Math.sin(this.t * .07) * .32 - .12;
      this.cam.position.copy(this.d).applyAxisAngle(Y, balance).add(new THREE.Vector3(0, -.2, 0)).normalize().multiplyScalar(dist);
      this.vise = new THREE.Vector3(0, etroit ? .02 : .04, 0); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.vise); this.repere.visible = true; return -1;
    }
    this.p = Math.min(this.p + dt / 6.5, 1); const p = this.p, tourne = lisse(0, .55, p), alt0 = this.depart.length() - 1;
    const alt = alt0 * Math.pow(.052 / alt0, lisse(0, 1, p));
    const dir = this.depart.clone().normalize().lerp(this.d, tourne).normalize();
    this.cam.position.copy(dir).multiplyScalar(1 + alt);
    this.cam.lookAt(this.vise0.clone().lerp(this.d.clone().multiplyScalar(lisse(.1, .7, p)), lisse(0, .5, p)));
    this.u.uRegion.value = lisse(.35, .65, p); this.u.uProche.value = lisse(.55, .9, p); this.halo.material.uniforms.uF.value = 1 - lisse(.4, .8, p);
    this.repere.scale.setScalar(Math.max(alt / 1.6, .09)); this.repere.visible = p < .93;
    // le soleil se lève sur la région pendant la descente
    this.u.uS.value.copy(this.soleil).lerp(this.d.clone().applyAxisAngle(Y, .45).add(new THREE.Vector3(0, .1, 0)).normalize(), lisse(0, .7, p)).normalize();
    return p;
  }
}
