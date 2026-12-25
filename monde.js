/* L'assemblage : le menu et la Terre, la plongée, puis la région qui vit. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Espace } from "./terre.js";
import { DEMI } from "./carte.js";
import { MONDES, ORDRE } from "./mondes.js";
import { Peuple, JOUR, TERME } from "./peuple.js";
import { Paysage, couleurSol } from "./paysage.js";
import { Grottes } from "./grottes.js";
import { Figures, Betes, faireTraits } from "./gens.js";
import { Vie } from "./vie.js";
import { fixerEre } from "./individus.js";
import { tribuNom } from "./dur.js";
import { Faune, ESPECES } from "./faune.js";
import { Sons } from "./sons.js";
import { vent, ventForce } from "./moteur.js";
import { Ciel } from "./ciel.js";
import { meteo, ciel as lireCiel, SAISONS, MOTS } from "./meteo.js";
import { ouvrir, maintenant } from "./monde_memoire.js";

const $ = id => document.getElementById(id), mobile = matchMedia("(max-width:760px)").matches;
const params = new URLSearchParams(location.search);
const rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
rendu.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.4 : 1.6)); rendu.setSize(innerWidth, innerHeight);
rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(rendu.domElement);

const espace = new Espace(rendu); espace.taille(innerWidth, innerHeight);
let etat = "menu", monde = null, vitesse = 1, choisi = null, plongee = 0, technique = false;
const sons = new Sons(), mondes = {};                       // tous les mondes qui vivent : { cfg, carte, peuple, memoire, avance, rattrape, … }
let assets = null, actif = "causses";  // actif : le monde qu'on regarde
const opts = cfg => ({ dur: cfg.dur, ciel: cfg.ciel, grand: cfg.grand });

/* ---------- la région : une scène par monde ---------- */
const cam = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, .3, 6000);
let scene, hemi, soleil, etoiles;
function nouvelleScene() {
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xa9c4dc, 220, 640); scene.background = new THREE.Color(0xa9c4dc);
  hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a3f2a, 1.4); soleil = new THREE.DirectionalLight(0xfff0d8, 2.4);
  soleil.castShadow = true; soleil.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); Object.assign(soleil.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 }); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .04;
  scene.add(hemi, soleil, soleil.target);
  const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, y = .08 + Math.random() * .92, k = Math.sqrt(1 - y * y); p.set([Math.cos(a) * k * 2500, y * 2500, Math.sin(a) * k * 2500], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); etoiles = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false })); scene.add(etoiles);
}
nouvelleScene();
const ctl = new OrbitControls(cam, rendu.domElement);
Object.assign(ctl, { enableDamping: true, dampingFactor: .12, minDistance: 4, maxDistance: 330, maxPolarAngle: 1.46, screenSpacePanning: false, enabled: false });

async function charger() {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const noms = ["homme_jeu", "femme_jeu", "enfant_jeu", "cerf", "cheval", "nouveaune", "biche", "homme_loin", "femme_loin", "enfant_loin"];
  const [decors, ancres, h, f, e, cerf, cheval, nn, biche, lh_, lf_, le_, , ...fa] = await Promise.all([L.loadAsync("decors.wasm"), fetch("ancres.json").then(r => r.json()), ...noms.map(n => L.loadAsync(n + ".wasm")), espace.pret, ...ESPECES.map(n => L.loadAsync("f_" + n + ".wasm"))]);
  assets = { decors, ancres, modeles: [h, f, e], loin: [lh_, lf_, le_], nn, betes: { cerf, cheval, biche }, faune: Object.fromEntries(ESPECES.map((n, i) => [n, fa[i]])), loader: L };
  for (const id of ORDRE) {
    const cfg = MONDES[id], carte = cfg.carte(cfg.graine), memoire = await ouvrir(cfg);
    let peuple = null; if (memoire.etat) try { peuple = new Peuple(carte, cfg.graine, faireTraits(cfg.graine), memoire.etat, opts(cfg)); } catch (e) { console.warn("sauvegarde illisible", id, e); }
    peuple ??= new Peuple(carte, cfg.graine, faireTraits(cfg.graine), null, opts(cfg));
    mondes[id] = { cfg, carte, peuple, memoire, avance: null, rattrape: false };
  }
  let voulu = (location.hash.slice(1) || params.get("monde") || ""); try { voulu ||= localStorage.getItem("monde.dernier") || ""; } catch { /* sans importance */ }
  actif = mondes[voulu] ? voulu : "causses"; monde = mondes[actif];
  await monter(actif);
  faireMenu(); direMenu(); window.pret = true;
  for (const id of ORDRE) if (id !== actif) rattraper(mondes[id]);
}
/* fabrique ce qu'il faut pour voir un monde : le terrain, les gens, les bêtes, le ciel */
async function monter(id) {
  const W = mondes[id]; await rattraper(W, true);
  if (monde?.paysage) demonter(monde);
  monde = W; actif = id; nouvelleScene(); lh = 7; ancienne = ""; choisi = null; glisse = null; saisonVue = -1;
  const { carte, peuple } = W;
  const paysage = new Paysage(scene, carte, assets.decors, assets.ancres);
  paysage.degages = (carte.camps2 ?? [carte.camp]).map(c => ({ x: c.x, z: c.z, R: 11 })).concat(carte.grottes()[0]?.galerie ? carte.grottes().flatMap(g => [{ x: g.ex, z: g.ez, R: 7 }, ...g.galerie.slice(1, 5).map(p => ({ x: p.x, z: p.z, R: 4.5 })), { x: g.chambre.x, z: g.chambre.z, R: g.chambre.R + 3.5 }, ...g.galerie.slice(5, 7).map(p => ({ x: p.x, z: p.z, R: p.w + 3 }))]) : []); if (mobile) paysage.finesse = .75;
  fixerEre(W.cfg.dur ? W.cfg.an0 : null);
  Object.assign(W, { paysage, figures: new Figures(scene, carte, peuple, assets.modeles, assets.nn), betes: new Betes(scene, carte, assets.betes, peuple), faune: peuple.dur ? new Faune(scene, carte, assets.faune, peuple) : null, vie: peuple.dur ? new Vie(scene, carte, peuple) : null, fond: dessinerFond(carte), campsVus: 1 });
  W.figures.loin = assets.loin; W.figures.seuil = mobile ? 15 : 24;
  W.grottes = new Grottes(scene, carte); W.ciel = new Ciel(scene, mobile); paysage.saison = ["printemps", "ete", "automne", "hiver"][peuple.m.saison]; saisonVue = peuple.m.saison;
  try { localStorage.setItem("monde.dernier", id); } catch { /* sans importance */ }
  raconter(W); majMondes();
}
function demonter(W) {
  scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); });
  for (const k of ["paysage", "figures", "betes", "faune", "vie", "grottes", "ciel", "fond"]) delete W[k];
}

