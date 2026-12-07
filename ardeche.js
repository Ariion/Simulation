/* L'Ardèche, il y a environ 320 000 ans : un plateau calcaire (le Bas-Vivarais) tranché par une rivière, des gorges aux parois de roche,
   des dolines où l'eau stagne, des avens et des grottes. Les chênes verts, la garrigue, des étés secs et des orages violents à l'automne.
   Comme la Normandie, tout se calcule à partir d'une graine, sans image. */
import { hasard, fbm } from "./bruit.js";
import { CarteBase, DEMI, lisse } from "./carte.js";

export class CarteArdeche extends CarteBase {
  constructor(graine) {
    super(graine); const r = hasard(graine * 977 + 3);
    this.p = [r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3];
    this.hmax = 44;                                                                              // on peut camper sur le plateau
    this.dolines = []; for (let i = 0; i < 26; i++) { const x = (r() - .5) * 1800, z = (r() - .5) * 1800, R = 24 + r() * 52; if (Math.abs(x - this.riviere(z)) > R + 90) this.dolines.push({ x, z, R, prof: 2.5 + r() * 5, eau: this.dolines.length % 4 === 1 }); }
    this.avens = []; for (let i = 0; i < 9; i++) { const x = (r() - .5) * 1700, z = (r() - .5) * 1700; if (Math.abs(x - this.riviere(z)) > 140) this.avens.push({ x, z, R: 3 + r() * 3.5 }); }
    this.camp = this.#departs(r)[0]; this.camps2 = this.#departs(r);
  }
  /* la rivière : entre dans la région par le nord, ressort par le sud, avec ses grands méandres */
  riviere(z) { const p = this.p; return Math.sin(z * .0034 + p[0]) * 190 + Math.sin(z * .0105 + p[1]) * 70 + Math.sin(z * .026 + p[2]) * 22 - 60; }
  /* 0 : gorge étroite, parois hautes ; 1 : vallée ouverte, berges douces, plages de galets */
  vallee(z) { return lisse(-.25, .45, fbm(z * .0019, 4, 0, this.g + 3)); }
  gue(s) { return Math.max(0, 1 - Math.abs(((s / 230) % 1 + 1) % 1 - .5) * 230 / 8); }
  plateau(x, z) { return 17 + fbm(x * .0032, 3, z * .0032, this.g) * 6 + fbm(x * .011, 5, z * .011, this.g) * 2.2 + fbm(x * .06, 1, z * .06, this.g) * .35; }
  hauteur(x, z) {
    const g = this.g, v = this.vallee(z), dr = x - this.riviere(z), d = Math.abs(dr) - 7.5 - fbm(z * .03, 2, 0, g) * 2.5;
    let P = this.plateau(x, z);
    for (const q of this.dolines) { const e = Math.hypot(x - q.x, z - q.z) / q.R; if (e < 1) { P -= q.prof * (1 - e * e) ** 2; if (q.eau) P = e < .34 ? -.6 + (P + .6) * lisse(.2, .34, e) : P; } }
    for (const q of this.avens) { const e = Math.hypot(x - q.x, z - q.z) / q.R; if (e < 1) P = Math.min(P, .7 + 8 * lisse(.55, 1, e)); }
    const bord = 1.7 + 1.3 * v, terrasse = 10 + 30 * v, largeur = 16 + 80 * v;
    let h;
    if (d > 0) { const s = lisse(terrasse, terrasse + largeur, d), marche = Math.sin(s * 18) * .02 * (1 - s) * (P - bord); h = bord + (P - bord) * s + marche + fbm(x * .05, 7, z * .05, g) * .5 * (1 - s); }
    else { const fond = -1.5 + this.gue(z) * 1.22; h = fond + (bord - fond) * lisse(-1.8, 2.6, d); if (d > -1.8 && d < 2.6) h += 0; }
    h += lisse(760, 1024, Math.max(Math.abs(x), Math.abs(z))) * 26;
    return h;
  }
  bois(x, z) {                                                                                // la garrigue est claire, le fond des vallons plus boisé
    const dr = Math.abs(x - this.riviere(z)), b = lisse(-.1, .32, fbm(x * .0085, 5, z * .0085, this.g + 11));
    return Math.min(1, b * (dr < 130 ? 1.25 : .62));
  }
  richesse(x, z) {
    const h = this.hauteur(x, z); if (h < .25 || Math.abs(x) > 990 || Math.abs(z) > 990) return 0;
    const b = this.bois(x, z), lisiere = 1 - Math.abs(b - .4) * 1.7, bord = 1 - lisse(1.6, 6, h), pente = this.pente(x, z);
    return Math.max(0, Math.min(1, .16 + lisiere * .55 + bord * .35 + fbm(x * .021, 12, z * .021, this.g) * .45 - lisse(.5, 1, pente) * .5));
  }
  /* la teinte du sol : calcaire clair sur les pentes, terre rouge au fond des dolines, garrigue ocre et sèche */
  teinte(out, x, z, h, pente, C) {
    const sec = fbm(x * .03, 6, z * .03, this.g + 4);
    out.lerp(C.sec, .25 + .3 * lisse(-.2, .5, sec) * (1 - Math.min(1, this.bois(x, z) * 1.4)));
    for (const q of this.dolines) { const e = Math.hypot(x - q.x, z - q.z) / q.R; if (e < .9) out.lerp(C.rouge, (1 - e) * .85); }
    out.lerp(C.calcaire, lisse(.32, .75, pente) * .92);
    if (h < 2.2 && h > -.2) out.lerp(C.galet, lisse(2.2, .4, h) * (.55 + this.vallee(z) * .4));
  }
  /* l'essence des arbres : chênes verts sur le plateau, pins sur les crêtes, peupliers et saules au bord de l'eau */
  arbre(x, z, h, u) { const v = fbm(x * .018, 21, z * .018, this.g); return h < 4 ? (u < .3 ? "bouleau" : "chene") : v > .12 || h > 26 ? "pin" : u < .04 ? "noisetier" : "chene"; }

