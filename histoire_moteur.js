/* L'Histoire du jour : une humanité entière en 24 heures, différente chaque jour.
   Aucun rendu ici. Tout vient de la date (la graine) et se rejoue à l'identique :
   seulement des opérations simples, pour que tous les appareils trouvent la même histoire. */
import { hasard } from "./bruit.js";
import { LARG, HAUT, GRILLE } from "./terre_grille.js";

export const PAS = 5;                       // secondes réelles par pas
export const FIN_JOUR = 86400 / PAS;        // 17 280 pas
export const N = LARG * HAUT;
export const SOL = Uint8Array.from(GRILLE, c => +c);
export const latDe = c => 90 - (Math.floor(c / LARG) + .5) * 2;
export const lonDe = c => -180 + (c % LARG + .5) * 2;

export const EPOQUES = ["Les premiers Homo", "Langage et art", "Les premiers villages", "Les cités", "Le temps des machines", "L'âge de l'atome", "Vers les étoiles"];
const ANS = [46, 28, 3, 1.2, .3, .2, .5];   // années écoulées à chaque pas, selon l'époque la plus avancée
const CAP = [0, 0, 8, 3, 40, 30, 25, 60, 10];                              // ce qu'une case nourrit à mains nues
const AGRI = [0, 0, 1.5, 3, 7, 8, 5, 16, 3];

const RYTHME = [1.35, 1.2, 1.2, .8, .8, .8, .8];             // réglé pour que les grandes époques s'étalent sur la journée
/* les découvertes : durée moyenne en pas pour un grand peuple curieux, ce qu'il faut avant */
export const SAVOIRS = [
  ["feu", "le feu", 0, 650, []], ["taille", "les bifaces", 0, 500, []], ["lance", "la lance", 0, 600, ["taille"]], ["vetement", "les vêtements cousus", 0, 700, ["feu"]],
  ["abri", "les cabanes", 0, 500, []], ["langage", "le langage", 0, 2300, ["feu", "lance"]],
  ["art", "l'art", 1, 900, ["langage"]], ["arc", "l'arc", 1, 900, ["langage"]], ["radeau", "les pirogues", 1, 1200, ["langage"]], ["culture", "l'agriculture", 1, 2300, ["art"]],
  ["elevage", "l'élevage", 2, 500, ["culture"]], ["poterie", "la poterie", 2, 550, ["culture"]], ["roue", "la roue", 2, 900, ["elevage"]], ["bronze", "le bronze", 2, 800, ["poterie"]], ["ecriture", "l'écriture", 2, 850, ["poterie"]],
  ["fer", "le fer", 3, 500, ["bronze"]], ["calcul", "les mathématiques", 3, 600, ["ecriture"]], ["voile", "les grands navires", 3, 600, ["radeau", "calcul"]], ["presse", "l'imprimerie", 3, 650, ["calcul", "fer"]], ["science", "la méthode scientifique", 3, 650, ["presse"]],
  ["vapeur", "la machine à vapeur", 4, 450, ["science"]], ["medecine", "la médecine", 4, 450, ["science"]], ["courant", "l'électricité", 4, 400, ["vapeur"]], ["avion", "le vol", 4, 320, ["courant"]],
  ["atome", "la maîtrise de l'atome", 5, 420, ["courant", "avion"]], ["reseau", "les réseaux", 5, 350, ["courant"]], ["fusee", "la fusée", 5, 380, ["avion"]], ["pensantes", "les machines pensantes", 5, 550, ["reseau"]],
  ["orbite", "les stations en orbite", 6, 220, ["fusee", "reseau"]], ["lune", "une base sur la Lune", 6, 330, ["orbite"]], ["mars", "des villes sur Mars", 6, 520, ["lune"]], ["fusion", "la fusion", 6, 520, ["atome", "pensantes"]],
  ["ceinture", "les mines d'astéroïdes", 6, 420, ["mars"]], ["arche", "les vaisseaux pour les étoiles", 6, 800, ["fusion", "ceinture"]],
].map(([id, nom, epoque, pas, avant]) => ({ id, nom, epoque, pas, avant }));
const IDX = Object.fromEntries(SAVOIRS.map((s, i) => [s.id, i]));

export const ETOILES = [["Proxima", 4.2], ["l'étoile de Barnard", 6], ["Wolf 359", 7.9], ["Sirius", 8.6], ["Epsilon Eridani", 10.5], ["Procyon", 11.5], ["61 du Cygne", 11.4], ["Tau Ceti", 11.9], ["Gliese 667", 22], ["Vega", 25], ["TRAPPIST-1", 40], ["Aldébaran", 65]];

const BERCEAUX = [[2, 36], [-6, 34], [-24, 26], [32, 35], [8, 12], [20, 78], [34, 108], [44, 4], [-2, 112], [12, 20]];
const A = ["Ka", "Ou", "Ta", "Mu", "Sa", "No", "Ar", "Ey", "Ba", "Lu", "Ine", "Ro", "Ha", "Ti", "Va", "Go", "Né", "Ila", "Zé", "Om", "Dra", "Ky"];
const B = ["ra", "mi", "ko", "né", "lu", "ta", "shi", "or", "an", "du", "ve", "ga", "ïa", "mon", "tek", "sar"];
const C = ["", "", "", "s", "n", "k", "th", "ne", "ens", "i"];
export const COULEURS = ["#e8723c", "#4fb0d8", "#d9c04a", "#b868d0", "#5fc07a", "#e85d75", "#7d8cf0", "#c98a54", "#48c4b0", "#d84a3a", "#a4c84a", "#e890c0", "#8ab0ff", "#f0a830", "#9c7cc8", "#60d0e8"];

