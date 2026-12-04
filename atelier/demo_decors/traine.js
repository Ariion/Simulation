/* Tirer : une lanière passée sur l'épaule, et ce qu'on traîne derrière (un traîneau de perches, ou la peau seule).
   La lanière a une longueur fixe : molle, elle pend ; tendue, elle entraîne la charge. */
import * as THREE from "three";

const MAT = new THREE.MeshStandardMaterial({ color: 0x8a6538, roughness: .9 });
const HAUT = new THREE.Vector3(0, 1, 0), N = 14;

export class Corde {
  constructor(monde, r = .017) {
    this.m = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 1, 6), MAT, N + 2); this.m.frustumCulled = false; this.m.castShadow = true; monde.add(this.m);
    this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }
  #brin(i, a, b) { const d = this.b.subVectors(b, a), l = d.length() || 1e-4; this.q.setFromUnitVectors(HAUT, d.divideScalar(l)); this.M.compose(this.a.addVectors(a, b).multiplyScalar(.5), this.q, new THREE.Vector3(1, l * 1.04, 1)); this.m.setMatrixAt(i, this.M); }
  /* des mains, par-dessus l'épaule, jusqu'à l'attache. "mou" : de combien le milieu pend */
  tendre(p, attache, mou, S) {
    p.o.updateMatrixWorld(true); const os = n => p.o.getObjectByName(n).getWorldPosition(new THREE.Vector3());
    const ep = os("upperarmR"), main = os("handR"), g = os("handL");
    ep.lerp(os("chest"), .25); ep.y += .085 * p.o.scale.y;
    this.#brin(0, g, main); this.#brin(1, main, ep);
    let av = ep;
    for (let i = 1; i <= N; i++) { const u = i / N, q = new THREE.Vector3().lerpVectors(ep, attache, u); q.y -= mou * 4 * u * (1 - u); q.y = Math.max(q.y, S.hauteur(q.x, q.z) + .02); this.#brin(i + 1, av, q); av = q; }
    this.m.instanceMatrix.needsUpdate = true;
  }
  retirer() { this.m.removeFromParent(); this.m.dispose(); }
}

export class Traineau {
  constructor(atelier, monde, S) {
    this.S = S; this.o = atelier.copie("Traineau"); this.o.rotation.order = "YXZ"; monde.add(this.o);
    // les pièces dans l'ordre où on les assemble : les perches, puis chaque traverse et ses liens
    this.pieces = ["Perche_G", "Perche_D"].concat(...[1, 2, 3, 4].map(i => [`Traverse_${i}`, `Lien_${i}G`, `Lien_${i}D`])).map(n => this.o.getObjectByName(n));
    this.cordes = []; this.avant = new THREE.Vector3(); this.cap = 0; this.vitesse = 0;
    this.attaches = [new THREE.Vector3(.2, .33, 1.18), new THREE.Vector3(-.2, .33, 1.18)];   // bouts des perches (repère du traîneau)
  }
  montrer(f) { const n = Math.round(f * this.pieces.length); this.pieces.forEach((m, i) => { if (m) m.visible = i < n; }); }
  poser(x, z, cap) { this.cap = cap; this.avant.set(x + Math.sin(cap) * 1.15, 0, z + Math.cos(cap) * 1.15); this.#caler(); }
  get centre() { return new THREE.Vector3(this.avant.x - Math.sin(this.cap) * 1.15, 0, this.avant.z - Math.cos(this.cap) * 1.15); }
  #caler() {
    const S = this.S, c = this.centre, a = this.avant, ar = { x: 2 * c.x - a.x, z: 2 * c.z - a.z }, ha = S.hauteur(a.x, a.z), hr = S.hauteur(ar.x, ar.z);
    this.pente = -Math.atan2(ha - hr, 2.3); this.o.position.set(c.x, Math.max((ha + hr) / 2, S.hauteur(c.x, c.z)), c.z); this.o.rotation.set(this.pente, this.cap, 0); this.o.updateMatrixWorld(true);
  }
  monde_(i) { return this.attaches[i].clone().applyMatrix4(this.o.matrixWorld); }
  atteler(monde, gens) { this.gens = gens; this.cordes = gens.map(() => new Corde(monde)); }
  /* le point d'attache suit les tireurs, sans jamais s'éloigner de plus d'une longueur de lanière ; l'arrière traîne */
  suivre(dt) {
    if (!this.gens) return;
    const L = 1.25, m = new THREE.Vector3(); for (const p of this.gens) m.add(p.o.position); m.divideScalar(this.gens.length);
    const dx = m.x - this.avant.x, dz = m.z - this.avant.z, d = Math.hypot(dx, dz);
    if (d > L) { const c = this.centre; this.avant.x += dx / d * (d - L); this.avant.z += dz / d * (d - L); this.cap = Math.atan2(this.avant.x - c.x, this.avant.z - c.z); }
    this.#caler();
    this.gens.forEach((p, i) => { const k = this.gens.length > 1 ? (this.#cote(p) >= this.#cote(this.gens[1 - i]) ? 0 : 1) : 0; this.cordes[i].tendre(p, this.monde_(k), THREE.MathUtils.clamp((L - d) * .8, .015, .45), this.S); });
  }
  #cote(p) { return (p.o.position.x - this.avant.x) * Math.cos(this.cap) - (p.o.position.z - this.avant.z) * Math.sin(this.cap); }
  /* les deux perches creusent chacune leur ornière */
  tracer(traces, memo) { const c = this.centre; for (const [k, s] of [["g", 1], ["d", -1]]) traces.trainer(this.S, memo[k] ??= {}, c.x - Math.sin(this.cap) * 1.0 + Math.cos(this.cap) * .38 * s, c.z - Math.cos(this.cap) * 1.0 - Math.sin(this.cap) * .38 * s, .24); }
  lacher() { this.gens = null; this.cordes.forEach(c => c.retirer()); this.cordes = []; }
}

/* la force vient par à-coups : un à chaque poussée de jambe */
export const effort = p => { const a = p.act.Tirer, u = a.time / a.getClip().duration; return .35 + .65 * Math.abs(Math.sin(u * Math.PI * 2)); };
