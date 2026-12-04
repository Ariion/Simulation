/* L'écran de l'Histoire du jour : la Terre en haut, la carte qui grandit en bas, la chronique.
   On regarde le présent, ou on revient en arrière dans la journée. Jamais en avant. */
import * as THREE from "three";
import { direction } from "./terre.js";
import { Histoire, aujourdhui, latDe, lonDe, EPOQUES, SAVOIRS, ETOILES, COULEURS, SOL, N, PAS, FIN_JOUR } from "./histoire_moteur.js";
import { LARG, HAUT } from "./terre_grille.js";

const IMAGE = 60;                                   // un instantané gardé toutes les 5 minutes
const TEINTES = ["#0d2038", "#dfe7ee", "#7d786a", "#b79a68", "#8a8250", "#37573a", "#254a2d", "#66793f", "#76695a"];
const heure = pas => { const s = Math.min(pas * PAS, 86399); return `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}`; };
const grand = n => n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(".", ",")} milliards` : n >= 1e6 ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace(".", ",")} millions` : Math.round(n < 1e4 ? n : Math.round(n / 1000) * 1000).toLocaleString("fr-FR");
const annee = a => `An ${(Math.round(a / (a > 1e4 ? 100 : 1)) * (a > 1e4 ? 100 : 1)).toLocaleString("fr-FR")}`;
const el = (tag, classe, texte) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };

const STYLE = `
#hist{position:fixed;inset:0;z-index:3;pointer-events:none}
#hist .bloc,#hist button{pointer-events:auto}
#h-tete{position:absolute;left:10px;top:10px;max-width:330px}#h-tete small{display:block;letter-spacing:.14em;text-transform:uppercase;color:#e8b06a;font-size:10px}#h-tete strong{display:block;font-size:27px;font-weight:400;font-variant-numeric:tabular-nums}#h-tete span{display:block;font-size:13px;opacity:.85}
#h-peuples{position:absolute;left:10px;top:122px;width:250px;max-height:calc(100% - 392px);overflow:auto}#h-peuples h3,#h-chro h3{margin:0 0 6px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#e8b06a;font-weight:400}
#h-peuples div{display:flex;gap:8px;align-items:baseline;padding:3px 0;font-size:13px;cursor:pointer}#h-peuples i{width:9px;height:9px;border-radius:50%;flex:none}#h-peuples span{margin-left:auto;opacity:.65;font-size:11px;white-space:nowrap}
#h-chro{position:absolute;right:10px;top:10px;width:300px;max-height:calc(100% - 20px);overflow:auto}
#h-chro div{font-size:13px;padding:5px 0;border-top:1px solid #f1e8d814;cursor:pointer}#h-chro div.fort{color:#ffd9a0}#h-chro b{font-weight:400;opacity:.55;font-size:11px;display:block}
#h-bas{position:absolute;left:10px;bottom:10px;right:320px;display:flex;gap:10px;align-items:flex-end}
#h-cartebloc{padding:7px;flex:none}#h-cartebloc canvas{display:block;width:384px;height:200px;border-radius:8px}#h-onglets{display:flex;gap:4px;margin-bottom:5px;align-items:center;font-size:12px}#h-onglets em{margin-right:auto;font-style:normal;color:#e8b06a}#h-onglets button{padding:2px 9px;font-size:11px}
#h-temps{flex:1;min-width:0}#h-ligne{position:relative;height:22px;border-radius:7px;background:#ffffff12;cursor:pointer;touch-action:none;overflow:hidden}#h-ligne u{position:absolute;top:0;bottom:0;left:0;background:#c98a4840}#h-ligne i{position:absolute;top:5px;bottom:5px;width:2px;background:#ffd9a0aa}#h-ligne i.dur{background:#ff6a4a;top:2px;bottom:2px}#h-ligne s{position:absolute;top:0;bottom:0;width:3px;margin-left:-1px;background:#fff}
#h-boutons{display:flex;gap:5px;margin-top:8px;flex-wrap:wrap;align-items:center}#h-boutons button{font-size:13px;padding:6px 12px}#h-quand{font-size:11px;opacity:.65;margin-left:auto}
#h-annonce{position:absolute;left:50%;top:12px;transform:translateX(-50%);max-width:min(440px,calc(100% - 700px));text-align:center;font-size:15px;padding:10px 18px;transition:opacity .6s}
#h-fin{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);width:min(380px,86%);text-align:center;padding:20px}#h-fin h2{margin:0 0 6px;font-weight:400;font-size:22px;color:#ff9a7a}#h-fin p{margin:5px 0;font-size:13px}
#h-calcul{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center}
#h-cartebloc,#h-temps{position:static}
#h-tete,#h-peuples,#h-chro,#h-temps{padding:10px 12px;box-sizing:border-box}
@media(max-width:1100px){#h-peuples{display:none}#h-annonce{display:none}}
@media(max-width:760px){
 #h-tete{right:10px;max-width:none}#h-tete strong{font-size:21px}
 #h-chro{top:122px;left:10px;right:10px;width:auto;max-height:74px;padding:6px 10px}#h-chro h3{display:none}#h-chro div{font-size:12px;padding:3px 0}#h-chro b{display:inline;margin-right:6px}
 #h-bas{right:10px;flex-direction:column;align-items:stretch;gap:6px}#h-cartebloc canvas{width:100%;height:auto;aspect-ratio:384/200}
 #h-temps{padding:8px}#h-boutons button{font-size:12px;padding:5px 10px}#h-quand{display:none}
}`;