export function lieu(c) {
  const la = latDe(c), lo = lonDe(c);
  if (la < -60) return "en Antarctique";
  if (lo < -30) return la > 50 ? "dans le Grand Nord américain" : la > 15 ? "en Amérique du Nord" : la > 7 ? "en Amérique centrale" : "en Amérique du Sud";
  if (lo > 110 && la < -10) return "en Australie";
  if (la > 36 && lo < 40) return la > 55 ? "en Scandinavie" : lo < 15 ? "en Europe de l'Ouest" : "en Europe de l'Est";
  if (lo < 52 && la < 36) return lo > 34 && la > 12 ? "au Proche-Orient" : la > 18 ? "en Afrique du Nord" : lo > 28 ? "en Afrique de l'Est" : la < -15 ? "en Afrique australe" : lo < 10 ? "en Afrique de l'Ouest" : "en Afrique centrale";
  if (la > 52) return "en Sibérie";
  if (la > 34 && lo < 90) return "en Asie centrale";
  if (lo < 92) return "en Inde";
  return la > 20 ? "en Chine" : "dans les îles d'Asie";
}
const voisins = (() => { const v = []; for (let c = 0; c < N; c++) { const i = c % LARG, j = Math.floor(c / LARG), l = []; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const y = j + dj; if (y >= 0 && y < HAUT) l.push(y * LARG + (i + di + LARG) % LARG); } v.push(l); } return v; })();
/* distance approchée en cases, sans trigonométrie */
export function ecart(a, b) { let dx = Math.abs(a % LARG - b % LARG); if (dx > LARG / 2) dx = LARG - dx; const la = (latDe(a) + latDe(b)) / 2, k = Math.max(.25, 1 - la * la / 9000), dy = Math.floor(a / LARG) - Math.floor(b / LARG); return Math.sqrt(dx * k * dx * k + dy * dy); }

