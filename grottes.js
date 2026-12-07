/* Les grottes et abris sous roche : un dôme de calcaire ouvert vers l'aval, des blocs autour, un sol de peaux au fond.
   Leur place vient de la carte (carte.grottes()), la même pour tous. */
import * as THREE from "three";
export class Grottes {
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
