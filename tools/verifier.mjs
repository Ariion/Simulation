import { Peuple, JOUR } from "../peuple.js";
import { faireTraits } from "../gens.js";
import { MONDES, ORDRE } from "../mondes.js";
const J = +process.argv[2] || 700;
for (const id of ORDRE) {
  const cfg = MONDES[id], g = cfg.graine, C = cfg.carte(g), o = { dur: cfg.dur, ciel: cfg.ciel, grand: cfg.grand }, N = m => new Peuple(C, g, faireTraits(g), m, o);
  const A = N(); A.jusqua(JOUR * 100 + 13.5); const mil = JSON.stringify(A.borne); A.jusqua(JOUR * J + 333);
  const B = N(); for (let t = 210; t < JOUR * J + 333; t += 97.3) B.jusqua(t); B.jusqua(JOUR * J + 333);
  const D = N(JSON.parse(mil)); D.jusqua(JOUR * J + 333);
  const s = p => JSON.stringify(p.ecrire());
  console.log(cfg.nom, "| pas différents :", s(A) === s(B), "| depuis une sauvegarde :", s(A) === s(D), "| taille", s(A).length, "vivants", A.vivants.length, "morts", A.gens.length - A.vivants.length);
}
