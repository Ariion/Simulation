/* Où le monde est gardé. Il suit l'horloge réelle depuis sa naissance (monde.config.js) : tout appareil
   retrouve la même histoire. Les sauvegardes évitent de tout recalculer et gardent les appareils d'accord.
   Trois endroits : la base partagée de la page, un fichier etat.json tenu à jour par un serveur, le navigateur. */
import { GENESE, VERSION } from "./monde.config.js";
const CLE = g => `monde.direct.${VERSION}.${g}`;
const delai = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(() => ok(null), ms))]);
export const maintenant = (ms = Date.now()) => 210 + Math.max(0, ms - GENESE) / 1000;     // en secondes de leur temps ; ils s'éveillent à 7 h

const flux = async (octets, T) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(new T("gzip"))).arrayBuffer());
export async function tasser(texte) { const o = await flux(new TextEncoder().encode(texte), CompressionStream); let s = ""; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); }
export async function detasser(code) { return new TextDecoder().decode(await flux(Uint8Array.from(atob(code), c => c.charCodeAt(0)), DecompressionStream)); }
export const emballer = async (graine, borne) => ({ genese: GENESE, v: VERSION, graine, t: borne.t, data: await tasser(JSON.stringify(borne)) });
export const valide = (s, graine) => !!s && s.genese === GENESE && s.v === VERSION && s.graine === graine && s.t <= maintenant() + 5 && typeof s.data === "string";

export async function ouvrir(graine) {
  let doc = null, ecriture = false, derniere = -1;
  const lus = [];
  try { lus.push(JSON.parse(localStorage.getItem(CLE(graine)))); } catch { /* navigation privée */ }
  try { const r = await delai(fetch("etat.json", { cache: "no-store" }), 6000); if (r?.ok) lus.push(await r.json()); } catch { /* pas de serveur qui écrit */ }
  try { const base = await delai(window.claude?.use?.("db") ?? Promise.resolve(null), 11000); if (base) { doc = base.doc(`monde/g${graine}`); const s = await delai(doc.get(), 9000); if (s?.exists) lus.push(s.data()); } } catch (e) { console.warn("base partagée injoignable", e?.code ?? e); doc = null; }
  let etat = null;
  for (const s of lus.filter(s => valide(s, graine)).sort((a, b) => b.t - a.t)) try { etat = JSON.parse(await detasser(s.data)); derniere = s.t; break; } catch (e) { console.warn("sauvegarde illisible", e); }
  return {
    etat, get partage() { return !!doc; },
    /* On ne garde que les états pris à minuit : ils redonnent exactement la même suite.
       Si un autre appareil a déjà écrit ce minuit (ou un plus récent), c'est lui qui fait foi : on le renvoie. */
    async garder(peuple) {
      const borne = peuple.borne; if (!borne || borne.t <= derniere || ecriture) return null;
      ecriture = true; derniere = borne.t; let autre = null;
      try {
        const s = await emballer(graine, borne);
        if (doc) try {
          const d = await doc.get(), v = d?.exists ? d.data() : null;
          if (valide(v, graine) && v.t >= s.t) { if (v.data !== s.data) { autre = JSON.parse(await detasser(v.data)); derniere = v.t; Object.assign(s, v); } }
          else if (s.data.length < 240000) await doc.set(s);
        } catch (e) { if (e?.code && e.code !== "unavailable") doc = null; }
        try { localStorage.setItem(CLE(graine), JSON.stringify(s)); } catch { /* plein ou interdit */ }
      } finally { ecriture = false; }
      return autre;
    },
  };
}
