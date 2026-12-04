/* Le feu : étincelles, braise, flammes, fumée. La pluie le noie, le bois mouillé refuse de prendre.
   Ici : l'état physique du foyer. Qui SAIT l'allumer, et comment ça se transmet, reste à écrire. */
import * as THREE from "three";

function pastille() {          // texture ronde et douce, dessinée à la volée
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, "rgba(255,255,255,1)"); d.addColorStop(.45, "rgba(255,255,255,.55)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Foyer {
  constructor(ombres) {
    this.objet = new THREE.Group(); const tex = pastille(), alea = Math.random;
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, ...o });
    const pierre = new THREE.IcosahedronGeometry(1, 1), p = pierre.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .22 * Math.sin(x * 7 + z * 5) * Math.cos(y * 6); p.setXYZ(i, x * k, y * k, z * k); }
    pierre.computeVertexNormals();
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, m = new THREE.Mesh(pierre, std(i % 3 ? 0x6b655b : 0x55504a, { flatShading: true })); m.scale.set(.11 + .03 * Math.sin(i * 9), .08, .1); m.position.set(Math.cos(a) * .46, .04, Math.sin(a) * .46); m.rotation.y = i * 2.1; m.castShadow = m.receiveShadow = true; this.objet.add(m); }
    const cendre = new THREE.Mesh(new THREE.CircleGeometry(.42, 24).rotateX(-Math.PI / 2), std(0x2a2724)); cendre.position.y = .025; cendre.receiveShadow = true; this.objet.add(cendre);
    this.braise = std(0x1a120c, { emissive: 0xff4a08, emissiveIntensity: 0 });
    this.bois = [];
    const buche = new THREE.CylinderGeometry(.028, .042, .58, 7);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, m = new THREE.Mesh(buche, std(0x3a2514)); m.position.set(Math.cos(a) * .13, .13, Math.sin(a) * .13); m.rotation.set(0, -a, 1.12); m.castShadow = true; this.objet.add(m); this.bois.push(m); }
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(pierre, this.braise); m.scale.setScalar(.022 + alea() * .028); m.position.set((alea() - .5) * .32, .05, (alea() - .5) * .32); this.objet.add(m); }
    const sprites = (n, mat) => Array.from({ length: n }, () => { const s = new THREE.Sprite(mat.clone()); s.userData = { age: alea() }; s.visible = false; this.objet.add(s); return s; });
    const add = { map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.flammes = sprites(46, new THREE.SpriteMaterial(add));
    this.fumee = sprites(26, new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: 0x8d8a86 }));
    this.etincelles = sprites(40, new THREE.SpriteMaterial({ ...add, color: 0xffd27a })); this.etincelles.forEach(s => s.userData = { age: 9, v: new THREE.Vector3() });
    this.lumiere = new THREE.PointLight(0xff8c3a, 0, 22, 1.7); this.lumiere.position.y = .75; this.lumiere.castShadow = ombres; this.lumiere.shadow.mapSize.set(512, 512); this.lumiere.shadow.bias = -.004; this.lumiere.shadow.normalBias = .05; this.objet.add(this.lumiere);
    this.chaleur = 0; this.reserve = 1; this.humidite = 0; this.t = 0; this.etat = "éteint";
  }
  allume(force = 1) { this.chaleur = force; this.reserve = 1; }
  eteindre() { this.chaleur = 0; }
  etincelle(depuis) {      // un coup de silex sur la pyrite
    let n = 0; for (const s of this.etincelles) if (s.userData.age > .5 && n < 9) { n++; s.userData.age = Math.random() * .15; s.position.copy(depuis); s.userData.v.set((Math.random() - .5) * 1.1, .2 + Math.random() * .7, (Math.random() - .5) * 1.1); s.visible = true; }
  }
  /* souffler sur la braise : elle ne prend que si l'amadou et le bois sont assez secs */
  attiser(dt) { if (this.humidite > .35) return false; this.chaleur = Math.min(1, this.chaleur + dt * (this.chaleur < .04 ? .05 : .2)); return true; }
  avancer(dt, pluie) {
    this.t += dt; const t = this.t;
    this.humidite = Math.max(0, Math.min(1, this.humidite + (pluie ? dt * .25 : -dt * .035)));
    if (this.chaleur > 0) {
      if (pluie) this.chaleur -= dt * .11;
      else if (this.chaleur > .3 && this.reserve > 0) this.chaleur = Math.min(1, this.chaleur + dt * .12);      // la flamme gagne le bois
      else if (this.chaleur <= .3) this.chaleur -= dt * .006;                                                    // une braise seule meurt lentement
      if (this.reserve <= 0) this.chaleur -= dt * .02;
      this.reserve -= dt * .0025 * this.chaleur;
      if (this.chaleur < 0) this.chaleur = 0;
    }
    const c = this.chaleur, f = Math.max(0, (c - .22) / .78);
    this.etat = f > .05 ? "flammes" : c > .01 ? "braise" : this.humidite > .35 ? "bois mouillé" : "éteint";
    this.braise.emissiveIntensity = c > 0 ? (.4 + 2.2 * Math.min(1, c * 3)) * (.85 + .15 * Math.sin(t * 5)) : 0;
    this.bois.forEach(m => m.material.color.setHex(this.humidite > .35 ? 0x20150c : 0x3a2514));
    this.lumiere.intensity = (c * 3 + f * 24) * (1 - .65 * (this.jour ?? 0)) * (1 + Math.sin(t * 11) * .07 + Math.sin(t * 23.7) * .05);
    this.flammes.forEach((s, i) => { const u = s.userData; u.age += dt * (1.2 + (i % 5) * .17); if (u.age >= 1) { u.age %= 1; u.x = (Math.random() - .5) * .3; u.z = (Math.random() - .5) * .3; }
      s.visible = f > .02; if (!s.visible) return; const a = u.age, e = (.1 + .2 * f) * (1 - a * .75);
      s.position.set((u.x || 0) * (1 - a * .8) + Math.sin(t * 6 + i) * .025 * a, .1 + a * (.22 + .66 * f), (u.z || 0) * (1 - a * .8)); s.scale.set(e, e * 1.6, 1);
      s.material.color.setRGB(1, .72 - a * .58, .25 - a * .24); s.material.opacity = Math.sin(Math.PI * Math.min(a * 1.15, 1)) * .75 * Math.min(1, f * 3); });
    const fume = c > .005 || (pluie && this.humidite < .8 && c > 0) ? Math.min(1, .35 + c + this.humidite * c) : 0;
    this.fumee.forEach((s, i) => { const u = s.userData; u.age += dt * (.16 + (i % 4) * .015); if (u.age >= 1) { u.age %= 1; u.vif = fume; }
      s.visible = (u.vif || 0) > 0; if (!s.visible) return; const a = u.age;
      s.position.set(a * a * 1.3 + Math.sin(t * .7 + i * 2) * .18 * a, .45 + a * 3.6, a * .4 + Math.cos(t * .6 + i) * .15 * a); s.scale.setScalar(.2 + a * 1.1); s.material.opacity = .3 * u.vif * Math.sin(Math.PI * a); });
    for (const s of this.etincelles) { const u = s.userData; if (u.age > .5) { s.visible = false; continue; } u.age += dt; u.v.y -= dt * 3.5; s.position.addScaledVector(u.v, dt); s.scale.setScalar(.045 * (1 - u.age * 1.4)); s.material.opacity = 1 - u.age * 1.8; }
  }
}
