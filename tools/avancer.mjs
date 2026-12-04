/* Le veilleur : fait avancer le monde jusqu'à maintenant et écrit etat.json.
   Lancé toutes les heures par GitHub, il évite à ta fenêtre de tout recalculer. */
import { readFileSync, writeFileSync } from "node:fs";
import { Carte } from "../carte.js";
import { Peuple } from "../peuple.js";
import { faireTraits } from "../gens.js";
import { maintenant, emballer, detasser, valide } from "../monde_memoire.js";
const graine = 4127, fichier = new URL("../etat.json", import.meta.url);
let memoire = null;
try { const s = JSON.parse(readFileSync(fichier, "utf8")); if (valide(s, graine)) memoire = JSON.parse(await detasser(s.data)); } catch { /* premier passage */ }
const carte = new Carte(graine), P = new Peuple(carte, graine, faireTraits(graine), memoire);
P.jusqua(maintenant());
writeFileSync(fichier, JSON.stringify(await emballer(graine, P.borne)));
console.log(`jour ${P.jour} · ${P.vivants.length} vivants · gardé au jour ${P.borne.t / 720 + 1}`);
