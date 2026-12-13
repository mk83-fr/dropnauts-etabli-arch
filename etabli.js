// Établi Arch+ — Dropnauts
// Ajoute 10 pièces à l'établi Arch (Vaisseau › pont des véhicules) : 2 coques, 2 trains de roulement, 2 tourelles,
// 2 armes principales et 2 armes secondaires, avec leurs modèles 3D, leurs statistiques et leurs noms en français.
import { MODELES, CATALOGUE } from "./pieces.js?v=1.0.1";

const VERSION = "1.0.1";
const SLOTS = ["primary", "turret", "secondary", "hull", "mobility"];

// ---------- modèles 3D (même format que les autres mods de Mickael) ----------
const NFS = ["round", "rTop", "seg", "rings", "open", "center", "uvWhole", "rx", "ry", "rz", "sx", "sy", "sz", "tension", "radial"];
const options = (p) => { const o = {}; for (const k of NFS) if (p[k] != null) o[k] = p[k]; return o; };
const arr = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;

function roues(r) {
  const parts = r.parts || [], groupes = new Map();
  for (const p of parts) {
    if (p.op !== "cyl" || p.tile !== "pneu" || Math.abs((p.rx || 0) - Math.PI / 2) > .05 || Math.abs(p.z || 0) < .3) continue;
    const x = p.x || 0, y = p.y || 0, z = p.z || 0;
    let w = p.h, R = p.r;
    for (const q of parts) {
      if ((q.x || 0) !== x || (q.y || 0) !== y || (q.z || 0) !== z) continue;
      if (q.op === "cyl" && q.tile === "jante") w = Math.max(w, q.h);
      if (q.op === "torus" && q.tile === "pneu") { w = Math.max(w, q.tube * 2); R = Math.max(R, q.r + q.tube); }
    }
    const cle = [arr(Math.abs(z)), arr(R), arr(w)].join("|");
    let g = groupes.get(cle);
    if (!g) groupes.set(cle, g = { tiles: ["pneu", "jante"].filter((t) => r.tiles && r.tiles[t]), pts: [], z: Math.abs(z), w, r: R });
    if (!g.pts.some((c) => c[0] === x && c[1] === y)) g.pts.push([x, y]);
  }
  const sortie = [];
  for (const g of groupes.values()) for (let i = 0; i < g.pts.length; i += 8) sortie.push({ ...g, pts: g.pts.slice(i, i + 8) });
  return sortie;
}

function modele(id, r, bbox) {
  const listeRoues = r.wheel ? r.wheel : roues(r);
  return {
    id, name: id, bbox,
    build(n) {
      if (r.origin) n.origin = [r.origin[0], r.origin[1]];
      // le jeu refuse plus de 16 textures : on ne déclare que celles que le modèle utilise
      const utiles = new Set(r.parts.map((p) => p.tile).filter((t) => t != null));
      for (const g of listeRoues) for (const t of g.tiles || []) utiles.add(t);
      const tuiles = new Map();
      for (const [nom, t] of Object.entries(r.tiles || {})) {
        if (!utiles.has(nom)) continue;
        tuiles.set(nom, n.tile(nom, (l) => { l.fill(t.color ?? 8421504); for (const [c, ...d] of t.fx || []) l[c](...d); }, t.mat ? { mat: t.mat } : null));
      }
      for (const p of r.parts) {
        const t = tuiles.get(p.tile), o = options(p), x = p.x || 0, y = p.y || 0, z = p.z || 0;
        switch (p.op) {
          case "box": n.box(t, p.w, p.h, p.d, x, y, z, o); break;
          case "rbox": n.rbox(t, p.w, p.h, p.d, x, y, z, o); break;
          case "cyl": n.cyl(t, p.r, p.h, x, y, z, o); break;
          case "cone": n.cone(t, p.r, p.h, x, y, z, o); break;
          case "sphere": n.sphere(t, p.r, x, y, z, o); break;
          case "torus": n.torus(t, p.r, p.tube, x, y, z, o); break;
          case "pipe": n.pipe(t, p.pts, p.radius, o); break;
          case "lathe": n.lathe(t, p.profile, x, y, z, o); break;
        }
      }
      if (listeRoues.length) { const w = n.wheel || (n.wheel = []); for (const g of listeRoues) w.push(g.belt ? { ...g } : { tiles: g.tiles, pts: g.pts, z: g.z, w: g.w, r: g.r }); }
    },
  };
}

// taille réelle d'un modèle : le jeu le met à l'échelle min(bbox / taille), donc bbox = taille garde ses dimensions
function tourne(p, [x, y, z]) {
  const rx = p.rx || 0, ry = p.ry || 0, rz = p.rz || 0;
  let a = [x, y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  a = [a[0] * Math.cos(ry) + a[2] * Math.sin(ry), a[1], -a[0] * Math.sin(ry) + a[2] * Math.cos(ry)];
  return [a[0] * Math.cos(rz) - a[1] * Math.sin(rz), a[0] * Math.sin(rz) + a[1] * Math.cos(rz), a[2]];
}
function taille(r) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const add = (q) => { for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], q[i]); mx[i] = Math.max(mx[i], q[i]); } };
  for (const p of r.parts || []) {
    const c = !!p.center; let lo, hi;
    switch (p.op) {
      case "box": case "rbox": lo = [-p.w / 2, c ? -p.h / 2 : 0, -p.d / 2]; hi = [p.w / 2, c ? p.h / 2 : p.h, p.d / 2]; break;
      case "cyl": case "cone": lo = [-p.r, c ? -p.h / 2 : 0, -p.r]; hi = [p.r, c ? p.h / 2 : p.h, p.r]; break;
      case "sphere": lo = [-p.r, -p.r, -p.r]; hi = [p.r, p.r, p.r]; break;
      case "torus": { const R = p.r + p.tube; lo = [-R, -R, -p.tube]; hi = [R, R, p.tube]; break; }
      case "pipe": for (const q of p.pts) add(q); continue;
      case "lathe": { const R = Math.max(...p.profile.map((q) => q[0])), H = Math.max(...p.profile.map((q) => q[1])); lo = [-R, 0, -R]; hi = [R, H, R]; break; }
      default: continue;
    }
    for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) {
      const q = tourne(p, [x, y, z]); add([q[0] + (p.x || 0), q[1] + (p.y || 0), q[2] + (p.z || 0)]);
    }
  }
  return mx.map((v, i) => Math.round((v - mn[i]) * 1000) / 1000);
}
const TAILLE = {};
for (const [id, r] of Object.entries(MODELES)) TAILLE[id] = taille(r);