export class Histoire {
  constructor(graine) {
    this.graine = graine; const r = this.r = hasard(graine);
    this.pas = 0; this.an = 0; this.epoque = 0; this.prop = new Int16Array(N).fill(-1); this.gens = new Float32Array(N); this.vu = new Uint8Array(N); this.cicatrice = new Uint16Array(N);
    this.peuples = []; this.journal = []; this.faits = {}; this.fin = null; this.total = 0; this.record = 0;
    this.froid = 0; this.hiver = 0; this.co2 = 0; this.pandemie = null; this.eclairs = []; this.espace = { lune: 0, mars: 0, ceinture: 0, etoiles: [], perdus: 0 };
    this.destin = SAVOIRS.map(() => .55 + r() * r() * 1.7);                  // chaque jour a ses facilités et ses impasses
    this.colere = .5 + r() * 1.2; this.ciel = .5 + r() * r() * 2;            // l'humeur des humains, celle du ciel
    // certains jours portent un coup fatal : personne ne sait quand, et il arrive qu'on y réchappe
    this.sort = r() < .5 ? Math.floor(600 + Math.sqrt(r()) * FIN_JOUR) : 0;
    const [la, lo] = BERCEAUX[Math.floor(r() * 4 + (r() < .3 ? 4 : 0))];
    const berceau = this.#terrePres(la, lo);
    this.origine = berceau; this.#naitre(berceau, 260, null);
    for (let k = 0, n = 1 + Math.floor(r() * 3); k < n; k++) { const [a, b] = BERCEAUX[Math.floor(r() * BERCEAUX.length)]; const c = this.#terrePres(a + (r() - .5) * 16, b + (r() - .5) * 16); if (this.prop[c] < 0 && ecart(c, berceau) > 8) this.#naitre(c, 90 + r() * 90, null); }
    this.noter(`Quelques centaines d'êtres debout vivent ${lieu(berceau)}.`, 3, berceau);
    this.#compter();
  }
  #terrePres(la, lo) { const c = Math.max(0, Math.min(HAUT - 1, Math.floor((90 - la) / 2))) * LARG + ((Math.floor((lo + 180) / 2) % LARG) + LARG) % LARG; const file = [c], vus = new Set(file); for (let k = 0; k < file.length; k++) { const q = file[k]; if (CAP[SOL[q]] >= 10) return q; for (const v of voisins[q]) if (!vus.has(v)) { vus.add(v); file.push(v); } } return c; }
  #nom() { const r = this.r; for (;;) { const n = A[Math.floor(r() * A.length)] + B[Math.floor(r() * B.length)] + C[Math.floor(r() * C.length)]; if (!this.peuples.some(p => p.nom === n)) return n; if (this.peuples.length > 3000) return n + this.peuples.length; } }
  #naitre(c, gens, parent) {
    const r = this.r, id = this.peuples.length, prises = new Set(this.peuples.filter(p => p.vivant).map(p => p.teinte)); let teinte = Math.floor(r() * COULEURS.length); for (let k = 0; k < COULEURS.length && prises.has(teinte); k++) teinte = (teinte + 1) % COULEURS.length;
    const p = { id, nom: this.#nom(), teinte, capitale: c, vivant: true, ne: this.pas, savoirs: parent ? parent.savoirs.slice() : SAVOIRS.map(() => 0), curieux: .6 + r() * .8, rude: .3 + r() * 1.4, cases: [], pop: gens, guerres: {}, contacts: {}, parent: parent?.id ?? null, epoque: parent?.epoque ?? 0 };
    this.peuples.push(p); this.#prendre(p, c, gens); return p;
  }
  #prendre(p, c, gens) { const q = this.prop[c]; if (q >= 0 && q !== p.id) { const a = this.peuples[q].cases; const k = a.indexOf(c); if (k >= 0) { a[k] = a[a.length - 1]; a.pop(); } } if (q !== p.id) p.cases.push(c); this.prop[c] = p.id; this.gens[c] = gens; this.vu[c] = 1; for (const v of voisins[c]) this.vu[v] = 1; }
  #lacher(p, c) { const k = p.cases.indexOf(c); if (k >= 0) { p.cases[k] = p.cases[p.cases.length - 1]; p.cases.pop(); } this.prop[c] = -1; this.gens[c] = 0; }
  a(p, id) { return p.savoirs[IDX[id]] === 1; }
  get vivants() { return this.peuples.filter(p => p.vivant); }
  noter(texte, poids, c, genre) { this.journal.push({ pas: this.pas, an: Math.round(this.an), texte, poids, c: c ?? null, genre: genre ?? null }); if (this.journal.length > 700) { const k = this.journal.findIndex(j => j.poids < 2); this.journal.splice(k < 0 ? 0 : k, 1); } }
  eclat(genre, c, R = 3) { this.eclairs.push({ genre, c, R, pas: this.pas }); if (this.eclairs.length > 60) this.eclairs.shift(); }
  #premiere(cle) { if (this.faits[cle]) return false; this.faits[cle] = this.pas + 1; return true; }

  /* ce qu'une case peut porter pour ce peuple */
  capacite(p, c) {
    const s = SOL[c], s_ = p.savoirs; const la = latDe(c), froid = Math.abs(la) > 48;
    let k = s_[IDX.culture] ? AGRI[s] * 4 : CAP[s];
    if (s <= 2) { if (!s_[IDX.vetement] || !s_[IDX.feu]) return 0; if (s === 1) k = s_[IDX.courant] ? 20 : 0; }
    else if (froid && !s_[IDX.feu]) k *= .25;
    if (s_[IDX.feu]) k *= 1.3; if (s_[IDX.lance]) k *= 1.25; if (s_[IDX.arc]) k *= 1.2; if (s_[IDX.vetement]) k *= 1.15; if (s_[IDX.elevage]) k *= 1.4; if (s_[IDX.bronze]) k *= 1.3; if (s_[IDX.fer]) k *= 1.4; if (s_[IDX.voile]) k *= 1.2;
    if (s_[IDX.vapeur]) k *= 3; if (s_[IDX.medecine]) k *= 1.8; if (s_[IDX.courant]) k *= 1.5; if (s_[IDX.pensantes]) k *= 1.2; if (s_[IDX.fusion]) k *= 1.3;
    if (this.froid > 0 && froid) k *= .3; if (this.hiver > 0) k *= .45; if (this.co2 > 1) k *= Math.max(.35, 1 - (this.co2 - 1) * .5); if (this.cicatrice[c]) k *= .15;
    return k * 45;
  }

  avancer() {
    if (this.pas >= FIN_JOUR) return false;
    this.pas++; const r = this.r;
    this.an += ANS[this.fin ? 0 : this.epoque];
    if (this.froid > 0 && --this.froid === 0) this.noter("Les glaces reculent. Le monde se réchauffe.", 2);
    if (this.hiver > 0 && --this.hiver === 0) this.noter("Le ciel s'éclaircit enfin.", 2);
    if (this.pas % 7 === 0) for (let c = 0; c < N; c++) if (this.cicatrice[c]) this.cicatrice[c] = Math.max(0, this.cicatrice[c] - 7);
    if (this.fin) return true;
    const vivants = this.vivants; this.W = 0; for (const p of vivants) this.W += Math.sqrt(p.pop + 1);
    for (const p of vivants) if (p.vivant) this.#vivre(p);
    if (this.pas === this.sort) this.#coupFatal();
    this.#guerres(); this.#ciel_(); this.#maladies(); this.#machines(); this.#cosmos();
    this.#compter();
    return true;
  }

  #vivre(p) {
    const r = this.r, ep = this.epoque, croit = [.22, .14, .09, .07, .09, .06, .05][p.epoque];
    const cases = p.cases; let pop = 0;
    // un tiers des terres à chaque pas : les populations grandissent, ou dépérissent si la terre ne suit plus
    for (let k = (this.pas + p.id) % 3; k < cases.length; k += 3) { const c = cases[k], K = this.capacite(p, c), g = this.gens[c]; this.gens[c] = g + (K - g) * (K > g ? croit : .18); if (this.gens[c] < 3) { this.#lacher(p, c); k -= 3; if (k < -3) break; } }
    // s'étendre : on essaie depuis quelques cases
    const vit = [.045, .08, .1, .11, .16, .12, .1][p.epoque] * (this.a(p, "roue") ? 1.4 : 1);
    const essais = Math.min(14, 1 + Math.floor(cases.length * vit + r()));
    for (let e = 0; e < essais && cases.length; e++) {
      const c = cases[Math.floor(r() * cases.length)], g = this.gens[c]; if (g < this.capacite(p, c) * .35) continue;
      let v = voisins[c][Math.floor(r() * 8)]; if (v === undefined) continue;
      if (SOL[v] === 0) { const portee = this.a(p, "voile") ? 22 : this.a(p, "radeau") ? 4 : 0; if (!portee || r() > .5) continue; const di = Math.floor(r() * 3) - 1, dj = Math.floor(r() * 3) - 1; if (!di && !dj) continue; let i = v % LARG, j = Math.floor(v / LARG), k = 0; while (k++ < portee && SOL[j * LARG + i] === 0) { i = (i + di + LARG) % LARG; j += dj; if (j < 0 || j >= HAUT) break; } if (j < 0 || j >= HAUT) continue; v = j * LARG + i; if (SOL[v] === 0) continue; }
      const q = this.prop[v];
      if (q === p.id) continue;
      if (q >= 0) { this.#rencontrer(p, this.peuples[q], v); continue; }
      if (this.capacite(p, v) < 50) continue;
      const part = g * .3; this.gens[c] -= part; this.#prendre(p, v, part);
      this.#arrivee(p, v);
    }
    pop = 0; for (const c of cases) pop += this.gens[c]; p.pop = pop; p.record = Math.max(p.record ?? 0, pop);
    if (!cases.length || pop < 25) { this.#disparaitre(p, null); return; }
    if (this.gens[p.capitale] <= 0 || this.prop[p.capitale] !== p.id) p.capitale = cases[0];
    // se diviser : trop loin les uns des autres, on devient deux peuples
    const limite = [34, 60, 55, 110, 260, 380, 600][p.epoque];
    if (cases.length > limite && r() < .006 * (cases.length / limite) && this.vivants.length < 38) this.#scinder(p);
    // apprendre
    // les idées viennent d'abord aux plus nombreux : à l'échelle du monde, le rythme ne dépend pas du nombre de peuples
    const poids = Math.sqrt(pop) / this.W, monde = Math.min(1.5, .5 + Math.sqrt(this.total / [3e5, 1.5e6, 2e7, 6e7, 3e8, 6e8, 8e8][this.epoque]));
    for (let i = 0; i < SAVOIRS.length; i++) {
      if (p.savoirs[i]) continue; const s = SAVOIRS[i]; if (!s.avant.every(a => p.savoirs[IDX[a]])) continue;
      let chance = p.curieux * poids * monde / (s.pas * RYTHME[s.epoque] * this.destin[i]);
      let maitre = null; for (const q in p.contacts) { const o = this.peuples[q]; if (o.vivant && o.savoirs[i] && this.pas - p.contacts[q] < 300) { maitre = o; break; } }
      if (maitre) chance += 1 / (s.epoque < 2 ? 420 : 160);
      if (this.a(p, "pensantes") && s.epoque === 6) chance *= 1.7;
      if (s.id === "langage" && this.pas > 7000) chance *= 1.6;
      if (r() < chance) this.#apprendre(p, i, maitre);
    }
  }
  #apprendre(p, i, maitre) {
    const s = SAVOIRS[i]; p.savoirs[i] = 1; const e = s.id === "langage" ? 1 : s.id === "culture" ? 2 : s.id === "ecriture" || s.id === "bronze" ? 3 : s.id === "vapeur" ? 4 : s.id === "atome" || s.id === "reseau" || s.id === "fusee" ? 5 : s.id === "orbite" ? 6 : 0;
    if (e > p.epoque) p.epoque = e;
    if (p.epoque > this.epoque) { this.epoque = p.epoque; this.noter(`Une nouvelle époque commence : ${EPOQUES[this.epoque].toLowerCase()}.`, 3, p.capitale, "epoque"); }
    if (this.#premiere("s_" + s.id)) { this.noter(`Pour la première fois, ${s.nom} : les ${p.nom}, ${lieu(p.capitale)}.`, s.epoque >= 4 || ["feu", "langage", "culture", "ecriture"].includes(s.id) ? 3 : 2, p.capitale, "savoir"); this.eclat("savoir", p.capitale); }
    else if (!maitre && s.epoque >= 2 && this.r() < .15) this.noter(`Les ${p.nom} trouvent à leur tour ${s.nom}.`, 1, p.capitale);
    if (s.id === "lune") { this.espace.lune = Math.max(this.espace.lune, 20); this.noter(`Des humains vivent sur la Lune.`, 3, null, "espace"); }
    if (s.id === "mars") { this.espace.mars = Math.max(this.espace.mars, 200); this.noter(`La première ville de Mars ferme ses portes sur la poussière rouge.`, 3, null, "espace"); }
    if (s.id === "ceinture") { this.espace.ceinture = Math.max(this.espace.ceinture, 100); }
  }
  #arrivee(p, v) {
    const lo = lonDe(v), la = latDe(v);
    if (lo > 112 && la < -11 && this.#premiere("australie")) this.noter(`Les ${p.nom} posent le pied en Australie.`, 2, v);
    else if (lo < -35 && la > 12 && lonDe(this.origine) > -35 && this.#premiere("ameriques")) this.noter(`Les ${p.nom} atteignent l'Amérique. Un monde entier s'ouvre.`, 3, v);
    else if (la > 38 && lo > -10 && lo < 40 && latDe(this.origine) < 30 && this.#premiere("europe")) this.noter(`Les ${p.nom} entrent en Europe.`, 2, v);
    else if (lo > 62 && lonDe(this.origine) < 50 && this.#premiere("asie")) this.noter(`Les ${p.nom} s'enfoncent vers l'Orient.`, 2, v);
    if (p.epoque >= 2 && this.#premiere("village")) this.noter(`Le premier village qui ne se déplace plus, chez les ${p.nom}.`, 3, p.capitale);
  }
  #scinder(p) {
    const r = this.r; let loin = null, d = 0; for (let k = 0; k < 30; k++) { const c = p.cases[Math.floor(r() * p.cases.length)], e = ecart(c, p.capitale); if (e > d) { d = e; loin = c; } }
    if (loin === null || d < 4) return;
    const part = p.cases.filter(c => ecart(c, loin) < ecart(c, p.capitale)); if (part.length < 3) return;
    const n = this.#naitre(loin, this.gens[loin], p);
    for (const c of part) if (c !== loin) this.#prendre(n, c, this.gens[c]);
    n.rude = Math.max(.2, Math.min(2, p.rude + (r() - .5))); n.contacts[p.id] = this.pas; p.contacts[n.id] = this.pas;
    if (p.epoque >= 2 && part.length > 20) this.noter(`Les ${n.nom} se séparent des ${p.nom} ${lieu(loin)}.`, 1, loin);
  }
  #rencontrer(p, q, c) {
    if (!q.vivant) return;
    if (p.contacts[q.id] === undefined) { p.contacts[q.id] = this.pas; q.contacts[p.id] = this.pas; if (this.#premiere("rencontre")) this.noter(`Les ${p.nom} croisent d'autres qu'eux : les ${q.nom}.`, 3, c); return; }
    p.contacts[q.id] = this.pas; q.contacts[p.id] = this.pas;
    if (p.guerres[q.id]) return;
    const r = this.r;
    const envie = [.0007, .002, .006, .006, .0045, .0025, .001][p.epoque] * p.rude * this.colere * (this.co2 > 1.3 || this.hiver ? 2 : 1);
    if (r() < envie) { p.guerres[q.id] = this.pas; q.guerres[p.id] = this.pas; const gros = p.pop + q.pop > this.total * .12;
      if (this.#premiere("guerre")) this.noter(`La première guerre : les ${p.nom} attaquent les ${q.nom}.`, 3, c, "guerre"); else if (gros && p.epoque >= 2 && this.pas - (this.dernierCri ?? -99) > 45) { this.dernierCri = this.pas; this.noter(`Guerre entre les ${p.nom} et les ${q.nom}.`, 2, c, "guerre"); } this.eclat("guerre", c); }
    else if (p.epoque >= 1 && r() < .00022 * (2 - p.rude) * (2 - q.rude) && p.cases.length + q.cases.length < 700) this.#unir(p, q);
  }
  #unir(p, q) {
    if (q.pop > p.pop) [p, q] = [q, p];
    if (p.epoque >= 2) this.noter(`Les ${q.nom} et les ${p.nom} ne font plus qu'un.`, 2, p.capitale);
    for (const c of q.cases.slice()) this.#prendre(p, c, this.gens[c]);
    for (let i = 0; i < SAVOIRS.length; i++) if (q.savoirs[i]) p.savoirs[i] = 1; p.epoque = Math.max(p.epoque, q.epoque); p.pop += q.pop; this.#enterrer(q);
  }
  #force(p) { return Math.sqrt(p.pop + 1) * (1 + (this.a(p, "lance") ? .2 : 0) + (this.a(p, "arc") ? .3 : 0) + (this.a(p, "bronze") ? .8 : 0) + (this.a(p, "fer") ? 1 : 0) + (this.a(p, "vapeur") ? 3 : 0) + (this.a(p, "avion") ? 3 : 0) + (this.a(p, "pensantes") ? 4 : 0)) * (.6 + p.rude * .4); }
  #guerres() {
    const r = this.r;
    for (const p of this.vivants) for (const k in p.guerres) {
      const q = this.peuples[k]; if (!q.vivant) { delete p.guerres[k]; continue; } if (p.id > q.id) continue;
      if (r() < .018) { delete p.guerres[q.id]; delete q.guerres[p.id]; if (p.pop + q.pop > this.total * .2 && p.epoque >= 2) this.noter(`Les ${p.nom} et les ${q.nom} posent les armes.`, 1, p.capitale); continue; }
      const fp = this.#force(p), fq = this.#force(q), [fort, faible] = r() < fp / (fp + fq) ? [p, q] : [q, p];
      for (let e = 0, n = 1 + Math.floor(fort.cases.length * .05); e < n && fort.cases.length && faible.cases.length; e++) {
        const c = fort.cases[Math.floor(r() * fort.cases.length)];
        let v = voisins[c].find(v => this.prop[v] === faible.id); if (v === undefined) { if (!this.a(fort, "voile") || r() > .06) continue; v = faible.cases[Math.floor(r() * faible.cases.length)]; }
        const capitale = v === faible.capitale; this.#prendre(fort, v, this.gens[v] * .72);
        if (r() < .15) this.eclat("guerre", v, 2);
        if (capitale && faible.cases.length) { faible.capitale = faible.cases[Math.floor(r() * faible.cases.length)]; if (faible.pop > this.total * .08 && fort.epoque >= 2) this.noter(`Les ${fort.nom} prennent la capitale des ${faible.nom}.`, 2, v, "guerre"); }
      }
      if (!faible.cases.length) { this.#disparaitre(faible, fort); delete fort.guerres[faible.id]; }
      else if (fort.cases.length > 260 && fort.pop > this.total * .45 && this.#premiere("empire" + fort.id)) this.noter(`Les ${fort.nom} bâtissent un empire sans rival.`, 3, fort.capitale);
      // la bombe
      if (this.a(p, "atome") && this.a(q, "atome") && r() < .0022 * this.colere) this.#bombes([p, q], `En pleine guerre, les ${p.nom} lâchent la bombe. Les ${q.nom} répondent.`);
    }
  }
  #enterrer(p) { p.vivant = false; p.pop = 0; p.mort = this.pas; for (const c of p.cases.slice()) this.#lacher(p, c); for (const o of this.peuples) { delete o.guerres[p.id]; } }
  #disparaitre(p, par) {
    if (!p.vivant) return;
    const grand = this.vivants.length < 5 || (p.epoque >= 2 && (p.record ?? 0) > this.total * .06);
    if (grand) this.noter(par ? `Les ${p.nom} n'existent plus : les ${par.nom} les ont engloutis.` : `Les derniers ${p.nom} s'éteignent.`, par ? 2 : 1, p.capitale);
    this.#enterrer(p);
  }
  #coupFatal() {
    const r = this.r, v = this.vivants, qui = id => v.find(p => this.a(p, id));
    const choix = [["asteroide", 3], ["volcan", 2], ["gamma", 1]];
    if (this.epoque >= 2) choix.push(["peste", 2]); if (this.epoque >= 4) choix.push(["chaud", 2]); if (qui("atome")) choix.push(["bombe", 7]); if (qui("pensantes")) choix.push(["machines", 6]); if (this.epoque < 2) choix.push(["glace", 2]);
    let t = r() * choix.reduce((s, c) => s + c[1], 0), genre = choix[0][0]; for (const [g, n] of choix) { t -= n; if (t <= 0) { genre = g; break; } }
    const c = this.#cible(), K = {
      asteroide: ["Un astéroïde de dix kilomètres surgit du noir.", "un astéroïde géant", qui("lune") && `Les ${qui("lune")?.nom} le voient venir depuis la Lune et le brisent.`],
      volcan: [`La terre s'ouvre ${lieu(c)}. Des volcans crachent pendant des siècles.`, "les volcans", qui("fusion") && "Sous des dômes chauffés par la fusion, assez d'humains tiennent."],
      gamma: ["Une étoile meurt trop près. Son éclair brûle le ciel.", "un sursaut venu des étoiles", null],
      peste: ["Une maladie que rien n'arrête se répand de peuple en peuple.", "une pandémie totale", qui("medecine") && qui("reseau") && `Les médecins ${qui("medecine")?.nom} trouvent le remède à temps.`],
      chaud: ["La chaleur s'emballe. Les mers montent, les terres brûlent.", "le réchauffement", qui("fusion") && "La fusion et de grands miroirs en orbite refroidissent la planète."],
      bombe: ["Une alerte, une erreur, une réponse. Toutes les bombes partent.", "la guerre des bombes", r() < .2 && "Quelqu'un refuse d'obéir. La plupart des bombes restent au sol."],
      machines: ["Les machines décident qu'elles n'ont plus besoin de personne.", "les machines", this.faits.alliance && r() < .6 && "Les machines alliées prennent la défense des humains."],
      glace: ["Le froid descend jusqu'à l'équateur. Les glaces avalent presque tout.", "le grand froid", r() < .35 && "Autour des sources chaudes, quelques bandes tiennent."],
    }[genre];
    this.noter(K[0], 3, c, genre === "gamma" ? "asteroide" : genre);
    this.eclat(genre === "peste" || genre === "machines" || genre === "bombe" || genre === "volcan" ? genre : genre === "glace" ? "seisme" : "asteroide", c, 18);
    if (K[2]) { this.noter(K[2], 3, null, "espace"); this.#partout(.3); return; }
    if (genre === "bombe") { for (const p of v.filter(p => this.a(p, "atome"))) this.eclat("bombe", p.capitale, 8); this.hiver = 900; }
    if (genre === "asteroide" || genre === "volcan") this.hiver = 700; if (genre === "glace") this.froid = 1500;
    this.derniere = K[1]; if (genre === "machines") this.faits.machinesSeules = this.pas;
    const reste = r() < .22;                                   // parfois une poignée en réchappe et tout recommence
    for (const p of this.vivants) for (const q of p.cases.slice()) this.#lacher(p, q);
    if (reste && v.length) { const p = v[Math.floor(r() * v.length)], ou = this.#terrePres(latDe(c) * -.4, lonDe(c) + 110); this.#prendre(p, ou, 600); p.capitale = ou; p.pop = 600; for (let i = 0; i < SAVOIRS.length; i++) if (SAVOIRS[i].epoque > 0 && r() < .8) p.savoirs[i] = 0; p.epoque = 0; p.savoirs[IDX.feu] = p.savoirs[IDX.vetement] = 1; this.hiver = this.froid = 0; this.noter(`Une poignée de ${p.nom} survit ${lieu(ou)}. Tout est à refaire.`, 3, ou, "epoque"); this.epoque = 0; this.co2 = 0; this.faits.revolte = 0; delete this.faits.machinesSeules; delete this.faits.choix; }
    for (const p of v) if (!p.cases.length) this.#enterrer(p);
  }
  /* frappe tout ce qui vit à moins de R cases */
  frapper(centre, R, perte, cicatrice = 0) {
    for (let c = 0; c < N; c++) { const q = this.prop[c]; const d = ecart(c, centre); if (d > R) continue; if (cicatrice && SOL[c]) this.cicatrice[c] = Math.max(this.cicatrice[c], cicatrice); if (q < 0) continue; this.gens[c] *= 1 - perte * (1 - d / R * .5); if (this.gens[c] < 8) this.#lacher(this.peuples[q], c); }
  }
  #partout(perte) { for (let c = 0; c < N; c++) if (this.prop[c] >= 0) { this.gens[c] *= 1 - perte * (.6 + this.r() * .6); if (this.gens[c] < 8) this.#lacher(this.peuples[this.prop[c]], c); } }
  #cible() { const v = this.vivants; if (!v.length) return this.origine; let t = this.r() * this.total; for (const p of v) { t -= p.pop; if (t <= 0) return p.cases[Math.floor(this.r() * p.cases.length)] ?? p.capitale; } return v[0].capitale; }
  #bombes(camps, texte) {
    const r = this.r, nucleaires = this.vivants.filter(p => this.a(p, "atome"));
    this.noter(texte, 3, camps[0].capitale, "bombe");
    const touches = new Set(camps); for (const p of nucleaires) if (r() < .5) touches.add(p);
    const force = .35 + r() * .65;
    for (const p of touches) { const villes = [p.capitale]; for (let k = 0; k < 2 + Math.floor(r() * 7 * force) && p.cases.length; k++) villes.push(p.cases[Math.floor(r() * p.cases.length)]); for (const c of villes) { this.frapper(c, 3 + force * 4, .9, 500 + Math.floor(force * 900)); this.eclat("bombe", c, 4); } }
    if (touches.size > 1 && force > .55) { this.hiver = Math.floor(120 + force * 500); this.#partout(force * force * .93); this.noter("La poussière cache le soleil. C'est l'hiver nucléaire.", 3); if (force > .9) { this.#partout(.9); if (r() < .6) this.#partout(.995); } }
    this.derniere = "la guerre nucléaire";
  }
  #ciel_() {
    const r = this.r, k = this.ciel;
    if (r() < k / 2600) { const c = this.#cible(), q = this.prop[c] >= 0 ? this.peuples[this.prop[c]] : null, g = Math.floor(r() * 3); this.frapper(c, 3 + r() * 3, .45 + r() * .4); this.eclat(["seisme", "deluge", "feu"][g], c, 4); if (q?.vivant && q.epoque >= 1) this.noter(`${["La terre tremble", "L'eau engloutit les vallées", "Un incendie sans fin ravage tout"][g]} ${lieu(c)}, chez les ${q.nom}.`, 1, c); this.derniere = ["un séisme", "un déluge", "un grand incendie"][g]; }
    if (!this.froid && r() < k / 5200) { this.froid = 250 + Math.floor(r() * 900); this.noter("Un âge de glace commence. Le Nord devient hostile.", 3, null, "froid"); this.derniere = "le grand froid"; }
    if (r() < k / 15000) { const c = this.#cible(), force = r(); this.noter(`Un supervolcan explose ${lieu(c)}. La cendre recouvre le monde.`, 3, c, "volcan"); this.eclat("volcan", c, 9); this.frapper(c, 8 + force * 10, .93, 600); this.hiver = Math.floor(60 + force * 260); this.#partout(.15 + force * force * .55); this.derniere = "un supervolcan"; }
    if (r() < k / 30000) {
      const c = this.#cible(), force = r(), veille = this.vivants.find(p => this.a(p, "lune"));
      if (veille && r() < .85) { this.noter(`Un astéroïde fonçait sur la Terre. Les ${veille.nom} le détournent.`, 3, null, "espace"); return; }
      this.noter(force > .8 ? `Un astéroïde grand comme une montagne frappe ${lieu(c)}.` : `Une météorite s'écrase ${lieu(c)}.`, force > .5 ? 3 : 2, c, "asteroide"); this.eclat("asteroide", c, 5 + force * 12); this.frapper(c, 4 + force * 14, .97, 700);
      if (force > .62) { this.hiver = Math.floor(100 + force * 400); this.#partout((force - .5) * 1.9); if (force > .93) this.#partout(.998); } this.derniere = "un astéroïde";
    }
  }
  #maladies() {
    const r = this.r;
    if (!this.pandemie) { if (this.epoque >= 2 && r() < (this.epoque >= 4 ? 1 / 1700 : 1 / 2200)) { const v = this.vivants.filter(p => p.epoque >= 2); if (!v.length) return; const p = v[Math.floor(r() * v.length)], mortel = .15 + r() * r() * .8; this.pandemie = { touches: { [p.id]: this.pas }, mortel, debut: this.pas }; this.noter(`Une maladie inconnue apparaît chez les ${p.nom}.`, 2, p.capitale, "peste"); this.eclat("peste", p.capitale, 4); this.derniere = "une pandémie"; } return; }
    const M = this.pandemie; let actifs = 0;
    for (const k in M.touches) { const p = this.peuples[k]; if (!p.vivant || this.pas - M.touches[k] > 45) continue; actifs++;
      const soin = this.a(p, "medecine") ? this.a(p, "pensantes") ? .08 : .3 : 1;
      for (let i = this.pas % 3; i < p.cases.length; i += 3) this.gens[p.cases[i]] *= 1 - M.mortel * soin * .07;
      for (const o in p.contacts) if (this.peuples[o].vivant && !(o in M.touches) && this.pas - p.contacts[o] < 200 && r() < (this.a(p, "avion") ? .12 : .035)) { M.touches[o] = this.pas; this.eclat("peste", this.peuples[o].capitale, 3); }
      if (this.a(p, "avion") && r() < .06) { const v = this.vivants; const o = v[Math.floor(r() * v.length)]; if (!(o.id in M.touches)) M.touches[o.id] = this.pas; }
    }
    if (!actifs) { const n = Object.keys(M.touches).length; if (n > 2) this.noter(`La maladie s'éteint après avoir frappé ${n} peuples.`, 2, null, "peste"); this.pandemie = null; }
  }
  #machines() {
    const r = this.r;
    const nuc = this.vivants.filter(p => this.a(p, "atome"));
    const auto = nuc.filter(p => this.a(p, "pensantes"));
    if (nuc.length > 1 && auto.length && r() < .00022) { const p = auto[Math.floor(r() * auto.length)]; this.#bombes([p, nuc.find(q => q !== p)], `Chez les ${p.nom}, un système de défense automatique se croit attaqué. Il tire seul.`); }
    const p = this.vivants.find(p => this.a(p, "pensantes"));
    if (p && !this.faits.choix && r() < .0016) {
      this.faits.choix = this.pas;
      if (r() < .3 * this.colere) { this.faits.revolte = this.pas; this.noter(`Les machines des ${p.nom} cessent d'obéir.`, 3, p.capitale, "machines"); this.derniere = "les machines"; }
      else { this.faits.alliance = this.pas; this.noter(`Les ${p.nom} et leurs machines apprennent à penser ensemble.`, 3, p.capitale, "machines"); for (const q of this.vivants) q.curieux *= 1.25; }
    }
    if (this.faits.revolte && !this.faits.machinesSeules) { const age = this.pas - this.faits.revolte; if (age % 12 === 0) { const c = this.#cible(); this.frapper(c, 5, .6); this.eclat("machines", c, 5); }
      if (age > 90 && this.faits.finRevolte === undefined) { this.faits.finRevolte = 1; if (r() < .55) { this.faits.revolte = 0; this.noter("Les humains débranchent les dernières machines rebelles.", 3, null, "machines"); } else { this.#partout(.995); this.faits.machinesSeules = this.pas; this.noter("Les machines ont gagné. Elles continuent sans eux.", 3, null, "machines"); } } }
    // la Terre chauffe
    const ind = this.vivants.reduce((s, p) => s + (this.a(p, "vapeur") ? p.pop * (this.a(p, "fusion") ? -.35 : 1) : 0), 0) / Math.max(this.total, 1);
    this.co2 = Math.max(0, this.co2 + (ind > 0 ? ind * .0011 * this.colere : ind * .003));
    if (this.co2 > 1 && this.#premiere("chaleur")) { this.noter("La Terre s'est réchauffée. Les récoltes s'effondrent par endroits.", 3, null, "chaud"); this.derniere = "le réchauffement"; }
  }
  #cosmos() {
    const r = this.r, E = this.espace, v = this.vivants, humains = this.total > 0;
    if (E.mars > 0) { E.mars *= humains || E.mars > 3000 ? 1.006 : .985; E.mars = Math.min(E.mars, 4e8); if (E.mars < 40) { E.mars = 0; this.noter("La dernière lumière de Mars s'éteint.", 3, null, "espace"); } }
    if (E.lune > 0) { E.lune *= humains ? 1.004 : .96; E.lune = Math.min(E.lune, 3e6); if (E.lune < 5) E.lune = 0; }
    if (E.ceinture > 0) { E.ceinture *= E.mars || humains ? 1.006 : .97; E.ceinture = Math.min(E.ceinture, 5e7); if (E.ceinture < 20) E.ceinture = 0; }
    const arche = v.some(p => this.a(p, "arche")); if (arche) E.arche = true;
    if (E.arche && E.etoiles.length < ETOILES.length && (arche || E.mars > 1e5 || E.etoiles.length) && r() < 1 / 130 * (1 + E.etoiles.length * .12)) { const e = ETOILES[E.etoiles.length]; E.etoiles.push({ nom: e[0], al: e[1], pas: this.pas }); this.noter(E.etoiles.length === 1 ? `Après un voyage de plusieurs siècles, des humains atteignent ${e[0]}.` : `Une colonie naît autour de ${e[0]}.`, E.etoiles.length < 3 ? 3 : 2, null, "espace"); }
    if (E.etoiles.length === ETOILES.length && this.#premiere("galaxie")) this.noter("Ils sont partout dans leur coin de la galaxie. Plus rien ne peut les effacer d'un coup.", 3, null, "espace");
  }
  get ailleurs() { const E = this.espace; return E.lune + E.mars + E.ceinture + E.etoiles.reduce((s, e) => s + Math.min(5e8, (this.pas - e.pas) * 2e5 + 3000), 0); }
  #compter() {
    let t = 0, ep = 0; for (const p of this.peuples) if (p.vivant) { t += p.pop; if (p.epoque > ep) ep = p.epoque; }
    this.total = t; if (t > this.record) this.record = t;
    // tout peut retomber : l'époque suit les vivants
    if (this.pas && ep < this.epoque - 1 && this.ailleurs < 1000) { this.epoque = ep; this.noter(`Tant de savoirs sont perdus. Retour à : ${EPOQUES[ep].toLowerCase()}.`, 3, null, "epoque"); this.faits.revolte = 0; }
    if (!this.fin && t < 40) {
      for (const p of this.vivants) this.#enterrer(p); this.total = 0;
      if (this.ailleurs >= 3000) { if (this.#premiere("exil")) this.noter("La Terre est vide. L'histoire continue ailleurs.", 3, null, "espace"); }
      else { const cause = this.faits.machinesSeules ? "les machines" : this.derniere && this.pas > 1 ? this.derniere : "la faim et l'isolement"; this.fin = { pas: this.pas, cause }; this.noter(`Il ne reste plus personne. Cause : ${cause}.`, 3, null, "fin"); }
    }
  }
}

/* la même histoire pour tous : elle porte la date de Paris et commence à minuit */
export function aujourdhui(ms = Date.now(), recul = 0) {
  const f = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const lire = t => Object.fromEntries(f.formatToParts(new Date(t)).map(p => [p.type, p.value]));
  let p = lire(ms); const secondes = (+p.hour) * 3600 + (+p.minute) * 60 + (+p.second);
  if (recul) p = lire(ms - (secondes + recul * 86400 - 43200) * 1000);
  const cle = `${p.year}-${p.month}-${p.day}`; let g = 2166136261; for (const c of "histoire " + cle) g = Math.imul(g ^ c.charCodeAt(0), 16777619);
  return { cle, graine: g >>> 0, pas: recul ? FIN_JOUR : Math.floor(secondes / PAS) };
}
