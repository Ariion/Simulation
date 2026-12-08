/* Le monde dur : ce qui rend la vie du plateau fragile et ce que les gens en retiennent.
   Maladies, blessures, naissances qui tournent mal, fauves, ours dans les grottes, crues. Et la mémoire du groupe :
   les lieux dangereux, les bonnes grottes, ce qu'on a appris (le feu qui enfume, la lance durcie).
   Tout est déterministe : une fonction de la graine, du temps et de l'état gardé (this.e). */
import { hasard } from "./bruit.js";
import { DEMI } from "./carte.js";
const JOUR = 720, AN = 360;
const copie = o => JSON.parse(JSON.stringify(o)), borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hs = (a, b, c = 0) => { let x = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); x = Math.imul(x ^ (x >>> 13), 1103515245); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const FAUVES = { loup: .004, hyene: .0042, lion: .005 };
export const NOMS = { loup: "des loups", hyene: "des hyènes", lion: "un lion", ours: "l'ours", aurochs: "des aurochs", sanglier: "des sangliers", elephant: "des éléphants" };
const CAUSE = { fievre: "de la fièvre", plaie: "d'une plaie qui ne guérit pas", froid: "du froid", faim: "de la faim", couches: "en donnant la vie", crue: "emporté par la crue", ours: "sous les griffes de l'ours", fauve: "tué par un fauve", chasse: "blessé à la chasse", petit: "trop fragile pour ce monde" };

