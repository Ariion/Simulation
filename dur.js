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

const NOMS_TRIBUS = ["Pierres Claires", "Rivière Basse", "Chênes Rouges", "Loups Gris", "Cerf Blanc", "Aigle Noir", "Falaise Haute", "Source Froide", "Mousse Verte", "Cendre Chaude", "Ours Brun", "Vent du Causse", "Genévriers", "Sable Doré"];
export const tribuNom = id => NOMS_TRIBUS[((id ?? 0) * 5 + 3) % NOMS_TRIBUS.length];
export const tribuTeinte = id => (((id ?? 0) * 67) + 20) % 360;
export class Dur {
  constructor(P) { this.P = P; this.e = Dur.vierge(); this.bases = this.#bases(); }
  static vierge() { return { peur: {}, bon: {}, savoir: { fumee: 0, lance: 0 }, vaincus: {}, zones: [], lieux: [], rel: {}, tribus: { troc: 0, guerres: 0, fetes: 0, querelles: 0, scissions: 0 }, charognes: 0, soins: 0, bilan: { defaites: 0, victoires: 0, ours: 0, crues: 0 }, morts: {}, annee: 0 }; }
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

  /* ---- ce qui se passe à chaque instant dans un camp ---- */
  tic(c, dt) {
    const P = this.P; c.viande = Math.min(c.reserve, (c.viande ?? 0) * (1 - dt / JOUR * .14));          // la viande se garde mal
    if (c.feu && !c.voyage && (c.viande ?? 0) > 6) this.e.savoir.seche = Math.min(1, (this.e.savoir.seche ?? 0) + dt / JOUR * .004 / Math.max(1, P.camps.filter(k => k.gens.length).length));
    if (c.peaux) c.peaux *= 1 - dt / JOUR * .0035;                                                       // les peaux s'usent
    if (c.feu && !c.voyage && c.grotte == null && P.m.pluie > .55 && P.r() < dt / JOUR * .3 * (c.abris.some(h => h.f >= 1) ? .35 : 1) * (P.m.vent > .6 ? 1.4 : 1)) {
      c.feu = 0; c.braises = P.r() < .45 ? P.t : -1e9; P.noter(`La pluie éteint le feu du camp ${c.id}.`, c); }
  }
  /* la viande séchée et fumée se garde : plus le groupe a pratiqué, moins les vivres pourrissent */
  decroit(c) { const s = this.e.savoir.seche ?? 0; return .22 * (1 - .65 * s * (c.feu ? 1 : .4)); }
  /* ce que chacun mange : trop de viande maigre rend malade, pas assez de viande affaiblit */
  ration(c, q) { const f = c.reserve > 0 ? Math.min(1, (c.viande ?? 0) / c.reserve) : 0; c.viande = Math.max(0, (c.viande ?? 0) - f); q.regime = (q.regime ?? .5) * .985 + f * .015; }
  proie(c, e, n) { c.lances = Math.max(0, (c.lances ?? 0) - .3 * n); c.cuirs = (c.cuirs ?? 0) + (e === "cheval" ? 1.2 : 1); c.peaux = (c.peaux ?? 0) + .3; }
  travail(c, p, quoi) {
    if (quoi === "tailler") { c.lances = Math.min(c.gens.length * 1.2, (c.lances ?? 0) + (p.sexe === "homme" && c.feu ? .5 : .25)); if (p.sexe === "homme" && c.feu) this.e.savoir.lance = Math.min(1, this.e.savoir.lance + .004); }
    if (quoi === "racler" && (c.cuirs ?? 0) >= 1) { c.cuirs -= 1; c.peaux = (c.peaux ?? 0) + 1; }
  }
  partage(c, n, f) { n.tens = c.tens; for (const k of ["viande", "lances", "peaux", "cuirs"]) { const v = c[k] ?? 0; n[k] = v * f; c[k] = v * (1 - f); } }
  /* les lieux où l'on a bien vécu, selon la saison, que le groupe cherchera à retrouver */
  lieu(q) { const s = this.P.m.saison; let b = 0; for (const l of this.e.lieux) if (l.s === s && dist(l, q) < 160) b = Math.max(b, 50 * (1 - dist(l, q) / 160) * Math.min(1, l.v / 3)); return b; }
  #noterLieu(c) {
    const e = this.e, s = this.P.m.saison, l = e.lieux.find(l => l.s === s && dist(l, c) < 120);
    if (l) { l.v = Math.min(6, l.v + 1); l.x = (l.x * 3 + c.x) / 4; l.z = (l.z * 3 + c.z) / 4; } else { e.lieux.push({ x: c.x, z: c.z, s, v: 1 }); if (e.lieux.length > 24) e.lieux.shift(); }
  }
  blesser(p, jours) { p.bl = this.P.jour + jours; }

