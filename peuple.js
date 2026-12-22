/* Les habitants. De la simulation pure : positions, besoins, tâches. Elle tourne pour tout le monde,
   qu'on les regarde ou non. Ce sont encore des règles écrites, pas un esprit qui apprend. */
import { hasard } from "./bruit.js";
import { DEMI } from "./carte.js";
import { meteo, ciel, MAUVAIS, MOTS } from "./meteo.js";
import { Dur } from "./dur.js";
export const JOUR = 720, MOIS = 30, AN = 360, TERME = 270, MAX = 60;   // en jours, sauf JOUR (secondes)
const PORTE = 1.5, MUR = 14, COUPLE = 16, VIEUX = 36;                    // âges, en années
const TIC = .5;                                                          // le monde avance par pas fixes : même départ, même histoire
const copie = o => JSON.parse(JSON.stringify(o));
const parente = (a, b) => a === b || a.parents?.includes(b) || b.parents?.includes(a) || !!a.parents?.some(q => b.parents?.includes(q));
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const CASE = 64;

export class Peuple {
  constructor(carte, graine, traits, memoire, opts = {}) {
    this.C = carte; this.graine = graine; this.traits = traits; this.reste = 0; this.opts = opts; this.climat = opts.ciel ?? null; this.dur = opts.dur ? new Dur(this) : null; if (memoire) { this.reprendre(memoire); return; }
    this.r = hasard(graine * 131 + 17); this.t = JOUR * (7 / 24); this.journal = []; this.gens = []; this.camps = []; this.cases = new Map(); this.jourVu = 1; this.cat = "clair"; this.chasses = []; this.#hardes(); this.m = meteo(this.t, graine, this.climat);
    const c = this.#camp(carte.camp); c.feu = 1; c.reserve = 26; c.bois = 6; c.abris = [{ x: c.x - 4.2, z: c.z + 1.5, f: 1 }];
    if (opts.grand) { this.#grandeBande(c); this.#repasser(); return; }
    const A = (g, sexe) => this.#naitre(c, sexe, traits(g, sexe));
    const h = [0, 1, 2, 3].map(i => A(i, "homme")), f = [4, 5, 6].map(i => A(i, "femme"));
    h.forEach((p, i) => this.#age(p, [27, 31, 22, 19][i])); f.forEach((p, i) => this.#age(p, [25, 29, 20][i]));
    [[7, h[0], f[0]], [8, h[1], f[1]], [9, h[2], f[2]]].forEach(([i, p, m]) => { const e = this.#naitre(c, "enfant", traits(i, "enfant", [p.id, m.id])); e.parents = [p, m]; e.fille = i !== 8; this.#age(e, [7, 9, 4][i - 7]); });
    h.slice(0, 3).forEach((p, i) => { p.couple = f[i]; f[i].couple = p; });
    // deux grossesses déjà en cours, pour que leur monde ne commence pas à zéro
    this.#concevoir(f[0], h[0], 168); f[0].grosse.annonce = true; this.#concevoir(f[2], h[2], 82);
    this.noter("Dix personnes autour d'un feu, près de l'eau. Leur monde commence.", c);
    if (carte.camps2?.length > 1 && !opts.grand) this.#deuxiemeBande(carte.camps2[1]);
    this.#repasser();
  }
  /* quarante-six personnes autour du même feu : trois ou quatre familles, des célibataires, des anciens, beaucoup d'enfants */
  #grandeBande(c) {
    const traits = this.traits, A = (g, sexe) => this.#naitre(c, sexe, traits(g, sexe));
    c.reserve = 70; c.bois = 14; c.feu = 1; c.abris = []; for (let k = 0; k < 6; k++) { const a = k * 1.05 + .3; c.abris.push({ x: c.x + Math.cos(a) * 6.5, z: c.z + Math.sin(a) * 6.5, f: 1 }); }
    const ah = [19, 22, 24, 26, 28, 30, 32, 35, 38, 41, 21, 17], af = [18, 20, 22, 24, 26, 28, 30, 33, 36, 17, 40, 19, 44, 23];
    const h = ah.map((a, i) => { const p = A(i, "homme"); this.#age(p, a); return p; }), f = af.map((a, i) => { const p = A(12 + i, "femme"); this.#age(p, a); return p; });
    for (let i = 0; i < 9; i++) { h[i].couple = f[i]; f[i].couple = h[i]; }
    const enf = [[2, 13], [2, 10], [2, 6], [3, 12], [3, 8], [3, 3], [4, 11], [4, 5], [4, 1], [5, 9], [5, 4], [6, 7], [6, 2], [7, 10], [7, 5], [8, 6], [0, 3], [1, 8]];
    enf.forEach(([i, a], k) => { const e = this.#naitre(c, "enfant", traits(26 + k, "enfant", [h[i].id, f[i].id])); e.parents = [h[i], f[i]]; e.fille = k % 2 === 0; this.#age(e, a); });
    [[1, 100], [4, 40], [6, 150]].forEach(([i, j]) => { this.#concevoir(f[i], h[i], j); f[i].grosse.annonce = true; });
    this.noter("Quarante-six personnes autour d'un grand feu. Elles se connaissent toutes, depuis toujours.", c);
  }
  /* une partie du groupe part de son côté, par dispute ou pour fonder son propre camp */
  scinder(c, bande, hostile) { const d = this.#chercher(c, 330, 800); if (!d) return false; c.parti = this.t; const n0 = this.camps.length; c.tribu ??= c.id; this.#partir(c, bande, d, false); const n = this.camps[n0]; n.tribu = hostile ? n.id : c.tribu; return true; }
  /* un second groupe, ailleurs sur le plateau, qui ne connaît pas le premier */
  #deuxiemeBande(lieu) {
    const c = this.#camp(lieu); c.feu = 1; c.reserve = 22; c.bois = 5; c.abris = [{ x: c.x + 4.1, z: c.z - 1.8, f: 1 }]; const traits = this.traits, A = (g, sexe) => this.#naitre(c, sexe, traits(g, sexe));
    const h = [10, 11, 12].map(i => A(i, "homme")), f = [13, 14, 15, 16].map(i => A(i, "femme"));
    h.forEach((p, i) => this.#age(p, [24, 33, 20][i])); f.forEach((p, i) => this.#age(p, [22, 28, 19, 35][i]));
    [[17, h[0], f[0], 3], [18, h[1], f[1], 8], [19, h[1], f[1], 5]].forEach(([i, p, m, a]) => { const e = this.#naitre(c, "enfant", traits(i, "enfant", [p.id, m.id])); e.parents = [p, m]; e.fille = i !== 18; this.#age(e, a); });
    h.forEach((p, i) => { if (f[i]) { p.couple = f[i]; f[i].couple = p; } });
    this.#concevoir(f[1], h[1], 120); f[1].grosse.annonce = true;
    this.noter("Un autre groupe, plus loin sur le plateau. Eux ne connaissent pas les premiers.", c);
  }
  /* le gibier : des hardes qui vivent autour de points fixes ; seul le nombre de bêtes vivantes est gardé en mémoire */
  #hardes(sauve) {
    if (!this.base) { const r = hasard(this.graine * 51), C = this.C, L = [];
      for (let k = 0; k < 30; k++) { let x, z, n = 0; const pres = k < 4;
        do { if (pres) { const o = C.camps2 && k % 2 ? C.camps2[1] : C.camp, a = r() * 6.3, d = 45 + r() * 110; x = o.x + Math.cos(a) * d; z = o.z + Math.sin(a) * d; } else { x = (r() - .5) * 1600; z = (r() - .5) * 1500 + 80; } } while (n++ < 60 && (C.hauteur(x, z) < .6 || C.bois(x, z) > .45 || Math.hypot(x - C.camp.x, z - C.camp.z) < 40));
        L.push({ k, e: k % 3 === 2 ? "cheval" : "cerf", x, z, max: 3 + (k % 3) }); }
      this.base = L; }
    this.hardes = this.base.map((b, i) => ({ ...b, n: sauve?.[i] ?? b.max }));
  }
  get vivants() { return this.gens.filter(p => !p.mort); }
  /* un étranger, venu d'un autre groupe, rejoint un camp (la région est plus peuplée que ce qu'on voit) */
  accueillir(c, sexe, ans) { const p = this.#naitre(c, sexe, this.traits.etranger(300 + this.gens.length, sexe, this.gens)); this.#age(p, ans); return p; }
  #age(p, ans) { p.ne = this.t - (ans + this.r() * .6) * AN * JOUR; }
  age(p) { return (this.t - p.ne) / (AN * JOUR); }
  jours(p) { return p.grosse ? (this.t - p.grosse.t0) / JOUR : 0; }
  moisDe(p) { return Math.min(9, Math.floor(this.jours(p) / MOIS) + 1); }
  /* la taille du ventre, de 0 à 1 ; après la naissance il s'efface en quelques semaines */
  ventre(p) {
    if (p.grosse) return Math.pow(borne((this.jours(p) - 62) / (TERME - 66)), .92);
    return p.accouche != null ? .4 * borne(1 - (this.t - p.accouche) / (JOUR * 24)) : 0;
  }
  porteur(p) { const m = !p.mort && p.sexe === "enfant" && this.age(p) < PORTE ? p.nourrice ?? p.parents?.[1] : null; return m && !m.mort && m.camp === p.camp ? m : null; }
  #concevoir(f, pere, depuis = 0) { f.grosse = { t0: this.t - depuis * JOUR, terme: TERME - 5 + this.r() * 10, pere, annonce: false }; }
  get jour() { return Math.floor(this.t / JOUR) + 1; }
  get heure() { return (this.t / JOUR * 24) % 24; }
  noter(texte, ou) { this.journal.unshift({ jour: this.jour, heure: this.heure, texte, x: ou.x, z: ou.z }); if (this.journal.length > 60) this.journal.pop(); this.neuf = true; }
  #camp(p) { const c = { id: this.camps.length + 1, x: p.x, z: p.z, feu: 0, reserve: 0, bois: 0, abris: [], eau: this.C.eauProche(p.x, p.z), gens: [], voyage: null, ne: this.t ?? 0 }; this.camps.push(c); return c; }
  #naitre(c, sexe, info) {
    const r = this.r, id = this.gens.length, a = r() * 6.3;
    const p = { id, sexe, ...info, camp: c, x: c.x + Math.cos(a) * (2 + r() * 2), z: c.z + Math.sin(a) * (2 + r() * 2), cap: r() * 6.3, faim: r() * .4, soif: r() * .5, fatigue: 0,
      curieux: .15 + r() * .85, envie: 0, anim: "Attente", quoi: "observe", pile: [], porte: 0, graine: id * 7919 + 3 };
    this.gens.push(p); c.gens.push(p); return p;
  }
  /* la nourriture des environs : des cases qui s'épuisent et repoussent */
  case_(i, j) { const k = i + "," + j; let q = this.cases.get(k); if (!q) { const sols = this.sols ??= new Map(); let f = sols.get(k);   // ce que le sol peut donner ne change pas
      if (!f) { const x = (i + .5) * CASE, z = (j + .5) * CASE; let s = 0, n = 0, ou = [];
        for (const u of [-20, 0, 20]) for (const v of [-20, 0, 20]) { const w = this.C.richesse(x + u, z + v); s += w; n++; if (w > .2) ou.push({ x: x + u, z: z + v }); }
        sols.set(k, f = { x, z, max: s / n * 34, ou }); }
      q = { x: f.x, z: f.z, max: f.max, stock: f.max, ou: f.ou }; this.cases.set(k, q); } return q; }
  autour(c, R = 200) { const out = [], n = Math.ceil(R / CASE), ci = Math.floor(c.x / CASE), cj = Math.floor(c.z / CASE); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const q = this.case_(ci + i, cj + j); if (q.ou.length && dist(q, c) < R) out.push(q); } return out; }

  avancer(dt) { this.reste += dt; while (this.reste >= TIC) { this.#tic(); this.reste -= TIC; } }
  /* amène le monde à l'instant T (en secondes de leur temps) ; le reste sert à lisser l'affichage */
  jusqua(T) { while (this.t + TIC <= T) this.#tic(); this.reste = Math.max(0, T - this.t); }
  #tic() { for (const c of this.camps) for (const p of c.gens) { p.ax = p.x; p.az = p.z; } this.#pas(TIC); if (this.t % JOUR === 0) this.#repasser(); }
  /* à chaque minuit, le monde repasse par sa propre mémoire : repartir d'une sauvegarde ou continuer donne la même suite */
  #repasser() { this.reprendre(this.ecrire()); }
  #pas(dt) {
    this.t += dt;
    if (this.t % 10 === 0) { this.#climat(); const pousse = [1.3, 1.6, .9, .25][this.m.saison]; for (const q of this.cases.values()) if (q.stock < q.max) q.stock = Math.min(q.max, q.stock + q.max * .07 * 10 / JOUR * pousse);
      if (this.chasses.length) this.chasses = this.chasses.filter(H => H.membres.some(p => p.chasse === H && !p.mort)); }
    if (this.jour > this.jourVu && this.heure >= 7) { this.jourVu = this.jour; this.#matin(); }
    for (const c of this.camps) { c.reserve *= 1 - dt / JOUR * (this.dur ? this.dur.decroit(c) : .22); if (c.feu && !c.voyage) { c.bois = Math.max(0, c.bois - dt / JOUR * 5 * (this.m.temp < .3 ? 1.9 : this.m.temp < .5 ? 1.25 : 1)); if (c.bois <= 0) { c.feu = 0; c.braises = this.t; } } this.dur?.tic(c, dt); if (c.voyage) this.#voyager(c, dt); }
    for (const p of this.gens) {
      if (p.mort) continue;
      const m = this.porteur(p);
      if (m) { p.x = m.x; p.z = m.z; p.cap = m.cap; p.faim = p.soif = p.fatigue = 0; p.anim = "Attente"; p.quoi = p.camp.voyage ? "porté sur le chemin" : m.anim === "Dormir" ? "dort contre sa mère" : "porté par sa mère"; p.pile.length = 0; m.bebe = p; continue; }
      if (p.bebe && this.porteur(p.bebe) !== p) p.bebe = null;
      if (p.abri && !(p.grosse?.fin != null) && !(this.heure >= 21 || this.heure < 6) && !MAUVAIS.has(this.cat) && !p.camp.voyage) this.#sortir(p);
      if (p.grosse && this.#grossesse(p, dt)) continue;
      if (p.fin != null && this.#declin(p, dt)) continue;
      p.soif = Math.min(1.4, p.soif + dt / JOUR * 2); p.faim = Math.min(1.4, p.faim + dt / JOUR * (p.sexe === "enfant" ? .95 : p.grosse || p.bebe ? 1.5 : 1.35)); p.fatigue = borne(p.fatigue + dt / JOUR * (p.anim === "Dormir" ? -3.2 : 1.15));
      if (p.mort || p.camp.voyage) continue;
      const nuit = this.heure >= 21 || this.heure < 6; if (nuit && !p.nuit && !p.versAbri) { p.pile.length = 0; p.camp.reserve += p.porte; p.porte = 0; p.tache = null; } p.nuit = nuit;
      if (!p.pile.length) this.#choisir(p);
      const e = p.pile[0]; if (e && e(p, dt)) p.pile.shift();
    }
  }
  /* la grossesse. Renvoie vrai pendant la naissance, qui se passe à l'abri, hors de la vue */
  #grossesse(p, dt) {
    const g = p.grosse, c = p.camp, j = this.jours(p);
    if (!g.annonce && j >= 90) { g.annonce = true; this.noter(`${p.nom} attend un enfant (camp ${c.id}).`, c); }
    if (c.voyage) { g.fin = null; p.abri = null; return false; }
    if (g.fin == null) {
      if (j < g.terme) return false;
      const a = c.abris.find(a => a.f >= 1), ou = a ? { x: a.x, z: a.z } : this.place(c, p, 3.5);
      if (dist(p, ou) > .5) { if (!p.versAbri || !p.pile.length) { p.pile.length = 0; p.pile.push(this.aller(ou, "va se mettre à l'abri")); p.versAbri = true; } return false; }
      p.versAbri = false; p.pile.length = 0; p.porte && (c.reserve += p.porte, p.porte = 0); g.fin = this.t + JOUR * (.12 + this.r() * .16); p.abri = a ?? null;
      const aide = c.gens.find(q => q !== p && q.sexe === "femme" && !q.grosse);
      if (aide) { aide.pile.length = 0; aide.tache = null; aide.pile.push(this.aller({ x: ou.x + .7, z: ou.z + 1.9 }, "va auprès d'elle"), this.faire("Attente", "veille devant la hutte", g.fin - this.t, ou)); }
    }
    p.anim = "Dormir"; p.quoi = p.abri ? "met son enfant au monde, à l'abri" : "le moment est venu, elle s'allonge";
    if (this.t < g.fin) return true;
    this.#accoucher(p); this.dur?.accouchement(p); return false;
  }
  #accoucher(m) {
    const c = m.camp, pere = m.grosse.pere, id = this.gens.length, fille = this.r() < .5;
    const e = this.#naitre(c, "enfant", this.traits.nouveau(id, [pere.genes, m.genes], this.gens));
    e.parents = [pere, m]; e.fille = fille; e.ne = this.t; e.faim = 0; e.x = m.x; e.z = m.z; e.quoi = "vient de naître";
    m.grosse = null; m.abri = null; m.bebe = e; m.accouche = m.dernier = this.t; const devant = this.place(c, m, 2.2); m.pile.length = 0; m.pile.push(this.aller(devant, "sort avec son enfant"), this.faire("Attente", "tient son enfant près du feu", JOUR * .12, c)); m.x += (devant.x - m.x) * .4; m.z += (devant.z - m.z) * .4;
    this.noter(`Une naissance au camp ${c.id} : ${fille ? "une fille" : "un garçon"}. ${m.nom} est mère.`, c);
  }
  /* la fin d'une vie : on s'allonge près du feu, les proches veillent */
  #declin(p, dt) {
    const c = p.camp; if (c.voyage) return false;
    const ou = this.place(c, p, 1.9);
    if (dist(p, ou) > .5) { if (!p.versAbri || !p.pile.length) { p.pile.length = 0; p.pile.push(this.aller(ou, "marche avec peine")); p.versAbri = true; } return false; }
    p.versAbri = false; p.pile.length = 0; p.anim = "Dormir"; p.quoi = "s'affaiblit, allongé près du feu".replace("allongé", p.sexe === "femme" ? "allongée" : "allongé"); p.cap = Math.atan2(c.x - p.x, c.z - p.z);
    if (this.t < p.fin) return true;
    this.#mourir(p); return true;
  }
  tuer(p, texte) { if (p.mort) return; this.#mourir(p, texte); }
  deplacer(c, min, max) { const d = this.#chercher(c, min, max); if (!d) return false; this.#partir(c, c.gens.slice(), d, true); return true; }
  #mourir(p, texte) {
    const c = p.camp, elle = p.sexe === "femme";
    this.noter(texte ?? `${p.nom} s'est ${elle ? "éteinte" : "éteint"} près du feu, à ${Math.floor(this.age(p))} ans (camp ${c.id}).`, c);
    p.mort = this.t; c.gens = c.gens.filter(q => q !== p); if (p.couple) p.couple.couple = null; p.couple = null; p.pile.length = 0; p.porte = 0;
    const adultes = c.gens.filter(q => q.sexe !== "enfant");
    for (const e of c.gens) if (e.sexe === "enfant" && this.age(e) < PORTE && (e.nourrice ?? e.parents?.[1]) === p) e.nourrice = adultes.find(q => q.sexe === "femme" && !q.bebe) ?? adultes[0] ?? null;
    for (const q of adultes) if (q.fin == null && !q.grosse && dist(q, p) < 45) { q.pile.length = 0; q.tache = null; q.pile.push(this.aller({ x: p.x + Math.cos(q.id * 2.4) * 1.5, z: p.z + Math.sin(q.id * 2.4) * 1.5 }, "s'approche en silence"), this.faire("Attente", "veille en silence", JOUR * .12, { x: p.x, z: p.z })); }
    p.camp = null;
  }
  /* chaque matin, après un certain âge, le corps peut lâcher */
  #vieillir() {
    for (const p of this.gens) { if (p.mort || p.fin != null || p.grosse || p.camp.voyage) continue; const a = this.age(p);
      if (a > VIEUX && this.r() < .015 * Math.exp((a - VIEUX) / 7) / AN) { p.fin = this.t + JOUR * (.4 + this.r() * .9); this.noter(`${p.nom} n'a plus la force de suivre les autres.`, p.camp); } }
    // des enfants restés sans adulte rejoignent le camp le plus proche
    for (const c of this.camps) { if (c.voyage || !c.gens.length || c.gens.some(p => p.sexe !== "enfant")) continue;
      const d = this.camps.filter(d => !d.voyage && d.gens.some(p => p.sexe !== "enfant")).sort((a, b) => dist(a, c) - dist(b, c))[0]; if (!d) continue;
      for (const p of c.gens) { p.camp = d; p.pile.length = 0; p.nourrice = null; } d.gens.push(...c.gens); c.gens = []; this.noter(`Restés seuls, les enfants du camp ${c.id} rejoignent le camp ${d.id}.`, d); }
  }
  /* un enfant devient adulte : même visage, nouveau corps */
  #grandir() {
    for (const p of this.gens) if (!p.mort && p.sexe === "enfant" && this.age(p) >= MUR) {
      p.sexe = p.fille ? "femme" : "homme"; Object.assign(p, this.traits.adulte(p, this.gens)); p.pile.length = 0; p.tache = null;
      this.noter(`${p.nom} n'est plus un enfant.`, p.camp);
    }
  }
  /* les couples, les enfants à venir, ceux qui vont chercher quelqu'un ailleurs */
  #familles() {
    const attendus = this.vivants.length + this.gens.filter(p => p.grosse).length; let places = MAX - attendus;
    for (const c of this.camps) {
      if (c.voyage || !c.gens.length) { if (!c.gens.length && c.abris.length) { c.vide ??= this.t; if (this.t - c.vide > 150 * JOUR) c.abris = []; } continue; }
      for (const p of c.gens) {
        if (p.sexe === "enfant" || this.age(p) < COUPLE) continue;
        if (p.couple && p.couple.camp !== c && this.r() < .04) { p.couple.couple = null; p.couple = null; }
        if (!p.couple && this.r() < .09) { const q = c.gens.find(q => q.sexe !== "enfant" && q.sexe !== p.sexe && !q.couple && this.age(q) >= COUPLE && !parente(p, q)); if (q) { p.couple = q; q.couple = p; this.noter(`${p.nom} et ${q.nom.replace(/^L/, "l")} ne se quittent plus.`, c); } }
        if (p.sexe === "femme" && !p.grosse && places > 0 && this.age(p) < 40 && p.couple?.camp === c && (p.dernier == null || this.t - p.dernier > (this.dur ? 400 : 500) * JOUR) && c.reserve > c.gens.length * (this.dur ? .6 : 1) && this.r() < (this.dur ? 1 / 45 : 1 / 60)) { this.#concevoir(p, p.couple); places--; }
      }
      const adultes = c.gens.filter(p => p.sexe !== "enfant");
      if (adultes.length < 3) continue;
      const seul = adultes.find(p => !p.couple && !p.grosse && !p.bebe && this.age(p) >= 17 && this.age(p) < 36 && !adultes.some(q => q.sexe !== p.sexe && !q.couple && this.age(q) >= COUPLE && !parente(p, q)));
      if (!seul || this.r() > .025) continue;
      const d = this.camps.filter(d => d !== c && !d.voyage && d.gens.some(q => q.sexe !== "enfant" && q.sexe !== seul.sexe && !q.couple && this.age(q) >= COUPLE && !parente(seul, q))).sort((a, b) => dist(a, c) - dist(b, c))[0];
      if (!d) continue;
      const suite = [seul, ...c.gens.filter(e => e.sexe === "enfant" && (e.nourrice ?? e.parents?.[1]) === seul)];
      c.gens = c.gens.filter(p => !suite.includes(p)); d.gens.push(...suite); for (const p of suite) { p.camp = d; p.pile.length = 0; p.tache = null; }
      this.noter(`${seul.nom} quitte le camp ${c.id} pour rejoindre le camp ${d.id}.`, d);
    }
  }
  /* les gestes élémentaires : chacun renvoie vrai quand c'est fini */
  aller(but, quoi, anim = "Marche") { let route = null, i = 0; return (p, dt) => {
      if (!route) { route = dist(p, but) > 25 ? this.C.chemin(p, but) : [but]; if (!route) { p.pile.length = 0; p.pile.push(null, this.faire("Attente", "hésite", 15)); return true; } }
      const w = route[i], d = dist(p, w); p.quoi = quoi; p.anim = anim;
      const v = (p.sexe === "enfant" ? 1.05 : 1.3 * (1 - this.ventre(p) * .3) * (1 - borne((this.age(p) - VIEUX) / 25) * .4)) * (anim === "Marche" ? 1 : .75) * dt;
      if (d <= Math.max(v, .15)) { p.x = w.x; p.z = w.z; return ++i >= route.length; }
      p.x += (w.x - p.x) / d * v; p.z += (w.z - p.z) / d * v; p.cap = Math.atan2(w.x - p.x, w.z - p.z); return false; }; }
  faire(anim, quoi, duree, vers, fin) { let t = 0; return (p, dt) => { t += dt; p.anim = anim; p.quoi = quoi; if (vers) p.cap = Math.atan2(vers.x - p.x, vers.z - p.z); if (t < duree) return false; fin?.(p); return true; }; }
  place(c, p, R = 2.4) { const a = p.id * 2.4 + c.id, d = R + (p.id % 3) * .45; return { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d }; }
  #choisir(p) {
    const c = p.camp, h = this.heure, r = this.r, P = p.pile, feu = { x: c.x, z: c.z }; p.chasse = null;
    const jg = this.jours(p), lourde = jg > 180, arret = jg > 238;
    if (h >= 21 || h < 6) { const huttes = c.abris.filter(a => a.f >= 1);
      if (huttes.length) { const a = huttes[p.id % huttes.length];
        if (p.abri === a) { P.push(this.faire("Dormir", `dort dans ${a.grotte != null ? "la grotte" : "la hutte"}`, 25 + r() * 20, a)); return; }
        P.push(this.aller(this.porteHutte(c, a), `rentre dans ${a.grotte != null ? "la grotte" : "sa hutte"}`), this.faire("Attente", `se glisse dans ${a.grotte != null ? "la grotte" : "la hutte"}`, 1.5, a, q => this.#entrer(q, a)), this.faire("Dormir", `dort dans ${a.grotte != null ? "la grotte" : "la hutte"}`, 25 + r() * 20, a)); return; }
      const lit = this.place(c, p, 2.7); P.push(this.aller(lit, "rentre dormir"), this.faire("Dormir", "dort", 25 + r() * 20, feu)); return; }
    if (p.soif > .8 && c.eau) { const b = { x: c.eau.x + (r() - .5) * 3, z: c.eau.z + (r() - .5) * 3 }; if (this.C.hauteur(b.x, b.z) < .05) { b.x = c.eau.x; b.z = c.eau.z; }
      P.push(this.aller(b, "va boire"), this.faire("Boire", "boit", 9, null, q => q.soif = 0)); return; }
    if (p.faim > .7 && c.reserve >= 1) { P.push(this.aller(this.place(c, p, 2), "revient manger"), this.faire("Manger", "mange", 18, feu, q => { if (c.reserve >= 1) { this.dur?.ration(c, q); c.reserve--; q.faim = Math.max(0, q.faim - .7); } })); return; }
    if (p.sexe === "enfant" && this.age(p) < 4) { const m = p.parents?.[1]?.camp === c ? p.parents[1] : c.gens.find(q => q.sexe !== "enfant");
      const b = m && dist(m, c) < 40 ? { x: m.x + (r() - .5) * 2, z: m.z + (r() - .5) * 2 } : this.place(c, p, 1.8);
      P.push(this.aller(b, "trottine après sa mère"), this.faire("Attente", "joue par terre", 6 + r() * 10, m)); return; }
    if (p.sexe === "enfant") { const m = [p.parents?.[1], p.parents?.[0]].find(q => q?.camp === c) ?? c.gens.find(q => q.sexe !== "enfant");
      const b = h < 19 && m && r() < .6 && dist(m, c) < 90 ? { x: m.x + (r() - .5) * 4, z: m.z + (r() - .5) * 4 } : this.place(c, p, 2 + r() * 5);
      P.push(this.aller(b, "suit les grands"), this.faire(r() < .3 && p.faim > .3 ? "Cueillette" : "Attente", r() < .5 ? "regarde faire" : "joue", 8 + r() * 14, m)); return; }
    const mauvais = MAUVAIS.has(this.cat);
    if (mauvais) { const ab = c.abris.find(a => a.f >= 1), froid = this.cat === "neige" || this.m.temp < .3, dedans = !!ab && (!froid || ab.grotte != null);
      const mot = { pluie: "s'abrite de la pluie", orage: "se terre pendant l'orage", tempete: "se met à couvert du vent", neige: "se serre près du feu, dans la neige" }[this.cat];
      const anim = dedans ? ["Tailler", "Racler", "Attente"][Math.floor(r() * 3)] : froid || this.cat === "orage" ? "Grelotter" : "Attente", texte = dedans ? (anim === "Tailler" ? "taille le silex à l'abri" : anim === "Racler" ? "racle une peau à l'abri" : mot) : mot;
      if (dedans && p.abri === ab) { P.push(this.faire(anim, texte, 20 + r() * 25, ab)); return; }
      const lieu = dedans ? this.porteHutte(c, ab) : this.place(c, p, 1.5 + r() * .8);
      P.push(this.aller(lieu, dedans ? "court se mettre à l'abri" : "se serre près du feu"), this.faire("Attente", "", .3, null, q => { if (dedans) this.#entrer(q, ab); }), this.faire(anim, texte, 20 + r() * 25, dedans ? ab : feu)); return; }
    if (!p.bebe && !p.grosse && this.#chasser(c, p)) return;
    if (c.eau && c.eau.d < 110 && h >= 7.5 && h < 17 && !p.grosse && (c.reserve < c.gens.length * 4 ? r() < .3 : r() < .13)) { let b = { x: c.eau.x + (r() - .5) * 5, z: c.eau.z + (r() - .5) * 5 }; if (this.C.hauteur(b.x, b.z) < .05) b = { x: c.eau.x, z: c.eau.z }; p.tache = "peche";
      P.push(this.aller(b, "va pêcher au bord de l'eau"), this.faire("Harpon", "guette un poisson", 12 + r() * 10, c.eau), this.faire("Attraper", "tente de saisir un poisson", 6, c.eau, q => { if (this.r() < .55) q.porte = 2.2; }),
        this.aller(this.place(c, p, 1.8), "rapporte du poisson", "Porter"), this.faire("Ramasser", "pose le poisson", 3, feu, q => { c.reserve += q.porte; c.viande = (c.viande ?? 0) + q.porte * .5; q.porte = 0; })); return; }
    const besoinBois = !lourde && !p.bebe && c.bois < 4 && !c.gens.some(q => q !== p && q.tache === "bois");
    const manque = c.reserve < c.gens.length * 4; p.tache = null;
    if (h >= 19.5) { P.push(this.aller(this.place(c, p, 2), "rentre au feu"), this.faire(r() < .5 ? "Manger" : "Attente", "veille près du feu", 20 + r() * 20, feu, q => { if (c.reserve >= 1 && q.faim > .35) { this.dur?.ration(c, q); c.reserve--; q.faim -= .65; } })); return; }
    if (!c.feu && c.bois > 0 && !MAUVAIS.has(this.cat)) { p.tache = "feu"; const brai = !this.dur || this.t - (c.braises ?? -1e9) < JOUR / 3;
      P.push(this.aller(this.place(c, p, .9), "va au foyer"), this.faire("Feu", brai ? "rallume le feu avec les braises" : "frotte le bois pour refaire du feu", brai ? 22 : 55, feu, () => { if (brai || this.r() < .6) c.feu = 1; else this.noter(`Le camp ${c.id} n'arrive pas à refaire du feu. On réessaiera.`, c); })); return; }
    if (besoinBois) { p.tache = "bois"; let b = null; for (let k = 0; k < 30 && !b; k++) { const a = r() * 6.3, d = 14 + r() * 60, q = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d }; if (this.C.hauteur(q.x, q.z) > .4 && this.C.bois(q.x, q.z) > .3 - k * .01) b = q; }
      if (b) { P.push(this.aller(b, "cherche du bois mort"), this.faire("Ramasser", "ramasse des branches", 14), this.aller(this.place(c, p, 1.4), "rapporte du bois", "PorterEpaule"), this.faire("Ramasser", "pose le bois", 3, feu, () => c.bois += 3.5)); return; } }
    if (p.grosse && jg > 130 && r() < (arret ? .55 : lourde ? .35 : .2)) { const ou = this.place(c, p, 2 + r() * 2.5); P.push(this.aller(ou, "marche doucement"), this.faire("Choyer", "pose la main sur son ventre", 22 + r() * 25, feu)); return; }
    if (!arret && (manque || r() < .45 || (this.dur && c.reserve > 4 && (c.viande ?? 0) / c.reserve > .7 && r() < .55))) { const q = this.autour(c, lourde ? 90 : p.bebe ? 130 : 200).filter(q => q.stock > 2).sort((a, b) => (b.stock / (60 + dist(b, c))) - (a.stock / (60 + dist(a, c)))), k = q[Math.floor(r() * Math.min(5, q.length))];
      if (k) { const o = k.ou[Math.floor(r() * k.ou.length)], b = { x: o.x + (r() - .5) * 12, z: o.z + (r() - .5) * 12 };
        if (this.C.hauteur(b.x, b.z) > .3) { p.tache = "cueille"; P.push(this.aller(b, "part cueillir"), this.faire("Cueillette", "cueille", 26 + r() * 18, null, q => { q.porte = Math.min(k.stock, (5 + r() * 5) * (this.dur ? 1.6 : 1)); k.stock -= q.porte; if (q.porte > 3) { q.porte -= 1; q.faim = Math.max(0, q.faim - .25); } }),
          this.aller(this.place(c, p, 1.8), "rapporte la récolte", "Porter"), this.faire("Ramasser", "pose la récolte", 3, feu, q => { c.reserve += q.porte; q.porte = 0; })); return; } } }
    const ab = c.abris.find(a => a.f < 1) ?? (c.grotte == null && c.abris.length < Math.ceil(c.gens.length / 4) ? this.#abri(c) : null);
    if (ab && r() < .75) { P.push(this.aller({ x: ab.x + (r() - .5) * 3, z: ab.z + 1.9 }, "va à la hutte"), this.faire(r() < .5 ? "Racler" : "Ramasser", "monte la hutte", 24, ab, () => { const avant = ab.f; ab.f = Math.min(1, ab.f + .13); if (avant < 1 && ab.f === 1) this.noter("Une hutte de branches est debout.", c); })); return; }
    const x = r(); const ou = this.place(c, p, 2.5 + r() * 4);
    P.push(this.aller(ou, "revient"), this.faire(x < .35 ? "Tailler" : x < .55 ? "Racler" : "Attente", x < .35 ? (this.dur && c.feu && p.sexe === "homme" ? "durcit une lance au feu" : "taille le silex") : x < .55 ? "racle une peau" : "se repose", 18 + r() * 25, feu, () => this.dur?.travail(c, p, x < .35 ? "tailler" : x < .55 ? "racler" : "")));
  }
  /* le temps change : on le dit, on rentre, parfois le feu s'éteint */
  #climat() {
    const m = this.m = meteo(this.t, this.graine, this.climat), nouveau = ciel(m, this.cat);
    if (nouveau !== this.cat) { const avant = this.cat; this.cat = nouveau;
      const ou = this.camps.filter(c => c.gens.length).sort((a, b) => b.gens.length - a.gens.length)[0];
      const dit = { pluie: "La pluie se met à tomber.", orage: "L'orage éclate. Tous courent se mettre à l'abri.", tempete: "Une tempête se lève : le vent arrache des branches.", neige: "Il commence à neiger." }[nouveau];
      if (ou && dit) this.noter(dit, ou); else if (ou && avant !== "clair" && nouveau === "clair" && MAUVAIS.has(avant)) this.noter("Le temps se calme. Le ciel s'éclaircit.", ou);
      if (MAUVAIS.has(nouveau)) for (const c of this.camps) if (!c.voyage) for (const p of c.gens) if (p.chasse || /^(cueille|bois|peche|chasse)$/.test(p.tache ?? "")) this.#abandonner(p); }
    if (MAUVAIS.has(this.cat) && this.cat !== "neige") for (const c of this.camps) if (c.feu && !c.voyage && c.gens.length && this.r() < (this.cat === "pluie" ? .006 : .02)) { c.feu = 0; this.noter(`La ${this.cat === "pluie" ? "pluie" : "tempête"} éteint le feu du camp ${c.id}.`, c); }
  }
  /* la place de chacun dans sa hutte (mêmes mesures que le dessin : rayon 1,35 fois 1,8) */
  interieur(c, a, k) { if (a.grotte != null) return this.C.couchage(a.grotte, k % 8);
    const th = Math.atan2(c.x - a.x, c.z - a.z), ph = Math.PI + (k - 1.5) * .75, lx = Math.sin(ph) * 1.19, lz = Math.cos(ph) * 1.19; return { x: a.x + lx * Math.cos(th) + lz * Math.sin(th), z: a.z - lx * Math.sin(th) + lz * Math.cos(th) }; }
  porteHutte(c, a) { if (a.grotte != null && this.C.porte) { const q = this.C.porte(a.grotte); return { x: q.x, z: q.z }; } const d = Math.max(.1, dist(a, c)); return { x: a.x + (c.x - a.x) / d * 2.9, z: a.z + (c.z - a.z) / d * 2.9 }; }
  #entrer(p, a) { const c = p.camp, k = a.grotte != null ? p.id % 8 : Math.floor(p.id / Math.max(1, c.abris.filter(b => b.f >= 1).length)) % 4, s = this.interieur(c, a, k); p.abri = a; p.x = p.ax = s.x; p.z = p.az = s.z; }
  #sortir(p) { const a = p.abri, c = p.camp, s = this.porteHutte(c, a); p.abri = null; p.x = p.ax = s.x; p.z = p.az = s.z; }
  #abandonner(p) { const c = p.camp; if (p.porte) { c.reserve += p.porte; p.porte = 0; } p.pile.length = 0; p.tache = null; p.chasse = null; }
  /* une expédition de chasse : on traque, on se poste, on lance ; si la bête tombe, on la dépèce et on la rapporte */
  #chasser(c, p) {
    const h = this.heure, r = this.r;
    if (h < 6.5 || h > 12.5 || p.sexe === "enfant" || this.age(p) < 15 || p.fin != null || p.bl > this.jour) return false;
    const manque = c.reserve < c.gens.length * 4;
    if (this.t - (c.chasseT ?? -1e9) < JOUR * (manque ? .7 : 1.6) || r() > (manque ? .5 : .22) * (p.sexe === "homme" ? 1 : .4)) return false;
    const libres = c.gens.filter(q => q !== p && q.sexe !== "enfant" && !q.grosse && !q.bebe && q.fin == null && !q.chasse && this.age(q) >= 15 && q.faim < 1.1 && !(q.bl > this.jour)).sort((a, b) => (a.sexe === "homme" ? 0 : 1) - (b.sexe === "homme" ? 0 : 1) || a.id - b.id);
    if (!libres.length) return false;
    const proie = this.hardes.filter(k => k.n > 0 && dist(k, c) > 28 && dist(k, c) < 170 && !this.chasses.some(H => H.k === k)).sort((a, b) => dist(a, c) - dist(b, c))[0]; if (!proie) return false;
    const bande = [p, ...libres.slice(0, 1 + Math.floor(r() * 3))], d = dist(proie, c), ux = (proie.x - c.x) / d, uz = (proie.z - c.z) / d, feu = { x: c.x, z: c.z };
    const H = { k: proie, membres: bande, ok: r() < .3 + .13 * bande.length + (this.dur ? Math.min(.14, (c.lances ?? 0) / bande.length * .2) - ((c.lances ?? 0) < 1 ? .03 : 0) : 0), fait: false, tue: null }; this.chasses.push(H); c.chasseT = this.t;
    const nom = proie.e === "cheval" ? "un cheval sauvage" : "un cerf";
    this.noter(`${bande.length} chasseurs quittent le camp ${c.id} sur la piste d'${nom}.`, proie);
    bande.forEach((q, i) => {
      if (q.porte) { c.reserve += q.porte; q.porte = 0; } q.pile.length = 0; q.tache = "chasse"; q.chasse = H;
      const lat = (i - (bande.length - 1) / 2) * 3.2, pre = { x: proie.x - ux * 30 - uz * lat, z: proie.z - uz * 30 + ux * lat }, tir = { x: proie.x - ux * 10 - uz * lat * .8, z: proie.z - uz * 10 + ux * lat * .8 };
      q.pile.push(this.aller(pre, "part sur la piste du gibier"), this.faire("Affut", "se tapit dans les herbes", 9 + r() * 6, proie), this.aller(tir, "s'approche à pas de loup"),
        this.faire("Lancer", "lance sa sagaie", 2.8, proie, () => { if (!H.fait) { H.fait = true; this.#bilanChasse(H, c, feu, nom); } }));
    });
    return true;
  }
  #bilanChasse(H, c, feu, nom) {
    const r = this.r, k = H.k, vivants = H.membres.filter(q => q.chasse === H && !q.mort);
    if (H.ok) {
      this.dur?.chasse(vivants); this.dur?.proie(c, k.e, vivants.length); k.n--; const tue = H.tue = { x: k.x + (r() - .5) * 5, z: k.z + (r() - .5) * 5, e: k.e }, part = (k.e === "cheval" ? 22 : 15) * (this.dur ? 3.1 : 1) / vivants.length;
      this.noter(`Chasse réussie : ${nom} est à terre, près du camp ${c.id}.`, tue);
      for (const q of vivants) q.pile.push(this.aller({ x: tue.x + (q.id % 3 - 1) * 1.2, z: tue.z + 1.4 }, "va vers la bête"), this.faire("Decouper", "dépèce la bête", 34 + r() * 14, tue, () => { if (H.tue === tue) H.tue = null; }),
        this.aller(this.place(c, q, 1.7), "rapporte la viande", "PorterEpaule"), this.faire("Ramasser", "pose la viande près du feu", 3, feu, () => { c.reserve += part; c.viande = (c.viande ?? 0) + part; }), this.faire("Attente", "reprend son souffle", 1, feu, w => { w.chasse = null; w.tache = null; }));
      c.gens.forEach(q => { if (!vivants.includes(q) && q.sexe !== "enfant") q.faim = Math.max(0, q.faim - .1); });
    } else {
      if (r() < .6) this.noter(`La chasse échoue : le troupeau s'enfuit. Les chasseurs du camp ${c.id} rentrent les mains vides.`, k);
      for (const q of vivants) q.pile.push(this.faire("Attente", "regarde le troupeau s'enfuir", 7, k), this.aller(this.place(c, q, 1.9), "rentre bredouille"), this.faire("Attente", "reprend son souffle", 1, feu, w => { w.chasse = null; w.tache = null; }));
    }
  }
  #abri(c) { for (let k = 0; k < 20; k++) { const a = this.r() * 6.3, q = { x: c.x + Math.cos(a) * 8, z: c.z + Math.sin(a) * 8, f: 0 }; if (this.C.hauteur(q.x, q.z) > .5 && c.abris.every(o => dist(o, q) > 7)) { c.abris.push(q); return q; } } return null; }

  /* chaque matin : la faim, la promiscuité, les disputes et la curiosité font leur œuvre */
  #matin() {
    this.#grandir(); this.#vieillir(); this.#familles(); this.dur?.matin();
    const doy = (this.jour - 1) % 360; if (doy % 90 === 0) { const ou = this.camps.find(c => c.gens.length); if (ou) this.noter({ 0: "Le printemps revient : l'herbe repousse.", 90: "L'été s'installe, les jours sont longs.", 180: "L'automne : les feuilles rougissent.", 270: "L'hiver arrive. Il va falloir tenir jusqu'au printemps." }[doy], ou); }
    if (this.jour % 9 === 0) for (const k of this.hardes) if (k.n < k.max) k.n++;
    for (const c of [...this.camps]) {
      if (c.voyage || !c.gens.length) continue;
      if (this.#saisons(c)) continue;
      const adultes = c.gens.filter(p => p.sexe !== "enfant"), n = c.gens.length;
      const autour = this.autour(c).reduce((s, q) => s + q.stock, 0), manque = borne(1 - (c.reserve * 2 + autour * .35) / (n * 11)), foule = Math.max(0, n - (this.dur ? (this.opts.grand ? 38 : 9) : 5)) / 5;
      if (manque > .55 && this.jour - c.ne / JOUR > 2) { const d = this.#chercher(c, 260, 620); if (d) { this.noter(`Autour du camp ${c.id}, il n'y a presque plus rien à cueillir. Tous lèvent le camp.`, c); this.#partir(c, c.gens.slice(), d, true); continue; } }
      for (const p of adultes) { p.envie = p.envie * .94 + foule * .2 + manque * .25 + p.curieux * .13; if (this.r() < .06 + foule * .12) { p.envie += .25; p.fache = true; } }
      if (adultes.length < (this.dur ? (this.opts.grand ? 22 : 8) : 4) || this.jour < 3 || (c.parti != null && this.t - c.parti < 45 * JOUR) || this.camps.filter(c => c.gens.length).length >= 12) continue;
      const libres = adultes.filter(p => p.fin == null && this.age(p) >= COUPLE && this.jours(p) < 150 && this.jours(p.couple?.camp === c ? p.couple : p) < 150);
      const m = libres.slice().sort((a, b) => b.envie - a.envie)[0]; if (!m || m.envie < .8) continue;
      const lui = m, elle = m.couple?.camp === c ? m.couple : libres.filter(p => p.sexe !== m.sexe && !p.couple && !parente(m, p)).sort((a, b) => b.envie - a.envie)[0];
      if (!elle) continue;
      const bande = new Set([lui, elle]);
      if (adultes.length >= 6) { const ami = libres.filter(p => !bande.has(p) && p.envie > .6 && (!p.couple || p.couple.camp !== c)).sort((a, b) => b.envie - a.envie)[0]; if (ami) bande.add(ami); }
      for (const p of c.gens) if (p.sexe === "enfant") { const q = [p.nourrice, p.parents?.[1], p.parents?.[0]].find(q => q?.camp === c) ?? adultes[0]; if (bande.has(q)) bande.add(p); }
      if (adultes.filter(p => !bande.has(p)).length < 2) continue;
      const d = this.#chercher(c, 330, 800); if (!d) continue; c.parti = this.t;
      const raison = manque > .3 ? "la cueillette devient maigre" : lui.fache || elle.fache ? "les disputes se répètent" : foule > .4 ? "ils sont trop nombreux autour du même feu" : "l'envie d'aller voir plus loin";
      this.noter(`${bande.size} personnes quittent le camp ${c.id} : ${raison}.`, c);
      this.#partir(c, [...bande], d, false);
    }
  }
  #gibier(q, R) { let n = 0; for (const k of this.hardes) if (k.n > 0 && dist(k, q) < R) n += k.n; return n; }
  /* les saisons : l'hiver, on se met à l'abri dans une grotte ; au printemps, on redescend vers les troupeaux et la cueillette */
  #saisons(c) {
    const doy = (this.jour - 1) % 360, adultes = c.gens.some(p => p.sexe !== "enfant");
    if (!adultes || c.voyage || this.jour - c.ne / JOUR < 6) return false;
    if (c.grotte == null && doy >= 250 && doy < 320 && this.r() < .22) {
      const lib = this.C.grottes().map((g, i) => ({ g, i })).filter(({ g, i }) => dist(g, c) < 700 && !this.camps.some(o => o.grotte === i && o.gens.length) && !this.camps.some(o => o.voyage?.grotte === i) && (!this.dur || this.dur.accepte(c, i))).sort((a, b) => dist(a.g, c) - dist(b.g, c));
      for (const { g, i } of lib.slice(0, 3)) { const but = { x: g.cx, z: g.cz }, route = this.C.chemin(c, but); if (route) { this.noter(`L'hiver approche : le camp ${c.id} part vers une grotte.`, c); this.#partir(c, c.gens.slice(), { but, route, grotte: i }, true); return true; } }
    } else if (c.grotte != null && (doy < 120 || doy > 320) && this.m.temp > .4 && this.r() < .2) {
      this.dur?.bonne(c.grotte); const d = this.#chercher(c, 250, 800); if (d) { this.noter(`Le printemps : le camp ${c.id} quitte la grotte et redescend vers les troupeaux.`, c); this.#partir(c, c.gens.slice(), d, true); return true; }
    } else if (c.grotte == null && doy >= 100 && doy < 220 && this.#gibier(c, 260) < 2 && this.r() < .12) {
      const d = this.#chercher(c, 250, 700); if (d && this.#gibier(d.but, 260) >= 5) { this.noter(`Le gibier s'est éloigné : le camp ${c.id} suit les troupeaux.`, c); this.#partir(c, c.gens.slice(), d, true); return true; }
    }
    return false;
  }
  #chercher(c, min, max) {
    let mieux = null, note = -1e9;
    for (let i = 0; i < 90; i++) { const a = this.r() * 6.3, d = min + this.r() * (max - min), q = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d };
      if (Math.abs(q.x) > DEMI - 180 || Math.abs(q.z) > DEMI - 180) continue; const h = this.C.hauteur(q.x, q.z); if (h < .9 || h > (this.C.hmax ? 38 : 14) || this.C.pente(q.x, q.z) > .14 || this.dur?.dangereux(q) || this.C.bois(q.x, q.z) > .65) continue;
      if (this.camps.some(o => o.gens.length && dist(o.voyage?.but ?? o, q) < 240)) continue;
      const e = this.C.eauProche(q.x, q.z, 90); if (!e || e.d < 10) continue;
      const n = this.autour(q, 150).reduce((s, k) => s + k.stock, 0) - e.d * .8 + d * .06 + this.#gibier(q, 260) * (this.m.saison === 1 || this.m.saison === 0 ? 5 : 2) + (this.dur ? this.dur.lieu(q) : 0);
      if (n > note) { const route = this.C.chemin(c, q); if (route) { note = n; mieux = { but: q, route }; } } }
    return mieux;
  }
  #partir(c, bande, d, tous) {
    let n = c;
    if (!tous) { n = this.#camp(c); n.eau = c.eau; const part = c.reserve * bande.length / c.gens.length * .8; n.reserve = part; c.reserve -= part; this.dur?.partage(c, n, bande.length / c.gens.length); c.gens = c.gens.filter(p => !bande.includes(p)); n.gens = bande; bande.forEach(p => p.camp = n); }
    else { n = this.#camp(c); n.reserve = c.reserve; c.reserve = 0; this.dur?.partage(c, n, 1); n.gens = c.gens; c.gens = []; c.feu = 0; n.gens.forEach(p => p.camp = n); }
    n.tribu = c.tribu ??= c.id;
    n.voyage = { but: d.but, route: d.route, grotte: d.grotte, i: 0, tete: { x: c.x, z: c.z }, trace: [{ x: c.x, z: c.z }] };
    bande.forEach(p => { p.pile.length = 0; p.envie = 0; p.fache = false; p.tache = null; p.abri = null; p.versAbri = false; if (p.grosse) p.grosse.fin = null; });
  }
  /* en route : le groupe suit son meneur, dort là où la nuit le prend */
  #voyager(c, dt) {
    const v = c.voyage, nuit = this.heure >= 21.5 || this.heure < 6, marcheurs = c.gens.filter(p => !this.porteur(p));
    // on ne s'arrête ni pour dormir ni pour l'orage tant que quelqu'un a encore les pieds dans le gué
    const gue = this.C.hauteur(v.tete.x, v.tete.z) < .25 || marcheurs.some(p => this.C.hauteur(p.x, p.z) < .25), halte = !gue && (nuit || (this.dur ? ["tempete", "orage"].includes(this.cat) : MAUVAIS.has(this.cat)));
    c.x = v.tete.x; c.z = v.tete.z;
    if (!halte) { const ecart = Math.max(0, ...marcheurs.map(p => dist(p, v.tete))); let reste = dt * (ecart > 35 ? .9 : 1.55);
      while (reste > 0 && v.i < v.route.length) { const w = v.route[v.i], d = dist(v.tete, w); if (d <= reste) { v.tete.x = w.x; v.tete.z = w.z; reste -= d; v.i++; } else { v.tete.x += (w.x - v.tete.x) / d * reste; v.tete.z += (w.z - v.tete.z) / d * reste; reste = 0; } }
      const der = v.trace.at(-1); if (dist(der, v.tete) > 1.1) { v.trace.push({ x: v.tete.x, z: v.tete.z }); if (v.trace.length > 90) v.trace.shift(); } }
    marcheurs.forEach((p, k) => {
      if (halte) { if (nuit) { p.anim = "Dormir"; p.quoi = "dort en chemin"; p.fatigue = borne(p.fatigue - dt / JOUR * 3); } else { p.anim = this.m.temp < .35 ? "Grelotter" : "Attente"; p.quoi = "attend que le temps passe, sous les arbres"; } return; }
      const j = Math.max(0, v.trace.length - 1 - k * 3), s = v.trace[j], der = v.trace.at(-1), ax = der.x - s.x, az = der.z - s.z;
      const w = k === 0 ? v.tete : { x: s.x + (k % 2 ? .8 : -.8), z: s.z }, d = dist(p, w), pas = Math.min(6, 1.2 + d * .6) * dt;
      if (d > .12) { p.x += (w.x - p.x) / d * Math.min(pas, d); p.z += (w.z - p.z) / d * Math.min(pas, d); p.cap = Math.atan2(w.x - p.x, w.z - p.z); p.anim = k % 3 === 1 && p.sexe !== "enfant" ? "Porter" : "Marche"; }
      else p.anim = v.i < v.route.length ? "Marche" : "Attente";
      p.quoi = "marche vers une nouvelle terre";
      if (p.soif > .9) p.soif = .2; if (p.faim > .8 && c.reserve >= 1) { this.dur?.ration(c, p); c.reserve--; p.faim -= .5; }
    });
    if (v.i >= v.route.length) {
      c.x = v.but.x; c.z = v.but.z; c.voyage = null; c.eau = this.C.eauProche(c.x, c.z); c.bois = 0; c.feu = 0; c.ne = this.t;
      if (v.grotte != null) { const G = this.C.grottes()[v.grotte]; c.grotte = v.grotte; c.abris = [{ x: G.x, z: G.z, f: 1, grotte: v.grotte }]; this.noter(`Le camp ${c.id} s'installe dans une grotte pour l'hiver.`, c); if (this.dur?.arrivee(c, v.grotte)) return; }
      const p = c.gens.find(p => p.sexe !== "enfant"); if (p) { p.tache = "bois"; p.pile.push(this.faire("Ramasser", "ramasse des branches", 12, null, () => c.bois += 3), this.aller(this.place(c, p, .9), "prépare le foyer"), this.faire("Feu", "allume le premier feu", 24, c, () => { c.feu = 1; this.noter(`Un nouveau feu s'allume au loin : camp ${c.id}, ${c.gens.length} personnes.`, c); })); }
    }
  }

  /* la mémoire : tout ce qui décide de la suite. Les gestes en cours, eux, sont rechoisis. */
  ecrire() {
    const id = p => p?.id ?? null, peres = new Set(this.gens.filter(p => p.grosse && !p.mort).map(p => p.grosse.pere));
    return copie({ v: 2, graine: this.graine, t: this.t, jourVu: this.jourVu, journal: this.journal,
      ciel: this.cat, dur: this.dur?.sauver(), hardes: this.hardes.map(k => k.n), camps: this.camps.map(({ gens, degage, ...c }) => ({ ...c, gens: gens.map(id) })),
      gens: this.gens.map(p => {
        if (p.mort) return { id: p.id, sexe: p.sexe, nom: p.nom, ne: p.ne, mort: p.mort, parents: p.parents?.map(id), genes: peres.has(p) ? p.genes : undefined };   // des morts, on ne garde que la lignée
        const { pile, camp, couple, parents, nourrice, bebe, abri, grosse, tache, nuit, versAbri, ax, az, chasse, ...reste } = p;
        return { ...reste, camp: camp.id, couple: id(couple), parents: parents?.map(id), nourrice: id(nourrice), abri: abri ? camp.abris.indexOf(abri) : null, grosse: grosse && { ...grosse, pere: id(grosse.pere) } }; }),
      cases: [...this.cases].filter(([, q]) => q.stock < q.max - .5).map(([k, q]) => [k, +q.stock.toFixed(1)]) });
  }
  /* repart d'une mémoire, en gardant les mêmes objets pour ceux qui les regardent */
  reprendre(memoire) {
    const m = copie(memoire), anciens = this.gens ?? [], vieux = this.camps ?? [];
    this.borne = memoire;
    Object.assign(this, { t: m.t, jourVu: m.jourVu, journal: m.journal, neuf: true, cases: new Map() }); this.r = hasard(this.graine * 131 + 17 + Math.floor(m.t));
    const vider = o => { for (const k in o) delete o[k]; return o; };
    this.camps = m.camps.map((c, i) => { const degage = vieux[i]?.degage; const o = Object.assign(vider(vieux[i] ?? {}), c); if (degage) o.degage = true; return o; });
    this.gens = m.gens.map((p, i) => Object.assign(vider(anciens[i] ?? {}), p, { pile: [], x: p.x ?? 0, z: p.z ?? 0 }));
    for (const c of this.camps) c.gens = c.gens.map(i => this.gens[i]);
    const qui = i => i == null ? null : this.gens[i];
    for (const p of this.gens) { p.parents = p.parents?.map(qui); if (p.mort) { p.camp = null; continue; }
      p.camp = this.camps[p.camp - 1]; p.couple = qui(p.couple); p.nourrice = qui(p.nourrice); p.abri = p.abri == null || p.abri < 0 ? null : p.camp.abris[p.abri];
      if (p.grosse) p.grosse.pere = this.gens[p.grosse.pere]; p.camp.reserve += p.porte || 0; p.porte = 0; }
    for (const p of this.gens) { const q = this.porteur(p); if (q) q.bebe = p; }
    this.dur?.charger(m.dur); this.cat = m.ciel ?? "clair"; this.chasses = []; this.#hardes(m.hardes); this.m = meteo(m.t, this.graine, this.climat);
    for (const [k, s] of m.cases) { const [i, j] = k.split(",").map(Number); this.case_(i, j).stock = s; }
  }
}
