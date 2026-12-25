// ================================================================
// Décor du lac placé par Geoffrey dans l'admin (« 🌿 Décor ») : arbres,
// algues, rochers… Un seul document, public/decor, champ `liste` (JSON) :
//   { id, t: type, a: latitude, o: longitude, k: taille en m, r: orientation en degrés depuis l'est, sens horaire, n: nom facultatif }
// Partagé par l'admin (js/admin-decor.js) et par la visite 3D (decor-3d.js).
// ================================================================
// `solide` : rayon (en part de la taille) que la carpe contourne au lieu de traverser
export const TYPES = {
  immerge: { nom: 'Arbre immergé', aide: 'Arbre mort debout, entièrement sous l\'eau', signe: '🌳', min: 2, max: 15, k: 6, mesure: 'Hauteur', solide: .05 },
  emerge: { nom: 'Arbre qui dépasse', aide: 'Arbre dont le haut sort de l\'eau', signe: '🌲', min: 4, max: 20, k: 10, mesure: 'Hauteur', solide: .045 },
  couche: { nom: 'Arbre couché', aide: 'Arbre tombé, posé sur le fond', signe: '🪵', min: 2, max: 15, k: 7, mesure: 'Longueur', tourne: true },
  souche: { nom: 'Souche', aide: 'Pied d\'arbre et ses racines', signe: '🟤', min: .5, max: 3, k: 1.4, mesure: 'Largeur', solide: .3 },
  algues: { nom: 'Algues', aide: 'Un herbier, plus ou moins étendu', signe: '🌿', min: 2, max: 25, k: 8, mesure: 'Largeur' },
  potamot: { nom: 'Potamot', aide: 'Longues tiges à grandes feuilles, jusqu\'à la surface si l\'eau est peu profonde', signe: '🍃', min: 2, max: 25, k: 6, mesure: 'Largeur' },
  nenuphars: { nom: 'Nénuphars', aide: 'Feuilles en surface et leurs tiges', signe: '🍀', min: 2, max: 25, k: 7, mesure: 'Largeur' },
  rochers: { nom: 'Pierres', aide: 'Un tas de pierres ou de rochers', signe: '🪨', min: 1, max: 10, k: 3, mesure: 'Largeur', solide: .4, tourne: true },
  ponton: { nom: 'Ponton flottant', aide: 'Flotteurs carrés, bords en aluminium, dessus crème', signe: '🟫', min: 2, max: 20, k: 5, mesure: 'Longueur', tourne: true },
  voiture: { nom: 'Vieille voiture', aide: 'Carcasse d\'une voiture ancienne', signe: '🚗', min: 3, max: 6, k: 4.2, mesure: 'Longueur', solide: .3, tourne: true },
  barque: { nom: 'Barque coulée', aide: 'Vieille barque en bois au fond', signe: '🛶', min: 2.5, max: 7, k: 4, mesure: 'Longueur', solide: .25, tourne: true },
};
export const MAX_DECOR = 200;

const nombre = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
/** Remet la liste au propre : tout ce qui vient de la base ou de l'appareil passe par ici. */
export function lireDecor(json) {
  let l; try { l = JSON.parse(json || '[]'); } catch { return []; }
  if (!Array.isArray(l)) return [];
  return l.filter(e => e && Object.hasOwn(TYPES, e.t) && /^[a-z0-9]{6}$/.test(e.id) && Math.abs(e.a - 44.654) < .02 && Math.abs(e.o + .351) < .02).slice(0, MAX_DECOR).map(e => ({
    id: e.id, t: e.t, a: +(+e.a).toFixed(6), o: +(+e.o).toFixed(6), k: nombre(e.k, TYPES[e.t].min, TYPES[e.t].max, TYPES[e.t].k), r: Math.round(nombre(e.r, 0, 360, 0)),
    ...(e.n ? { n: String(e.n).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().slice(0, 40) } : {}),
  }));
}
// Essai avant enregistrement : l'admin garde la liste sur l'appareil et ouvre carte-3d.html?essai
export const CASE_ESSAI = 'lac_decor_essai';
