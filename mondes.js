/* Les mondes qui vivent en même temps. Chacun a sa région, sa graine, sa naissance (heure réelle, en millisecondes),
   son fichier d'état. Changer la `genese` d'un monde efface son histoire et le fait renaître. */
import { CarteArdeche } from "./ardeche.js";

export const MONDES = {
  causses: {
    id: "causses", nom: "Les Causses", sous: "une grande bande de quarante-six", an0: 250000, graine: 5519, genese: 1796738070000, version: 1, grand: true,
    fichier: "etat_causses.json", doc: "monde/causses", cle: "monde.direct.1.causses", vu: "monde.vu.causses", terre: { lat: 44.2, lon: 3.45 },
    dur: true, carte: g => new CarteArdeche(g),
    ciel: { orage: 1.3, chaleur: .04 },
  },
};
export const ORDRE = ["causses"];