/* ---------- le monde suit l'horloge réelle ---------- */
const dater = j => `An ${Math.floor((j - 1) / 360) + 1}, mois ${Math.floor((j - 1) % 360 / 30) + 1}, jour ${(j - 1) % 30 + 1}`;
const ilYa = (W, j) => Math.max(0, W.cfg.an0 - Math.floor((j - 1) / 360));
function direMenu() {
  for (const id of ORDRE) { const W = mondes[id]; if (!W) continue; const b = $("m-" + id); if (b) b.querySelector("small").textContent = `${W.peuple.vivants.length} personnes · ${dater(W.peuple.jour)}`; }
  const P = monde.peuple; $("etat").textContent = `● En direct · ${monde.cfg.nom} · ${dater(P.jour)} · ${P.vivants.length} personnes`;
}
/* rejoint le présent ; après une longue absence, on calcule par tranches en montrant où on en est */
async function rattraper(W = monde, voir) {
  const P = W.peuple; if (W.rattrape) return;
  if (maintenant(W.cfg) - P.t < JOUR / 4) { P.jusqua(maintenant(W.cfg)); return; }
  W.rattrape = true; const a = $("absence"), depart = P.t, vu = voir ?? W === monde; if (vu) a.hidden = false;
  while (maintenant(W.cfg) - P.t >= 1) { const t0 = performance.now(); while (maintenant(W.cfg) - P.t >= .5 && performance.now() - t0 < (vu ? 120 : 30)) P.jusqua(Math.min(maintenant(W.cfg), P.t + JOUR / 24));
    if (vu) { a.hidden = false; const jours = Math.floor((maintenant(W.cfg) - depart) / JOUR); a.textContent = `${W.cfg.nom} a continué sans toi : ${jours} jour${jours > 1 ? "s" : ""} chez eux… ${Math.min(100, Math.round((P.t - depart) / (maintenant(W.cfg) - depart) * 100))} %`; }
    await new Promise(ok => setTimeout(ok, 0)); }
  if (vu) a.hidden = true; W.rattrape = false; garder(W);
}
/* garde le dernier minuit ; si un autre appareil a une version qui fait foi, on se range à la sienne */
async function garder(W = monde) {
  const autre = await W.memoire.garder(W.peuple); if (!autre || W.avance || W.rattrape) return;
  W.peuple.reprendre(autre); W.peuple.reste = 0; if (W === monde) { choisi = null; monde.figures?.raz(); ancienne = ""; } W.peuple.neuf = true; rattraper(W);
}
/* ce qui s'est passé depuis la dernière visite sur cet appareil */
function noterVisite() { for (const id of ORDRE) { const W = mondes[id]; if (!W || W.avance || W.rattrape) continue; const P = W.peuple; try { localStorage.setItem(W.cfg.vu, JSON.stringify({ t: P.t, n: P.gens.length, m: P.gens.length - P.vivants.length })); } catch { /* sans importance */ } } }
function raconter(W = monde) {
  const P = W.peuple; let v = null; try { v = JSON.parse(localStorage.getItem(W.cfg.vu)); } catch { /* première visite */ }
  if (!v || P.t - v.t < JOUR || v.t > P.t) return;
  const j = Math.round((P.t - v.t) / JOUR), n = P.gens.length - v.n, m = P.gens.length - P.vivants.length - v.m, e = $("retrouve");
  e.textContent = `${W.cfg.nom} · depuis ta dernière visite : ${j} jour${j > 1 ? "s" : ""} chez eux, ${n} naissance${n > 1 ? "s" : ""}, ${m} mort${m > 1 ? "s" : ""}.`; e.hidden = false; e.onclick = () => e.hidden = true; setTimeout(() => e.hidden = true, 20000);
}
/* l'horloge : en direct on colle à l'heure réelle ; en aperçu on file en avance sans rien garder */
function tourner(dt) {
  const W = monde, P = W.peuple; if (W.rattrape) return;
  if (W.avance) { P.avancer(dt * vitesse); return; }
  if (maintenant(W.cfg) - P.t > JOUR / 4) { rattraper(W); return; }
  P.jusqua(maintenant(W.cfg)); garder(W);
}
/* les autres mondes continuent de vivre pendant qu'on en regarde un */
function tournerAutres() { for (const id of ORDRE) { const W = mondes[id]; if (!W || W === monde || W.rattrape) continue; if (maintenant(W.cfg) - W.peuple.t > JOUR / 4) { rattraper(W); continue; } W.peuple.jusqua(maintenant(W.cfg)); garder(W); } }
function regler(v) {
  const W = monde, P = W.peuple;
  if (v > 1 && !W.avance) { P.jusqua(maintenant(W.cfg)); garder(W); noterVisite(); W.avance = P.borne; }
  vitesse = v; $("vit").querySelectorAll("button").forEach(o => o.setAttribute("aria-pressed", +o.dataset.v === v)); $("apercu").hidden = true;
  if (v === 1 && W.avance) { P.reprendre(W.avance); P.reste = 0; W.avance = null; choisi = null; W.figures.raz(); P.neuf = true; ancienne = ""; rattraper(W); }
}
setInterval(noterVisite, 5000); addEventListener("pagehide", noterVisite);
document.addEventListener("visibilitychange", () => { if (document.hidden) noterVisite(); });

