/* La météo : une fonction pure du temps et de la graine. Rien n'est stocké, donc tout le monde voit le même ciel,
   à n'importe quel instant, passé ou futur. Seulement de l'arithmétique : le même résultat sur tous les appareils. */
const J = 720, AN = 360;
export const SAISONS = ["printemps", "été", "automne", "hiver"];
const h = (n, g) => { let x = Math.imul(n | 0, 374761393) ^ Math.imul(g | 0, 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const lisse = (x, g) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return h(i, g) * (1 - s) + h(i + 1, g) * s; };
const pas = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function meteo(t, graine = 0, climat = null) {
  const j = t / J, doy = ((j % AN) + AN) % AN, g = (graine * 7 + 1) | 0, saison = Math.floor(doy / 90);
  const tri = Math.abs((((doy - 135) / AN) % 1 + 1) % 1 - .5) * 2;                 // 1 au plus chaud, 0 au plus froid
  const temp = Math.min(1, Math.max(0, pas(0, 1, tri) * .8 + .1 + (lisse(j / 2.2, g + 3) - .5) * .3 + (climat?.chaleur ?? 0)));
  const hum = lisse(j / 2.1, g + 11) * .8 + lisse(j / .9, g + 17) * .2 + [.05, -.08, .1, .06][saison] + (climat ? [0, climat.ete ?? 0, climat.automne ?? 0, 0][saison] : 0);
  const eau = pas(.6, .8, hum), nuage = pas(.3, .62, hum);
  const froid = 1 - pas(.18, .3, temp), pluie = eau * (1 - froid), neige = eau * froid;
  const orage = Math.min(1, pas(.3, .6, pluie) * pas(.3, .6, lisse(j / 1.1, g + 23)) * pas(.45, .65, temp) * (climat?.orage ?? 1));
  const ventBrut = lisse(j / 1.6, g + 29) * .8 + lisse(j / .6, g + 31) * .2, vent = Math.min(1, pas(.35, .95, ventBrut) * .75 + orage * .5 + pluie * .15 + neige * .1);
  const tempete = pas(.66, .84, ventBrut) * pas(.35, .6, nuage + eau * .4);
  const heure = (t / J * 24) % 24, matin = pas(3.5, 6, heure) * (1 - pas(8.5, 11.5, heure));
  const brume = pas(.35, .6, hum) * (1 - eau) * matin * (1 - pas(.55, .8, temp) * .6);
  return { pluie, neige, orage, vent: Math.max(vent, tempete), tempete, nuage: Math.max(nuage, eau, tempete * .8), brume, temp, saison, doy };
}

/* le ciel, en un mot ; on y entre à un seuil et on en sort plus bas, pour que ça ne clignote pas */
const ENTREE = { tempete: .55, orage: .45, neige: .4, pluie: .45, brume: .55 }, ORDRE = ["tempete", "orage", "neige", "pluie", "brume"];
export function ciel(m, avant = "clair") {
  if (avant !== "clair" && m[avant] > ENTREE[avant] - .22) return avant;
  return ORDRE.find(k => m[k] > ENTREE[k]) ?? "clair";
}
export const MAUVAIS = new Set(["tempete", "orage", "neige", "pluie"]);
export const MOTS = { clair: "Ciel dégagé", pluie: "Pluie", orage: "Orage", tempete: "Tempête", neige: "Neige", brume: "Brume" };
