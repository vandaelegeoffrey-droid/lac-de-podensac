// ================================================================
// Copie locale d'une collection Firestore (admin et statistiques)
//
// Relire toute la base à chaque ouverture épuisait le quota gratuit.
// On garde donc une copie sur l'appareil (IndexedDB) et on ne demande au
// serveur que ce qui a changé depuis la dernière fois :
//   - documents créés   → champ createdAt
//   - documents modifiés → champ updatedAt
//   - documents supprimés → liste config/suppr_<collection>
// Toute écriture sur ces collections doit donc mettre updatedAt (ou createdAt),
// et toute suppression passer par noterSuppression(). Par sécurité, tout est
// relu une fois par 24 h et par appareil : un oubli se corrige tout seul.
// ================================================================
(function () {
  'use strict';
  const RELECTURE_MS = 24 * 3600e3; // relecture complète
  const MARGE_MS = 10 * 60e3;       // écart d'horloge toléré entre l'appareil et le serveur
  const NOUVEL_ESSAI_MS = 15e3;

  // ── Stockage sur l'appareil ──
  function ouvrir() {
    return new Promise((ok, ko) => {
      const r = indexedDB.open('lac-copie-locale', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('copies');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
  }
  async function stockage(mode, action) {
    const base = await ouvrir();
    try {
      return await new Promise((ok, ko) => {
        const tx = base.transaction('copies', mode);
        const r = action(tx.objectStore('copies'));
        tx.oncomplete = () => ok(r.result);
        tx.onerror = tx.onabort = () => ko(tx.error);
      });
    } finally { base.close(); }
  }

  // Les dates Firestore perdent leur type une fois stockées : aller et retour explicites
  function versStock(v) {
    if (v instanceof firebase.firestore.Timestamp) return { _ts: [v.seconds, v.nanoseconds] };
    if (Array.isArray(v)) return v.map(versStock);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, versStock(x)]));
    return v;
  }
  function depuisStock(v) {
    if (Array.isArray(v)) return v.map(depuisStock);
    if (v && typeof v === 'object') {
      if (Array.isArray(v._ts)) return new firebase.firestore.Timestamp(v._ts[0], v._ts[1]);
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, depuisStock(x)]));
    }
    return v;
  }
  const ms = t => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);

  function creer(nom) {
    const col = () => db.collection(nom);
    const refSuppr = () => db.collection('config').doc('suppr_' + nom);
    let session = null;       // une session = un start() ; un stop() la périme
    let dernieresSuppr = {};

    function start(opts) {
      stop();
      const s = session = { docs: new Map(), arrets: [], relue: 0, marque: 0, vuA: 0, vuB: 0, attente: {}, majLe: 0, pret: false };
      const vivante = () => session === s;
      s.promesse = new Promise((ok, ko) => { s.ok = ok; s.ko = ko; });
      s.promesse.catch(() => {});

      let minuteur = null;
      const garder = () => {
        clearTimeout(minuteur);
        minuteur = setTimeout(() => {
          // Une écriture pas encore confirmée par le serveur n'est jamais gardée sur l'appareil
          if (!vivante() || !s.pret || Object.values(s.attente).some(Boolean)) return;
          s.marque = Math.max(s.marque, Math.min(s.vuA, s.vuB) - MARGE_MS);
          stockage('readwrite', st => st.put({ relue: s.relue, marque: s.marque, majLe: Date.now(), docs: versStock([...s.docs.values()]) }, nom))
            .catch(e => console.warn('[Copie locale] ' + nom, e));
        }, 400);
      };
      const publier = () => { if (vivante()) opts.onData([...s.docs.values()], { pret: s.pret }); };
      const erreur = err => {
        if (!vivante()) return;
        console.error('Firestore (' + nom + '):', err);
        if (opts.onError) opts.onError(err, { liste: [...s.docs.values()], majLe: s.majLe });
      };

      function ecouterChangements() {
        const recu = { A: false, B: false, S: false };
        const etape = (k, snap) => {
          s.attente[k] = snap.metadata.hasPendingWrites;
          if (!snap.metadata.fromCache) { recu[k] = true; if (k === 'A') s.vuA = Date.now(); if (k === 'B') s.vuB = Date.now(); }
          if (!s.pret && recu.A && recu.B && recu.S) { s.pret = true; publier(); s.ok(); return true; }
          return false;
        };
        const depuis = firebase.firestore.Timestamp.fromMillis(Math.max(0, s.marque));
        [['A', 'updatedAt'], ['B', 'createdAt']].forEach(([k, champ]) => {
          s.arrets.push(col().where(champ, '>', depuis).onSnapshot({ includeMetadataChanges: true }, snap => {
            if (!vivante()) return;
            const chg = snap.docChanges();
            chg.forEach(c => {
              if (c.type !== 'removed') { s.docs.set(c.doc.id, { id: c.doc.id, ...c.doc.data() }); return; }
              // Supprimé, ou écriture refusée et annulée : on demande au serveur
              c.doc.ref.get({ source: 'server' }).then(d => {
                if (!vivante()) return;
                if (d.exists) s.docs.set(d.id, { id: d.id, ...d.data() }); else s.docs.delete(d.id);
                if (s.pret) publier();
                garder();
              }).catch(() => {});
            });
            if (!etape(k, snap) && s.pret && chg.length) publier();
            garder();
          }, erreurFinale));
        });
        s.arrets.push(refSuppr().onSnapshot({ includeMetadataChanges: true }, snap => {
          if (!vivante()) return;
          let retire = 0;
          if (!snap.metadata.hasPendingWrites) {
            dernieresSuppr = (snap.exists && snap.data().ids) || {};
            Object.entries(dernieresSuppr).forEach(([id, t]) => {
              const d = s.docs.get(id);
              // Recréé depuis sa suppression : on le garde
              if (d && Math.max(ms(d.createdAt), ms(d.updatedAt)) <= ms(t)) { s.docs.delete(id); retire++; }
            });
          }
          if (!etape('S', snap) && s.pret && retire) publier();
          garder();
        }, erreurFinale));
      }
      function erreurFinale(err) { if (vivante()) { s.ko(err); erreur(err); } }

      async function toutRelire() {
        for (let essai = 0; vivante(); essai++) {
          const debut = Date.now();
          try {
            const snap = await col().get({ source: 'server' });
            if (!vivante()) return false;
            s.docs = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
            s.relue = debut; s.marque = debut - MARGE_MS; s.fraiche = true;
            return true;
          } catch (err) {
            if (err.code !== 'unavailable') { erreurFinale(err); return false; }
            if (essai === 0) erreur(err); // hors ligne : on prévient, puis on réessaie
            await new Promise(r => setTimeout(r, NOUVEL_ESSAI_MS));
          }
        }
        return false;
      }

      (async () => {
        let c = null;
        try { c = await stockage('readonly', st => st.get(nom)); } catch (e) { console.warn('[Copie locale] illisible', e); }
        if (!vivante()) return;
        if (c && Array.isArray(c.docs)) {
          s.docs = new Map(c.docs.map(d => [d.id, depuisStock(d)]));
          s.relue = c.relue || 0; s.marque = c.marque || 0; s.majLe = c.majLe || 0;
          publier(); // affichage immédiat
        }
        const age = Date.now() - s.relue;
        if (!s.marque || age < 0 || age > RELECTURE_MS) { if (!await toutRelire()) return; }
        ecouterChangements();
        // Hors ligne ou quota dépassé, Firestore attend sans rien signaler : on prévient nous-mêmes
        setTimeout(() => {
          if (vivante() && !s.pret) erreur(Object.assign(new Error('le serveur ne répond pas'), { code: 'unavailable' }));
        }, 10000);
      })();
      return s.promesse;
    }

    function stop() {
      if (!session) return;
      const s = session;
      session = null;
      s.arrets.forEach(f => f());
    }

    return {
      start, stop,
      // Tenue quand la liste est à jour avec le serveur
      pret(delai) {
        return new Promise((ok, ko) => {
          let voir;
          const fin = setTimeout(() => { clearInterval(voir); ko(new Error('base injoignable, réessayez')); }, delai || 20000);
          const lancer = () => {
            if (!session) return;
            clearInterval(voir);
            session.promesse.then(ok, ko).finally(() => clearTimeout(fin));
          };
          voir = setInterval(lancer, 300);
          lancer();
        });
      },
      liste: () => (session ? [...session.docs.values()] : []),
      // Vrai si toute la collection vient d'être relue depuis l'ouverture de la page
      relueMaintenant: () => !!(session && session.fraiche && session.pret),
      // À ajouter au même lot que les suppressions, pour prévenir les autres appareils
      noterSuppression(batch, liste) {
        const FV = firebase.firestore.FieldValue, vieux = Date.now() - 60 * 24 * 3600e3, ids = {};
        Object.entries(dernieresSuppr).forEach(([id, t]) => { if (ms(t) && ms(t) < vieux) ids[id] = FV.delete(); });
        liste.forEach(id => { ids[id] = FV.serverTimestamp(); });
        batch.set(refSuppr(), { ids }, { merge: true });
      },
      oublier() { stop(); return stockage('readwrite', st => st.delete(nom)).catch(() => {}); },
    };
  }

  window.CopieResas = creer('reservations');
  window.CopieClients = creer('clients');
  // Anciennes copies, remplacées par celle-ci
  try { ['admin_reservations_cache', 'stats_reservations_cache'].forEach(k => localStorage.removeItem(k)); } catch (_) {}
})();