/* ---------- la carte en coin ---------- */
const toile = $("carte"), cx = toile.getContext("2d"), VUE = 1000;
const versCarte = (x, z) => [(x + VUE) / (VUE * 2) * 392, (z + VUE) / (VUE * 2) * 392];
function dessinerFond(carte) {
  const n = 196, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), img = x.createImageData(n, n), col = new THREE.Color();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / n) * VUE * 2 - VUE, v = (j / n) * VUE * 2 - VUE, h = carte.hauteur(u, v), b = carte.bois(u, v);
    if (h < -.02) col.setRGB(.045, .17, .23); else { couleurSol(carte, u, v, h, 0, col); if (b > .35 && h > .5) col.multiplyScalar(.62); col.multiplyScalar(1 + Math.max(-.3, Math.min(.35, (carte.hauteur(u - 9, v - 9) - h) * -.07))); }
    col.convertLinearToSRGB(); img.data.set([col.r * 255, col.g * 255, col.b * 255, 255], (j * n + i) * 4); }
  x.putImageData(img, 0, 0); return c;
}
const rayon = new THREE.Raycaster(), sol = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1), hit = new THREE.Vector3();
function champAuSol() { return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { rayon.setFromCamera({ x: u, y: v }, cam); const p = rayon.ray.intersectPlane(sol, hit); if (!p || p.distanceTo(cam.position) > 640) return rayon.ray.at(640, new THREE.Vector3()); return p.clone(); }); }
function carteEnCoin() {
  const { peuple: P, paysage, fond } = monde; cx.drawImage(fond, 0, 0, 392, 392);
  if (technique) for (const q of paysage.parcelles.values()) { const [a, b] = versCarte(q.i * 32 - DEMI, q.j * 32 - DEMI), s = 32 / (VUE * 2) * 392; cx.fillStyle = q.groupe.visible ? ["#fff7", "#ffd48a66", "#ff9a4a4d", "#d0603a3a"][q.niveau] : "#00000047"; cx.fillRect(a, b, s - .4, s - .4); }
  cx.beginPath(); champAuSol().forEach((p, i) => cx[i ? "lineTo" : "moveTo"](...versCarte(p.x, p.z))); cx.closePath(); cx.fillStyle = "#ffffff17"; cx.fill(); cx.strokeStyle = "#fff9"; cx.lineWidth = 1.5; cx.stroke();
  for (const c of P.camps) {
    if (c.voyage) { cx.setLineDash([4, 5]); cx.strokeStyle = "#ffcf8a"; cx.lineWidth = 2; cx.beginPath(); c.voyage.trace.forEach((p, i) => cx[i ? "lineTo" : "moveTo"](...versCarte(p.x, p.z))); cx.stroke(); cx.setLineDash([]); }
    if (!c.gens.length) { if (c.abris.length) { const [a, b] = versCarte(c.x, c.z); cx.strokeStyle = "#ffffff77"; cx.strokeRect(a - 4, b - 4, 8, 8); } continue; }
    const [a, b] = versCarte(c.x, c.z); cx.beginPath(); cx.arc(a, b, c.voyage ? 7 : 11, 0, 7); cx.fillStyle = c.feu ? "#f08b34" : "#8d7a66"; cx.fill(); cx.strokeStyle = "#1a0f06"; cx.lineWidth = 2; cx.stroke();
    cx.fillStyle = "#1a0f06"; cx.font = "bold 14px Georgia"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(c.gens.length, a, b + 1);
  }
  cx.fillStyle = "#fff"; for (const p of P.vivants) { if (Math.hypot(p.x - p.camp.x, p.z - p.camp.z) < 14) continue; const [a, b] = versCarte(p.x, p.z); cx.fillRect(a - 2, b - 2, 4, 4); }
}
toile.addEventListener("pointerdown", e => { const r = toile.getBoundingClientRect(); allerVoir((e.clientX - r.left) / r.width * VUE * 2 - VUE, (e.clientY - r.top) / r.height * VUE * 2 - VUE); });

