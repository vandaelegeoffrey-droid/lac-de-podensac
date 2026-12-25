// ================================================================
// Admin : « 🌿 Décor », pour poser arbres, algues, pontons, pierres…
// sur la carte du lac. Ils apparaissent dans la visite sous l'eau.
// Format et types : js/carte-3d/decor.js. Un seul document : public/decor.
// Utilise db, auth, toast et admLoadLeaflet d'admin.html.
// ================================================================
(function () {
  const $ = id => document.getElementById(id);
  const V = '20261225b';
  let outils = null, carte = null, calque = null, liste = null, enBase = '[]', choisi = null, aPoser = null;
  const charger = () => (outils ||= Promise.all([import('./carte-3d/decor.js?v=' + V), import('./carte-3d/relief.js?v=20261224f').then(m => m.chargerRelief())])
    .then(([d, r]) => ({ ...d, prof: (a, o) => { const p = r.depuisGPS(a, o); return Math.abs(p.x) > r.LX / 2 || Math.abs(p.z) > r.LZ / 2 ? 0 : -r.sol(p.x, p.z); } }))
    .catch(e => { outils = null; throw e; }));
  let O = null;
  const REF = () => db.collection('public').doc('decor');
  const el = (b, c, t) => { const e = document.createElement(b); if (c) e.className = c; if (t !== undefined) e.textContent = t; return e; };
  const m1 = v => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' m';
  const modifie = () => liste && JSON.stringify(liste) !== enBase;
  const minProf = t => (t === 'ponton' ? .1 : .4);

  function palette() {
    $('decor-types').replaceChildren(...Object.entries(O.TYPES).map(([t, T]) => {
      const b = el('button', 'dec-type' + (aPoser === t ? ' actif' : '')); b.type = 'button'; b.title = T.aide; b.setAttribute('aria-pressed', aPoser === t);
      b.append(el('span', '', T.signe), T.nom); b.onclick = () => { aPoser = aPoser === t ? null : t; choisi = null; tout(); };
      return b;
    }));
    $('decor-aide').textContent = aPoser ? `Touchez le lac à l'endroit où se trouve : ${O.TYPES[aPoser].nom.toLowerCase()}. ${O.TYPES[aPoser].aide}.` : liste.length ? 'Choisissez ce que vous voulez ajouter, ou touchez un repère pour le modifier. Un repère se déplace en le faisant glisser.' : 'Choisissez ce que vous voulez ajouter, puis touchez le lac.';
  }
  function dessiner() {
    if (!carte) return;
    calque.clearLayers();
    liste.forEach(e => {
      const T = O.TYPES[e.t], sel = e.id === choisi, coul = sel ? '#f2a541' : '#fff';
      if (T.tourne) {
        const a = e.r * Math.PI / 180, long = Math.max(e.k, 34 * 40075016 * Math.cos(e.a * Math.PI / 180) / 2 ** (carte.getZoom() + 8) * (e.t === 'couche' ? 1 : 2)), dy = -Math.sin(a) * long / 111320, dx = Math.cos(a) * long / 111320 / Math.cos(e.a * Math.PI / 180), c = e.t === 'couche' ? 0 : -.5;
        L.polyline([[e.a + dy * c, e.o + dx * c], [e.a + dy * (c + 1), e.o + dx * (c + 1)]], { color: coul, weight: sel ? 6 : 4, interactive: false }).addTo(calque);
      } else L.circle([e.a, e.o], { radius: e.k / 2, color: coul, weight: sel ? 3 : 1.5, fillOpacity: .15, interactive: false }).addTo(calque);
      const mk = L.marker([e.a, e.o], { draggable: true, title: e.n || T.nom, alt: e.n || T.nom, zIndexOffset: sel ? 1000 : 0,
        icon: L.divIcon({ className: 'dec-pose', iconSize: [34, 34], html: `<span class="dec-pin${sel ? ' actif' : ''}">${T.signe}</span>` }) }).addTo(calque);
      mk.on('click', () => choisir(e.id));
      mk.on('dragend', () => {
        const p = mk.getLatLng();
        if (O.prof(p.lat, p.lng) < minProf(e.t)) toast('Cet endroit n\'est pas dans l\'eau', 'error'); else { e.a = +p.lat.toFixed(6); e.o = +p.lng.toFixed(6); }
        choisir(e.id);
      });
    });
  }
  function choisir(id) { choisi = id; aPoser = null; tout(); }
  function ajouter(p) {
    if (!aPoser) { if (choisi) choisir(null); return; }
    if (liste.length >= O.MAX_DECOR) return toast(`${O.MAX_DECOR} éléments au maximum`, 'error');
    if (O.prof(p.lat, p.lng) < minProf(aPoser)) return toast('Touchez un endroit dans l\'eau', 'error');
    const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), v => (v % 36).toString(36)).join('');
    liste.push({ id, t: aPoser, a: +p.lat.toFixed(6), o: +p.lng.toFixed(6), k: O.TYPES[aPoser].k, r: 0 });
    choisi = id; tout();            // le même type reste choisi, pour en poser plusieurs à la suite
  }
  function curseur(titre, valeur, min, max, pas, dire, changer) {
    const l = el('label', 'dec-champ'), t = el('span', '', titre), s = el('output', '', dire(valeur)), i = el('input');
    Object.assign(i, { type: 'range', min, max, step: pas }); i.value = valeur;
    i.oninput = () => { s.textContent = dire(+i.value); changer(+i.value); dessiner(); etat(); profondeur(); };
    t.append(s); l.append(t, i); return l;
  }
  function profondeur() {
    const e = liste.find(q => q.id === choisi), p = $('decor-prof'); if (!e || !p) return;
    const f = O.prof(e.a, e.o);
    p.textContent = `Profondeur ici, d'après le relevé : ${m1(f)}.` + (e.t === 'emerge' ? ` Il dépasse de l'eau d'environ ${m1(Math.max(2, e.k - f))}.` : e.t === 'immerge' && e.k > f - .3 ? ' Il s\'arrête juste sous la surface.' : '');
  }
  function fiche() {
    const f = $('decor-fiche'), e = liste.find(q => q.id === choisi); f.hidden = !e; f.replaceChildren(); if (!e) return;
    const T = O.TYPES[e.t], prof = el('p'); prof.id = 'decor-prof';
    const lt = el('label', 'dec-champ', 'Type'), s = el('select'); Object.entries(O.TYPES).forEach(([t, q]) => s.add(new Option(q.nom, t))); s.value = e.t;
    s.onchange = () => { if (O.prof(e.a, e.o) < minProf(s.value)) { s.value = e.t; return toast('Pas assez d\'eau ici', 'error'); } e.t = s.value; e.k = Math.min(O.TYPES[e.t].max, Math.max(O.TYPES[e.t].min, e.k)); tout(); }; lt.append(s);
    const ln = el('label', 'dec-champ', 'Nom affiché sous l\'eau (facultatif)'), n = el('input'); n.type = 'text'; n.maxLength = 40; n.value = e.n || ''; n.placeholder = 'Ex. Le grand saule';
    n.oninput = () => { if (n.value.trim()) e.n = n.value.trim(); else delete e.n; etat(); }; n.onchange = remplirListe; ln.append(n);
    const g = el('div', 'dec-grille'); g.append(lt, ln, curseur(T.mesure, e.k, T.min, T.max, .5, m1, v => { e.k = v; }));
    if (T.tourne) g.append(curseur('Orientation (trait sur la carte)', e.r, 0, 355, 5, v => v + '°', v => { e.r = v; }));
    const voir = el('button', 'dec-b', 'Voir sous l\'eau'), sup = el('button', 'dec-b rouge', 'Supprimer'); voir.type = sup.type = 'button';
    voir.onclick = () => {      // montre le brouillon, sur cet appareil seulement
      try { localStorage.setItem(O.CASE_ESSAI, JSON.stringify(liste)); } catch (x) { return toast('Aperçu impossible sur cet appareil', 'error'); }
      window.open(`carte-3d.html?essai=${Date.now()}#decor-${e.id}`, '_blank');
    };
    sup.onclick = () => { liste = liste.filter(q => q !== e); choisir(null); };
    const b = el('div', 'dec-boutons'); b.append(voir, sup); f.append(el('h4', '', e.n || T.nom), prof, g, b); profondeur();
  }
  function remplirListe() {
    $('decor-liste').replaceChildren(...liste.map(e => {
      const T = O.TYPES[e.t], b = el('button', e.id === choisi ? 'actif' : ''); b.type = 'button';
      b.append(el('span', '', T.signe), el('strong', '', e.n || T.nom), el('em', '', `${m1(e.k)}, fond à ${m1(O.prof(e.a, e.o))}`));
      b.onclick = () => { choisir(e.id); if (carte) carte.setView([e.a, e.o], Math.max(carte.getZoom(), 18)); $('decor-carte').scrollIntoView({ block: 'nearest' }); };
      return b;
    }));
    $('decor-nombre').textContent = liste.length ? `Dans le lac (${liste.length})` : 'Rien de posé pour le moment';
  }
  function etat() { const m = modifie(); $('decor-ok').disabled = $('decor-non').disabled = !m; $('decor-etat').textContent = m ? 'Changements pas encore enregistrés' : ''; }
  function tout() { palette(); dessiner(); fiche(); remplirListe(); etat(); }

  async function lire() {
    const s = await REF().get(), l = O.lireDecor(s.exists ? s.data().liste : '[]');
    liste = l; enBase = JSON.stringify(l);
  }
  async function enregistrer() {
    const b = $('decor-ok'); b.disabled = true;
    try {
      const propre = O.lireDecor(JSON.stringify(liste)), json = JSON.stringify(propre);
      await REF().set({ liste: json, maj: firebase.firestore.FieldValue.serverTimestamp() });
      liste = propre; enBase = json; toast('Décor enregistré, il est visible dans le lac ✔');
    } catch (e) { console.error('[Décor]', e); toast('Erreur : ' + e.message, 'error'); }
    tout();
  }
  async function monterCarte() {
    if (carte) { setTimeout(() => carte.invalidateSize(), 60); return; }
    await admLoadLeaflet();
    $('decor-carte').replaceChildren();
    carte = L.map('decor-carte', { zoomSnap: .5, doubleClickZoom: false });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Images © Esri', maxZoom: 21, maxNativeZoom: 19 }).addTo(carte);
    POSTES.filter(p => p.lat).forEach(p => L.marker([p.lat, p.lng], { interactive: false, keyboard: false, zIndexOffset: -1000, icon: L.divIcon({ className: 'dec-pose', iconSize: [22, 22], html: `<span class="dec-poste">${p.id}</span>` }) }).addTo(carte));
    calque = L.layerGroup().addTo(carte);
    carte.fitBounds(L.latLngBounds(ZONE_TOUTES_PECHES.concat(...Object.values(ZONES_COORDS))), { padding: [8, 8] });
    carte.on('zoomend', dessiner);
    carte.on('click', e => ajouter(e.latlng));
  }
  window.openDecorModal = async function () {
    $('decor-modal').style.display = 'flex';
    try {
      O = await charger(); if (!modifie()) await lire();
      $('decor-corps').hidden = false; $('decor-attente').hidden = true; tout();
      await monterCarte(); dessiner();
    } catch (e) { console.error('[Décor]', e); $('decor-attente').hidden = false; $('decor-attente').textContent = 'Impossible de charger la carte : ' + (e.message || 'vérifiez la connexion.'); }
  };
  window.closeDecorModal = function () {
    if (modifie() && !confirm('Fermer sans enregistrer vos changements ?')) return;
    if (modifie()) { liste = O.lireDecor(enBase); choisi = null; }
    aPoser = null; $('decor-modal').style.display = 'none';
  };
  $('decor-ok').onclick = enregistrer;
  $('decor-non').onclick = () => { liste = O.lireDecor(enBase); choisir(null); };
  addEventListener('beforeunload', e => { if (modifie()) e.preventDefault(); });
  auth.onAuthStateChanged(u => { if (!u) { liste = null; enBase = '[]'; choisi = null; $('decor-modal').style.display = 'none'; } });
})();