// ---------- textes français des nouvelles pièces ----------
// Le jeu n'a pas de texte pour ces pièces : l'établi affiche leur clé (p.arch.part.<emplacement>.<pièce>),
// que l'on remplace à l'écran par le nom et la description en français.
const TEXTES = {};
for (const s of SLOTS) for (const [k, v] of Object.entries(CATALOGUE[s] || {})) {
  TEXTES[`p.arch.part.${s}.${k}`] = v.nom;
  TEXTES[`p.arch.desc.${s}.${k}`] = v.desc;
}
// le jeu met parfois le nom en minuscules (« Coque lourde, chenilles, … ») : on reconnaît la clé quelle que soit la casse
const MIN = Object.fromEntries(Object.entries(TEXTES).map(([k, v]) => [k.toLowerCase(), v]));
const MOTIF = new RegExp(Object.keys(TEXTES).map((k) => k.replace(/\./g, "\\.")).sort((a, b) => b.length - a.length).join("|"), "gi");
const traduire = (s) => s.replace(MOTIF, (k) => TEXTES[k] ?? MIN[k.toLowerCase()].toLowerCase());
function traduireNoeud(racine) {
  if (racine.nodeType === 3) { if (racine.data.includes("p.arch.")) { const v = traduire(racine.data); if (v !== racine.data) racine.data = v; } return; }
  if (racine.nodeType !== 1) return;
  const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = racine; n; n = marche.nextNode()) {
    if (n.nodeType === 3) { if (n.data.includes("p.arch.")) { const v = traduire(n.data); if (v !== n.data) n.data = v; } continue; }
    for (const a of n.attributes || []) if (a.value.includes("p.arch.")) { const v = traduire(a.value); if (v !== a.value) n.setAttribute(a.name, v); }
  }
}

export default function setup(api) {
  const etat = window.__etabliArch = { version: VERSION, modeles: 0, pieces: 0, erreurs: [] };

  for (const [id, r] of Object.entries(MODELES)) {
    try { api.registerRecipe(id, modele(id, r, TAILLE[id])); etat.modeles++; } catch (err) { etat.erreurs.push(String(err?.message || err)); }
  }

  // --- on retrouve le catalogue des pièces de l'établi (interne au jeu) :
  // la fonction « compose » du véhicule Arch valide chaque pièce en la cherchant dans ce catalogue ;
  // une pièce au nom inconnu fait lire une propriété absente, que l'on intercepte une seule fois.
  let catalogue = null;
  const trouverCatalogue = () => {
    const arch = (api.getTable("VEHICLES") || {}).arch;
    if (!arch || typeof arch.compose !== "function") return null;
    const CLE = "__etabliArchCapture", vus = [];
    Object.defineProperty(Object.prototype, CLE, { configurable: true, get() { vus.push(this); return undefined; } });
    try { arch.compose({ arch: Object.fromEntries(SLOTS.map((s) => [s, CLE])) }); } finally { delete Object.prototype[CLE]; }
    const parSlot = {};
    for (const o of vus) {
      if (o.medium && o.heavy && o.light) parSlot.hull = o;
      else if (o.wheels && o.tracks) parSlot.mobility = o;
      else if (o.none && o.light && o.heavy) parSlot.turret = o;
      else if (o.vCannon && o.vMg) parSlot.primary = o;
      else if (o.none && o.vPintleAt) parSlot.secondary = o;
    }
    return SLOTS.every((s) => parSlot[s]) ? parSlot : null;
  };
  const ajoutees = [];
  const ajouterPieces = () => {
    for (const s of SLOTS) for (const [k, v] of Object.entries(CATALOGUE[s] || {})) {
      if (catalogue[s][k]) continue;
      const { nom, desc, ...piece } = v;
      piece.bbox = TAILLE[piece.prop];
      catalogue[s][k] = piece; ajoutees.push([s, k]); etat.pieces++;
    }
  };
  let essais = 0;
  const attente = setInterval(() => {
    try {
      catalogue = trouverCatalogue();
      if (catalogue) { clearInterval(attente); ajouterPieces(); }
      else if (++essais > 3000) { clearInterval(attente); etat.erreurs.push("établi Arch introuvable"); }
    } catch (err) { clearInterval(attente); etat.erreurs.push("établi : " + (err?.message || err)); }
  }, 200);

  // --- noms français à l'écran (boutons, info-bulles, fiches)
  traduireNoeud(document.body);
  const obs = new MutationObserver((liste) => {
    for (const m of liste) {
      if (m.type === "characterData") traduireNoeud(m.target);
      else if (m.type === "attributes") traduireNoeud(m.target);
      else for (const n of m.addedNodes) traduireNoeud(n);
    }
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-tip-html"] });

  return () => {
    clearInterval(attente);
    obs.disconnect();
    if (catalogue) for (const [s, k] of ajoutees) delete catalogue[s][k];
    delete window.__etabliArch;
  };
}
