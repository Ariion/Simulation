/* Les individus. Chacun naît avec des traits : taille, corpulence, muscles, visage, peau, cheveux.
   Un enfant reçoit un mélange de ceux de ses parents, avec un peu de hasard. */
import * as THREE from "three";

const TRAITS = {       // [moyenne, écart, min, max] : le dosage des formes clés fabriquées dans Blender
  Corpulence: [-.05, .45, -.75, 1], Muscle: [.15, .45, -.6, 1.3], Ventre: [.05, .3, -.2, 1], Carrure: [0, .5, -.8, 1], Hanches: [0, .45, -.7, 1],
  Machoire: [0, .55, -.9, 1.2], Menton: [0, .55, -.9, 1.1], Arcade: [.1, .5, -.8, 1.2], Nez: [0, .6, -.9, 1.2], Pommettes: [0, .6, -.9, 1.2], VisageLong: [0, .55, -1, 1], Levres: [0, .55, -.8, 1.1],
  Cheveux: [0, .65, -1, 1.2], Volume: [0, .6, -.8, 1.2], Barbe: [0, .6, -.9, 1.1],
};
const SEXE = { homme: { Muscle: .25, Carrure: .15, Arcade: .2, Machoire: .15 }, femme: { Muscle: -.2, Hanches: .3, Arcade: -.35, Machoire: -.2 }, enfant: { Muscle: -.35, Ventre: .15, Arcade: -.45, Machoire: -.35, Nez: -.2 } };
const POILS = [[1, 1, 1], [1, 1, 1], [.55, .55, .6], [1.9, 1.35, 1], [2.9, 1.9, 1.15], [4, 2.3, 1.2]];     // noir, noir, jais, brun, châtain, roux sombre
/* l'époque se lit sur les visages : chez Homo heidelbergensis, des arcades très hautes en bourrelet, un visage large, un nez large, pas de menton, un corps trapu et robuste
   (mâchoire de Mauer sans menton, tibias épais). On décale les formes au moment de les montrer, sans toucher à ce qui se transmet. */
const ERE = { Arcade: .62, Menton: -.62, Machoire: .3, Nez: .3, Pommettes: -.12, VisageLong: .12, Muscle: .28, Carrure: .38, Corpulence: .1, Hanches: .08 };
let ereK = 1;
export const fixerEre = an0 => { ereK = an0 == null ? 0 : an0 >= 300000 ? .8 : 1; };
export const tailleEre = () => .028 * ereK;
const miens = new WeakSet();
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const normal = r => (r() + r() + r() - 1.5) * 1.4;

/* parents : deux jeux de traits, ou rien (premier de la lignée) */
export function naitre(r, genre, parents) {
  const g = { genre, forme: {} };
  const heriter = (de, moy, ecart) => parents ? (r() < .5 ? parents[0] : parents[1])[de[0]]?.[de[1]] ?? moy : moy;
  for (const [n, [m, e, a, b]] of Object.entries(TRAITS)) {
    let v = m + normal(r) * e;
    if (parents) { const k = .25 + r() * .5; v = parents[0].inne[n] * k + parents[1].inne[n] * (1 - k) + normal(r) * e * .35; }
    g.forme[n] = v;
  }
  g.inne = { ...g.forme };                                    // ce qui se transmet, avant les effets du sexe et de l'âge
  for (const [n, d] of Object.entries(SEXE[genre])) g.forme[n] += d;
  for (const [n, [, , a, b]] of Object.entries(TRAITS)) g.forme[n] = lim(g.forme[n], a, b);
  if (genre !== "homme") g.forme.Barbe = 0;
  const melange = (cle, e, a, b) => lim(parents ? (parents[0][cle] + parents[1][cle]) / 2 + normal(r) * e * .5 : normal(r) * e, a, b);
  g.grandeur = melange("grandeur", .045, -.085, .085);
  g.teinte = melange("teinte", .13, -.26, .26);
  g.poil = parents && r() < .85 ? parents[r() < .5 ? 0 : 1].poil : Math.floor(r() * POILS.length);
  g.gris = !parents && genre !== "enfant" && r() < .12 ? .55 + r() * .35 : 0;
  g.cuir = .8 + r() * .45;
  return g;
}

