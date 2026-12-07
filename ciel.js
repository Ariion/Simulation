/* Le ciel qui change : pluie, neige, éclairs, brume. Tout vient de la météo du monde (meteo.js), rien n'est décidé ici. */
import * as THREE from "three";
const BOITE = 54;

export class Ciel {
  constructor(scene, mobile) {
    this.m = { pluie: 0, neige: 0, orage: 0, vent: 0, nuage: 0, brume: 0, temp: .5, tempete: 0 }; this.eclair = 0; this.delai = 6; this.coup = 0; this.t = 0;
    const N = mobile ? 1600 : 3600, M = mobile ? 700 : 1600, pos = new Float32Array(N * 6), fin = new Float32Array(N * 2), al = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(), r = Math.random(); for (let k = 0; k < 2; k++) { pos.set([x, y, z], i * 6 + k * 3); fin[i * 2 + k] = k; al[i * 2 + k] = r; } }
    const gp = new THREE.BufferGeometry(); gp.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gp.setAttribute("aFin", new THREE.BufferAttribute(fin, 1)); gp.setAttribute("aR", new THREE.BufferAttribute(al, 1));
    this.u = { uT: { value: 0 }, uI: { value: 0 }, uVent: { value: 0 }, uCam: { value: new THREE.Vector3() }, uLum: { value: 1 } };
    this.pluie = new THREE.LineSegments(gp, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, fog: false,
      vertexShader: `uniform float uT,uI,uVent; uniform vec3 uCam; attribute float aFin,aR; varying float vA;
        void main(){ vec3 b=position*${BOITE.toFixed(1)}; float y=mod(b.y-uT*(24.0+aR*8.0),${BOITE.toFixed(1)});
          vec3 w=vec3(uCam.x+mod(b.x-uCam.x+${(BOITE / 2).toFixed(1)},${BOITE.toFixed(1)})-${(BOITE / 2).toFixed(1)}, uCam.y-14.0+y, uCam.z+mod(b.z-uCam.z+${(BOITE / 2).toFixed(1)},${BOITE.toFixed(1)})-${(BOITE / 2).toFixed(1)});
          w.x+=(y-20.0)*uVent*.12; w+=vec3(uVent*.5,1.0,0.0)*aFin*(1.1+uVent);
          vA=step(aR,uI)*(.7-aFin*.5); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`,
      fragmentShader: "uniform float uLum; varying float vA; void main(){ if(vA<.01) discard; gl_FragColor=vec4(vec3(.8,.87,.95)*uLum,vA); }" }));
    this.pluie.frustumCulled = false; this.pluie.visible = false; scene.add(this.pluie);
    this.un = { ...this.u, uI: { value: 0 } };
    const gn = new THREE.BufferGeometry(), pn = new Float32Array(M * 3), rn = new Float32Array(M); for (let i = 0; i < M * 3; i++) pn[i] = Math.random(); for (let i = 0; i < M; i++) rn[i] = Math.random();
    gn.setAttribute("position", new THREE.BufferAttribute(pn, 3)); gn.setAttribute("aR", new THREE.BufferAttribute(rn, 1));
    this.neige = new THREE.Points(gn, new THREE.ShaderMaterial({ uniforms: this.un, transparent: true, depthWrite: false, fog: false,
      vertexShader: `uniform float uT,uI,uVent; uniform vec3 uCam; attribute float aR; varying float vA;
        void main(){ vec3 b=position*${BOITE.toFixed(1)}; float y=mod(b.y-uT*(1.6+aR*1.2),${BOITE.toFixed(1)});
          vec3 w=vec3(uCam.x+mod(b.x-uCam.x+${(BOITE / 2).toFixed(1)}+sin(uT*.7+aR*40.0)*1.5+uT*uVent*2.0,${BOITE.toFixed(1)})-${(BOITE / 2).toFixed(1)}, uCam.y-14.0+y, uCam.z+mod(b.z-uCam.z+${(BOITE / 2).toFixed(1)}+cos(uT*.5+aR*30.0)*1.5,${BOITE.toFixed(1)})-${(BOITE / 2).toFixed(1)});
          vec4 mv=viewMatrix*vec4(w,1.0); vA=step(aR,uI); gl_PointSize=min(14.0,(40.0+aR*30.0)/max(-mv.z,1.0)); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: "uniform float uLum; varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(vA<.01||d>.5) discard; gl_FragColor=vec4(vec3(.95,.97,1.)*uLum,(1.-d*2.)*.9); }" }));
    this.neige.frustumCulled = false; this.neige.visible = false; scene.add(this.neige);
  }
  /* rapproche doucement l'affichage de la météo réelle */
  suivre(cible, dt) { const k = Math.min(1, dt * 1.6); for (const n in this.m) this.m[n] += (cible[n] - this.m[n]) * k; }
  /* à chaque image : place les gouttes, déclenche les éclairs. Renvoie la force de l'éclair (0 à 1). */
  voir(cam, dt, vitesse, lum) {
    const m = this.m; this.t += dt * Math.min(vitesse, 3); const u = this.u;
    u.uT.value = this.t; u.uCam.value.copy(cam.position); u.uVent.value = m.vent * .8; u.uLum.value = .35 + lum * .65;
    u.uI.value = Math.min(1, m.pluie * 1.25); this.pluie.visible = m.pluie > .04; this.neige.visible = m.neige > .04;
    this.un.uI.value = Math.min(1, m.neige * 1.25);
    this.eclair = Math.max(0, this.eclair - dt * 4.5);
    if (m.orage > .35 && vitesse < 20) { this.delai -= dt; if (this.delai < 0) { this.eclair = 1; this.coup = (this.coup + 1) % 3; this.delai = this.coup ? .22 + Math.random() * .2 : 5 + Math.random() * 11; } }
    return this.eclair;
  }
}
