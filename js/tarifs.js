// ================================================================
// Grille tarifaire — source unique des prix du site
//
// Les prix se modifient dans l'admin (bouton « 💶 Tarifs »), qui les
// enregistre dans le document Firestore public/tarifs (champ « json »).
// Ce fichier contient les valeurs par défaut (utilisées si le document
// n'existe pas encore ou si le réseau ne répond pas), lit le document,
// puis :
//   - remplace le texte de chaque élément [data-tarif="section.cle"]
//     (ex. <span data-tarif="peche.demi">15</span> €) ;
//   - met à jour les anciennes variables globales (TARIFS_NUITS…) ;
//   - envoie l'événement « lac:tarifs » (formulaire de réservation…).
// Lecture via l'API REST de Firestore : pas besoin du SDK Firebase.
// ================================================================
(function (root) {
  'use strict';

  const SCHEMA = [
    { key: 'peche', titre: 'Pêche (par pêcheur)', emoji: '🎣', items: [
      { k: 'demi', label: 'Demi-journée' },
      { k: 'jour', label: 'Journée (lever → coucher du soleil)' },
      { k: 'n1', label: '24 heures (12 h → 12 h)' },
      { k: 'n2', label: '48 heures' },
      { k: 'n3', label: '72 heures' },
      { k: 'n4', label: '96 heures' },
      { k: 'n5', label: '120 heures' },
      { k: 'n6', label: '144 heures' },
      { k: 'n7', label: '1 semaine (168 heures)' },
      { k: 'nsup', label: 'Nuit en plus après 1 semaine', unite: '/ nuit' },
    ] },
    { key: 'accompagnant', titre: 'Accompagnant (non pêcheur)', emoji: '👫', items: [
      { k: 'demi', label: 'Demi-journée', unite: '/ pers.' },
      { k: 'jour', label: 'Journée', unite: '/ pers.' },
      { k: 'nuit', label: 'Par nuit (24 h)', unite: '/ pers. / nuit' },
    ] },
    { key: 'canne4', titre: '4e canne (3 incluses)', emoji: '🎣', items: [
      { k: 'jour', label: 'Journée' },
      { k: 'nuit', label: 'Par nuit (24 h)', unite: '/ nuit' },
    ] },
    { key: 'groupe', titre: 'Groupes dès 5 pêcheurs', emoji: '👥', items: [
      { k: 'demi', label: 'Demi-journée', unite: '/ pêcheur' },
      { k: 'jour', label: 'Journée', unite: '/ pêcheur' },
      { k: 'nuit', label: 'Par nuit (24 h)', unite: '/ pêcheur / nuit' },
    ] },
    { key: 'cartesNuits', titre: 'Cartes nuitées', emoji: '🌙', items: [
      { k: 'c5', label: 'Carte 5 nuitées' },
      { k: 'c10', label: 'Carte 10 nuitées' },
      { k: 'c20', label: 'Carte 20 nuitées' },
    ] },
    { key: 'cartesJours', titre: 'Cartes journées', emoji: '🌤️', items: [
      { k: 'c5', label: 'Carte 5 journées' },
      { k: 'c10', label: 'Carte 10 journées' },
      { k: 'c20', label: 'Carte 20 journées' },
    ] },
    { key: 'barque', titre: 'Barque sans pêche', emoji: '🚣', items: [
      { k: 'demi', label: 'Demi-journée, moteur + batterie' },
      { k: 'jour', label: 'Journée, moteur + batterie' },
    ] },
    { key: 'barquePoste', titre: 'Supplément barque avec poste de pêche', emoji: '⛵', items: [
      { k: 'j1', label: '1 jour', unite: '/ jour' },
      { k: 'j2', label: '2 jours', unite: '/ jour' },
      { k: 'j3', label: '3 jours et plus', unite: '/ jour' },
    ] },
    { key: 'canoe', titre: 'Canoë', emoji: '🛶', items: [
      { k: 'demi', label: 'Demi-journée' },
      { k: 'jour', label: 'Journée' },
    ] },
    { key: 'emplacement', titre: 'Tente, van, camping-car', emoji: '⛺', items: [
      { k: 'nuit', label: 'Emplacement', unite: '/ nuit' },
    ] },
    { key: 'bbq', titre: 'Emplacement barbecue', emoji: '🔥', items: [
      { k: 'personne', label: 'Emplacement', unite: '/ personne' },
      { k: 'barnum', label: 'Barnum 3 × 3 m', unite: "l'unité" },
      { k: 'tables', label: 'Table pliante', unite: "l'unité" },
      { k: 'bancs', label: 'Banc pliant', unite: "l'unité" },
      { k: 'glaciere', label: 'Glacière 50 L', unite: '/ jour' },
      { k: 'bluetooth', label: 'Enceinte Bluetooth', unite: '/ jour' },
      { k: 'brasero', label: 'Brasero', unite: '/ jour' },
    ] },
    { key: 'materiel', titre: 'Location de matériel', emoji: '🧰', items: [
      { k: 'sondeur-live', label: 'Sondeur live', unite: '/ jour' },
      { k: 'canne-carnassier', label: 'Canne carnassier + leurres', unite: '/ jour' },
      { k: 'canne-carpe-bat', label: 'Canne carpe batterie', unite: '/ jour' },
      { k: 'canne-coup', label: 'Canne au coup + 1 ligne', unite: '/ jour' },
      { k: 'canne-coup-mat', label: 'Canne au coup + matériel complet', unite: '/ jour' },
      { k: 'batterie-lithium', label: 'Batterie lithium', unite: '/ jour' },
      { k: 'moteur-electrique', label: 'Moteur électrique', unite: '/ jour' },
      { k: 'epuisette', label: 'Épuisette', unite: '/ jour' },
      { k: 'tapis', label: 'Tapis de réception', unite: '/ jour' },
      { k: 'toilettes-seches', label: 'Kit toilettes sèches', unite: '/ jour',
        note: 'Rappel : un kit est obligatoire sur les postes 1 à 6. Soit vous avez le vôtre, soit vous devez en louer un à l\'accueil.' },
    ] },
  ];

  const DEFAUT = {
    peche: { demi: 15, jour: 20, n1: 35, n2: 70, n3: 90, n4: 110, n5: 130, n6: 150, n7: 170, nsup: 20 },
    accompagnant: { demi: 5, jour: 5, nuit: 10 },
    canne4: { jour: 10, nuit: 10 },
    groupe: { demi: 10, jour: 15, nuit: 25 },
    cartesNuits: { c5: 160, c10: 300, c20: 550 },
    cartesJours: { c5: 95, c10: 180, c20: 350 },
    barque: { demi: 20, jour: 30 },
    barquePoste: { j1: 30, j2: 20, j3: 15 },
    canoe: { demi: 15, jour: 20 },
    emplacement: { nuit: 15 },
    bbq: { personne: 5, barnum: 30, tables: 10, bancs: 5, glaciere: 10, bluetooth: 10, brasero: 30 },
    materiel: {
      'sondeur-live': 30, 'canne-carnassier': 20, 'canne-carpe-bat': 20, 'canne-coup': 20,
      'canne-coup-mat': 20, 'batterie-lithium': 10, 'moteur-electrique': 10, 'epuisette': 10,
      'tapis': 10, 'toilettes-seches': 10,
    },
  };

  const CACHE_KEY = 'lac_tarifs_v1';
  const REST_URL = 'https://firestore.googleapis.com/v1/projects/lac-de-podensac/databases/(default)/documents/public/tarifs?key=AIzaSyAa3VmJepGZa7tcqWZ5Q3-qB-lkumfLmuA';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // Valeurs enregistrées par-dessus les valeurs par défaut (une clé ajoutée
  // plus tard dans le code garde sa valeur par défaut).
  function merge(saved) {
    const out = clone(DEFAUT);
    if (!saved || typeof saved !== 'object') return out;
    Object.keys(out).forEach(sec => {
      const s = saved[sec];
      if (!s || typeof s !== 'object') return;
      Object.keys(out[sec]).forEach(k => {
        const v = Number(s[k]);
        if (s[k] !== '' && s[k] != null && isFinite(v) && v >= 0) out[sec][k] = v;
      });
    });
    return out;
  }

  function fmt(v) {
    const n = Number(v);
    if (!isFinite(n)) return '';
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',');
  }

  function val(T, path) {
    const i = path.indexOf('.');
    if (i < 0) return undefined;
    const sec = T[path.slice(0, i)];
    return sec ? sec[path.slice(i + 1)] : undefined;
  }

  let current = merge(null);
  try { const c = root.localStorage && localStorage.getItem(CACHE_KEY); if (c) current = merge(JSON.parse(c)); } catch (e) {}

  function nuitsTable(T) {
    const t = {};
    for (let n = 1; n <= 7; n++) t[n] = T.peche['n' + n];
    return t;
  }

  // Compatibilité avec le code existant (postes.js, admin…)
  function applyGlobals(T) {
    root.TARIFS_NUITS = nuitsTable(T);
    root.TARIF_JOUR = T.peche.jour;
    root.TARIF_DEMI = T.peche.demi;
    root.TARIF_ACCOMPAGNANT = clone(T.accompagnant);
    const mat = root.LOCATION_MATERIEL;
    if (Array.isArray(mat)) mat.forEach(m => { if (T.materiel[m.id] != null) m.prix_jour = T.materiel[m.id]; });
    const postes = root.POSTES;
    if (Array.isArray(postes)) postes.forEach(p => { p.prix_demi = T.peche.demi; p.prix_jour = T.peche.jour; p.prix_nuit = T.peche.n1; });
  }

  function applyDom(T, scope) {
    if (typeof document === 'undefined') return;
    const root = scope || document;
    // data-mult : multiple d'un tarif (ex. accompagnant × 3 nuits)
    root.querySelectorAll('[data-tarif]').forEach(el => {
      const v = val(T, el.getAttribute('data-tarif'));
      const m = Number(el.getAttribute('data-mult') || 1);
      if (v != null) el.textContent = fmt(Math.round(v * m * 100) / 100);
    });
    // data-remise="cartesNuits.c5:peche.n1:5" → économie de la carte en %
    root.querySelectorAll('[data-remise]').forEach(el => {
      const [carte, ref, nb] = el.getAttribute('data-remise').split(':');
      const c = val(T, carte), r = val(T, ref) * Number(nb);
      const pct = r > 0 ? Math.round((1 - c / r) * 100) : 0;
      el.textContent = pct > 0 ? `(-${pct}%)` : '';
    });
  }

  function apply() {
    applyGlobals(current);
    applyDom(current);
    if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('lac:tarifs', { detail: current }));
  }

  // Appelé par l'admin après un enregistrement, ou au chargement du document.
  function set(saved, persist) {
    current = merge(saved);
    if (persist !== false) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(current)); } catch (e) {} }
    apply();
  }

  function load() {
    if (typeof fetch === 'undefined') return Promise.resolve(current);
    return fetch(REST_URL, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(doc => {
        const json = doc && doc.fields && doc.fields.json && doc.fields.json.stringValue;
        if (json) set(JSON.parse(json));
        return current;
      })
      .catch(() => current);
  }

  const api = {
    SCHEMA, DEFAUT, fmt, merge, val, set, load, applyDom,
    get: () => current,
    // Au-delà de 7 nuits : prix de la semaine + nuits supplémentaires
    nuits: (n) => (n <= 7 ? current.peche['n' + Math.max(1, n)] : current.peche.n7 + (n - 7) * current.peche.nsup),
  };
  root.LacTarifs = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  applyGlobals(current);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
  if (!root.LAC_TARIFS_NO_FETCH) load();
})(typeof window !== 'undefined' ? window : globalThis);