/* ---------- la caméra ---------- */
let glisse = null;
function allerVoir(x, z, dist) {
  choisi = null; const o = cam.position.clone().sub(ctl.target); if (dist) o.setLength(dist);
  const h = Math.max(monde.carte.hauteur(x, z), 0);
  glisse = { t: 0, de: ctl.target.clone(), vers: new THREE.Vector3(x, h + 1, z), o0: cam.position.clone().sub(ctl.target), o1: o };
}
const touches = new Set();
addEventListener("keydown", e => { if (/^(Key[WASDQE]|Arrow)/.test(e.code)) { touches.add(e.code); e.preventDefault(); } }); addEventListener("keyup", e => touches.delete(e.code)); addEventListener("blur", () => touches.clear());
function piloter(dt) {
  const av = (touches.has("KeyW") || touches.has("ArrowUp") ? 1 : 0) - (touches.has("KeyS") || touches.has("ArrowDown") ? 1 : 0);
  const co = (touches.has("KeyD") || touches.has("ArrowRight") ? 1 : 0) - (touches.has("KeyA") || touches.has("ArrowLeft") ? 1 : 0);
  const tour = (touches.has("KeyE") ? 1 : 0) - (touches.has("KeyQ") ? 1 : 0);
  if (tour) { const o = cam.position.clone().sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), tour * dt * 1.5); cam.position.copy(ctl.target).add(o); }
  if (av || co) { choisi = null; glisse = null; const f = ctl.target.clone().sub(cam.position).setY(0).normalize(), v = Math.max(9, cam.position.distanceTo(ctl.target) * .9) * dt; const d = new THREE.Vector3(f.x * av - f.z * co, 0, f.z * av + f.x * co).multiplyScalar(v); ctl.target.add(d); cam.position.add(d); }
  if (glisse) { glisse.t = Math.min(glisse.t + dt / 1.1, 1); const k = glisse.t * glisse.t * (3 - 2 * glisse.t); ctl.target.lerpVectors(glisse.de, glisse.vers, k); cam.position.copy(ctl.target).add(glisse.o0.clone().lerp(glisse.o1, k)); if (glisse.t === 1) glisse = null; }
  const C = monde.carte, t = ctl.target, borne = DEMI - 40;
  let dx = Math.max(-borne, Math.min(borne, t.x)) - t.x, dz = Math.max(-borne, Math.min(borne, t.z)) - t.z;
  const h = choisi ? C.hauteur(choisi.x, choisi.z) : C.hauteur(t.x, t.z); let dy = (Math.max(h, 0) + 1 - t.y) * Math.min(dt * 4, 1);
  if (choisi) { const k = Math.min(dt * 3.5, 1); dx = (choisi.x - t.x) * k; dz = (choisi.z - t.z) * k; }
  if (!glisse) { t.x += dx; t.y += dy; t.z += dz; cam.position.x += dx; cam.position.y += dy; cam.position.z += dz; }
  ctl.update();
  const bas = C.hauteur(cam.position.x, cam.position.z) + 1.4; if (cam.position.y < Math.max(bas, 1.2)) cam.position.y = Math.max(bas, 1.2);
  cam.lookAt(t);
}
rendu.domElement.addEventListener("dblclick", e => { if (etat !== "region") return; rayon.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam); const p = rayon.ray.intersectPlane(sol, hit); if (p) allerVoir(p.x, p.z); });
ctl.addEventListener("start", () => { glisse = null; $("aide").style.opacity = 0; });

