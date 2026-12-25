/* Fondre un décor immobile : toutes les pièces d'une même matière deviennent un seul objet. Moins d'appels de dessin, donc plus fluide sur téléphone. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function fondre(pieces, racine) {
  racine.updateWorldMatrix(true, true); const inv = racine.matrixWorld.clone().invert(), lots = new Map();
  for (const p of pieces) p.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh) return; let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const a of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(a)) g.deleteAttribute(a); if (!g.attributes.normal) g.computeVertexNormals(); g.morphAttributes = {};
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); const k = m.material.uuid + (m.castShadow ? 1 : 0) + (g.attributes.color ? "c" : ""); let l = lots.get(k); if (!l) lots.set(k, l = { m, L: [] }); l.L.push(g); });
  const G = new THREE.Group(); for (const { m, L } of lots.values()) { const g = mergeGeometries(L); if (!g) return null; const x = new THREE.Mesh(g, m.material); x.castShadow = m.castShadow; x.receiveShadow = true; G.add(x); } return G;
}