export class Dur {
  constructor(P) { this.P = P; this.e = Dur.vierge(); this.bases = this.#bases(); }
  static vierge() { return { peur: {}, bon: {}, savoir: { fumee: 0, lance: 0 }, vaincus: {}, zones: [], bilan: { defaites: 0, victoires: 0, ours: 0, crues: 0 }, morts: {}, annee: 0 }; }
  sauver() { return copie(this.e); }
  charger(s) { this.e = Object.assign(Dur.vierge(), s ? copie(s) : {}); }

  /* ---- les fauves : des territoires fixes, tirés de la graine ---- */
  #bases() {
    const P = this.P, C = P.C, r = hasard(P.graine * 977 + 5), L = [], proches = C.camps2 ?? [C.camp];
    const plan = [["loup", 3, 4, 6], ["hyene", 2, 3, 5], ["lion", 2, 2, 3], ["aurochs", 3, 4, 6], ["sanglier", 3, 3, 4], ["elephant", 1, 2, 2]];
    for (const [e, k, n0, n1] of plan) for (let i = 0; i < k; i++) {
      let x = 0, z = 0, ok = false;
      for (let t = 0; t < 400 && !ok; t++) { x = (r() - .5) * (DEMI * 2 - 400); z = (r() - .5) * (DEMI * 2 - 400); const h = C.hauteur(x, z);
        ok = h > .8 && C.pente(x, z) < .22 && proches.every(q => dist(q, { x, z }) > (e === "aurochs" || e === "sanglier" ? 90 : 220)) && L.every(b => dist(b, { x, z }) > 150) && (e !== "elephant" || (h < 8 && !!C.eauProche(x, z, 120))) && (e === "elephant" || h < 38); }
      if (ok) L.push({ id: L.length, e, x, z, n: n0 + Math.floor(r() * (n1 - n0 + 1)), R: e === "elephant" ? 40 : 28 });
    }
    // les ours : un par grotte, mais présent seulement certains hivers
    (C.grottes?.() ?? []).forEach((G, i) => L.push({ id: L.length, e: "ours", cave: i, x: G.cx, z: G.cz, n: 1, R: 7 }));
    return L;
  }
  /* un ours dort-il dans cette grotte, à cette date ? (même réponse partout, sans rien garder) */
  occupee(i, jour = this.P.jour) {
    const an = Math.floor((jour - 1) / AN), doy = (jour - 1) % AN, hiver = doy >= 235 ? an : doy < 115 ? an - 1 : null; if (hiver == null) return false;
    const v = this.e.vaincus[i]; if (v != null && jour - v < AN * 3) return false;
    return hs(this.P.graine, i * 31 + 7, hiver) < .3;
  }
  faible(jour = this.P.jour) { const doy = (jour - 1) % AN; return doy >= 55 && doy < 115; }
  seul(i, jour = this.P.jour) { return hs(this.P.graine, i * 17 + 3, Math.floor((jour - 1) / AN)) < .65; }
  actif(b) { return b.e === "ours" ? this.occupee(b.cave) : true; }
  dangereux(q) { const j = this.P.jour; return this.e.zones.some(z => j - z.t < AN * 2 && dist(z, q) < 220); }
  pret(c) { const ad = c.gens.filter(p => p.sexe !== "enfant").length, s = this.e.savoir; return ad >= 6 && s.fumee >= .5 && s.lance >= .5; }
  /* ce que le groupe accepte comme grotte : il évite celles où l'ours l'a battu, sauf s'il se sent prêt */
  accepte(c, i) {
    if (!this.occupee(i)) return true; const peur = this.e.peur[i] ?? 0;
    if (peur === 0) return true;                                   // il ne sait pas : il se fait surprendre
    return this.pret(c) && this.P.r() < .35;
  }
  bonne(i) { this.e.bon[i] = (this.e.bon[i] ?? 0) + 1; }
  /* le camp arrive à l'entrée d'une grotte ; vrai s'il doit la quitter aussitôt */
  arrivee(c, i) {
    if (!this.occupee(i)) return false;
    const P = this.P, r = P.r, e = this.e, naif = !(e.peur[i] > 0), jour = P.jour, ad = c.gens.filter(p => p.sexe !== "enfant" && !p.mort);
    const s = e.savoir, base = naif ? .025 : .62 * Math.min(1, s.fumee) * Math.min(1, s.lance) * Math.min(1, ad.length / 8);
    const pv = borne(base * (this.faible() ? 1 : .4) * (this.seul(i) ? 1 : .5), 0, .85);
    if (r() < pv) {
      e.vaincus[i] = jour; e.bilan.victoires++; e.bilan.ours++; s.fumee = Math.min(1, s.fumee + .1); s.lance = Math.min(1, s.lance + .1); delete e.peur[i];
      P.noter(naif ? `Le camp ${c.id} trouve l'ours dans la grotte. Par chance, ou par courage, il en vient à bout. Personne ne l'oubliera.` : `Le camp ${c.id} enfume la grotte et chasse l'ours avec des lances durcies au feu. Cette fois, c'est lui qui recule.`, c);
      if (r() < .3 && ad.length) P.tuer(ad[Math.floor(r() * ad.length)], "blessé par l'ours pendant le combat", "ours");
      return false;
    }
    // défaite : un ou deux morts, la grotte devient un lieu qu'on évite, et on en tire des leçons
    const k = 1 + (r() < .35 ? 1 : 0) + (ad.length >= 8 && r() < .12 ? 1 : 0), cibles = ad.slice().sort((a, b) => (a.sexe === "homme" ? 0 : 1) - (b.sexe === "homme" ? 0 : 1) + (r() - .5) * .8);
    P.noter(`Un ours dormait dans la grotte. Il se dresse sur le camp ${c.id}. Les gens fuient en laissant ${k > 1 ? "des morts" : "un mort"} derrière eux.`, c);
    for (const p of cibles.slice(0, k)) P.tuer(p, `${p.nom} a été tué${p.sexe === "femme" ? "e" : ""} par l'ours de la grotte.`, "ours");
    e.peur[i] = (e.peur[i] ?? 0) + 1; e.bilan.defaites++; e.savoir.fumee = Math.min(1, s.fumee + .22); e.savoir.lance = Math.min(1, s.lance + .18);
    P.noter(`Les survivants se souviendront de cette grotte. Ils parlent du feu qui enfume et des lances qu'on durcit.`, c);
    c.grotte = null; c.abris = [];
    if (!P.deplacer(c, 120, 520)) { c.eau = P.C.eauProche(c.x, c.z); }
    return true;
  }

