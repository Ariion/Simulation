/* Les sons, fabriqués à la volée (aucun fichier) : vent, pluie, rivière, feu, tonnerre, oiseaux, loups la nuit, l'ours dans sa grotte.
   Tout part du ciel, de la position de la caméra et de ce que la simulation fait vivre autour. Il faut un geste de l'utilisateur pour démarrer. */
const hypot = Math.hypot;
export class Sons {
  constructor() { this.ctx = null; this.muet = false; try { this.muet = localStorage.getItem("monde.muet") === "1"; } catch { /* sans importance */ } this.t = { oiseau: 3, tonnerre: 8, loup: 20, ours: 6 }; }
  demarrer() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const C = this.ctx = new A();
    this.maitre = C.createGain(); this.maitre.gain.value = this.muet ? 0 : .8; this.maitre.connect(C.destination);
    const n = C.sampleRate * 3, blanc = C.createBuffer(1, n, C.sampleRate), brun = C.createBuffer(1, n, C.sampleRate), b = blanc.getChannelData(0), u = brun.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++) { b[i] = Math.random() * 2 - 1; l = (l + .02 * b[i]) / 1.02; u[i] = l * 3.5; }
    this.blanc = blanc; this.brun = brun;
    const boucle = (buf, type, f, q) => { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; const F = C.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(this.maitre); s.start(); return { F, g }; };
    this.vent = boucle(brun, "lowpass", 400, .7); this.pluie = boucle(blanc, "highpass", 1900, .3); this.feu = boucle(blanc, "bandpass", 1500, .9); this.riv = boucle(blanc, "bandpass", 650, .6);
  }
  regler(muet) { this.muet = muet; try { localStorage.setItem("monde.muet", muet ? "1" : "0"); } catch { /* sans importance */ } if (this.ctx) this.maitre.gain.setTargetAtTime(muet ? 0 : .8, this.ctx.currentTime, .1); }
  #env(g, t0, a, d, pic) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(pic, t0 + a); g.gain.exponentialRampToValueAtTime(.0005, t0 + a + d); }
  tonnerre(v) { const C = this.ctx, t = C.currentTime + .05 + Math.random() * .3, s = C.createBufferSource(); s.buffer = this.brun; s.loop = true; const F = C.createBiquadFilter(); F.type = "lowpass"; F.frequency.value = 160 + Math.random() * 120; const g = C.createGain(); s.connect(F); F.connect(g); g.connect(this.maitre); this.#env(g, t, .08, 2.6 + Math.random() * 2, v * 1.3); s.start(t); s.stop(t + 6); }
  oiseau(v) { const C = this.ctx; let t = C.currentTime + .02; const f0 = 2300 + Math.random() * 2400, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) { const o = C.createOscillator(), g = C.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f0 * (1 + Math.random() * .2), t); o.frequency.exponentialRampToValueAtTime(f0 * (1.2 + Math.random() * .5), t + .07); o.connect(g); g.connect(this.maitre); this.#env(g, t, .01, .09, v * .09); o.start(t); o.stop(t + .15); t += .11 + Math.random() * .08; } }
  loup(v) { const C = this.ctx, t = C.currentTime + .05, o = C.createOscillator(), g = C.createGain(), F = C.createBiquadFilter(), L = C.createOscillator(), lg = C.createGain(); o.type = "sawtooth"; F.type = "lowpass"; F.frequency.value = 1100;
    const f = 280 + Math.random() * 90; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.7, t + .9); o.frequency.linearRampToValueAtTime(f * 1.45, t + 2.4); o.frequency.linearRampToValueAtTime(f * .8, t + 3.4); L.frequency.value = 5.2; lg.gain.value = 9; L.connect(lg); lg.connect(o.frequency);
    o.connect(F); F.connect(g); g.connect(this.maitre); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .11, t + .7); g.gain.linearRampToValueAtTime(v * .08, t + 2.6); g.gain.linearRampToValueAtTime(0, t + 3.5); o.start(t); L.start(t); o.stop(t + 3.6); L.stop(t + 3.6); }
  ours(v) { const C = this.ctx, t = C.currentTime + .05, o = C.createOscillator(), g = C.createGain(), F = C.createBiquadFilter(), T = C.createOscillator(), tg = C.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(75, t); o.frequency.linearRampToValueAtTime(52, t + 1.6); F.type = "lowpass"; F.frequency.value = 320;
    T.frequency.value = 17; tg.gain.value = .5; T.connect(tg); tg.connect(g.gain); o.connect(F); F.connect(g); g.connect(this.maitre); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .22, t + .25); g.gain.linearRampToValueAtTime(0, t + 1.8); o.start(t); T.start(t); o.stop(t + 1.9); T.stop(t + 1.9); }
  /* appelé à chaque image : le paysage sonore suit la caméra, le ciel et ce qui vit autour */
  voir(dt, { cam, monde, mt, heure }) {
    const C = this.ctx; if (!C || C.state !== "running" || this.muet) return; const now = C.currentTime, P = monde.peuple, carte = monde.carte, set = (n, v, k = .35) => n.g.gain.setTargetAtTime(v, now, k);
    const vent = mt.vent ?? 0, h = carte.hauteur(cam.position.x, cam.position.z), haut = Math.min(1, Math.max(0, (cam.position.y - h) / 60));
    set(this.vent, .03 + .32 * vent * (1 - haut * .5)); this.vent.F.frequency.setTargetAtTime(250 + 900 * vent, now, .4);
    set(this.pluie, ((mt.pluie ?? 0) * .1 + (mt.orage ?? 0) * .05) * (1 - haut * .6), .5);
    let df = 1e9; for (const c of P.camps) if (c.feu && c.gens.length && !c.voyage) df = Math.min(df, hypot(c.x - cam.position.x, c.z - cam.position.z));
    this.feu.g.gain.setTargetAtTime(df < 36 ? .1 * (1 - df / 36) * (.3 + Math.random() * 1.5) : 0, now, .03);
    const e = carte.eauProche?.(cam.position.x, cam.position.z, 45); set(this.riv, e ? .07 * (1 - e.d / 45) * (1 - haut * .7) : 0, .6);
    const a = this.t; a.oiseau -= dt; a.tonnerre -= dt; a.loup -= dt; a.ours -= dt;
    const jour = heure > 5.5 && heure < 20.5, calme = (mt.pluie ?? 0) < .25 && vent < .6 && (mt.temp ?? .5) > .3;
    if (a.oiseau < 0) { a.oiseau = 1.5 + Math.random() * 6; if (jour && calme) this.oiseau(.6 + Math.random() * .4); }
    if (a.tonnerre < 0) { a.tonnerre = 5 + Math.random() * 12; if ((mt.orage ?? 0) > .35) this.tonnerre(.4 + mt.orage * .6); }
    if (a.loup < 0) { a.loup = 18 + Math.random() * 40; const nuit = heure > 21 || heure < 5; if (nuit && P.dur) { let d = 1e9; for (const b of P.dur.bases) if (b.e === "loup") d = Math.min(d, hypot(b.x - cam.position.x, b.z - cam.position.z)); if (d < 600) this.loup(1 - d / 600); } }
    if (a.ours < 0) { a.ours = 7 + Math.random() * 10; if (P.dur) for (const b of P.dur.bases) if (b.e === "ours" && P.dur.actif(b)) { const d = hypot(b.x - cam.position.x, b.z - cam.position.z); if (d < 35) { this.ours(1 - d / 35); break; } } }
  }
}
