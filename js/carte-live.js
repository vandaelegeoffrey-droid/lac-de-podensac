// ================================================================
// Carte interactive publique (carte.html) : la carte d'occupation de
// l'admin, sans aucune donnée client. Elle lit public/occupation, que
// l'admin publie (dates prises par emplacement, jamais de nom).
// ================================================================
(function () {
  const boite = document.getElementById('live');
  if (!boite || typeof POSTES === 'undefined') return;
  const $ = id => document.getElementById(id);
  const COULEURS = { libre: '#2e9d5b', attente: '#e0a100', pris: '#d64541', inconnu: '#7d8a86' };
  const CANOES = 2;                        // même capacité que dans l'admin
  // Pêcheurs de la zone carnassier : un dessin par personne, la zone elle-même n'est jamais « occupée ».
  const PLACES = [[44.65385,-0.35035],[44.65415,-0.35115],[44.65365,-0.34955],[44.6543,-0.35005],[44.65455,-0.35195],[44.65405,-0.34895],
    [44.65375,-0.3512],[44.65335,-0.3500],[44.6546,-0.3510],[44.65315,-0.3492],[44.65435,-0.3516],[44.65375,-0.3488]];
  const RIVE = [[44.65432,-0.34822],[44.65448,-0.34875],[44.65463,-0.34935],[44.65477,-0.35002],[44.65487,-0.3506],[44.65497,-0.35125]];
  const HOMME = '<path d="M27 19q9-13 24-14" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M51 5v21" stroke="#fff" stroke-width=".8"/><circle cx="51" cy="27" r="1.8" fill="#d64541"/><path d="M15 31v-9q0-5 5-5t5 5v9z" fill="#f2a541"/><path d="M21 20l8 0" stroke="#f2a541" stroke-width="3.4" stroke-linecap="round"/><circle cx="20" cy="12" r="4.6" fill="#f0c9a4"/><path d="M14.5 11q1-6 5.5-6t5.5 5l4 1z" fill="#12302a"/>';
  const DESSINS = {
    b: HOMME + '<path d="M3 28h37q-3 10-9 10H12q-7 0-9-10z" fill="#7a4a22" stroke="#fff" stroke-width="1.4"/><path d="M5 31.5h33" stroke="#c98d52" stroke-width="1.6"/>',
    f: HOMME + '<rect x="4" y="27" width="32" height="11" rx="5.5" fill="#2f6b57" stroke="#fff" stroke-width="1.4"/><path d="M13 27.5v10M27 27.5v10" stroke="#9fd0bb" stroke-width="1.6"/>',
    r: HOMME + '<path d="M17.5 30v8M22.5 30v8" stroke="#12302a" stroke-width="3.4" stroke-linecap="round"/>',
  };
  const EMBARCATIONS = { b: 'en barque', f: 'en float tube ou embarcation personnelle', r: 'du bord' };
  const pluriel = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
  const jourLocal = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const plusUn = ds => { const d = new Date(ds + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
  const enClair = ds => new Date(ds + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  let occupation = null, autres = null, date = jourLocal(), ouvert = null, carte = null, calque = null, reperes = [];

  const parDates = (o, ds) => (!o ? 'libre' : (o.c || []).includes(ds) ? 'pris' : (o.p || []).includes(ds) ? 'attente' : 'libre');
  const parNombre = (o, ds, max) => { const n = (o || {})[ds] || 0; return n >= max ? 'pris' : n ? 'attente' : 'libre'; };

  function lister() {
    const lien = (activite, poste) => `peche.html?activite=${activite}${poste ? '&poste=' + poste : ''}&date=${date}#reservation`;
    const L = POSTES.map(p => ({
      groupe: 'Postes de pêche', cle: 'poste-' + p.id, badge: p.id, nom: p.nom, pos: [p.lat, p.lng], zone: ZONES_COORDS[p.id],
      etat: ds => (occupation ? parDates(occupation[p.id], ds) : 'inconnu'), info: `Profondeur ${p.profondeur}`,
      lien: p.id <= 6 ? lien('carpe-batterie', p.id) : null,
    }));
    const camping = (type, nom, lettre) => Object.entries(EMPLACEMENTS[type]).forEach(([n, pos]) => L.push({
      groupe: nom + 's', cle: `${type}-${n}`, badge: lettre + n, nom: `${nom} ${n}`, pos, petit: true,
      etat: ds => (autres ? parDates(autres[`${type}-${n}`], ds) : 'inconnu'), lien: lien('emplacement-camping'),
    }));
    camping('campingcar', 'Camping-car', 'C'); camping('tente', 'Tente', 'T');
    const brut = (autres && autres.carnassier || {})[date] || '';
    // « bb,r » = groupes (une réservation chacun) ; ancien format sans virgule = un pêcheur par lettre
    const groupes = (brut.includes(',') ? brut.split(',') : [...brut]).filter(Boolean), pecheurs = groupes.join('').split('').filter(Boolean);
    L.push({ groupe: "Sur l'eau", cle: 'carnassier', nom: 'Zone carnassier', zone: ZONE_TOUTES_PECHES, partage: true, pecheurs, groupes,
      texte: pecheurs.length ? pluriel(pecheurs.length, 'pêcheur') : null,
      info: [...Object.keys(EMBARCATIONS)].map(k => [pecheurs.filter(x => x === k).length, EMBARCATIONS[k]]).filter(x => x[0]).map(x => x.join(' ')).join(', ') || 'Les pêcheurs se partagent toute la zone',
      etat: () => (autres ? 'libre' : 'inconnu'), lien: lien('carnassier-bord') });
    L.push({ groupe: "Sur l'eau", cle: 'canoe', badge: '🛶', nom: 'Canoës', pos: EMPLACEMENTS.barques, partage: true, info: `${CANOES} canoës au total`,
      etat: ds => (autres ? parNombre(autres.canoe, ds, CANOES) : 'inconnu'), lien: lien('canoe') });
    return L;
  }
  const libelle = (r, e) => r.texte || (e === 'libre' ? 'Libre' : e === 'pris' ? (r.partage ? 'Complet' : 'Occupé') : e === 'attente' ? (r.partage ? 'Encore de la place' : 'Demande en attente') : 'À vérifier');

  function noeud(balise, classe, texte) { const n = document.createElement(balise); if (classe) n.className = classe; if (texte !== undefined) n.textContent = texte; return n; }

  function montrer(cle, defiler) {
    ouvert = cle;
    const d = $('live-detail'), r = reperes.find(x => x.cle === cle);
    d.hidden = !r; d.replaceChildren();
    if (!r) return;
    const e = r.etat(date), fermer = noeud('button', 'live__fermer', '✕');
    fermer.type = 'button'; fermer.setAttribute('aria-label', 'Fermer'); fermer.onclick = () => montrer(null);
    d.append(fermer, noeud('h3', '', r.nom), noeud('p', 'live__etat est-' + e, `${libelle(r, e)} le ${enClair(date)}`));
    if (r.info) d.append(noeud('p', '', r.info));
    if (e === 'pris') {
      let ds = date, k = 0; do { ds = plusUn(ds); k++; } while (k < 180 && r.etat(ds) === 'pris');
      if (k < 180) { const b = noeud('button', 'live__date', `Prochaine date libre : ${enClair(ds)}`); b.type = 'button'; b.onclick = () => changer(ds); d.append(b); }
    } else if (r.lien) { const a = noeud('a', 'btn btn--primary', 'Réserver'); a.href = r.lien; d.append(a); }
    else { const a = noeud('a', 'btn btn--primary', 'Réserver au 06 72 51 47 14'); a.href = 'tel:+33672514714'; d.append(noeud('p', '', 'Ce poste se réserve sur demande.'), a); }
    if (defiler) d.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function dessiner() {
    reperes = lister();
    $('live-date').value = date;
    const compte = g => { const l = reperes.filter(r => r.groupe === g); return l.some(r => r.etat(date) === 'inconnu') ? '' : `${l.filter(r => r.etat(date) === 'libre').length} sur ${l.length}`; };
    $('live-resume').textContent = [['Postes de pêche', 'postes'], ['Camping-cars', 'places camping-car'], ['Tentes', 'places tente']]
      .map(([g, t]) => [compte(g), t]).filter(x => x[0]).map(([n, t], i) => `${n} ${t}${i ? '' : ' libres'}`).join(' · ');
    const liste = $('live-liste'); liste.replaceChildren();
    [...new Set(reperes.map(r => r.groupe))].forEach(g => {
      const bloc = noeud('div'); bloc.append(noeud('h3', '', g));
      reperes.filter(r => r.groupe === g).forEach(r => {
        const e = r.etat(date), b = noeud('button'); b.type = 'button';
        b.append(noeud('i', 'est-' + e), noeud('span', '', r.nom), noeud('em', 'est-' + e, libelle(r, e))); b.onclick = () => montrer(r.cle, true); bloc.append(b);
      });
      liste.append(bloc);
    });
    montrer(ouvert);
    if (!carte) return;
    calque.clearLayers();
    reperes.forEach(r => {
      const e = r.etat(date), c = COULEURS[e], clic = () => montrer(r.cle);
      if (r.zone) L.polygon(r.zone, { color: c, weight: 1.5, dashArray: r.partage ? '6 4' : null, fillOpacity: e === 'pris' ? .32 : .14 }).on('click', clic).addTo(calque);
      if (r.pos) L.marker(r.pos, { riseOnHover: true, title: `${r.nom} : ${libelle(r, e)}`, alt: r.nom,
        icon: L.divIcon({ className: 'live-pin-place', iconSize: [0, 0], html: `<span class="live-pin${r.petit ? ' live-pin--petit' : ''} est-${e}">${r.badge}</span>` }) }).on('click', clic).addTo(calque);
      (r.groupes || []).forEach((g, i, tous) => {          // une réservation = un seul endroit, ses pêcheurs côte à côte
        const k = g[0], rang = tous.slice(0, i).filter(x => (x[0] === 'r') === (k === 'r')).length, lieux = k === 'r' ? RIVE : PLACES;
        const titre = g.length > 1 ? `${g.length} pêcheurs ${EMBARCATIONS[k]}` : `Un pêcheur ${EMBARCATIONS[k]}`;
        const html = [...g].map((x, j) => `<svg class="live-pecheur" style="--j:${j - (g.length - 1) / 2}" viewBox="0 0 56 42" aria-hidden="true">${DESSINS[x]}</svg>`).join('');
        if (rang < lieux.length) L.marker(lieux[rang], { title: titre, alt: titre,
          icon: L.divIcon({ className: 'live-pin-place', iconSize: [0, 0], html }) }).on('click', clic).addTo(calque);
      });
    });
  }
  function changer(ds) { if (!ds) return; date = ds < jourLocal() ? jourLocal() : ds; dessiner(); }
  function cadrer(quoi) {
    if (!carte) return;
    const pts = reperes.filter(r => r.pos && (quoi === 'tout' || r.petit || +r.badge >= 7)).map(r => r.pos);
    if (quoi === 'tout') pts.push(...ZONE_TOUTES_PECHES);
    carte.fitBounds(L.latLngBounds(pts), { padding: innerWidth < 700 ? [10, 16] : [26, 26] });
  }

  function charger() {                     // Leaflet n'est chargé qu'à l'approche de la carte
    const ajouter = (balise, o) => new Promise((ok, non) => { const n = Object.assign(document.createElement(balise), o); n.onload = ok; n.onerror = non; document.head.append(n); });
    Promise.all([
      ajouter('link', { rel: 'stylesheet', href: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=', crossOrigin: '' }),
      ajouter('script', { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=', crossOrigin: '' }),
    ]).then(() => {
      const el = $('live-carte'); el.replaceChildren();
      carte = L.map(el, { scrollWheelZoom: false, zoomSnap: .25 });
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Images © Esri', maxZoom: 20, maxNativeZoom: 19 }).addTo(carte);
      calque = L.layerGroup().addTo(carte);
      const loin = () => el.classList.toggle('live__carte--loin', carte.getZoom() < 16.5);
      carte.on('zoomend', loin);
      dessiner(); cadrer('tout'); loin();
    }).catch(() => { $('live-carte').firstElementChild.textContent = 'La carte ne peut pas s\'afficher pour le moment. La liste ci-dessous reste à jour.'; });
  }

  $('live-date').min = jourLocal();
  $('live-date').onchange = e => changer(e.target.value);
  boite.querySelectorAll('[data-zoom]').forEach(b => { b.onclick = () => cadrer(b.dataset.zoom); });
  dessiner();
  if (typeof LacDB !== 'undefined') LacDB.watchOccupation((o, a) => { occupation = o; autres = a || null; dessiner(); });
  const guet = new IntersectionObserver(v => { if (v.some(x => x.isIntersecting)) { guet.disconnect(); charger(); } }, { rootMargin: '600px' });
  guet.observe($('live-carte'));
})();
