/* Le veilleur : fait avancer chaque monde jusqu'à maintenant et écrit son fichier d'état.
   Lancé deux fois par heure par GitHub, il évite à ta fenêtre de tout recalculer. */
import { readFileSync, writeFileSync } from "node:fs";
import { Peuple } from "../peuple.js";
import { faireTraits } from "../gens.js";
import { MONDES, ORDRE } from "../mondes.js";
import { maintenant, emballer, detasser, valide } from "../monde_memoire.js";
for (const id of ORDRE) {
  const cfg = MONDES[id], fichier = new URL("../" + cfg.fichier, import.meta.url);
  let memoire = null;
  try { const s = JSON.parse(readFileSync(fichier, "utf8")); if (valide(s, cfg)) memoire = JSON.parse(await detasser(s.data)); } catch { /* premier passage */ }
  const carte = cfg.carte(cfg.graine), P = new Peuple(carte, cfg.graine, faireTraits(cfg.graine), memoire, { dur: cfg.dur, ciel: cfg.ciel, grand: cfg.grand });
  P.jusqua(maintenant(cfg));
  writeFileSync(fichier, JSON.stringify(await emballer(cfg, P.borne)));
  console.log(`${cfg.nom} : jour ${P.jour} · ${P.vivants.length} vivants · gardé au jour ${P.borne.t / 720 + 1}`);
}