/* ---------- l'interface ---------- */
function voirPersonne(p) { choisi = choisi === p ? null : p; glisse = null; if (choisi) { const o = cam.position.clone().sub(ctl.target).setLength(9); o.y = Math.max(o.y, 3.4); const t = new THREE.Vector3(p.x, Math.max(monde.carte.hauteur(p.x, p.z), 0) + 1, p.z); ctl.target.copy(t); cam.position.copy(t).add(o); } liste(true); }
const ageDe = p => { const a = monde.peuple.age(p); return a >= 2 ? `${Math.floor(a)} ans` : a * 12 >= 1 ? `${Math.floor(a * 12)} mois` : "nouveau-né"; };
let ancienne = "";
function liste(force) {
  const P = monde.peuple, camps = P.camps.filter(c => c.gens.length), cle = camps.map(c => `${c.id}:${!!c.voyage}:${c.gens.map(p => p.id + p.quoi + ageDe(p) + (p.grosse ? Math.floor(P.jours(p) / 3) : ""))}`).join("|") + (choisi?.id ?? "");
  if (!force && cle === ancienne) return; ancienne = cle; const q = $("qui"), haut = q.scrollTop; q.textContent = "";
  const titre = (t, f) => { const h = document.createElement("h3"); h.textContent = t; if (f) h.onclick = f; q.append(h); };
  const ligne = (p, texte, part) => { const b = document.createElement("button"); b.setAttribute("aria-pressed", choisi === p); b.textContent = p.nom; const s = document.createElement("span"); s.textContent = texte; b.append(s);
    if (part != null) { const j = document.createElement("i"), r = document.createElement("i"); j.className = "jauge"; r.style.width = `${Math.min(100, part * 100)}%`; j.append(r); b.append(j); } b.onclick = () => voirPersonne(p); q.append(b); };
  const meres = P.vivants.filter(p => p.grosse && P.jours(p) >= 80).sort((a, b) => P.jours(b) - P.jours(a));
  if (meres.length) { titre("À naître"); for (const p of meres) { const r = Math.max(0, Math.ceil(p.grosse.terme - P.jours(p))); ligne(p, `${P.moisDe(p)}e mois · ${r ? `dans ${r} jour${r > 1 ? "s" : ""}` : "d'un instant à l'autre"}`, P.jours(p) / TERME); } }
  for (const c of camps) {
    titre(c.voyage ? `En route · ${c.gens.length}` : `${P.dur ? tribuNom(c.tribu ?? c.id) + " · camp " + c.id : "Camp " + c.id} · ${c.gens.length} · vivres ${Math.floor(c.reserve)}`, () => allerVoir(c.x, c.z, 24));
    for (const p of c.gens) ligne(p, `${ageDe(p)} · ${p.grosse && P.jours(p) >= 80 ? "enceinte · " : ""}${p.quoi}`);
  }
  q.scrollTop = haut;
}
// la liste est redessinée souvent : on écoute à l'appui pour ne pas perdre un clic
$("qui").addEventListener("pointerdown", () => figee = performance.now() + 700); let figee = 0;
function fil() { const P = monde.peuple; if (!P.neuf) return; P.neuf = false; const f = $("fil"); f.textContent = ""; for (const j of P.journal.slice(0, 3)) { const d = document.createElement("div"), b = document.createElement("b"); b.textContent = `J${j.jour}`; b.title = dater(j.jour); d.append(b, j.texte); d.onclick = () => allerVoir(j.x, j.z, 30); f.append(d); } }
$("vit").querySelectorAll("button").forEach(b => b.onclick = () => regler(+b.dataset.v));
$("libre").onclick = () => { const camps = monde.peuple.camps.filter(c => c.gens.length); const x = camps.reduce((s, c) => s + c.x, 0) / camps.length, z = camps.reduce((s, c) => s + c.z, 0) / camps.length; allerVoir(x, z, 300); const o = glisse.o1; o.y = 0; o.setLength(190); o.y = 230; };
$("tech").onclick = () => { technique = !technique; $("tech").setAttribute("aria-pressed", technique); $("technique").hidden = !technique; };
$("retour").onclick = () => { regler(1); etat = "menu"; noterVisite(); direMenu(); espace.p = -1; espace.u.uS.value.copy(espace.soleil); espace.u.uRegion.value = espace.u.uProche.value = 0; espace.halo.material.uniforms.uF.value = 1; $("jeu").hidden = true; $("etiquettes").hidden = true; $("menu").hidden = false; $("menu").classList.remove("parti"); ctl.enabled = false; };

