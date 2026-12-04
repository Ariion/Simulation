/* LE CERVEAU : ce qui se passe dans leur tête.
   Règle d'Anthony : un geste s'apprend en le voyant plusieurs fois, puis en essayant, en ratant, en recommençant.

   individu = { nom: "homme" | "femme" | "enfant",
                froid: 0 (bien) à 1 (gelé),
                cape: true si la peau est sur ses épaules,
                sait: { peau: false, silex: false },    ce qu'il sait faire
                memoire: {}                             ce qu'il garde en tête, geste par geste
              }
   monde    = { temperature: en °C }
*/

/* ----- les réglages : change un chiffre, recharge la page, regarde la différence ----- */
const REGLAGES = {
  porteeDuRegard: 6,        // mètres : plus loin, il ne distingue rien
  retenirEnRegardant: .22,  // ce qu'un regard de près ajoute à l'image dans sa tête
  oserEssayer: .45,         // il tente quand l'image est assez nette
  progresReussite: .22,     // ce que la main gagne quand le coup est bon
  progresRate: .10,         // on apprend aussi en ratant, mais moins
  gesteAcquis: .75,         // à partir de là, il "sait"
};

const NOMS = { "tailler": "silex", "racler": "racler", "se couvrir": "peau" };   // le geste vu -> ce qu'il sait

/* ce qu'il garde en tête d'un geste (créé la première fois qu'on en a besoin) */
export function souvenir(individu, geste) {
  return individu.memoire[geste] ??= { vu: 0, image: 0, main: 0, essais: 0, reussis: 0 };
}

/* "spectateur" voit "acteur" faire un geste, à "distance" mètres. */
export function observer(spectateur, acteur, geste, distance) {
  if (distance > REGLAGES.porteeDuRegard) return;
  const s = souvenir(spectateur, geste);
  const nettete = 1 - distance / REGLAGES.porteeDuRegard;            // 1 = collé, 0 = à la limite
  s.vu += 1;
  s.image += (1 - s.image) * REGLAGES.retenirEnRegardant * nettete;  // chaque fois ajoute un peu moins que la précédente
}

/* A-t-il envie de tenter le geste lui-même ? */
export function veutEssayer(individu, geste) {
  return souvenir(individu, geste).image >= REGLAGES.oserEssayer;
}

/* Il tente. "hasard" est un nombre entre 0 et 1 donné par le monde. Répond true si le coup est réussi. */
export function essayer(individu, geste, hasard) {
  const s = souvenir(individu, geste);
  const chance = .05 + s.main * .8 + s.image * .15;                  // surtout la main, un peu le souvenir
  const reussi = hasard < chance;
  s.essais += 1;
  if (reussi) s.reussis += 1;
  s.main += (1 - s.main) * (reussi ? REGLAGES.progresReussite : REGLAGES.progresRate);
  if (s.main >= REGLAGES.gesteAcquis) individu.sait[NOMS[geste]] = true;
  return reussi;
}

/* Doit-il avoir la peau sur le dos, là, maintenant ? Répondre true ou false. */
export function veutSeCouvrir(individu, monde) {
  return individu.sait.peau && monde.temperature < 15;
}
