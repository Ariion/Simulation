/* La région : tout se calcule à partir d'une graine. Aucune image, aucune dépendance au rendu :
   la simulation s'en sert même pour les endroits que personne ne regarde. */
import { hasard, fbm } from "./bruit.js";
export const DEMI = 1024, EAU = 0;
export const lisse = (a, b, t) => { t = Math.min(Math.max((t - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export class Carte {
  constructor(graine) {
    this.g = graine; const r = hasard(graine * 977 + 3);
    this.p = [r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3];
    this.lacs = []; for (let i = 0; i < 9; i++) { const x = (r() - .5) * 1700, z = -600 + r() * 1500, R = 14 + r() * 34; if (Math.abs(x - this.fleuve(z)) > R + 60) this.lacs.push({ x, z, R }); }
    this.camp = this.#premierCamp(r);
  }
  fleuve(z) { const p = this.p; return Math.sin(z * .0048 + p[0]) * 130 + Math.sin(z * .0137 + p[1]) * 42 - 40; }
  affluent(x) { const p = this.p; return 190 + Math.sin(x * .0071 + p[2]) * 85 + Math.sin(x * .021 + p[3]) * 24; }
  cote(x) { return -830 + fbm(x * .0055, 4, 0, this.g) * 150; }
  gue(s) { return Math.max(0, 1 - Math.abs(((s / 260) % 1 + 1) % 1 - .5) * 260 / 9); }   // un gué tous les 260 m
  hauteur(x, z) {
    const g = this.g;
    const a = Math.abs(x - this.fleuve(z)) - 7.5 - fbm(z * .03, 2, 0, g) * 2.5;
    const b = x > this.fleuve(this.affluent(x)) ? Math.abs(z - this.affluent(x)) - 3.4 : 1e9;
    let d = Math.min(a, b), L = null;
    for (const q of this.lacs) { const e = Math.hypot(x - q.x, z - q.z) - q.R * (1 + fbm(x * .04, 7, z * .04, g) * .4); if (e < d) { d = e; L = q; } }
    let h = .45 + lisse(2, 45, d) * (1.3 + fbm(x * .018, 0, z * .018, g) * 1.9) + lisse(40, 330, d) * Math.max(fbm(x * .0042, 9, z * .0042, g) + .22, 0) * 34 + fbm(x * .09, 1, z * .09, g) * .22;
    h += lisse(760, 1024, Math.max(Math.abs(x), z)) * 38;
    if (d < 2.6) { const gue = L ? 0 : d === a ? this.gue(z) : this.gue(x); const fond = -1.5 + gue * 1.22; h = fond + (h - fond) * lisse(-1.8, 2.6, d); }
    const c = z - this.cote(x);
    if (c < 90) { h = .25 + (h - .25) * lisse(8, 90, c); if (c < 8) h = Math.min(h, -4 + 4.3 * lisse(-70, 8, c)); }
    return h;
  }
  pente(x, z) { return Math.hypot(this.hauteur(x + 2, z) - this.hauteur(x - 2, z), this.hauteur(x, z + 2) - this.hauteur(x, z - 2)) / 4; }
  bois(x, z) { return lisse(-.08, .3, fbm(x * .0085, 5, z * .0085, this.g + 11)); }               // densité de forêt
  richesse(x, z) {                                                                               // ce qu'on peut cueillir autour d'un point
    const h = this.hauteur(x, z); if (h < .25 || Math.abs(x) > 990 || Math.abs(z) > 990) return 0;
    const b = this.bois(x, z), lisiere = 1 - Math.abs(b - .45) * 1.6, bord = 1 - lisse(1.5, 5, h);
    return Math.max(0, Math.min(1, .2 + lisiere * .6 + bord * .3 + fbm(x * .021, 12, z * .021, this.g) * .45 - lisse(14, 30, h) * .5));
  }
  eauProche(x, z, R = 300) {                                                                    // la berge la plus proche
    for (let d = 4; d < R; d += d < 40 ? 4 : 9) for (let k = 0; k < 20; k++) { const a = k * .314 + d, u = x + Math.cos(a) * d, v = z + Math.sin(a) * d;
      if (this.hauteur(u, v) < -.05 && v > this.cote(u) + 40) { let t = 1; while (t > 0 && this.hauteur(x + (u - x) * t, z + (v - z) * t) < .12) t -= .02; return { x: x + (u - x) * t, z: z + (v - z) * t, d: d * t }; } }
    return null;
  }
  #premierCamp(r) {
    let mieux = null, note = -1e9;
    for (let i = 0; i < 260; i++) { const x = (r() - .5) * 420, z = (r() - .5) * 420 + 40, h = this.hauteur(x, z); if (h < .9 || h > 7 || this.pente(x, z) > .12) continue;
      const e = this.eauProche(x, z, 70); if (!e || e.d < 16) continue; const n = this.richesse(x, z) + this.richesse(x + 40, z) + this.richesse(x - 40, z) - this.bois(x, z) * 2.4 - e.d * .02;
      if (n > note) { note = n; mieux = { x, z }; } }
    return mieux ?? { x: 60, z: 40 };
  }
  /* chemin à travers la région, en évitant l'eau profonde (on passe aux gués) */
  droit(a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4); for (let k = 1; k < n; k++) if (this.hauteur(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n) < -.45) return false; return true; }
  chemin(a, b) {
    if (Math.hypot(b.x - a.x, b.z - a.z) < 220 && this.droit(a, b)) return [{ x: b.x, z: b.z }];
    const P = 8, N = DEMI * 2 / P, id = (i, j) => j * N + i, cel = q => [Math.max(0, Math.min(N - 1, Math.floor((q.x + DEMI) / P))), Math.max(0, Math.min(N - 1, Math.floor((q.z + DEMI) / P)))];
    this.grille ??= new Float32Array(N * N).fill(-99);
    const cout = (i, j) => { const k = id(i, j); if (this.grille[k] === -99) { const x = i * P - DEMI + 4, z = j * P - DEMI + 4, h = this.hauteur(x, z); this.grille[k] = h < -.55 ? 0 : h < .05 ? 4 : 1 + this.pente(x, z) * 3 + this.bois(x, z) * .5; } return this.grille[k]; };
    const [si, sj] = cel(a), [fi, fj] = cel(b), depart = id(si, sj), but = id(fi, fj), cle = depart * N * N + but;
    const memo = this.routes ??= new Map(); let pts = memo.get(cle);          // les mêmes trajets reviennent sans cesse
    if (pts === undefined) {
      const G = this.G ??= new Float64Array(N * N), pere = this.pere ??= new Int32Array(N * N), vu = this.vu ??= new Uint32Array(N * N), tour = this.tour = (this.tour ?? 0) + 1, tas = [];
      const pousse = e => { tas.push(e); let i = tas.length - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= e[0]) break; tas[i] = tas[p]; i = p; } tas[i] = e; };
      const tire = () => { const haut = tas[0], e = tas.pop(); if (tas.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= tas.length) break; if (c + 1 < tas.length && tas[c + 1][0] < tas[c][0]) c++; if (tas[c][0] >= e[0]) break; tas[i] = tas[c]; i = c; } tas[i] = e; } return haut; };
      vu[depart] = tour; G[depart] = 0; pere[depart] = -1; pousse([0, si, sj]); let n = 0, ok = false;
      while (tas.length && n++ < 30000) { const [, i, j] = tire(); if (i === fi && j === fj) { ok = true; break; }
        const ici = G[id(i, j)];
        for (let d = 0; d < 8; d++) { const di = DI[d], dj = DJ[d], u = i + di, v = j + dj; if (u < 0 || v < 0 || u >= N || v >= N) continue; const c = cout(u, v) || (u === fi && v === fj ? 4 : 0); if (!c) continue;
          const g = ici + c * (di && dj ? 1.414 : 1), k = id(u, v); if (vu[k] !== tour || g < G[k]) { vu[k] = tour; G[k] = g; pere[k] = id(i, j); pousse([g + Math.sqrt((u - fi) ** 2 + (v - fj) ** 2) * 1.3, u, v]); } } }
      pts = ok ? [] : null;
      if (ok) for (let k = but === depart ? -1 : pere[but]; k !== -1 && k !== depart; k = pere[k]) pts.unshift({ x: (k % N) * P - DEMI + 4, z: Math.floor(k / N) * P - DEMI + 4 });
      if (memo.size > 4000) memo.clear(); memo.set(cle, pts);
    }
    return pts && [...pts, { x: b.x, z: b.z }];
  }
}
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