export class Ecran {
  constructor(rendu, quitter) {
    this.rendu = rendu; this.quitter = quitter; this.ouvert = false; this.recul = 0; this.t = 0; this.cadre = null; this.onglet = null; this.fenetre = null;
    document.head.append(el("style", null, STYLE));
    const d = this.dom = el("div"); d.id = "hist"; d.hidden = true;
    d.innerHTML = `<div id="h-tete" class="bloc"><small></small><strong></strong><span></span><span></span></div>
<div id="h-peuples" class="bloc"></div><div id="h-chro" class="bloc"></div><div id="h-annonce" class="bloc" hidden></div><div id="h-fin" class="bloc" hidden></div><div id="h-calcul" class="bloc" hidden></div>
<div id="h-bas"><div id="h-cartebloc" class="bloc"><div id="h-onglets"><em></em><button data-o="terre">Terre</button><button data-o="soleil">Planètes</button><button data-o="etoiles">Étoiles</button></div><canvas width="768" height="400" aria-label="Carte du monde connu"></canvas></div>
<div id="h-temps" class="bloc"><div id="h-ligne" aria-label="La journée"><u></u><s></s></div><div id="h-boutons"><button data-a="revoir">Revoir la journée</button><button data-a="direct">● En direct</button><button data-a="hier">Hier</button><button data-a="menu">Menu</button><span id="h-quand"></span></div></div></div>`;
    document.body.append(d);
    this.q = s => d.querySelector(s);
    this.toile = this.q("canvas"); this.cx = this.toile.getContext("2d");
    d.querySelectorAll("#h-onglets button").forEach(b => b.onclick = () => { this.onglet = b.dataset.o; this.peindreCarte(); });
    d.querySelectorAll("#h-boutons button").forEach(b => b.onclick = () => this[b.dataset.a]());
    const L = this.q("#h-ligne"), viser = e => { const r = L.getBoundingClientRect(); this.allerA(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * FIN_JOUR); };
    L.addEventListener("pointerdown", e => { L.setPointerCapture(e.pointerId); this.tire = true; viser(e); }); L.addEventListener("pointermove", e => this.tire && viser(e)); L.addEventListener("pointerup", () => this.tire = false);
    this.#scene();
  }