/* le menu : un bouton par monde, un tableau pour tout savoir d'un coup */
function faireMenu() {
  const bar = $("mondes-menu"); bar.textContent = "";
  for (const id of ORDRE) { const cfg = MONDES[id], b = document.createElement("button"); b.className = "monde-b"; b.id = "m-" + id;
    const t = document.createElement("b"); t.textContent = cfg.nom; const u = document.createElement("span"); u.textContent = `il y a ${cfg.an0.toLocaleString("fr-FR")} ans · ${cfg.sous}`; const sm = document.createElement("small"); b.append(t, u, sm);
    b.onclick = () => entrer(id); b.onpointerenter = () => { if (etat === "menu" && !entrant) espace.viser(cfg.terre.lat, cfg.terre.lon); }; bar.append(b); }
  espace.viser(MONDES[actif].terre.lat, MONDES[actif].terre.lon, true);
}
let nouvellesT = 0;
function nouvelles() { $("nouvelles").hidden = false; nouvellesT = 0; dessinerNouvelles(); }
function dessinerNouvelles() {
  const q = $("nouvelles-liste"), haut = q.parentNode.scrollTop; q.textContent = "";
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  for (const id of ORDRE) {
    const W = mondes[id]; if (!W) continue; const P = W.peuple, cfg = W.cfg, vivants = P.vivants, enf = vivants.filter(p => p.sexe === "enfant").length, camps = P.camps.filter(c => c.gens.length);
    const morts = P.gens.length - vivants.length, nes = P.gens.filter(p => p.ne >= JOUR * 7 / 24).length, c = el("div", "cm");
    c.append(el("h3", "", cfg.nom), el("div", "ou", `${dater(P.jour)} · il y a ${ilYa(W, P.jour).toLocaleString("fr-FR")} ans · ${SAISONS[P.m.saison]} · ${MOTS[P.cat]} · ${Math.round(-10 + P.m.temp * 34)} °C`));
    const ch = el("div", "chiffres"); for (const [n, l] of [[vivants.length, "vivants"], [enf, "enfants"], [camps.length, camps.length > 1 ? "groupes" : "groupe"], [nes, "naissances"], [morts, "morts"], [Math.floor(camps.reduce((s, k) => s + k.reserve, 0)), "vivres"]]) { const d = el("div"); d.append(el("b", "", n), el("span", "", l)); ch.append(d); }
    c.append(ch);
    for (const l of P.dur?.resume?.() ?? []) c.append(el("div", "sup", l));
    const ul = el("ul"); for (const j of P.journal.slice(0, 5)) { const li = el("li"); li.append(el("b", "", `J${j.jour}`), j.texte); ul.append(li); } c.append(ul);
    const b = el("button", "", id === actif && etat === "region" ? "Continuer à regarder" : `Aller voir ${cfg.nom}`); b.onclick = () => { $("nouvelles").hidden = true; if (etat === "menu") entrer(id); else if (etat === "region") changer(id); }; c.append(b);
    q.append(c);
  }
  q.parentNode.scrollTop = haut;
}
const majSon = () => $("son").textContent = sons.muet ? "Son coupé" : "Son"; $("son").onclick = () => { try { sons.demarrer(); } catch (e) { console.warn("son", e); } sons.regler(!sons.muet); majSon(); }; majSon();
$("nouvelles-go").onclick = nouvelles; $("nouvelles-bas").onclick = nouvelles; $("nouvelles-x").onclick = () => $("nouvelles").hidden = true;
let entrant = false;
async function entrer(id) {
  if (etat !== "menu" || entrant) return; entrant = true; document.querySelectorAll(".monde-b").forEach(b => b.disabled = true);
  try { if (id !== actif) await monter(id); else await rattraper(monde, true); } catch (e) { console.error(e); entrant = false; document.querySelectorAll(".monde-b").forEach(b => b.disabled = false); return; }
  espace.viser(MONDES[id].terre.lat, MONDES[id].terre.lon, true); try { sons.demarrer(); } catch (e) { console.warn("son", e); } etat = "plongee"; plongee = 0; espace.plonger(); $("menu").classList.add("parti");
}
/* changer de monde sans repasser par le menu */
async function changer(id) {
  if (etat !== "region" || id === actif) return; etat = "changement"; regler(1); noterVisite(); $("brume").style.opacity = 1; $("jeu").hidden = true; $("etiquettes").hidden = true;
  try { await monter(id); } catch (e) { console.error(e); }
  arriver();
}
function majMondes() {
  const bar = $("mondes-bar"); if (!bar) return; bar.textContent = ""; if (ORDRE.length < 2) return;
  for (const id of ORDRE) { const b = document.createElement("button"); b.textContent = MONDES[id].nom; b.setAttribute("aria-pressed", id === actif); b.onclick = () => changer(id); bar.append(b); }
}
function arriver() {
  etat = "descente"; plongee = 0; $("menu").hidden = true; entrant = false; document.querySelectorAll(".monde-b").forEach(b => b.disabled = false);
  const c = choisi ?? monde.peuple.camps.find(c => c.gens.length);
  const h = monde.carte.hauteur(c.x, c.z); ctl.target.set(c.x, h + 1, c.z); cam.position.set(c.x + 60, h + 420, c.z + 330); cam.lookAt(ctl.target);
}
function descendre(dt) {
  plongee = Math.min(plongee + dt / 5.5, 1); const k = 1 - Math.pow(1 - plongee, 3), t = ctl.target;
  const fin = mobile ? [9, 11, 21] : [7, 7.5, 15], a = Math.pow(1 - k, 1.6);
  cam.position.set(t.x + fin[0] + 60 * a, t.y + fin[1] * Math.pow(415 / fin[1], 1 - k), t.z + fin[2] + 320 * a); cam.lookAt(t);
  $("brume").style.opacity = Math.max(0, 1 - plongee * 3.2);
  if (plongee === 1) { etat = "region"; $("jeu").hidden = false; $("etiquettes").hidden = false; ctl.enabled = true; monde.peuple.neuf = true;
    $("aide").textContent = mobile ? "Un doigt pour tourner, deux pour avancer et zoomer. Touche la carte pour voyager." : "Glisse pour tourner · clic droit ou ZQSD pour avancer · molette pour zoomer · double clic pour t'y rendre"; $("aide").style.opacity = 1; setTimeout(() => $("aide").style.opacity = 0, 9000); }
}

