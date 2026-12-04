/* La faune : trois modèles de base, des individus tous différents, des troupeaux qui vivent leur vie.
   Brouter, marcher, aller boire, s'inquiéter, fuir. Des réflexes simples, pas encore un cerveau. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { hasard } from "./moteur.js";

export const ESPECES = {
  cheval:   { pluriel: "Les chevaux",   n: 7, jeunes: 2, marche: 1.0,  fuite: 5.6, peur: 10, feu: 15, gue: .55, corps: .9,  ecart: 7 },
  cerf:     { pluriel: "Les cerfs",     n: 5, jeunes: 1, marche: .9,   fuite: 5.0, peur: 13, feu: 17, gue: .5,  corps: .7,  ecart: 8 },
  elephant: { pluriel: "Les éléphants", n: 3, jeunes: 1, marche: .78,  fuite: 2.1, peur: 6,  feu: 13, gue: 1.4, corps: 1.9, ecart: 9 },
};
const ROBUSTE = { rocher_rond: .9, rocher_dalle: 1.2, rocher_bloc: .9, chene: .7, pin: .5, bouleau: .4, noisetier: .9, arbre_mort: .5, tronc_couche: 1.3, abri: 6, buisson: .5 };
const TEXTES = { Attente: "guettent", Marche: "se déplacent", Broute: "broutent", Boire: "boivent", Fuite: "fuient" };

export class Faune {
  constructor(modeles, V, S, mobile) {
    this.V = V; this.S = S; this.objet = new THREE.Group(); this.troupeaux = []; const r = this.r = hasard(V.graine * 101 + 9);
    this.obstacles = V.liste.filter(o => ROBUSTE[o.nom]).map(o => ({ x: o.x, z: o.z, R: ROBUSTE[o.nom] * o.ech }));
    for (const [nom, E] of Object.entries(ESPECES)) {
      const T = { nom, E, betes: [], centre: this.#pre(), cap: r() * 6.3, duree: 20 + r() * 30 }; this.troupeaux.push(T);
      const n = mobile ? Math.ceil(E.n * .6) : E.n;
      for (let i = 0; i < n; i++) {
        const jeune = i >= n - Math.min(E.jeunes, n - 1), male = i === 0 || (nom === "cerf" && i === 2);
        const o = clone(modeles[nom].scene), ech = jeune ? .55 + r() * .12 : (male ? 1 : .88) + r() * .1, teinte = .78 + r() * .42, chaud = (r() - .5) * .18;
        o.scale.set(ech * (.94 + r() * .12), ech * (jeune ? 1.04 : .96 + r() * .08), ech * (jeune ? .9 : 1));
        const mats = new Map();
        o.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
          const ivoire = /Defense|Bois/.test(m.name);
          if (nom === "cerf" && /^Bois/.test(m.name) && (!male || jeune)) m.visible = false;
          if (nom === "elephant" && /^Defense/.test(m.name) && jeune) m.visible = false;
          if (!ivoire) { if (!mats.has(m.material)) { const c = m.material.clone(); c.color.setRGB(teinte * (1 + chaud), teinte, teinte * (1 - chaud)); mats.set(m.material, c); } m.material = mats.get(m.material); } });
        const mix = new THREE.AnimationMixer(o), act = {}; modeles[nom].animations.forEach(a => act[a.name] = mix.clipAction(a));
        const b = { o, mix, act, ech, courant: null, etat: "Broute", t: r() * 7, cible: null, vers: r() * 6.3, peur: 0 };
        const p = this.#autour(T.centre, E.ecart); o.position.set(p.x, S.hauteur(p.x, p.z), p.z); o.rotation.y = b.vers;
        this.#jouer(b, "Broute"); mix.update(r() * 6); T.betes.push(b); this.objet.add(o);
      }
    }
  }
  #sec(x, z, gue = .05) { const L = this.V.TAILLE / 2 - 6; return Math.abs(x) < L && Math.abs(z) < L && this.S.eau(x, z) <= gue; }
  #pre() {                    // un pré : au sec, plutôt plat, à bonne distance du camp
    const { V, S, r } = this; let p = { x: 0, z: 0 };
    for (let i = 0; i < 200; i++) { const a = r() * 6.3, d = 18 + r() * 24; p = { x: V.camp.x + Math.cos(a) * d, z: V.camp.z + Math.sin(a) * d };
      if (this.#sec(p.x, p.z) && V.pente(p.x, p.z) < .3 && S.hauteur(p.x, p.z) < 6) return p; }
    return p;
  }
  #autour(c, R) { for (let i = 0; i < 30; i++) { const a = this.r() * 6.3, d = Math.sqrt(this.r()) * R, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (this.#sec(x, z)) return { x, z }; } return { x: c.x, z: c.z }; }
  #relie(a, b, gue) { for (let k = 1; k <= 12; k++) if (!this.#sec(a.x + (b.x - a.x) * k / 12, a.z + (b.z - a.z) * k / 12, gue)) return false; return true; }   // peut-on y aller à pied ?
  #rive(c) {                  // le bord d'eau le plus proche
    for (let d = 3; d < 45; d += 1.5) for (let k = 0; k < 16; k++) { const a = k * .393 + d, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (this.S.eau(x, z) > .08 && this.#sec(x - Math.cos(a) * 1.3, z - Math.sin(a) * 1.3)) return { x: x - Math.cos(a) * 1.3, z: z - Math.sin(a) * 1.3, eau: { x, z } }; }
    return null;
  }
  #jouer(b, n) { const clip = n === "Boire" ? "Broute" : n; if (b.courant === clip) return; const a = b.act[clip]; a.reset().play(); if (b.courant) a.crossFadeFrom(b.act[b.courant], .35, false); b.courant = clip; }
  #choisir(T, b) {
    const x = this.r();
    if (x < .45) { b.etat = "Broute"; b.t = 5 + this.r() * 12; }
    else if (x < .6) { b.etat = "Attente"; b.t = 3 + this.r() * 6; }
    else if (x < .68) { const e = this.#rive(b.o.position); if (e) { b.etat = "Marche"; b.cible = e; b.t = 60; } else b.t = 1; }
    else { b.etat = "Marche"; b.cible = this.#autour(T.centre, T.E.ecart); b.t = 25; }
  }
  /* menaces : [{x, z, feu}] */
  avancer(dt, menaces) {
    for (const T of this.troupeaux) {
      const E = T.E; T.duree -= dt;
      if (T.duree < 0) { T.duree = 45 + this.r() * 60; const p = { x: T.centre.x + (this.r() - .5) * 22, z: T.centre.z + (this.r() - .5) * 22 }; if (this.#sec(p.x, p.z) && this.#relie(T.centre, p, E.gue) && Math.hypot(p.x - this.V.camp.x, p.z - this.V.camp.z) > 16) T.centre = p; }
      let alarme = null;
      for (const b of T.betes) { const p = b.o.position; for (const m of menaces) { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < (m.feu ? E.feu : E.peur)) alarme = m; } }
      if (alarme) {                      // si l'un s'inquiète, tout le troupeau suit
        const dx = T.centre.x - alarme.x, dz = T.centre.z - alarme.z, a = Math.atan2(dz, dx);
        if (!T.alerte || Math.hypot(dx, dz) < E.feu + 3) for (let k = 0; k < 12; k++) { const aa = a + (k % 2 ? 1 : -1) * k * .22, x = alarme.x + Math.cos(aa) * (E.feu + 11), z = alarme.z + Math.sin(aa) * (E.feu + 11); if (this.#sec(x, z) && this.#relie(T.centre, { x, z }, E.gue)) { T.centre = { x, z }; break; } }
        if (!T.alerte) for (const b of T.betes) { b.etat = "Attente"; b.t = .15 + this.r() * .7; b.peur = 1; }
        T.alerte = 6;
      } else if (T.alerte) T.alerte = Math.max(0, T.alerte - dt);
      for (const b of T.betes) {
        const p = b.o.position; b.t -= dt;
        if (b.t <= 0) {
          if (b.peur) { b.peur = 0; b.etat = "Fuite"; b.cible = this.#autour(T.centre, E.ecart); b.t = 14; }
          else if (b.etat === "Marche" && b.cible?.eau) { b.t = .1; b.cible = null; b.etat = "Attente"; }
          else this.#choisir(T, b);
        }
        let vit = 0;
        if (b.etat === "Marche" || b.etat === "Fuite") {
          const dx = b.cible.x - p.x, dz = b.cible.z - p.z, d = Math.hypot(dx, dz);
          if (d < 1) {
            if (b.etat === "Marche" && b.cible.eau) { b.etat = "Boire"; b.vers = Math.atan2(b.cible.eau.x - p.x, b.cible.eau.z - p.z); b.t = 8 + this.r() * 6; }
            else { b.etat = b.etat === "Fuite" ? "Attente" : "Broute"; b.t = 3 + this.r() * 8; }
          } else {
            let vx = dx / d, vz = dz / d;
            for (const q of this.obstacles) { const ox = p.x - q.x, oz = p.z - q.z, od = Math.hypot(ox, oz), R = q.R + E.corps; if (od < R && od > .01) { const k = (R - od) / R * 2.2; vx += ox / od * k - oz / od * k * .5; vz += oz / od * k + ox / od * k * .5; } }
            b.vers = Math.atan2(vx, vz); vit = (b.etat === "Fuite" ? E.fuite : E.marche) * b.ech;
          }
        }
        const ecart = Math.atan2(Math.sin(b.vers - b.o.rotation.y), Math.cos(b.vers - b.o.rotation.y));
        b.o.rotation.y += ecart * Math.min(dt * (b.etat === "Fuite" ? 5 : 2), 1);
        if (vit) {                          // devant l'eau ou le bord : on cherche à contourner, sinon on renonce
          const a = b.o.rotation.y, libre = x => this.#sec(p.x + Math.sin(x) * 1.2, p.z + Math.cos(x) * 1.2, E.gue);
          const cote = b.cote ??= this.r() < .5 ? 1 : -1, tour = [0, .6, -.6, 1.2, -1.2, 2, -2, 3.14].find(k => libre(a + k * cote));
          if (tour === 0) { p.x += Math.sin(a) * vit * dt; p.z += Math.cos(a) * vit * dt; }
          else if (tour !== undefined) { b.vers = a + tour * cote; b.o.rotation.y += tour * cote * Math.min(dt * 6, 1); p.x += Math.sin(a + tour * cote) * vit * dt * .5; p.z += Math.cos(a + tour * cote) * vit * dt * .5; b.t = Math.min(b.t, 9); }
          else { b.cible = this.#autour(T.centre, E.ecart); b.t = Math.min(b.t, 3); }
        }
        for (const c of T.betes) { if (c === b) continue; const ox = p.x - c.o.position.x, oz = p.z - c.o.position.z, od = Math.hypot(ox, oz), R = E.corps * (b.ech + c.ech); if (od < R && od > .01) { const nx = p.x + ox / od * (R - od) * dt, nz = p.z + oz / od * (R - od) * dt; if (this.#sec(nx, nz, E.gue)) { p.x = nx; p.z = nz; } } }
        // le corps épouse la pente
        const a = b.o.rotation.y, L = E.corps * .8 * b.ech, av = this.S.hauteur(p.x + Math.sin(a) * L, p.z + Math.cos(a) * L), ar = this.S.hauteur(p.x - Math.sin(a) * L, p.z - Math.cos(a) * L);
        p.y = (av + ar) / 2; b.o.rotation.order = "YXZ"; b.o.rotation.x += (Math.atan2(ar - av, 2 * L) - b.o.rotation.x) * Math.min(dt * 5, 1);
        this.#jouer(b, b.etat); b.mix.update(dt);
      }
      T.texte = `${E.pluriel} ${TEXTES[T.betes[0].etat]}`;
    }
  }
  chef(nom) { return this.troupeaux.find(t => t.nom === nom).betes[0].o.position; }
}