  /* ---------- la Terre ---------- */
  #scene() {
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x04060c); this.cam = new THREE.PerspectiveCamera(36, 1, .1, 300);
    const fond = document.createElement("canvas"); fond.width = 1440; fond.height = 720; this.peau = fond; this.base = null;
    const feux = document.createElement("canvas"); feux.width = 720; feux.height = 360; this.lueurs = feux;
    this.tPeau = new THREE.CanvasTexture(fond); this.tPeau.colorSpace = THREE.SRGBColorSpace; this.tPeau.anisotropy = 8; this.tFeux = new THREE.CanvasTexture(feux); this.tFeux.colorSpace = THREE.SRGBColorSpace;
    this.globe = new THREE.Group(); s.add(this.globe);
    this.terre = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.MeshStandardMaterial({ map: this.tPeau, emissiveMap: this.tFeux, emissive: 0xffffff, roughness: .95, metalness: 0 })); this.globe.add(this.terre);
    const air = new THREE.Mesh(new THREE.SphereGeometry(1.07, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(.28, .55, 1) } },
      vertexShader: "varying vec3 n,p; void main(){ n=normalize(normalMatrix*normal); vec4 v=modelViewMatrix*vec4(position,1.); p=v.xyz; gl_Position=projectionMatrix*v; }",
      fragmentShader: "uniform vec3 c; varying vec3 n,p; void main(){ float k=clamp(dot(-n,normalize(-p))/.36,0.,1.); gl_FragColor=vec4(c*k*k*1.2,1.); }" })); s.add(air); this.air = air;
    const soleil = new THREE.DirectionalLight(0xfff0da, 2.5); soleil.position.set(-3, 1.4, 2.2); s.add(soleil, new THREE.AmbientLight(0x8c9cc0, .75));
    // les constructions : huttes, maisons, tours, selon l'époque de chacun
    const M = (g, c, n) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: .8 }), n); m.count = 0; m.frustumCulled = false; this.globe.add(m); return m; };
    this.huttes = M(new THREE.ConeGeometry(.0048, .0085, 5).translate(0, .004, 0), 0xc99a5c, 1400);
    this.maisons = M(new THREE.BoxGeometry(.006, .007, .006).translate(0, .0035, 0), 0xe8ddc8, 1600);
    this.tours = M(new THREE.BoxGeometry(.0036, .022, .0036).translate(0, .011, 0), 0xbfd4ee, 1600);
    const d = document.createElement("canvas"); d.width = d.height = 64; const x = d.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(.3, "#ffffffaa"); g.addColorStop(1, "#fff0"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.rond = new THREE.CanvasTexture(d);
    this.eclats = Array.from({ length: 70 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.rond, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; this.globe.add(m); return m; });
    this.lune = new THREE.Mesh(new THREE.SphereGeometry(.16, 32, 24), new THREE.MeshStandardMaterial({ color: 0x9b9890, roughness: 1 })); s.add(this.lune);
    this.baseLune = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.rond, color: 0x9fe0ff, transparent: true, depthWrite: false })); this.baseLune.scale.setScalar(.09); s.add(this.baseLune);
    this.satellites = Array.from({ length: 24 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.012, .004, .004), new THREE.MeshBasicMaterial({ color: 0xdde8ff })); m.userData = { r: 1.12 + (i % 5) * .035, i: i * 1.7, v: .25 + (i % 7) * .04, o: i * .9 }; s.add(m); return m; });
    this.fusees = Array.from({ length: 4 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.rond, color: 0xffb060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(.05); s.add(m); return m; });
    const n = 1800, pts = new Float32Array(n * 3); let a = 12345; const al = () => (a = (a * 48271) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const v = new THREE.Vector3(al() - .5, al() - .5, al() - .5).normalize().multiplyScalar(90 + al() * 50); pts.set([v.x, v.y, v.z], i * 3); }
    const eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.BufferAttribute(pts, 3)); s.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xcdd8f0, size: .35, transparent: true, opacity: .8 })));
    new THREE.ImageLoader().load("terre.jpg", img => { this.base = img; if (this.cadre) this.montrer(this.cadre, true); });
    this.angle = { lon: 20, lat: 15, vers: null, dist: 4.2 }; const doigts = new Map(); let ecart0 = 0;
    const c = this.rendu.domElement;
    c.addEventListener("pointerdown", e => { if (!this.ouvert) return; doigts.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); ecart0 = 0; });
    c.addEventListener("pointermove", e => { if (!this.ouvert || !doigts.has(e.pointerId)) return; const [x0, y0] = doigts.get(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); this.main = 12; this.angle.vers = null;
      if (doigts.size === 2) { const [p, q] = [...doigts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (ecart0) this.angle.dist = Math.max(1.8, Math.min(9, this.angle.dist * ecart0 / d)); ecart0 = d; return; }
      this.angle.lon -= (e.clientX - x0) * .28; this.angle.lat = Math.max(-70, Math.min(70, this.angle.lat + (e.clientY - y0) * .22)); });
    for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, e => doigts.delete(e.pointerId));
    c.addEventListener("wheel", e => { if (this.ouvert) this.angle.dist = Math.max(1.8, Math.min(9, this.angle.dist * (1 + Math.sign(e.deltaY) * .08))); }, { passive: true });
  }
  tourner(c) { this.angle.vers = { lon: lonDe(c), lat: Math.max(-50, Math.min(50, latDe(c))) }; this.main = 0; }
  taille() { const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; const m = w <= 760; this.cam.setViewOffset(w, h, m ? 0 : 20, m ? h * .09 : h * .1, w, h); this.cam.updateProjectionMatrix(); }

  /* ---------- la journée ---------- */
  ouvrir() { this.ouvert = true; this.dom.hidden = false; this.taille(); const j = aujourdhui(Date.now(), this.recul); if (!this.H || this.cle !== j.cle) this.charger(j); else this.direct(); }
  fermer() { this.ouvert = false; this.dom.hidden = true; }
  menu() { this.fermer(); this.quitter(); }
  hier() { this.recul = this.recul ? 0 : 1; this.q('[data-a="hier"]').textContent = this.recul ? "Aujourd'hui" : "Hier"; this.charger(aujourdhui(Date.now(), this.recul)); if (this.recul) this.attente = "revoir"; }
  charger(j) {
    this.cle = j.cle; const H = this.H = new Histoire(j.graine); this.images = []; this.chronique = []; this.rejoue = null; this.fige = null; this.cadre = null; this.fenetre = null; this.onglet = null; this.annonce = -1; this.pret = false; this.attente = null;
    const noter = H.noter.bind(H); H.noter = (texte, poids, c, genre) => { noter(texte, poids, c, genre); if (poids >= 2 && !this.chronique.slice(-6).some(j => j.texte === texte && H.pas - j.pas < 90)) this.chronique.push({ pas: H.pas, an: H.an, texte, poids, c: c ?? null, genre }); };
    this.chronique.push({ ...H.journal[0] }); this.images.push(this.#instantane()); this.angle.lon = lonDe(H.origine); this.angle.lat = latDe(H.origine) * .7; this.angle.dist = 3.4;
    this.q("#h-fin").hidden = true; this.q("#h-annonce").hidden = true;
  }
  /* avance l'histoire jusqu'au présent, sans bloquer l'écran */
  #calculer() {
    const H = this.H, but = aujourdhui(Date.now(), this.recul).pas, t0 = performance.now();
    while (H.pas < but && performance.now() - t0 < 30) { H.avancer(); if (H.pas % IMAGE === 0) this.images.push(this.#instantane()); }
    const c = this.q("#h-calcul"), loin = but - H.pas > 200; c.hidden = !loin; if (loin) c.textContent = `La journée s'est écrite sans toi… ${Math.round(H.pas / but * 100)} %`;
    if (H.pas >= but && !this.pret) { this.pret = true; if (this.attente === "revoir") this.revoir(); else this.direct(); }
    return !loin;
  }
  #instantane() {
    const H = this.H, dense = new Uint8Array(N); for (let c = 0; c < N; c++) if (H.prop[c] >= 0) dense[c] = Math.min(255, Math.sqrt(H.gens[c]) * .7);
    return { pas: H.pas, an: H.an, epoque: H.epoque, total: H.total, prop: H.prop.slice(), vu: H.vu.slice(), dense, brule: H.cicatrice.slice(), froid: H.froid, hiver: H.hiver, co2: H.co2, fin: H.fin, record: H.record,
      peuples: new Map(H.vivants.map(p => [p.id, { id: p.id, nom: p.nom, teinte: p.teinte, pop: p.pop, capitale: p.capitale, epoque: p.epoque, savoirs: p.savoirs.reduce((s, v) => s + v, 0), dernier: p.savoirs.lastIndexOf(1), guerres: Object.keys(p.guerres).map(Number) }])),
      espace: { lune: H.espace.lune, mars: H.espace.mars, ceinture: H.espace.ceinture, arche: !!H.espace.arche, etoiles: H.espace.etoiles.map(e => e.nom), orbite: H.vivants.some(p => H.a(p, "orbite")), fusee: H.vivants.some(p => H.a(p, "fusee")) }, ailleurs: H.ailleurs,
      eclairs: H.eclairs.filter(e => H.pas - e.pas < 50) };
  }
  direct() { this.rejoue = null; this.fige = null; if (this.pret) this.montrer(this.#instantane()); }
  revoir() { this.fige = null; this.rejoue = 0; this.fenetre = null; this.onglet = null; }
  allerA(pas) { if (!this.pret) return; if (pas >= this.H.pas - IMAGE / 2) { this.direct(); return; } this.rejoue = null; const i = Math.min(this.images.length - 1, Math.round(pas / IMAGE)); this.fige = i; this.montrer(this.images[i]); }

  /* ---------- dessiner un moment ---------- */
  montrer(f, force) {
    this.cadre = f; this.#peindreGlobe(f); this.#batir(f);
    const t = this.dom.querySelectorAll("#h-tete > *"), date = new Date(this.cle + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    t[0].textContent = `L'histoire du ${date}`; t[1].textContent = annee(f.an); t[2].textContent = f.fin ? "L'histoire est finie" : EPOQUES[f.epoque];
    t[3].textContent = f.total ? `${grand(f.total)} ${f.total >= 1e6 ? "d'humains" : "humains"} · ${f.peuples.size} peuple${f.peuples.size > 1 ? "s" : ""}${f.ailleurs > 1000 ? ` · ${grand(f.ailleurs)} ailleurs` : ""}` : f.ailleurs > 1000 ? `La Terre est vide · ${grand(f.ailleurs)} ailleurs` : "Plus personne";
    const P = this.q("#h-peuples"); P.textContent = ""; P.append(el("h3", null, "Les peuples"));
    for (const p of [...f.peuples.values()].sort((a, b) => b.pop - a.pop).slice(0, 9)) { const l = el("div"), i = el("i"); i.style.background = COULEURS[p.teinte]; l.append(i, el("b", null, p.nom), el("span", null, `${p.guerres.length ? "⚔ " : ""}${grand(p.pop)}`)); l.title = p.dernier >= 0 ? `${p.savoirs} savoirs, dont ${SAVOIRS[p.dernier].nom}` : "aucun savoir encore"; l.querySelector("b").style.fontWeight = 400; l.onclick = () => this.tourner(p.capitale); P.append(l); }
    const C = this.q("#h-chro"); C.textContent = ""; C.append(el("h3", null, "Ce qui s'est passé"));
    const vus = this.chronique.filter(j => j.pas <= f.pas);
    for (const j of vus.slice(-45).reverse()) { const l = el("div", j.poids >= 3 ? "fort" : null); l.append(el("b", null, `${heure(j.pas)} · ${annee(j.an)}`), document.createTextNode(j.texte)); if (j.c != null) l.onclick = () => this.tourner(j.c); C.append(l); }
    const fort = [...vus].reverse().find(j => j.poids >= 3), a = this.q("#h-annonce");
    if (fort && fort.pas !== this.annonce) { this.annonce = fort.pas; a.textContent = fort.texte; a.hidden = false; a.style.opacity = 1; clearTimeout(this.minuteur); this.minuteur = setTimeout(() => a.style.opacity = 0, 7000); if (fort.c != null && !(this.main > 0)) this.tourner(fort.c); }
    const F = this.q("#h-fin"); F.hidden = !f.fin || this.vuFin === this.cle + f.fin?.pas;
    if (!F.hidden) { F.textContent = ""; F.append(el("h2", null, `Tout s'est arrêté à ${heure(f.fin.pas)}`), el("p", null, `Cause : ${f.fin.cause}.`), el("p", null, `Au plus fort, ils étaient ${grand(f.record)}.`), el("p", "h-reste", this.recul ? "" : `Prochaine histoire dans ${this.#reste()}.`)); const b = el("button", null, "Regarder le monde sans eux"); b.onclick = () => { this.vuFin = this.cle + f.fin.pas; F.hidden = true; }; F.append(b); }
    // la ligne de la journée
    const L = this.q("#h-ligne"); L.querySelector("u").style.width = `${this.H.pas / FIN_JOUR * 100}%`; L.querySelector("s").style.left = `${f.pas / FIN_JOUR * 100}%`;
    if (this.marques !== this.cle + this.chronique.length) { this.marques = this.cle + this.chronique.length; L.querySelectorAll("i").forEach(i => i.remove()); for (const j of this.chronique) if (j.poids >= 3) { const i = el("i", ["asteroide", "volcan", "bombe", "fin", "peste", "machines"].includes(j.genre) ? "dur" : null); i.style.left = `${j.pas / FIN_JOUR * 100}%`; L.append(i); } }
    this.q("#h-quand").textContent = `${this.rejoue != null ? "Rediffusion" : this.fige != null ? "Retour en arrière" : this.recul ? "La veille, en entier" : "En direct"} · ${heure(f.pas)}`;
    this.q('[data-a="direct"]').setAttribute("aria-pressed", this.rejoue == null && this.fige == null);
    this.peindreCarte();
  }
  #reste() { const s = (FIN_JOUR - aujourdhui().pas) * PAS; return `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}`; }
  #peindreGlobe(f) {
    const x = this.peau.getContext("2d"), W = this.peau.width, H = this.peau.height, k = W / LARG;
    if (this.base) x.drawImage(this.base, 0, 0, W, H); else { for (let c = 0; c < N; c++) { x.fillStyle = TEINTES[SOL[c]]; x.fillRect(c % LARG * k, Math.floor(c / LARG) * k, k, k); } }
    if (f.froid > 0) { const g = x.createLinearGradient(0, 0, 0, H), a = Math.min(.82, f.froid / 250); g.addColorStop(0, `rgba(232,242,250,${a})`); g.addColorStop(.3, `rgba(232,242,250,${a * .55})`); g.addColorStop(.42, "rgba(232,242,250,0)"); g.addColorStop(.6, "rgba(232,242,250,0)"); g.addColorStop(1, `rgba(232,242,250,${a})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    if (f.co2 > 1) { x.fillStyle = `rgba(190,120,50,${Math.min(.35, (f.co2 - 1) * .3)})`; x.fillRect(0, H * .22, W, H * .56); }
    for (let c = 0; c < N; c++) {
      const i = c % LARG, j = Math.floor(c / LARG), q = f.prop[c];
      if (f.brule[c] && SOL[c]) { x.fillStyle = `rgba(35,22,16,${Math.min(.82, f.brule[c] / 500)})`; x.fillRect(i * k, j * k, k, k); }
      if (q < 0) continue; const p = f.peuples.get(q); if (!p) continue;
      x.fillStyle = COULEURS[p.teinte]; x.globalAlpha = .24 + f.dense[c] / 900; x.fillRect(i * k, j * k, k, k);
      x.globalAlpha = .95; const g = p.guerres; // les frontières
      for (const [di, dj, X, Y, w, h] of [[1, 0, k - 1.5, 0, 1.5, k], [0, 1, 0, k - 1.5, k, 1.5], [-1, 0, 0, 0, 1.5, k], [0, -1, 0, 0, k, 1.5]]) { const y = j + dj; if (y < 0 || y >= HAUT) continue; const o = f.prop[y * LARG + (i + di + LARG) % LARG]; if (o !== q) { x.fillStyle = o >= 0 && g.includes(o) ? "#ff3b22" : COULEURS[p.teinte]; x.fillRect(i * k + X, j * k + Y, w, h); } }
      x.globalAlpha = 1;
    }
    if (f.hiver > 0) { x.fillStyle = `rgba(70,62,58,${Math.min(.62, f.hiver / 220)})`; x.fillRect(0, 0, W, H); }
    this.tPeau.needsUpdate = true;
    // la nuit : les feux, puis les villes
    const y = this.lueurs.getContext("2d"); y.fillStyle = "#000"; y.fillRect(0, 0, 720, 360);
    for (let c = 0; c < N; c++) { const q = f.prop[c]; if (q < 0) continue; const p = f.peuples.get(q); if (!p || p.epoque < 4) continue; const a = Math.min(1, f.dense[c] / 210) * (p.epoque >= 5 ? .85 : .45); y.fillStyle = `rgba(255,198,110,${a})`; const h = (c * 2654435761 >>> 0) % 9; y.fillRect(c % LARG * 4 + h % 3, Math.floor(c / LARG) * 4 + (h / 3 | 0), 1.6, 1.6); if (a > .5) y.fillRect(c % LARG * 4 + (h * 5) % 3, Math.floor(c / LARG) * 4 + (h * 2) % 3, 1.2, 1.2); }
    this.tFeux.needsUpdate = true;
  }
  #batir(f) {
    const m = this.m ??= new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3();
    let h = 0, mm = 0, t = 0;
    const poser = (mesh, n, c, k, e) => { const al = ((c * 31 + k * 977) * 2654435761 >>> 0); const d = direction(latDe(c) + ((al % 100) / 100 - .5) * 1.7, lonDe(c) + (((al >>> 8) % 100) / 100 - .5) * 1.7); q.setFromUnitVectors(Y, d); s.set(e, e * (.7 + ((al >>> 16) % 100) / 120), e); m.compose(d, q, s); mesh.setMatrixAt(n, m); };
    const capitales = new Set([...f.peuples.values()].map(p => p.capitale));
    for (let c = 0; c < N; c++) { const id = f.prop[c]; if (id < 0) continue; const p = f.peuples.get(id); if (!p) continue; const cap = capitales.has(c), dense = f.dense[c], hasard = (c * 2654435761 >>> 0) % 100;
      if (p.epoque <= 1) { if (cap || hasard < 9) { if (h < 1400) poser(this.huttes, h++, c, 0, cap ? 1.5 : 1); } }
      else if (p.epoque <= 3) { const n = cap ? 7 : hasard < 22 + p.epoque * 8 ? 1 + (dense > 120) : 0; for (let k = 0; k < n; k++) { if (p.epoque === 2 && !(cap && k < 2) && h < 1400) poser(this.huttes, h++, c, k, 1.1); else if (mm < 1600) poser(this.maisons, mm++, c, k, cap && k === 0 ? 2 : 1); } }
      else { const n = cap ? 12 : hasard < 40 ? 1 + (dense > 150) + (dense > 220) : 0; for (let k = 0; k < n; k++) { if ((cap || dense > 190) && p.epoque >= 4 && t < 1600) poser(this.tours, t++, c, k, cap ? 1.35 - k * .05 : .7); else if (mm < 1600) poser(this.maisons, mm++, c, k, 1); } }
    }
    for (const [mesh, n] of [[this.huttes, h], [this.maisons, mm], [this.tours, t]]) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; }
    // les événements frappants clignotent là où ils ont lieu
    const teinte = { guerre: 0xff4a2a, bombe: 0xfff2c0, asteroide: 0xffa040, volcan: 0xff5a10, peste: 0x9ae040, machines: 0x50e0ff, savoir: 0xfff0b0, seisme: 0xd0a070, deluge: 0x50a0ff, feu: 0xff7a20 };
    const E = [...f.eclairs]; for (const p of f.peuples.values()) if (p.guerres.length && E.length < 70) E.push({ genre: "guerre", c: p.capitale, R: 1.6, pas: f.pas });
    this.eclats.forEach((e, i) => { const d = E[E.length - 1 - i]; e.visible = !!d; if (!d) return; const age = Math.max(0, 1 - (f.pas - d.pas) / 55); e.position.copy(direction(latDe(d.c), lonDe(d.c))).multiplyScalar(1.012); e.userData = { t: .035 + d.R * .016, age, genre: d.genre, i }; e.material.color.set(teinte[d.genre] ?? 0xffffff); e.material.opacity = .35 + age * .65; });
  }

  /* ---------- la carte qui grandit ---------- */
  peindreCarte() {
    const f = this.cadre; if (!f) return; const x = this.cx, W = 768, H = 400, E = f.espace;
    const possibles = { terre: true, soleil: E.fusee || E.lune > 0 || E.mars > 0, etoiles: E.arche || E.etoiles.length > 0 };
    let o = this.onglet && possibles[this.onglet] ? this.onglet : E.etoiles.length ? "etoiles" : E.orbite || E.lune > 0 || E.mars > 0 ? "soleil" : "terre";
    this.dom.querySelectorAll("#h-onglets button").forEach(b => { b.hidden = !possibles[b.dataset.o] || !(possibles.soleil || possibles.etoiles); b.setAttribute("aria-pressed", b.dataset.o === o); });
    const titre = this.q("#h-onglets em"); x.clearRect(0, 0, W, H); x.textAlign = "center"; x.textBaseline = "middle";
    if (o === "terre") {
      const oi = this.H.origine % LARG, oj = Math.floor(this.H.origine / LARG); let a = 0, b = 0, c0 = oj, d = oj;
      for (let c = 0; c < N; c++) if (f.vu[c] && SOL[c]) { const di = ((c % LARG - oi + 270) % LARG) - 90, j = Math.floor(c / LARG); if (di < a) a = di; if (di > b) b = di; if (j < c0) c0 = j; if (j > d) d = j; }
      let l = Math.max(b - a + 5, 16), cx = oi + (a + b) / 2, cy = (c0 + d) / 2; l = Math.max(l, (d - c0 + 5) * W / H); if (l > 135 || (b - a) > 130) { l = LARG * 1.0; cx = LARG / 2; cy = 38; }
      const vise = { l, cx, cy }; if (!this.fenetre) this.fenetre = { ...vise };
      const F = this.fenetre; let dx = vise.cx - F.cx; dx -= Math.round(dx / LARG) * LARG; F.cx += dx * .35; F.cy += (vise.cy - F.cy) * .35; F.l += (vise.l - F.l) * .35;
      const k = W / F.l, haut = H / k, j0 = Math.max(-3, Math.min(HAUT - haut + 3, F.cy - haut / 2)), i0 = F.cx - F.l / 2;
      x.fillStyle = "#07090f"; x.fillRect(0, 0, W, H);
      for (let j = Math.max(0, Math.floor(j0)); j < Math.min(HAUT, j0 + haut + 1); j++) for (let n = Math.floor(i0) - 1; n < i0 + F.l + 1; n++) {
        const c = j * LARG + ((n % LARG) + LARG) % LARG, X = (n - i0) * k, Y = (j - j0) * k, T = Math.ceil(k) + .5;
        if (!f.vu[c]) { if (SOL[c]) { x.fillStyle = "#14161d"; x.fillRect(X, Y, T, T); } continue; }
        x.fillStyle = f.froid > 0 && Math.abs(latDe(c)) > 52 && SOL[c] ? "#cfdbe4" : TEINTES[SOL[c]]; x.fillRect(X, Y, T, T);
        if (f.brule[c] && SOL[c]) { x.fillStyle = "#1c100ac8"; x.fillRect(X, Y, T, T); }
        const q = f.prop[c], p = q >= 0 && f.peuples.get(q); if (p) { x.fillStyle = COULEURS[p.teinte]; x.globalAlpha = .62; x.fillRect(X, Y, T, T); x.globalAlpha = 1; if (p.guerres.some(g => [c + 1, c - 1, c + LARG, c - LARG].some(v => f.prop[v] === g))) { x.fillStyle = "#ff2a12"; x.fillRect(X + k * .3, Y + k * .3, k * .45, k * .45); } }
      }
      if (f.hiver > 0) { x.fillStyle = `rgba(80,70,64,${Math.min(.5, f.hiver / 300)})`; x.fillRect(0, 0, W, H); }
      let noms = 0; for (const p of [...f.peuples.values()].sort((a, b) => b.pop - a.pop)) { let n = p.capitale % LARG - i0; n = ((n % LARG) + LARG) % LARG; const X = (n + .5) * k, Y = (Math.floor(p.capitale / LARG) + .5 - j0) * k; if (X < 0 || X > W || Y < 0 || Y > H) continue;
        x.fillStyle = "#fff"; x.strokeStyle = "#000"; x.lineWidth = 2; const R = p.epoque >= 2 ? 5 : 3.5; x.beginPath(); p.epoque >= 3 ? x.rect(X - R, Y - R, R * 2, R * 2) : x.arc(X, Y, R, 0, 7); x.stroke(); x.fill();
        if (noms++ < 7) { x.font = "23px Georgia"; x.lineWidth = 4; x.strokeText(p.nom, X, Y - 15); x.fillText(p.nom, X, Y - 15); } }
      titre.textContent = F.l < 28 ? "La vallée et ses environs" : F.l < 55 ? "Le pays connu" : F.l < 135 ? "Les terres connues" : f.vu.reduce((s, v, c) => s + (v && SOL[c] ? 1 : 0), 0) > 4200 ? "Le monde entier" : "Le monde, avec ses terres inconnues";
    } else if (o === "soleil") {
      titre.textContent = "Le système solaire"; x.fillStyle = "#060810"; x.fillRect(0, 0, W, H); const sx = 40, sy = H / 2;
      const g = x.createRadialGradient(sx, sy, 4, sx, sy, 80); g.addColorStop(0, "#fff3c0"); g.addColorStop(.25, "#ffb540"); g.addColorStop(1, "#ffb54000"); x.fillStyle = g; x.fillRect(0, 0, 140, H);
      const orbite = r => { x.strokeStyle = "#ffffff22"; x.lineWidth = 1; x.beginPath(); x.arc(sx, sy, r, -1.2, 1.2); x.stroke(); }; [120, 175, 265, 380, 500, 640].forEach(orbite);
      for (let i = 0; i < 170; i++) { const a = -.65 + (i * .0771 % 1.3), r = 365 + (i * 37 % 32); x.fillStyle = E.ceinture > 0 && i % 5 === 0 ? "#7ee8ff" : "#8a8070"; x.fillRect(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 3, 3); }
      const astre = (X, Y, R, c, nom, sous) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); x.fillStyle = "#f1e8d8"; x.font = "22px Georgia"; x.fillText(nom, X, Y + R + 19); if (sous) { x.fillStyle = "#7ee8ff"; x.font = "20px Georgia"; x.fillText(sous, X, Y + R + 42); x.strokeStyle = "#7ee8ff"; x.lineWidth = 2; x.beginPath(); x.arc(X, Y, R + 5, 0, 7); x.stroke(); } };
      astre(sx + 100, sy + 34, 5, "#c8b8a0", "Vénus"); astre(sx + 180, sy - 34, 17, f.total ? "#4f9bd8" : "#6a625c", "Terre", f.total ? grand(f.total) : null); astre(sx + 232, sy - 100, 6, "#b8b6b0", "Lune", E.lune > 0 ? grand(E.lune) : null);
      astre(sx + 270, sy + 52, 11, "#d0653a", "Mars", E.mars > 0 ? grand(E.mars) : null); astre(sx + 381, sy - 4, 1, "#0000", "", E.ceinture > 0 ? grand(E.ceinture) : null); astre(sx + 500, sy - 38, 34, "#d8b48c", "Jupiter"); astre(sx + 636, sy + 36, 27, "#e0cc98", "Saturne");
      x.strokeStyle = "#e0cc98"; x.lineWidth = 3; x.beginPath(); x.ellipse(sx + 636, sy + 36, 46, 10, -.3, 0, 7); x.stroke();
    } else {
      titre.textContent = `Les étoiles voisines · ${E.etoiles.length} atteinte${E.etoiles.length > 1 ? "s" : ""}`; x.fillStyle = "#04060c"; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 160; i++) { x.fillStyle = "#ffffff55"; x.fillRect(i * 193 % W, i * 131 % H, 1.5, 1.5); }
      const X0 = W / 2, Y0 = H / 2, loin = Math.max(14, ...ETOILES.slice(0, E.etoiles.length + 3).map(e => e[1])), R = al => 26 + Math.sqrt(al / loin) * 180;
      for (const al of [5, 12, 25, 65]) if (al <= loin) { x.strokeStyle = "#ffffff18"; x.beginPath(); x.ellipse(X0, Y0, R(al) * 1.8, R(al) * .95, 0, 0, 7); x.stroke(); }
      ETOILES.slice(0, E.etoiles.length + 3).forEach(([nom, al], i) => { const a = i * 2.4 + 1, X = X0 + Math.cos(a) * R(al) * 1.8, Y = Y0 + Math.sin(a) * R(al) * .95, la = E.etoiles.includes(nom); if (la) { x.strokeStyle = "#7ee8ff66"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X, Y); x.stroke(); } x.fillStyle = la ? "#7ee8ff" : "#8890a0"; x.beginPath(); x.arc(X, Y, la ? 6 : 3.5, 0, 7); x.fill(); x.font = "20px Georgia"; x.fillText(la ? nom : `${nom} ?`, X, Y - 15); });
      x.fillStyle = "#ffd070"; x.beginPath(); x.arc(X0, Y0, 9, 0, 7); x.fill(); x.fillText("Soleil", X0, Y0 + 24);
    }
  }

  image(dt) {
    this.t += dt; if (this.main > 0) this.main -= dt;
    if (!this.recul && aujourdhui().cle !== this.cle) this.charger(aujourdhui());          // minuit : une autre histoire commence
    const fini = this.#calculer();
    if (fini && this.rejoue != null) { this.rejoue += dt * 6; const i = Math.floor(this.rejoue); if (i >= this.images.length) this.direct(); else if (this.cadre?.pas !== this.images[i].pas) this.montrer(this.images[i]); }
    else if (this.pret && this.fige == null && this.rejoue == null && this.cadre?.pas !== this.H.pas) this.montrer(this.#instantane());
    const A = this.angle, f = this.cadre;
    if (A.vers) { let d = A.vers.lon - A.lon; d -= Math.round(d / 360) * 360; A.lon += d * Math.min(dt * 1.6, 1); A.lat += (A.vers.lat - A.lat) * Math.min(dt * 1.6, 1); if (Math.abs(d) < .5) A.vers = null; }
    else if (!(this.main > 0)) A.lon += dt * 1.3;
    const loinW = Math.max(1, 1.05 / Math.min(this.cam.aspect, 1.05)), dist = A.dist * loinW * (f?.espace.orbite ? 1.12 : 1);
    this.cam.position.copy(direction(A.lat, A.lon)).multiplyScalar(dist); this.cam.lookAt(0, 0, 0);
    this.scene.children.find(o => o.isDirectionalLight).position.copy(direction(18, A.lon - 52)).multiplyScalar(4);
    for (const e of this.eclats) if (e.visible) { const u = e.userData; e.scale.setScalar(u.t * (1 + Math.sin(this.t * (u.genre === "guerre" ? 9 : 4) + u.i) * .28) * (.55 + u.age * .8)); }
    const l = this.t * .05 + 2.2; this.lune.position.set(Math.cos(l) * 1.95, .45, Math.sin(l) * 1.95); this.baseLune.visible = !!f && f.espace.lune > 0; this.baseLune.position.copy(this.lune.position).multiplyScalar(1.0).add(this.cam.position.clone().sub(this.lune.position).setLength(.17));
    this.satellites.forEach((m, i) => { m.visible = !!f && f.espace.orbite && i < (f.espace.mars > 0 ? 24 : 10); const u = m.userData, a = this.t * u.v + u.i; m.position.set(Math.cos(a) * u.r, Math.sin(a) * Math.sin(u.o) * u.r, Math.sin(a) * Math.cos(u.o) * u.r); m.lookAt(0, 0, 0); });
    this.fusees.forEach((m, i) => { m.visible = !!f && f.espace.orbite && f.total > 0 && i < (f.espace.mars > 0 ? 4 : f.espace.lune > 0 ? 2 : 1); const k = (this.t * .09 + i * .27) % 1, vers = i < 2 ? this.lune.position : new THREE.Vector3(-6, 2, -4), de = direction(25 - i * 18, i * 95); m.position.lerpVectors(de, vers, k).add(de.clone().multiplyScalar(Math.sin(k * 3.14) * .55)); m.material.opacity = 1 - k * .5; });
    this.rendu.render(this.scene, this.cam);
  }
}
