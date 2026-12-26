// ================================================================
// Firebase Firestore — Base de données réservations
//
// Le site public ne lit JAMAIS la collection « reservations » (données
// clients). Il lit un seul petit document, public/occupation, que l'admin
// recalcule et publie automatiquement (dates occupées par poste, sans nom).
// Règles Firestore complètes : voir firestore.rules à la racine du dépôt.
// ================================================================

const firebaseConfig = {
  apiKey: "AIzaSyAa3VmJepGZa7tcqWZ5Q3-qB-lkumfLmuA",
  authDomain: "lac-de-podensac.firebaseapp.com",
  projectId: "lac-de-podensac",
  storageBucket: "lac-de-podensac.firebasestorage.app",
  messagingSenderId: "467517432972",
  appId: "1:467517432972:web:8c073b85fbf3ee2ab9c7a9",
  measurementId: "G-PQPDGK4RYX"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

const LacDB = {
  // Enregistrer une réservation
  async addReservation(booking) {
    booking.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    const ref = await db.collection('reservations').add(booking);
    return ref.id;
  },

  // Calcule l'occupation publique (sans aucune donnée client) à partir des réservations.
  // Utilisé par l'admin pour publier public/occupation. Dates conservées : à partir d'hier.
  computeOccupation(reservations) {
    const d = new Date(); d.setDate(d.getDate() - 1);
    const from = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const postes = {};
    reservations.forEach(r => {
      if (!r || r.type !== 'peche' || !r.posteId || !Array.isArray(r.dates)) return;
      if (r.status === 'cancelled') return;
      const key = r.status === 'confirmed' ? 'c' : 'p';
      const id = String(r.posteId);
      if (!postes[id]) postes[id] = { c: [], p: [] };
      r.dates.forEach(x => { if (typeof x === 'string' && x >= from && !postes[id][key].includes(x)) postes[id][key].push(x); });
    });
    Object.values(postes).forEach(p => {
      p.c.sort();
      p.p = p.p.filter(x => !p.c.includes(x)).sort();
    });
    Object.keys(postes).forEach(id => { if (!postes[id].c.length && !postes[id].p.length) delete postes[id]; });
    return postes;
  },

  // Même principe pour le reste de la carte publique (js/carte-live.js), toujours sans donnée client :
  // camping-cars et tentes = dates { c: confirmées, p: en attente } ; canoë = nombre par date ; zone carnassier =
  // une lettre par pêcheur (réservation confirmée ou en attente) et par date, les pêcheurs d'une même réservation
  // groupés et séparés des autres par une virgule : b barque, f embarcation personnelle (float tube…), r du bord.
  computeAutres(reservations, datesDe) {
    const d = new Date(); d.setDate(d.getDate() - 1);
    const from = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const out = { canoe: {}, carnassier: {} };
    reservations.forEach(r => {
      if (!r || r.status === 'cancelled') return;
      const dates = datesDe(r).filter(x => typeof x === 'string' && x >= from);
      if ((r.type === 'campingcar' || r.type === 'tente') && +r.emplacement >= 1) {
        const o = out[`${r.type}-${+r.emplacement}`] ||= { c: [], p: [] }, l = r.status === 'confirmed' ? o.c : o.p;
        dates.forEach(x => { if (!l.includes(x)) l.push(x); });
      } else {
        const carn = r.type === 'peche' && (r.posteId === 'zone-carnassier' || String(r.activity || '').startsWith('carnassier'));
        const nb = Math.min(Math.max(parseInt(r.nb) || 1, 1), 12);
        if (r.type === 'canoe') dates.forEach(x => { out.canoe[x] = (out.canoe[x] || 0) + nb; });
        else if (carn) {                     // confirmées et en attente : Geoffrey veut voir chaque pêcheur prévu
          const lettre = { 'carnassier-proprio': 'f', 'carnassier-bord': 'r' }[r.activity] || 'b';
          dates.forEach(x => { (out.carnassier[x] ||= []).push(lettre.repeat(nb)); });
        }
      }
    });
    Object.values(out).forEach(o => { if (o.c) { o.c.sort(); o.p = o.p.filter(x => !o.c.includes(x)).sort(); } });
    Object.keys(out.carnassier).forEach(x => { out.carnassier[x] = out.carnassier[x].sort().join(','); });  // « bb,r » : une réservation de 2 en barque, 1 du bord
    ['canoe', 'carnassier'].forEach(k => { out[k] = Object.fromEntries(Object.entries(out[k]).sort()); });
    return out;
  },

  // Occupation publique : un seul document (1 lecture) partagé par tous les écouteurs.
  // Format : { postes: { "<posteId>": { c: [dates confirmées], p: [dates en attente] } } }
  _occListeners: [],
  _occData: null,
  _occStarted: false,
  _startOccupation() {
    if (this._occStarted) return;
    this._occStarted = true;
    const emit = (data, autres) => { this._occData = data; this._occAutres = autres; this._occListeners.forEach(cb => cb(data, autres)); };
    let fallbackDone = false;
    // Transition : tant que l'admin n'a pas encore publié le document, calcul à l'ancienne
    // (ne fonctionne que tant que les règles autorisent la lecture publique des réservations).
    const fallback = () => {
      if (fallbackDone) return; fallbackDone = true;
      db.collection('reservations').get()
        .then(snap => emit(LacDB.computeOccupation(snap.docs.map(d => d.data()))))
        .catch(() => emit({}));
    };
    db.collection('public').doc('occupation').onSnapshot(doc => {
      if (doc.exists) emit(doc.data().postes || {}, doc.data().autres);
      else fallback();
    }, err => {
      console.warn('[LacDB] Occupation indisponible:', err.message);
      fallback();
    });
  },
  watchOccupation(callback) {
    this._occListeners.push(callback);
    if (this._occData) callback(this._occData, this._occAutres);
    this._startOccupation();
    return () => { this._occListeners = this._occListeners.filter(cb => cb !== callback); };
  },

  // Dates réservées d'un poste : { confirmed: [...], pending: [...] }
  watchPosteBookedDates(posteId, callback) {
    return this.watchOccupation(postes => {
      const p = postes[String(posteId)] || {};
      callback({ confirmed: p.c || [], pending: p.p || [] });
    });
  },

  // Map posteId → Set de toutes les dates occupées (confirmées ou en attente)
  watchBookedByPoste(callback) {
    return this.watchOccupation(postes => {
      const out = {};
      Object.entries(postes).forEach(([id, p]) => {
        out[isNaN(+id) ? id : +id] = new Set([...(p.c || []), ...(p.p || [])]);
      });
      callback(out);
    });
  },
};

window.LacDB = LacDB;
