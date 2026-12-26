// ================================================================
// Prises envoyées par les clients (ma-prise.html) : échanges avec la
// base et format des fiches. Les prises ajoutées à la main sont, elles,
// dans prises.js.
//
// Parcours d'une prise :
//   ma-prise.html → prises/{id} (en attente, lisible par l'admin seul)
//   admin « Publier » → public/clones            (liste des fiches, 1 lecture)
//                     → public/clone-{id}        (peau du poisson, lue de près)
//                     → public/clone-photo-{id}  (photo, lue à l'ouverture de la fiche)
// Les poissons de prises.js se corrigent aussi dans l'admin : public/clones, champ « fiches ».
// ================================================================
const BASE = 'https://firestore.googleapis.com/v1/projects/lac-de-podensac/databases/(default)/documents';
const CLE = 'AIzaSyAa3VmJepGZa7tcqWZ5Q3-qB-lkumfLmuA';

export const NOMS = {
  commune: 'Carpe commune', miroir: 'Carpe miroir', lineaire: 'Carpe linéaire', koi: 'Carpe koï', amour: 'Amour blanc',
  brochet: 'Brochet', sandre: 'Sandre', perche: 'Perche', bass: 'Black-bass', silure: 'Silure', baeri: 'Esturgeon baeri', noir: 'Esturgeon noir',
};
// Coefficient de forme (poids en g × 100 / longueur³ en cm) : sert à estimer une longueur ou un embonpoint
export const CONDITION = { commune: 1.8, miroir: 2, lineaire: 2, koi: 1.8, amour: 1.3, brochet: .75, sandre: 1, perche: 1.5, bass: 1.6, silure: .75, baeri: .6, noir: .6 };

const nombre = (v, a, b, d = 0) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const texte = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().slice(0, n);
export const idValide = id => /^[a-z0-9]{16}$/.test(id);
export const imageValide = s => typeof s === 'string' && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(s);

/** Réglages de forme de l'admin (champ `s` d'une fiche) : multiplicateurs, 1 = comme à l'origine. */
export const REGLAGES = [
  { nom: 'Hauteur de la tête', min: .7, max: 1.4 }, { nom: 'Hauteur au milieu du corps', min: .6, max: 1.6 }, { nom: 'Hauteur à l\'arrière du corps', min: .6, max: 1.6 },
  { nom: 'Épaisseur du corps', min: .6, max: 1.6 }, { nom: 'Taille de la queue', min: .5, max: 1.6 }, { nom: 'Taille du poisson dans le lac', min: .6, max: 1.6 }, { nom: 'Luminosité', min: .5, max: 1.6 },
];
const champsAdmin = f => ({
  ...(Array.isArray(f.s) && f.s.some(v => v !== 1) ? { s: REGLAGES.map((r, i) => nombre(f.s[i], r.min, r.max, 1)) } : {}),
  ...(f.l > 0 && f.l < 100 ? { l: Math.round(f.l) } : {}),       // poste choisi dans l'admin : remplace l'endroit donné
});
const jour = d => (/^20\d\d-\d\d(-\d\d)?$/.test(d) ? d : '');

/** Corrections d'un poisson de prises.js, au même format que les fiches des clients. `c` : caché. */
export function nettoyerFiche(f) {
  if (!f || !Object.hasOwn(NOMS, f.e)) return null;
  return { e: f.e, n: texte(f.n, 40), d: jour(f.d), p: nombre(f.p, 0, 150), t: nombre(f.t, 0, 300), m: texte(f.m, 200), a: texte(f.a, 60), ...champsAdmin(f), ...(f.c ? { c: 1 } : {}) };
}
/** Fiche de départ d'un poisson de prises.js. */
export const ficheDe = p => nettoyerFiche({ e: p.espece, n: p.pecheur, d: p.date, p: p.kg, t: p.cm, m: p.mot, a: p.appat, l: p.poste });

/** Remet une fiche au propre : tout ce qui vient de la base passe par ici. Renvoie null si elle est inutilisable. */
export function nettoyer(f) {
  if (!f || !idValide(f.id) || !Object.hasOwn(NOMS, f.e)) return null;
  return {
    id: f.id, n: texte(f.n, 40) || 'Un pêcheur', e: f.e, d: jour(f.d),
    p: nombre(f.p, 0, 150), t: nombre(f.t, 0, 300), m: texte(f.m, 200), a: texte(f.a, 60),
    ...champsAdmin(f),
    x: nombre(f.x, -565, 565), z: nombre(f.z, -147, 147),
    g: Array.from({ length: f.g && [9, 6].includes(f.g.length) ? f.g.length : 3 }, (_, i) => nombre(f.g && f.g[i], .5, 1.6, 1)),   // corpulence à chaque repère (3 puis 6 pour les premières prises)
    ...(Array.isArray(f.q) && f.q.length > 4 && f.q.length < 51 ? { q: f.q.map(p => [nombre(p && p[0], -1, 0, -.4), nombre(p && p[1], -.5, .5)]) } : {}),   // queue dessinée à la main
  };
}
export const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), v => (v % 36).toString(36)).join('');