  #departs(r) {
    const liste = []; let essais = 0;
    while (liste.length < 2 && essais++ < 4000) {
      const z = (r() - .5) * 700 - (liste.length ? 0 : 0), x = this.riviere(z) + (r() < .5 ? -1 : 1) * (14 + r() * 40), h = this.hauteur(x, z);
      if (h < 1.1 || h > 5 || this.pente(x, z) > .1) continue; const e = this.eauProche(x, z, 60); if (!e || e.d < 14) continue;
      if (liste.some(o => Math.hypot(o.x - x, o.z - z) < 360)) continue; liste.push({ x, z });
    }
    while (liste.length < 2) liste.push({ x: this.riviere(300 * (liste.length + 1)) + 20, z: 300 * (liste.length + 1) });
    return liste;
  }

  /* ---------- les grottes : des galeries creusées dans la paroi ----------
     Chaque grotte : entrée au pied d'un front de roche, galerie qui s'enfonce de 12 à 22 m, salle au bout.
     Le plafond doit rester au moins 0,5 m sous le terrain, sinon on raccourcit la galerie. */
  grottes() {
    if (this._gr) return this._gr;
    const r = hasard(this.g * 53 + 11), bons = [];
    for (let i = 0; i < 252; i++) for (let j = 0; j < 252; j++) {
      const x = -980 + i * 7.8 + (r() - .5) * 5, z = -980 + j * 7.8 + (r() - .5) * 5, h = this.hauteur(x, z); if (h < 1.5 || h > 30) continue;
      const gx = (this.hauteur(x + 3, z) - this.hauteur(x - 3, z)) / 6, gz = (this.hauteur(x, z + 3) - this.hauteur(x, z - 3)) / 6, gl = Math.hypot(gx, gz); if (gl < .4 || gl > 1.7) continue;
      const ux = gx / gl, uz = gz / gl, ex = x - ux * 3, ez = z - uz * 3, he = this.hauteur(ex, ez);
      const sx = ex - ux * 5, sz = ez - uz * 5; if (this.pente(sx, sz) > .3 || Math.abs(this.hauteur(sx, sz) - he) > 1.4 || he < 1) continue;    // un replat devant
      const eau = this.eauProche(sx, sz, 200); if (!eau || eau.d < 12) continue;
      // la galerie : droite, un peu sinueuse, qui descend doucement
      const pts = []; let ok = 0; const phase = r() * 6.3;
      for (let k = 0; k <= 7; k++) { const s = k * 3.2, lat = Math.sin(k * .9 + phase) * .6 * Math.min(1, k / 2), px = ex + ux * s - uz * lat, pz = ez + uz * s + ux * lat, y = he + .05 - Math.min(s, 16) * .05, haut = k >= 5 ? 4.4 : 3, w = k >= 5 ? 3.2 + (k - 5) * .55 : 1.5 + (k % 2) * .15;
        const t = this.hauteur(px, pz), tl = Math.min(this.hauteur(px - uz * w, pz + ux * w), this.hauteur(px + uz * w, pz - ux * w)); if (k >= 2 && Math.min(t, tl) - (y + haut) < .6) break; pts.push({ x: px, z: pz, y, w, haut }); ok = k; }
      if (ok < 5) continue;
      const fin = pts[pts.length - 1], note = ok * 2 + gl - eau.d * .02 + r() * 2;
      bons.push({ x: fin.x, z: fin.z, cap: { x: -ux, z: -uz }, cx: sx, cz: sz, ex, ez, h: he, galerie: pts, chambre: { x: fin.x, z: fin.z, y: fin.y, R: fin.w }, note });
    }
    bons.sort((a, b) => b.note - a.note); const g = [];
    for (const b of bons) if (g.length < 18 && g.every(o => Math.hypot(o.ex - b.ex, o.ez - b.ez) > 80)) g.push(b);
    return this._gr = g;
  }
  /* l'entrée de la grotte i, où l'on s'arrête avant d'entrer */
  porte(i) { const g = this.grottes()[i]; return { x: g.ex - g.cap.x * 1.2, z: g.ez - g.cap.z * 1.2 }; }
  /* la place d'un dormeur : autour de la salle, au fond */
  couchage(i, k) { const g = this.grottes()[i], c = g.chambre, a = Math.atan2(-g.cap.z, -g.cap.x) + (k - 3.5) * .55; return { x: c.x + Math.cos(a) * c.R * .62, z: c.z + Math.sin(a) * c.R * .62 }; }
  /* le sol de la galerie : si l'on y est, la hauteur du sol, sinon celle du terrain */
  sol(x, z) {
    for (const g of this.grottes()) { const e = g.galerie; if (Math.hypot(x - g.ex, z - g.ez) > 40) continue;
      for (let k = 0; k < e.length - 1; k++) { const a = e[k], b = e[k + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), px = a.x + dx * t, pz = a.z + dz * t, w = a.w + (b.w - a.w) * t;
        if (Math.hypot(x - px, z - pz) < w * .92) return a.y + (b.y - a.y) * t; }
      const f = e[e.length - 1]; if (Math.hypot(x - f.x, z - f.z) < f.w * .92) return f.y; }
    return this.hauteur(x, z);
  }
}