  /* ---- querelles à l'intérieur d'un grand groupe, et relations entre tribus ---- */
  #querelle(c) {
    const P = this.P, r = P.r, e = this.e, ad = c.gens.filter(p => p.sexe !== "enfant" && !(p.bl > P.jour)), n = c.gens.length;
    if (ad.length < 10) { c.tens = 0; return; }
    const faim = c.gens.reduce((s, p) => s + p.faim, 0) / n, seulsH = ad.filter(p => p.sexe === "homme" && !p.couple && P.age(p) > 16).length, seulesF = ad.filter(p => p.sexe === "femme" && !p.couple && P.age(p) > 16).length;
    c.tens = (c.tens ?? 0) * .965 + (n > 22 ? (n - 22) / 260 : 0) + faim * .018 + Math.max(0, seulsH - seulesF) * .01 + r() * .012;
    if (c.tens < 1 || r() > .2) return;
    const h = ad.filter(p => p.sexe === "homme"), a = h[Math.floor(r() * h.length)], b = h[Math.floor(r() * h.length)]; if (!a || a === b) return;
    e.tribus.querelles++;
    const chef = a.envie > b.envie ? a : b, autre = chef === a ? b : a;
    const bande = new Set([chef]); if (chef.couple?.camp === c) bande.add(chef.couple);
    for (const p of ad) if (!bande.has(p) && bande.size < Math.max(5, n * .38) && (p.parents?.some(x => bande.has(x)) || (p.couple && bande.has(p.couple)) || r() < .22) && p !== autre && p.couple !== autre) { bande.add(p); if (p.couple?.camp === c) bande.add(p.couple); }
    for (const p of c.gens) if (p.sexe === "enfant" && [...p.parents ?? [], p.nourrice].some(x => x && bande.has(x))) bande.add(p);
    const restants = ad.filter(p => !bande.has(p)).length, partants = [...bande].filter(p => p.sexe !== "enfant").length;
    if (partants >= 4 && restants >= 5 && P.camps.filter(k => k.gens.length).length < 12) {
      const hostile = r() < .6; if (P.scinder(c, [...bande], hostile)) { c.tens = .3; e.tribus.scissions++; const nt = P.camps[P.camps.length - 1].tribu; if (hostile) e.rel[Math.min(c.tribu, nt) + "-" + Math.max(c.tribu, nt)] = -.3;
        P.noter(`${chef.nom} et ${autre.nom} ne se parlent plus. ${bande.size} personnes quittent les ${tribuNom(c.tribu ?? c.id)} ${hostile ? "en claquant la porte" : "pour fonder leur propre groupe"}.`, c); return; } }
    c.tens *= .55; if (r() < .45) { this.blesser(autre, 4 + Math.floor(r() * 8)); P.noter(`${chef.nom} et ${autre.nom} en viennent aux mains au camp ${c.id}. Les autres les séparent.`, c); }
    else P.noter(`Une dispute éclate au camp ${c.id} entre ${chef.nom} et ${autre.nom}. Elle retombe, mais pas pour longtemps.`, c);
  }
  /* les petits camps isolés se regroupent avec un voisin, et les camps de la même tribu se partagent les vivres */
  #entraide() {
    const P = this.P, cs = P.camps.filter(c => c.gens.length && !c.voyage);
    for (const c of cs) { if (c.gens.length > 4 || c.grotte != null) continue;
      const d = cs.filter(o => o !== c && o.gens.length >= 5 && o.grotte == null && dist(o, c) < 700 && (o.tribu ?? o.id) === (c.tribu ?? c.id)).sort((a, b) => dist(a, c) - dist(b, c))[0]; if (!d) continue;
      for (const p of c.gens) { p.camp = d; p.pile.length = 0; p.tache = null; p.abri = null; p.versAbri = false; } d.gens.push(...c.gens); d.reserve += c.reserve; d.viande = (d.viande ?? 0) + (c.viande ?? 0);
      P.noter(`Les ${c.gens.length} du camp ${c.id} rejoignent le camp ${d.id} : seuls, c'est trop dur.`, d); c.gens = []; c.reserve = 0; c.feu = 0; }
    for (const a of cs) { if (!a.gens.length) continue; const ra = a.reserve / a.gens.length; if (ra < 1.2) continue;
      for (const b of cs) { if (b === a || !b.gens.length || (a.tribu ?? a.id) !== (b.tribu ?? b.id) || dist(a, b) > 450) continue;
        const rb = b.reserve / b.gens.length; if (rb < .8 && ra > 4) { const don = (ra - 2.5) * a.gens.length * .35; a.reserve -= don; b.reserve += don; const f = don / Math.max(1, a.reserve + don); b.viande = (b.viande ?? 0) + (a.viande ?? 0) * f; a.viande = (a.viande ?? 0) * (1 - f);
          if (don > 5) P.noter(`Le camp ${a.id} envoie des vivres au camp ${b.id}, qui n'a plus rien.`, b); break; } } }
  }
  /* un camp qui ne voit plus les siens pendant des mois finit par former sa propre tribu, gardant des liens de cousinage */
  #derive() {
    const P = this.P, e = this.e, cs = P.camps.filter(c => c.gens.length && !c.voyage);
    for (const c of cs) { const t = c.tribu ?? c.id, sib = cs.some(o => o !== c && (o.tribu ?? o.id) === t && dist(o, c) < 650);
      c.loin = sib ? 0 : (c.loin ?? 0) + 1;
      if (c.loin > 220 && c.gens.length >= 5 && cs.some(o => o !== c && (o.tribu ?? o.id) === t)) { const vieux = t; c.tribu = c.id; c.loin = 0; const k = Math.min(vieux, c.id) + "-" + Math.max(vieux, c.id); e.rel[k] = .25; e.tribus.scissions++;
        P.noter(`Le camp ${c.id} ne voit plus les siens depuis des mois. Ses ${c.gens.length} membres se disent maintenant les ${tribuNom(c.tribu)}. Ils restent cousins des ${tribuNom(vieux)}.`, c); } }
  }
  #diplomatie() {
    const P = this.P, r = P.r, e = this.e, cs = P.camps.filter(c => c.gens.length && !c.voyage); const T = e.tribus;
    for (const k in e.rel) { e.rel[k] *= .985; if (Math.abs(e.rel[k]) < .02) delete e.rel[k]; }
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j]; if (dist(a, b) > 420 || r() > .05) continue;
      const ta = a.tribu ?? a.id, tb = b.tribu ?? b.id; const kk = Math.min(ta, tb) + "-" + Math.max(ta, tb), rel = ta === tb ? .5 : (e.rel[kk] ?? 0);
      const fa = a.gens.reduce((s, p) => s + p.faim, 0) / a.gens.length, fb = b.gens.reduce((s, p) => s + p.faim, 0) / b.gens.length;
      const hommes = c => c.gens.filter(p => p.sexe === "homme" && P.age(p) > 15 && !(p.bl > P.jour));
      if (ta !== tb && (rel < -.35 || (fa > .75 && fb > .55 && rel < .1 && r() < .35))) {   // la rencontre tourne mal : territoire, gibier, vieilles rancunes
        const ha = hommes(a), hb = hommes(b); if (ha.length < 2 || hb.length < 2) continue;
        const fo = (h, c) => h.length * (1 + Math.min(1, (c.lances ?? 0) / Math.max(1, h.length)) * .5), va = fo(ha, a) * (.7 + r() * .6), vb = fo(hb, b) * (.7 + r() * .6), [g, l, hg, hl] = va > vb ? [a, b, ha, hb] : [b, a, hb, ha];
        T.guerres++; e.rel[kk] = Math.max(-1, rel - .2);
        const v = hl[Math.floor(r() * hl.length)], w = hg[Math.floor(r() * hg.length)];
        if (r() < .3) P.tuer(v, `${v.nom} est tué${v.sexe === "femme" ? "e" : ""} lors d'un affrontement entre les camps ${a.id} et ${b.id}.`, "fauve"); else this.blesser(v, 15 + Math.floor(r() * 20));
        if (r() < .35) this.blesser(w, 8 + Math.floor(r() * 12));
        P.noter(`Les ${tribuNom(g.tribu ?? g.id)} (camp ${g.id}) et les ${tribuNom(l.tribu ?? l.id)} (camp ${l.id}) se disputent le même territoire. Les ${tribuNom(g.tribu ?? g.id)} l'emportent ; l'autre camp doit partir.`, g);
        if (l.gens.length && r() < .8) P.deplacer(l, 220, 560); continue; }
      if (rel > -.2 && r() < .35) {   // troc : les surplus de l'un contre ce qui manque à l'autre
        const ge = Math.min(1.5, (a.lances ?? 0)), go = Math.min(1.5, (b.peaux ?? 0)), x = (a.peaux ?? 0) < (b.peaux ?? 0) ? [b, a] : [a, b];
        const [riche, pauvre] = (a.peaux ?? 0) + (a.cuirs ?? 0) > (b.peaux ?? 0) + (b.cuirs ?? 0) ? [a, b] : [b, a], don = Math.min(1.5, riche.peaux ?? 0), arme = Math.min(1.2, pauvre.lances ?? 0);
        if (don + arme > .3) { riche.peaux -= don; pauvre.peaux = (pauvre.peaux ?? 0) + don; pauvre.lances -= arme; riche.lances = (riche.lances ?? 0) + arme; T.troc++; e.rel[kk] = Math.min(1, rel + .12);
          P.noter(`Les ${tribuNom(a.tribu ?? a.id)} (camp ${a.id}) et les ${tribuNom(b.tribu ?? b.id)} (camp ${b.id}) échangent : ${don > .3 ? "des peaux" : "des vivres"} contre ${arme > .3 ? "des lances taillées" : "du silex"}.`, a); continue; } }
      if (rel > .3 && r() < .4) { T.fetes++; e.rel[kk] = Math.min(1, rel + .08); e.savoir.fumee = Math.min(1, e.savoir.fumee + .01); e.savoir.lance = Math.min(1, e.savoir.lance + .01);
        for (const c of [a, b]) for (const p of c.gens) p.faim = Math.max(0, p.faim - .15);
        const libre = (c, s) => c.gens.filter(p => p.sexe === s && !p.couple && !p.grosse && P.age(p) >= 15 && P.age(p) < 38 && !p.bebe);
        let mar = null; for (const [x, y] of r() < .5 ? [[a, b], [b, a]] : [[b, a], [a, b]]) { const h = libre(x, "homme"), f = libre(y, "femme"); const hh = h.find(u => f.some(w => !u.parents?.some(q => w.parents?.includes(q)))); if (hh) { const ww = f.find(w => !hh.parents?.some(q => w.parents?.includes(q))); if (ww) { mar = [hh, ww, x, y]; break; } } }
        if (mar) { const [h, w, x, y] = mar, suite = [w, ...y.gens.filter(k => k.sexe === "enfant" && (k.nourrice ?? k.parents?.[1]) === w && P.age(k) < 6)];
          y.gens = y.gens.filter(k => !suite.includes(k)); x.gens.push(...suite); for (const k of suite) { k.camp = x; k.pile.length = 0; k.tache = null; k.abri = null; k.versAbri = false; } h.couple = w; w.couple = h; T.mariages = (T.mariages ?? 0) + 1; e.rel[kk] = Math.min(1, (e.rel[kk] ?? rel) + .15);
          P.noter(`Mariage entre les ${tribuNom(y.tribu ?? y.id)} et les ${tribuNom(x.tribu ?? x.id)} : ${w.nom} quitte le camp ${y.id} pour vivre avec ${h.nom} au camp ${x.id}. Les deux familles sont maintenant liées.`, x); }
        else P.noter(`Fête commune entre les ${tribuNom(a.tribu ?? a.id)} (camp ${a.id}) et les ${tribuNom(b.tribu ?? b.id)} (camp ${b.id}) : on mange ensemble, on se montre les gestes, des jeunes se regardent.`, a); }
      else if (ta !== tb && rel >= -.2) e.rel[kk] = Math.min(1, rel + .02);
    }
  }

  /* ---- chaque matin ---- */
  matin() {
    const P = this.P, e = this.e, r = P.r, doy = (P.jour - 1) % AN, m = P.m, froid = m.temp < .25;
    // ce qu'on sait se perd si le groupe s'effondre
    const adultes = P.vivants.filter(p => p.sexe !== "enfant").length; if (adultes < 4 && doy === 0) { e.savoir.fumee *= .6; e.savoir.lance *= .6; }
    for (const p of P.vivants) {
      if (p.camp.voyage && p.sexe === "enfant" && P.age(p) < 1.5) continue;
      const a = P.age(p), c = p.camp;
      let q = a < 1 ? .00055 : a < 5 ? .00009 : a < 14 ? .00002 : .00005;
      const rg = p.regime ?? .5; if (rg > .93) { q *= 1.6; if (!p.maigre) { p.maigre = 1; P.noter(`${p.nom} s'affaiblit : trop de viande maigre, pas assez de graisse ni de plantes.`, c); } } else { if (p.maigre && rg < .8) p.maigre = 0; if (rg < .03) q *= 1.15; }
      if (froid && (c.peaux ?? 0) < c.gens.length * .3) q *= 1.15;
      if (p.bl > P.jour) { const soin = c.gens.some(o => o !== p && o.sexe !== "enfant" && !(o.bl > P.jour)); q += .003 * (soin ? .25 : 1.2) * (froid ? 1.4 : 1); if (soin) e.soins += 0; }
      q *= (froid ? (c.abris.some(h => h.f >= 1) || c.grotte != null ? 1.5 : 2.6) : 1) * (p.faim > 1.05 ? 2.2 : p.faim > .85 ? 1.35 : 1) * (c.reserve < c.gens.length * 1.5 ? 1.5 : 1) * (c.feu || c.voyage ? 1 : 1.4) * (c.gens.length > 14 ? 1.25 : 1);
      q = Math.min(q, (a < 5 ? .00055 : a < 14 ? .00006 : .00005) * 3.2 + (p.bl > P.jour ? .004 : 0)); if (r() < q) { const cause = a < 1 ? (froid ? "froid" : "petit") : froid && p.faim <= .8 ? "froid" : p.faim > .8 ? "faim" : r() < .5 ? "fievre" : "plaie"; this.mort(p, cause); }
    }
    // des étrangers arrivent : la région compte d'autres groupes, et les jeunes vont chercher un conjoint ailleurs
    const n = P.vivants.length; const seuil = P.opts.grand ? 36 : 28; if (n < seuil && !P.camps.some(c => c.voyage) && r() < .0045 * (seuil - n) / 10) {
      const cs = P.camps.filter(c => c.gens.length && !c.voyage && c.feu); if (cs.length) {
        const pen = c => { const f = c.gens.filter(p => p.sexe === "femme" && !p.couple).length, h = c.gens.filter(p => p.sexe === "homme" && !p.couple).length; return [f, h]; };
        const cible = cs.map(c => ({ c, [0]: pen(c)[0], [1]: pen(c)[1] })).sort((a, b) => Math.abs(b[0] - b[1]) - Math.abs(a[0] - a[1]) || a.c.gens.length - b.c.gens.length)[0], femme = cible[1] > cible[0] || (cible[0] === cible[1] && r() < .55);
        const p = P.accueillir(cible.c, femme ? "femme" : "homme", 17 + Math.floor(r() * 7)); e.arrives = (e.arrives ?? 0) + 1;
        P.noter(`${p.nom}, venu${femme ? "e" : ""} d'un autre groupe, arrive au camp ${cible.c.id} et reste.`, cible.c); } }
    for (const p of P.vivants) if (p.bl && p.bl <= P.jour) { delete p.bl; e.soins++; P.noter(`${p.nom} va mieux. Les autres l'ont nourri${p.sexe === "femme" ? "e" : ""} pendant qu'il fallait attendre.`, p.camp); }
    for (const c of [...P.camps]) if (c.gens.length && !c.voyage) this.#querelle(c);
    this.#entraide(); this.#derive(); this.#diplomatie();
    for (const c of P.camps) {
      if (!c.gens.length) continue;
      const nn = c.gens.length, bon = c.reserve / nn > 3.5 && c.gens.reduce((s, p) => s + p.faim, 0) / nn < .55;
      c.bon = bon ? (c.bon ?? 0) + 1 : Math.max(0, (c.bon ?? 0) - 1); if (c.bon >= 6 && !c.voyage && c.grotte == null && !c.noteLieu) { c.noteLieu = 1; this.#noterLieu(c); }
      // une carcasse laissée par les fauves : de la viande à prendre vite, avec un risque
      if (!c.voyage && c.gens.filter(p => p.sexe !== "enfant" && !(p.bl > P.jour)).length >= 3) for (const b of this.bases) if ((b.e === "lion" || b.e === "loup") && dist(b, c) < 320 && r() < .01 * (b.n / 3)) {
        const hommes = c.gens.filter(p => p.sexe !== "enfant" && !(p.bl > P.jour)); e.charognes++;
        if (r() < .25) { const v = hommes[Math.floor(r() * hommes.length)]; if (r() < .3) { P.tuer(v, `${v.nom} est tué${v.sexe === "femme" ? "e" : ""} en voulant prendre une carcasse aux ${b.e === "lion" ? "lions" : "loups"}.`, "fauve"); } else { this.blesser(v, 20 + Math.floor(r() * 25)); P.noter(`Les chasseurs du camp ${c.id} sont chassés d'une carcasse par ${NOMS[b.e]}. ${v.nom} est blessé${v.sexe === "femme" ? "e" : ""}.`, c); } }
        else { const g = 12 + r() * 14; c.reserve += g; c.viande = (c.viande ?? 0) + g; c.cuirs = (c.cuirs ?? 0) + .5; P.noter(`Des oiseaux tournent au-dessus d'une carcasse laissée par ${NOMS[b.e]}. Des gens du camp ${c.id} rapportent de la viande avant que d'autres arrivent.`, c); }
        break; }
      // les fauves rôdent autour des camps
      for (const b of this.bases) if (FAUVES[b.e]) { const d = dist(b, c); if (d > 260) continue;
        const lam = FAUVES[b.e] * (b.n / 4) * (1 - d / 300) * (c.feu ? .4 : 1) * (c.abris.some(h => h.f >= 1) ? .6 : 1) * (c.grotte != null ? .3 : 1) * (c.voyage ? 1.5 : 1);
        if (r() < lam) { const v = this.#victime(c); if (!v) continue; e.zones.push({ x: b.x, z: b.z, t: P.jour, e: b.e }); if (e.zones.length > 12) e.zones.shift();
          if (r() < .3) P.tuer(v, `${v.nom} a été tué${v.sexe === "femme" ? "e" : ""} par ${NOMS[b.e]}, à la lisière du camp ${c.id}.`, "fauve");
          else { this.blesser(v, 15 + Math.floor(r() * 25)); P.noter(`${NOMS[b.e][0].toUpperCase() + NOMS[b.e].slice(1)} ${b.e === "lion" ? "a rôdé" : "ont rôdé"} autour du camp ${c.id}. ${v.nom} est blessé${v.sexe === "femme" ? "e" : ""}.`, c); }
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
  chasse(membres) { for (const q of membres) if (!q.mort && this.P.r() < .006) { if (this.P.r() < .4) this.mort(q, "chasse"); else { this.blesser(q, 22 + Math.floor(this.P.r() * 30)); this.P.noter(`${q.nom} est blessé${q.sexe === "femme" ? "e" : ""} à la chasse.`, q); } } }

  /* ce que le tableau de bord raconte */
  resume() {
    const e = this.e, b = e.bilan, L = [], n = Object.keys(e.peur).length, g = Object.keys(e.bon).length, tot = Object.values(e.morts).reduce((s, v) => s + v, 0);
    L.push(`Ours : ${b.defaites} défaite${b.defaites > 1 ? "s" : ""}, ${b.victoires} victoire${b.victoires > 1 ? "s" : ""} · ${n} grotte${n > 1 ? "s" : ""} évitée${n > 1 ? "s" : ""}`);
    L.push(`Ce qu'ils savent : feu qui enfume ${Math.round(e.savoir.fumee * 100)} %, lances durcies ${Math.round(e.savoir.lance * 100)} %, viande séchée ${Math.round((e.savoir.seche ?? 0) * 100)} %`);
    if (tot) L.push("Morts : " + Object.entries(e.morts).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${v} ${({ fievre: "fièvre", plaie: "plaie", froid: "froid", faim: "faim", couches: "couches", crue: "crue", ours: "ours", fauve: "fauves", chasse: "chasse", petit: "nourrissons" })[k]}`).join(", "));
    if (g) L.push(`${g} grotte${g > 1 ? "s" : ""} où l'hiver s'est bien passé`);
    if (e.arrives) L.push(`${e.arrives} étranger${e.arrives > 1 ? "s" : ""} venu${e.arrives > 1 ? "s" : ""} d'autres groupes`);
    if (e.charognes) L.push(`${e.charognes} carcasse${e.charognes > 1 ? "s" : ""} disputée${e.charognes > 1 ? "s" : ""} aux fauves · ${e.soins} blessé${e.soins > 1 ? "s" : ""} soigné${e.soins > 1 ? "s" : ""} · ${e.lieux.length} lieu${e.lieux.length > 1 ? "x" : ""} bon${e.lieux.length > 1 ? "s" : ""} à retrouver`);
    { const T = e.tribus; if (T.troc + T.guerres + T.fetes + T.querelles) L.push(`Entre groupes : ${T.troc} troc${T.troc > 1 ? "s" : ""}, ${T.fetes} fête${T.fetes > 1 ? "s" : ""}, ${T.guerres} affrontement${T.guerres > 1 ? "s" : ""} · ${T.querelles} dispute${T.querelles > 1 ? "s" : ""} dont ${T.scissions} rupture${T.scissions > 1 ? "s" : ""} · ${T.mariages ?? 0} mariage${(T.mariages ?? 0) > 1 ? "s" : ""} entre groupes`); }
    if (b.crues) L.push(`${b.crues} crue${b.crues > 1 ? "s" : ""} subie${b.crues > 1 ? "s" : ""}`);
    return L;
  }
}