/** « Poste 4 » → « Près du poste 4 » */
export const presDe = nom => (/^Poste/.test(nom) ? 'Près du p' + nom.slice(1) : 'Près de ' + nom);
/** Longueur en cm, estimée d'après le poids si le pêcheur ne l'a pas donnée. */
export const longueur = f => f.t || (f.p ? Math.cbrt(f.p * 1e5 / CONDITION[f.e]) : 0);
/** Embonpoint : 1 = poisson moyen de son espèce. */
export const embonpoint = f => (f.t && f.p ? Math.min(1.25, Math.max(.8, Math.sqrt(f.p * 1e5 / f.t ** 3 / CONDITION[f.e]))) : 1);

export async function lirePublic(doc) {
  const r = await fetch(`${BASE}/public/${doc}?key=${CLE}`);
  if (r.status === 404) return {};
  if (!r.ok) throw new Error('Lecture impossible : HTTP ' + r.status);
  return Object.fromEntries(Object.entries((await r.json()).fields || {}).map(([k, v]) => [k, v.stringValue]));
}
/** Contenu de public/clones : `liste` des prises de clients, `fiches` corrigées des poissons de prises.js. */
export const lireClones = d => ({
  liste: JSON.parse(d.liste || '[]').map(nettoyer).filter(Boolean),
  fiches: Object.fromEntries(Object.entries(JSON.parse(d.fiches || '{}')).map(([id, f]) => [id, nettoyerFiche(f)]).filter(([id, f]) => f && /^\d+$/.test(id))),
});
/** Clones de clients en double avec un poisson de prises.js : jamais montrés aux visiteurs (l'admin les voit toujours, pour les supprimer). */
const DOUBLONS = ['7rd9cjrfamq33mqe'];      // même photo que le n° 29
export const lireLac = async () => { const l = lireClones(await lirePublic('clones')); return { ...l, liste: l.liste.filter(f => !DOUBLONS.includes(f.id)) }; };
export async function lireImage(id, quoi) {
  if (!idValide(id)) return null;
  const s = (await lirePublic((quoi === 'photo' ? 'clone-photo-' : 'clone-') + id))[quoi];
  return imageValide(s) ? s : null;
}
/** Les règles autorisant l'envoi des prises sont-elles publiées ? (prises/version-regles n'existe pas : 404 = oui, 403 = non, autre = on ne sait pas) */
export async function envoiOuvert() {
  try { const s = (await fetch(`${BASE}/prises/version-regles?key=${CLE}`)).status; return s === 404 ? true : s === 403 ? false : null; } catch { return null; }
}
export async function envoyer(fiche, texture, photo) {
  const nom = `projects/lac-de-podensac/databases/(default)/documents/prises/${fiche.id}`;
  const champs = { statut: 'attente', fiche: JSON.stringify(fiche), texture, photo };
  const r = await fetch(`${BASE}:commit?key=${CLE}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes: [{
      update: { name: nom, fields: Object.fromEntries(Object.entries(champs).map(([k, v]) => [k, { stringValue: v }])) },
      updateTransforms: [{ fieldPath: 'creeLe', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false },
    }] }),
  });
  if (!r.ok) throw Object.assign(new Error('Envoi refusé : HTTP ' + r.status), { statut: r.status });
}

// ── Mes prises : gardées sur l'appareil du pêcheur, pour qu'il voie nager son poisson tout de suite ──
const CASE = 'lac_mes_prises';
export function mesPrises() {
  try {
    return JSON.parse(localStorage.getItem(CASE) || '[]')
      .map(p => ({ fiche: nettoyer(p.fiche), texture: p.texture, photo: p.photo, envoyee: !!p.envoyee }))
      .filter(p => p.fiche && imageValide(p.texture));
  } catch { return []; }
}
export function garder(prise) {
  let liste = [prise, ...mesPrises().filter(p => p.fiche.id !== prise.fiche.id)].slice(0, 5);
  while (liste.length) {
    try { localStorage.setItem(CASE, JSON.stringify(liste)); return true; } catch { liste = liste.slice(0, -1); }
  }
  return false;
}
export function oublier(id) {
  try { localStorage.setItem(CASE, JSON.stringify(mesPrises().filter(p => p.fiche.id !== id))); } catch { /* navigation privée */ }
}