/* ---------- le temps et la lumière ---------- */
const CIELS = [[0, 0x0d152b], [5, 0x141c33], [6.4, 0xd99a78], [8.5, 0xa9c4dc], [17.5, 0xa9c4dc], [19.6, 0xe09360], [21, 0x1b2238], [24, 0x0d152b]].map(([h, c]) => [h, new THREE.Color(c)]);
let jourLum = 1, saisonVue = -1;
function eclairer(h) {
  let i = 0; while (CIELS[i + 1][0] < h) i++; const [a, A] = CIELS[i], [b, B] = CIELS[i + 1]; scene.background.copy(A).lerp(B, (h - a) / (b - a)); scene.fog.color.copy(scene.background);
  const el = Math.sin((h - 6) / 14.5 * Math.PI), jour = Math.max(0, Math.min(1, el * 2.6 + .15)), az = (h - 6) / 14.5 * Math.PI, t = ctl.target;
  const e = h > 6 && h < 20.5 ? Math.max(el, .16) : .55;
  soleil.position.set(t.x + Math.cos(az) * 90, t.y + e * 100, t.z + 45); soleil.target.position.copy(t);
  soleil.color.set(0x8fa6e8).lerp(new THREE.Color(0xffc690), Math.min(1, jour * 2.5)).lerp(new THREE.Color(0xfff2dc), Math.max(0, el)); soleil.intensity = .8 + jour * 1.85;
  hemi.intensity = .95 + jour * .55; hemi.color.set(0x7e94d4).lerp(new THREE.Color(0xcfe0ff), jour);
  jourLum = jour; etoiles.material.opacity = 1 - Math.min(1, jour * 2.4); etoiles.position.copy(cam.position); rendu.toneMappingExposure = 1.02;
  return jour < .3;
}
const GRIS = new THREE.Color(.5, .54, .6), FLASH = new THREE.Color(.85, .88, 1);
const frustum = new THREE.Frustum(), mx = new THREE.Matrix4();
let lent = 0, images = 0, ips = 60, mesure = 0;
let lh = 7;
function vivre(dt, vite = 1) {
  const { peuple: P, paysage, figures, betes, carte } = monde;
  if (vite) tourner(dt * vite);
  if (choisi?.mort) choisi = null;
  // un nouveau camp s'installe : on dégage l'herbe et les arbres à cet endroit
  for (const c of P.camps) if (!c.voyage && !c.degage) { c.degage = true; if (c.id > 1) { paysage.degages.push({ x: c.x, z: c.z, R: 13 }); for (const q of [...paysage.parcelles.values()]) { const x = q.i * 32 - DEMI + 16, z = q.j * 32 - DEMI + 16; if (Math.hypot(x - c.x, z - c.z) < 34) { q.niveau = -1; } } } }
  // à ×100 une journée dure sept secondes : on garde une lumière de matinée pour que ça ne clignote pas
  const cible = vitesse >= 100 ? 10.5 : P.heure, ecart = ((cible - lh + 36) % 24) - 12; lh = Math.abs(ecart) < .6 ? cible : (lh + ecart * Math.min(dt * 3, 1) + 24) % 24;
  const nuit = eclairer(lh), mt = window.forceMeteo ?? meteo(P.t + P.reste, P.graine, monde.cfg.ciel), C = monde.ciel; C.suivre(mt, dt);
  const gris = Math.min(1, C.m.nuage * .55 + C.m.pluie * .35 + C.m.orage * .3 + C.m.brume * .5 + C.m.neige * .3), flash = C.voir(cam, dt, vitesse, jourLum);
  scene.background.lerp(GRIS.clone().multiplyScalar(.12 + jourLum * .88), gris * .8).lerp(FLASH, flash * .55); scene.fog.color.copy(scene.background);
  soleil.intensity *= 1 - gris * .78; hemi.intensity = hemi.intensity * (1 - gris * .4) + flash * 5;
  vent.value += dt * (1 + C.m.vent * 2.4); ventForce.value = .55 + C.m.vent * 1.9;
  monde.grottes?.voir(cam, paysage, P); const sais = mt.saison; if (sais !== saisonVue) { saisonVue = sais; paysage.saison = ["printemps", "ete", "automne", "hiver"][sais]; paysage.refaire(); }
  paysage.sol.emissive.setRGB(C.m.neige * .3 * (.3 + jourLum * .7), C.m.neige * .31 * (.3 + jourLum * .7), C.m.neige * .34 * (.3 + jourLum * .7)); paysage.sol.color.setScalar(1 - C.m.pluie * .3);
  if (etat === "region") piloter(dt);
  const loin = cam.position.distanceTo(ctl.target), epais = Math.max(C.m.brume * .85, C.m.pluie * .7, C.m.neige * .6, C.m.tempete * .4); scene.fog.near = (150 + loin * .8) * (1 - epais * .92); scene.fog.far = Math.max(60, (560 + loin * .6) * (1 - epais * .8));
  paysage.foules = P.camps.filter(c => c.gens.length && !c.voyage).map(c => ({ x: c.x, z: c.z, R: 8 })).concat(paysage.degages ?? []).filter(q => Math.hypot(q.x - cam.position.x, q.z - cam.position.z) < 90);
  paysage.voir(cam, ctl.target, dt, etat === "region" ? 7 : 22);
  frustum.setFromProjectionMatrix(mx.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  figures.voir(cam, dt, vitesse, nuit, choisi); betes.voir(frustum, cam, dt, Math.min(vitesse, 8)); monde.faune?.voir(frustum, cam, dt, Math.min(vitesse, 8)); try { monde.vie?.voir(cam, dt); } catch (e) { monde.vie = null; console.warn("vie", e); } try { sons.voir(dt, { cam, monde, mt: C.m, heure: lh }); } catch (e) { sons.muet = true; console.warn("son coupé", e); }
  if (etat !== "region") return;
  lent += dt; if (lent < .2) return; lent = 0;
  const hh = Math.floor(P.heure), mm = String(Math.floor(P.heure % 1 * 6) * 10).padStart(2, "0");
  $("date").textContent = `${dater(P.jour)} · ${hh} h${vitesse >= 100 ? "" : ` ${mm}`}`;
  $("age").textContent = `${monde.cfg.nom} · −${ilYa(monde, P.jour).toLocaleString("fr-FR")} ans`;
  const att = P.vivants.filter(p => p.grosse && P.jours(p) >= 80).length;
  $("ciel").textContent = `${P.heure >= 21 || P.heure < 6 ? "La nuit" : P.heure < 10 ? "Le matin" : P.heure < 17 ? "Le jour" : "Le soir"} · ${MOTS[P.cat]} · ${Math.round(-10 + mt.temp * 34)} °C · vent ${Math.round(mt.vent * 70)} km/h · ${SAISONS[mt.saison]} · ${P.vivants.length} personnes · ${P.camps.filter(c => c.gens.length).length} groupe${P.camps.filter(c => c.gens.length).length > 1 ? "s" : ""}${att ? ` · ${att} grossesse${att > 1 ? "s" : ""}` : ""}`;
  if (performance.now() > figee) liste(); fil(); carteEnCoin();
  if (technique) $("technique").textContent = `parcelles dessinées ${paysage.vues} · en mémoire ${paysage.parcelles.size} / ${(DEMI / 16) ** 2} · en attente ${paysage.attente} · habitants dessinés ${figures.dessines}/${P.vivants.length} · bêtes ${betes.dessines}/${betes.liste.length} · ${ips} img/s · ${(rendu.info.render.triangles / 1000 | 0)} k triangles`;
}
const horloge = new THREE.Clock();
function image() {
  requestAnimationFrame(image); const dt = Math.min(horloge.getDelta(), .1);
  if (window.fige) return;
  tournerAutres(); if (!$("nouvelles").hidden && (nouvellesT += dt) > 2) { nouvellesT = 0; dessinerNouvelles(); }
  if (etat === "changement" || !monde?.paysage) return;
  if (etat === "histoire") { ecran.image(dt); if (monde) tourner(dt); return; }
  if (monde?.rattrape && images++ % 30) return;                                    // pendant le calcul, on dessine à peine
  images++; mesure += dt; if (mesure > .5) { ips = Math.round(images / mesure); images = 0; mesure = 0; }
  if (etat === "menu" || etat === "plongee") {
    const p = espace.avancer(dt); rendu.render(espace.scene, espace.cam);
    if (monde && etat === "menu") { tourner(dt); if (!monde.rattrape && (lent += dt) > 1) { lent = 0; direMenu(); } }
    if (etat === "plongee") { $("brume").style.opacity = Math.max(0, Math.min(1, (p - .72) / .27)); if (p >= 1) arriver(); }
    return;
  }
  if (etat === "descente") descendre(dt);
  vivre(dt); rendu.render(scene, cam);
}
addEventListener("resize", () => { if (ecran) ecran.taille(); rendu.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); espace.taille(innerWidth, innerHeight); });
/* ---------- l'Histoire du jour : un autre écran, un autre monde ---------- */
let ecran = null;
async function histoire() {
  if (etat !== "menu" || (!ecran && $("histoire-go").disabled)) return;
  $("histoire-go").disabled = true;
  try { if (!ecran) { const { Ecran } = await import("./histoire.js"); ecran = new Ecran(rendu, () => { etat = "menu"; $("menu").hidden = false; if (monde) direMenu(); }); } }
  finally { $("histoire-go").disabled = false; }
  etat = "histoire"; $("menu").hidden = true; ecran.ouvrir();
}
$("histoire-go").onclick = histoire; if (location.hash === "#histoire") histoire();
window.ecran = () => ecran;
/* pour les essais : avancer le temps sans attendre l'écran */
window.essai = (n, dt = .05, vite = 1) => { for (let i = 0; i < n; i++) { if (etat === "menu" || etat === "plongee") { const p = espace.avancer(dt); if (etat === "plongee" && p >= 1) arriver(); continue; } if (etat === "descente") descendre(dt); vivre(dt, vite); } rendu.render(etat === "menu" || etat === "plongee" ? espace.scene : scene, etat === "menu" || etat === "plongee" ? espace.cam : cam); };
window.sauter = s => { monde.avance ??= monde.peuple.borne; vitesse = 8; monde.peuple.avancer(s); };
window.monde = () => monde; window.suivre = (id, dx = 2.2, dy = 1.3, dz = 2.8) => { const p = monde.peuple.gens[id]; choisi = null; glisse = null; const h = monde.carte.hauteur(p.x, p.z); ctl.target.set(p.x, h + .9, p.z); cam.position.set(p.x + dx, h + .9 + dy, p.z + dz); };
window.regler = regler;
window.voir = (i, d, y = .5) => { const c = monde.peuple.camps.filter(c => c.gens.length)[i]; choisi = null; glisse = null; const h = monde.carte.hauteur(c.x, c.z); ctl.target.set(c.x, h + 1, c.z); cam.position.set(c.x + d * .5, h + d * y, c.z + d); };
window.info = () => ({ etat, jour: monde.peuple.jour, h: monde.peuple.heure, vues: monde.paysage.vues, mem: monde.paysage.parcelles.size, att: monde.paysage.attente, tri: rendu.info.render.triangles, appels: rendu.info.render.calls, camps: monde.peuple.camps.filter(c => c.gens.length).map(c => c.gens.length + (c.voyage ? "v" : "")) });
charger().catch(e => { console.error(e); $("etat").textContent = "Chargement impossible"; });
image();
window.vue = (tx, ty, tz, cx, cy, cz) => { choisi = null; glisse = null; ctl.target.set(tx, ty, tz); cam.position.set(cx, cy, cz); };
