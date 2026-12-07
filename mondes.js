/* Les mondes qui vivent en même temps. Chacun a sa région, sa graine, sa naissance (heure réelle, en millisecondes),
   son fichier d'état. Changer la `genese` d'un monde efface son histoire et le fait renaître. */
import { Carte } from "./carte.js";
import { CarteArdeche } from "./ardeche.js";

export const MONDES = {
  normandie: {
    id: "normandie", nom: "Normandie", sous: "la vallée, au bord de l'eau", an0: 400000, graine: 4127, genese: 1796410236000, version: 2,
    fichier: "etat.json", doc: "monde/g4127", cle: "monde.direct.2.4127", vu: "monde.vu.4127", terre: { lat: 49.2, lon: -.3 },
    dur: false, carte: g => new Carte(g),
    ciel: { orage: 1, chaleur: 0 },
  },
  ardeche: {
    id: "ardeche", nom: "Ardèche", sous: "plateau calcaire, gorges et grottes", an0: 320000, graine: 3077, genese: 1796730000000, version: 1,
    fichier: "etat_ardeche.json", doc: "monde/ardeche", cle: "monde.direct.1.ardeche", vu: "monde.vu.ardeche", terre: { lat: 44.32, lon: 4.42 },
    dur: true, carte: g => new CarteArdeche(g),
    ciel: { orage: 1.9, chaleur: .08 },
  },
};
export const ORDRE = ["normandie", "ardeche"];