  /* ---- chaque matin ---- */
  matin() {
    const P = this.P, e = this.e, r = P.r, doy = (P.jour - 1) % AN, m = P.m, froid = m.temp < .25;
    // ce qu'on sait se perd si le groupe s'effondre
    const adultes = P.vivants.filter(p => p.sexe !== "enfant").length; if (adultes < 4 && doy === 0) { e.savoir.fumee *= .6; e.savoir.lance *= .6; }
    for (const p of P.vivants) {
      if (p.camp.voyage && p.sexe === "enfant" && P.age(p) < 1.5) continue;
      const a = P.age(p), c = p.camp;
      let q = a < 1 ? .00055 : a < 5 ? .00009 : a < 14 ? .00002 : .00007;
      q *= (froid ? (c.abris.some(h => h.f >= 1) || c.grotte != null ? 1.5 : 2.6) : 1) * (p.faim > .8 ? 2.2 : 1) * (c.reserve < c.gens.length * 1.5 ? 1.5 : 1) * (c.feu || c.voyage ? 1 : 1.4) * (c.gens.length > 14 ? 1.25 : 1);
      if (r() < q) { const cause = a < 1 ? (froid ? "froid" : "petit") : froid && p.faim <= .8 ? "froid" : p.faim > .8 ? "faim" : r() < .5 ? "fievre" : "plaie"; this.mort(p, cause); }
    }
    // des étrangers arrivent : la région compte d'autres groupes, et les jeunes vont chercher un conjoint ailleurs
    const n = P.vivants.length; if (n < 28 && !P.camps.some(c => c.voyage) && r() < .0045 * (28 - n) / 10) {
      const cs = P.camps.filter(c => c.gens.length && !c.voyage && c.feu); if (cs.length) {
        const pen = c => { const f = c.gens.filter(p => p.sexe === "femme" && !p.couple).length, h = c.gens.filter(p => p.sexe === "homme" && !p.couple).length; return [f, h]; };
        const cible = cs.map(c => ({ c, [0]: pen(c)[0], [1]: pen(c)[1] })).sort((a, b) => Math.abs(b[0] - b[1]) - Math.abs(a[0] - a[1]) || a.c.gens.length - b.c.gens.length)[0], femme = cible[1] > cible[0] || (cible[0] === cible[1] && r() < .55);
        const p = P.accueillir(cible.c, femme ? "femme" : "homme", 17 + Math.floor(r() * 7)); e.arrives = (e.arrives ?? 0) + 1;
        P.noter(`${p.nom}, venu${femme ? "e" : ""} d'un autre groupe, arrive au camp ${cible.c.id} et reste.`, cible.c); } }
    for (const c of P.camps) {
      if (!c.gens.length) continue;
      // les fauves rôdent autour des camps
      for (const b of this.bases) if (FAUVES[b.e]) { const d = dist(b, c); if (d > 260) continue;
        const lam = FAUVES[b.e] * (b.n / 4) * (1 - d / 300) * (c.feu ? .4 : 1) * (c.abris.some(h => h.f >= 1) ? .6 : 1) * (c.grotte != null ? .3 : 1) * (c.voyage ? 1.5 : 1);
        if (r() < lam) { const v = this.#victime(c); if (!v) continue; e.zones.push({ x: b.x, z: b.z, t: P.jour, e: b.e }); if (e.zones.length > 12) e.zones.shift();
          if (r() < .3) P.tuer(v, `${v.nom} a été tué${v.sexe === "femme" ? "e" : ""} par ${NOMS[b.e]}, à la lisière du camp ${c.id}.`, "fauve");
          else P.noter(`${NOMS[b.e][0].toUpperCase() + NOMS[b.e].slice(1)} ${b.e === "lion" ? "a rôdé" : "ont rôdé"} autour du camp ${c.id}. ${v.nom} est blessé${v.sexe === "femme" ? "e" : ""}, mais s'en sort.`, c);
          if (!c.voyage && r() < .5) P.deplacer(c, 180, 520); } }
      // les crues
      if (!c.voyage && c.grotte == null && c.eau && c.eau.d < 45 && P.C.hauteur(c.x, c.z) < 3.2 && m.pluie > .7 && (doy >= 235 || doy < 115) && r() < .1) {
        e.bilan.crues++; c.reserve *= .4; P.noter(`La rivière gonfle et monte vers le camp ${c.id}. Tout ce qui était près de l'eau est perdu.`, c);
        for (const p of c.gens.slice()) if (r() < .03) this.mort(p, "crue"); if (c.gens.length) P.deplacer(c, 150, 450); }
      // les campements courts : on ne reste pas là où l'on a tout mangé
      else if (!c.voyage && c.grotte == null && P.jour - c.ne / JOUR > 5 + hs(P.graine, c.id, P.jour) * 12 && r() < .16 && c.gens.some(p => p.sexe !== "enfant") && !m.pluie) P.deplacer(c, 70, 260);
    }
  }
  #victime(c) { const P = this.P, L = c.gens.filter(p => !p.mort); if (!L.length) return null; let s = 0; const w = L.map(p => { const k = p.sexe === "enfant" ? 2 : 1; s += k; return s; }); const x = P.r() * s; return L[w.findIndex(v => v >= x)] ?? L[0]; }
  mort(p, cause) { const el = p.sexe === "femme"; this.e.morts[cause] = (this.e.morts[cause] ?? 0) + 1; this.P.tuer(p, `${p.nom} est mort${el ? "e" : ""} ${CAUSE[cause] ?? ""}`.trim() + ` (camp ${p.camp.id}, ${Math.floor(this.P.age(p))} ans).`, cause); }
  accouchement(m) { if (this.P.r() < .035) { this.mort(m, "couches"); return true; } return false; }
  chasse(membres) { for (const q of membres) if (!q.mort && this.P.r() < .006) { if (this.P.r() < .4) this.mort(q, "chasse"); else this.P.noter(`${q.nom} est blessé${q.sexe === "femme" ? "e" : ""} à la chasse.`, q); } }