/* l'enfant devenu grand : ses traits de naissance, avec cette fois les effets du sexe */
export function murir(e, genre) {
  const g = { ...e, genre, forme: { ...e.inne } };
  for (const [n, d] of Object.entries(SEXE[genre])) g.forme[n] += d;
  for (const [n, [, , a, b]] of Object.entries(TRAITS)) g.forme[n] = lim(g.forme[n], a, b);
  if (genre !== "homme") g.forme.Barbe = 0;
  return g;
}

/* donne ces traits à un personnage (p.o : sa copie du modèle) */
export function incarner(p, g) {
  p.genes = g; p.o.scale.setScalar(1 + g.grandeur + tailleEre());
  p.o.traverse(m => {
    if (!m.isMesh) return;
    if (m.morphTargetDictionary) for (const [n, v] of Object.entries(g.forme)) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = lim(v + (ERE[n] ?? 0) * ereK * (g.genre === "enfant" ? .45 : g.genre === "femme" && (n === "Arcade" || n === "Machoire") ? .8 : 1), TRAITS[n]?.[2] ?? -1, (TRAITS[n]?.[3] ?? 1.2) + .25); }
    const nom = m.material.userData.origine ?? m.material.name, neuf = !miens.has(m);
    if (nom !== "Peau_PBR" && nom !== "Poils") return;
    if (neuf) { miens.add(m); const c = m.material.clone(); c.userData = { origine: nom }; m.material = c;
      if (nom === "Poils") { c.userData.u = { uPoil: { value: new THREE.Vector3(1, 1, 1) }, uGris: { value: 0 }, uCuir: { value: 1 } };
        c.onBeforeCompile = s => { Object.assign(s.uniforms, c.userData.u);
          s.fragmentShader = "uniform vec3 uPoil; uniform float uGris, uCuir;\n" + s.fragmentShader.replace("#include <color_fragment>",
            "#include <color_fragment>\n#ifdef USE_COLOR\n if (vColor.r + vColor.g + vColor.b < .11) { diffuseColor.rgb *= uPoil; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(1.4)) + .13), uGris); } else diffuseColor.rgb *= uCuir;\n#endif"); };
        c.customProgramCacheKey = () => "poils"; } }
    if (nom === "Peau_PBR") { const k = 1 + g.teinte; m.material.color.setRGB(k, k * (1 + g.teinte * .12), k * (1 + g.teinte * .2)); }
    else { const u = m.material.userData.u; u.uPoil.value.fromArray(POILS[g.poil]); u.uGris.value = g.gris; u.uCuir.value = g.cuir; }
  });
}

const BASE = { homme: 1.68, femme: 1.59, enfant: 1.01 };
export const taille = g => BASE[g.genre] * (1 + g.grandeur);
export function decrire(g) {
  const f = g.forme, mots = [`${taille(g).toFixed(2).replace(".", ",")} m`];
  const e = g.genre === "femme";
  mots.push(f.Corpulence > .4 ? (e ? "ronde" : "rond") : f.Corpulence < -.4 ? "maigre" : f.Muscle > .65 ? (e ? "puissante" : "puissant") : f.Carrure > .55 ? "large d'épaules" : f.Carrure < -.5 ? (e ? "menue" : "frêle") : "");
  const visage = [["Nez", "grand nez", "petit nez"], ["Machoire", "mâchoire large", "mâchoire fine"], ["Arcade", "arcades épaisses", ""], ["Pommettes", "pommettes hautes", "joues plates"], ["VisageLong", "visage long", "visage rond"], ["Menton", "menton marqué", "menton fuyant"], ["Levres", "lèvres pleines", ""]]
    .map(([n, p, m]) => [Math.abs(g.forme[n]), g.forme[n] > 0 ? p : m]).filter(x => x[0] > .45 && x[1]).sort((a, b) => b[0] - a[0]);
  if (visage[0]) mots.push(visage[0][1]);
  if (g.gris) mots.push("cheveux gris");
  return mots.filter(Boolean).join(" · ");
}