  /* ce que le tableau de bord raconte */
  resume() {
    const e = this.e, b = e.bilan, L = [], n = Object.keys(e.peur).length, g = Object.keys(e.bon).length, tot = Object.values(e.morts).reduce((s, v) => s + v, 0);
    L.push(`Ours : ${b.defaites} défaite${b.defaites > 1 ? "s" : ""}, ${b.victoires} victoire${b.victoires > 1 ? "s" : ""} · ${n} grotte${n > 1 ? "s" : ""} évitée${n > 1 ? "s" : ""}`);
    L.push(`Ce qu'ils savent : feu qui enfume ${Math.round(e.savoir.fumee * 100)} %, lances durcies ${Math.round(e.savoir.lance * 100)} %`);
    if (tot) L.push("Morts : " + Object.entries(e.morts).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${v} ${({ fievre: "fièvre", plaie: "plaie", froid: "froid", faim: "faim", couches: "couches", crue: "crue", ours: "ours", fauve: "fauves", chasse: "chasse", petit: "nourrissons" })[k]}`).join(", "));
    if (g) L.push(`${g} grotte${g > 1 ? "s" : ""} où l'hiver s'est bien passé`);
    if (e.arrives) L.push(`${e.arrives} étranger${e.arrives > 1 ? "s" : ""} venu${e.arrives > 1 ? "s" : ""} d'autres groupes`);
    if (b.crues) L.push(`${b.crues} crue${b.crues > 1 ? "s" : ""} subie${b.crues > 1 ? "s" : ""}`);
    return L;
  }
}
