// ================================================================
// Admin : prises envoyées par les clients (ma-prise.html), et fiches
// modifiables de tous les poissons réalistes du lac.
// Publier = copier la prise dans les documents publics lus par la
// visite sous l'eau (voir js/carte-3d/clients.js), puis l'enlever de
// la file d'attente. Utilise db, auth, toast, mEsc et showRulesBanner d'admin.html.
// ================================================================
(function () {
  let outils = null, attente = [], lac = null, silhouettes = null, arret = null, occupe = false;   // lac : { liste, fiches } de public/clones
  const $ = id => document.getElementById(id);
  const charger = () => (outils ||= import('./carte-3d/clients.js?v=20261226y'));
  const leMois = d => new Date(d + '-01T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });      // date connue au mois près : « 2025-09 »
  const VERSION_FORMES = '20261226y';
  const LISTE = () => db.collection('public').doc('clones');
  const bouton = (t, coul, plein) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = `min-height:40px;padding:8px 16px;border:1px solid ${coul};border-radius:8px;font-weight:700;cursor:pointer;background:${plein ? coul : '#fff'};color:${plein ? '#fff' : coul};`; return b; };
  const lire = async s => { try { return (await charger()).nettoyer(JSON.parse(s)); } catch (e) { return null; } };

  async function preparer(doc) {
    const o = await charger(), d = doc.data(), f = await lire(d.fiche);
    const ok = f && f.id === doc.id && o.imageValide(d.texture) && o.imageValide(d.photo);
    return { id: doc.id, f: ok ? f : null, texture: d.texture, photo: d.photo };
  }
  function ligne(f, o, nom) {
    const poste = f.l && postes().find(p => p.id === f.l);
    return [nom || o.NOMS[f.e], f.p && f.p.toLocaleString('fr-FR') + ' kg', f.t && f.t.toLocaleString('fr-FR') + ' cm', f.d && (f.d.length === 7 ? leMois(f.d) : new Date(f.d + 'T12:00').toLocaleDateString('fr-FR')), f.a, poste && poste.nom].filter(Boolean).join(' · ');
  }
  const postes = () => (typeof POSTES === 'undefined' ? [] : POSTES).filter(p => p.lat && p.lng);
  const el = (balise, style, texte) => { const e = document.createElement(balise); if (style) e.style.cssText = style; if (texte) e.textContent = texte; return e; };
  const CHAMP = 'display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:8px 10px;border:1px solid #ccc;border-radius:8px;font-size:16px;background:#fff;color:#222;min-height:42px;';
  function champ(titre, valeur, plus = {}) {
    const l = el('label', 'display:block;font-size:0.8rem;color:#555;min-width:0;', titre), i = el(plus.choix ? 'select' : 'input', CHAMP);
    if (plus.choix) plus.choix.forEach(([v, t]) => i.add(new Option(t, v)));
    else { i.type = plus.type || 'text'; if (plus.max) i.maxLength = plus.max; if (plus.clavier) i.inputMode = plus.clavier; }
    i.value = valeur; l.append(i); return [l, i];
  }
  const nombre = i => { const v = Number(i.value.replace(/\s|kg|cm/gi, '').replace(',', '.')); if (!isFinite(v) || v < 0) throw new Error('le poids et la longueur doivent être des nombres'); return v; };

  /**
   * Fiche modifiable avec le poisson en 3D. `forme` : silhouette d'un poisson de prises.js (absente pour une prise de client).
   * Renvoie { el, lire } ; lire() donne la fiche corrigée.
   */
  function editeur(o, { f, photo, texture, forme, sansEndroit }) {
    const c = el('div'), vues = el('div', 'display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px;');
    const boite = el('div', 'flex:1 1 380px;min-width:0;position:relative;aspect-ratio:3/2;border-radius:10px;overflow:hidden;background:linear-gradient(#4f9d8c,#12463f);');
    const toile = el('canvas', 'display:block;width:100%;height:100%;'); toile.setAttribute('aria-label', 'Le poisson en 3D : glissez pour le faire tourner');
    const aide = el('div', 'position:absolute;left:0;right:0;bottom:8px;text-align:center;color:#fff;font-size:0.8rem;pointer-events:none;text-shadow:0 1px 3px #000;', 'Glissez pour le faire tourner');
    const im = el('img', 'flex:1 1 200px;min-width:0;max-width:100%;max-height:300px;object-fit:contain;border-radius:10px;'); im.alt = 'Photo de la prise';
    Promise.resolve(photo).then(s => { if (s) im.src = s; else im.remove(); });
    boite.append(toile, aide); vues.append(boite, im);
    const etroit = innerWidth < 700;       // téléphone : le poisson reste visible pendant qu'on règle sa forme
    if (etroit) Object.assign(boite.style, { position: 'sticky', top: '0', zIndex: 2, marginBottom: '10px' });

    const grille = el('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:10px;'), v0 = v => (v ? String(v).replace('.', ',') : '');
    const [lE, espece] = champ('Espèce', f.e, { choix: Object.entries(o.NOMS) }), [lN, nom] = champ('Pêcheur', f.n, { max: 40 });
    const [lP, poids] = champ('Poids (kg)', v0(f.p), { clavier: 'decimal' }), [lT, taille] = champ('Longueur (cm)', v0(f.t), { clavier: 'decimal' });
    const moisSeul = /^\d{4}-\d\d$/.test(f.d || '');
    const [lD, date] = champ(moisSeul ? `Date (${leMois(f.d)}, jour inconnu)` : 'Date', moisSeul ? '' : f.d, { type: 'date' }), [lA, appat] = champ('Appât ou leurre', f.a, { max: 60 });
    const [lL, poste] = champ('Endroit', f.l || 0, { choix: [[0, sansEndroit], ...postes().map(p => [p.id, p.nom])] }), [lM, mot] = champ('Message affiché', f.m, { max: 200 });
    grille.append(lE, lN, lP, lT, lD, lA, lL, lM);

    const plis = el('details', 'margin-bottom:12px;border:1px solid #cfe3dd;border-radius:10px;padding:0 12px;background:#fff;'), titre = el('summary', 'cursor:pointer;font-weight:700;padding:12px 0;', 'Modifier la forme et la taille');
    const curseurs = el('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:6px 18px;');
    const regles = o.REGLAGES.map((r, i) => {
      const l = el('label', 'display:block;font-size:0.82rem;color:#444;'), t = el('span', 'display:flex;justify-content:space-between;', r.nom), pc = el('output', 'font-weight:700;'), g = el('input', 'width:100%;height:34px;margin:0;accent-color:#2f6b57;touch-action:pan-y;');
      g.type = 'range'; g.min = r.min; g.max = r.max; g.step = .01; g.value = f.s ? f.s[i] : 1;
      const dire = () => { pc.textContent = Math.round(g.value * 100) + ' %'; }; dire(); g.addEventListener('input', dire); g.dire = dire;
      t.append(pc); l.append(t, g); curseurs.append(l); return g;
    });
    const origine = bouton('Remettre la forme d\'origine', '#2f6b57'); origine.style.margin = '8px 0 12px'; origine.onclick = () => { regles.forEach(g => { g.value = 1; g.dire(); }); reformer(); };
    plis.append(titre, curseurs, origine);
    if (etroit) c.append(boite);
    c.append(vues, grille, plis);

    const forces = () => ({ s: regles.map(g => Number(g.value)) });
    const lireTout = () => ({ ...f, e: espece.value, n: nom.value, p: nombre(poids), t: nombre(taille), d: date.value || (moisSeul ? f.d : ''), a: appat.value, l: Number(poste.value), m: mot.value, ...forces() });
    let vue = null, outil3d = null, attend = 0;
    const modele = () => {
      let g; try { g = lireTout(); } catch (e) { g = { ...f, ...forces() }; }
      g = forme ? o.nettoyerFiche(g) : o.nettoyer(g);
      return forme ? { forme: outil3d.remodeler({ ...forme, espece: g.e }, g.s), large: g.s ? g.s[3] : 1 } : { forme: outil3d.silhouette(g), large: outil3d.gabarit(g).large };
    };
    function reformer() { if (vue && !attend) attend = setTimeout(() => { attend = 0; vue.former(modele()); }, 60); }
    c.addEventListener('input', reformer);
    Promise.all([import('./carte-3d/apercu.js?v=20261226y'), import('./carte-3d/clone.js?v=20261226y'), texture]).then(async ([m, cl, peau]) => {
      outil3d = cl; const v = m.creerApercu(toile); if (!v || !peau) throw new Error('3D indisponible');
      await v.montrer(null, peau, modele()); vue = v; reformer();
    }).catch(e => { console.warn('[Prises] aperçu 3D', e.message); aide.textContent = 'L\'aperçu 3D ne marche pas sur cet appareil.'; });
    return { el: c, lire: lireTout };
  }
  const barre = (...b) => { const d = el('div', 'display:flex;gap:10px;flex-wrap:wrap;'); d.append(...b); return d; };

  // ── À valider ─────────────────────────────────────────────────
  const cartes = new Map();        // gardées d'un affichage à l'autre, pour ne pas perdre une saisie en cours
  async function afficherAttente() {
    const n = attente.length, badge = $('prises-badge');
    badge.textContent = n; badge.style.display = n ? 'inline-block' : 'none';
    if ($('prises-modal').style.display === 'none') return;
    const o = await charger();
    [...cartes.keys()].forEach(id => { if (!attente.some(a => a.id === id)) cartes.delete(id); });
    $('prises-attente').replaceChildren(...attente.map(a => {
      if (cartes.has(a.id)) return cartes.get(a.id);
      const c = el('div', 'border:1px solid #3d8a80;border-radius:12px;padding:14px;margin-bottom:12px;background:#f4fbf9;'); cartes.set(a.id, c);
      const refuser = bouton('Refuser', '#d64541'); refuser.onclick = () => agir(() => refuserPrise(a));
      if (!a.f) { c.append('Envoi illisible. ', refuser); return c; }
      const ed = editeur(o, { f: a.f, photo: a.photo, texture: a.texture, sansEndroit: 'Endroit indiqué par le pêcheur' });
      const publier = bouton('Publier dans le lac', '#2e7d32', true); publier.onclick = () => agir(() => publierPrise(a, ed.lire()));
      const lac = bouton('Le voir dans le lac', '#2f6b57'); lac.onclick = () => agir(() => {   // comme le pêcheur : visible sur cet appareil seulement
        o.garder({ fiche: o.nettoyer(ed.lire()), texture: a.texture, photo: a.photo, envoyee: true });
        window.open('carte-3d.html#clone-' + a.f.id, '_blank');
      });
      c.append(ed.el, barre(publier, lac, refuser)); return c;
    }));
    if (!n) $('prises-attente').textContent = 'Aucune prise en attente.';
  }

  // ── Déjà dans le lac : prises des clients, puis poissons de prises.js ──
  let ouvert = '';
  async function afficherLac() {
    if (!lac || $('prises-modal').style.display === 'none') return;
    const o = await charger(), { PRISES } = await import('./carte-3d/prises.js?v=20261226y');
    const rangee = (cle, f, nom, vignette, lien, boutons) => {
      const c = el('div', 'border-top:1px solid #eee;padding:10px 0;'), r = el('div', 'display:flex;gap:8px 12px;align-items:center;flex-wrap:wrap;font-size:0.88rem;'); c.id = 'poisson-' + cle;
      if (vignette) { const i = el('img', 'width:64px;height:48px;object-fit:cover;border-radius:8px;'); i.src = vignette; i.alt = ''; i.loading = 'lazy'; r.append(i); }
      const t = el('span', 'flex:1 1 180px;overflow-wrap:anywhere;' + (f.c ? 'opacity:.6;' : ''), (f.n ? f.n + ' : ' : '') + ligne(f, o, nom) + (f.c ? ' (retiré du lac)' : ''));
      const v = el('a', 'color:#2f6b57;padding:10px 0;', 'Voir nager'); v.href = lien; v.target = '_blank';
      const m = bouton('Modifier', '#2f6b57'); m.onclick = () => { ouvert = cle; afficherLac().then(() => $('poisson-' + cle).scrollIntoView({ block: 'start' })); };
      r.append(t, ...(f.c ? [] : [v]), m, ...boutons); c.append(r); return c;
    };
    const fiche = (cle, reglages, enregistrer, ...autres) => {
      const c = el('div', 'border:1px solid #3d8a80;border-radius:12px;padding:14px;margin:10px 0;background:#f4fbf9;'), ed = editeur(o, reglages); c.id = 'poisson-' + cle;
      const ok = bouton('Enregistrer', '#2e7d32', true), non = bouton('Annuler', '#666');
      ok.onclick = () => agir(async () => { await enregistrer(ed.lire()); ouvert = ''; toast('Poisson modifié ✔'); });
      non.onclick = () => { ouvert = ''; afficherLac(); };
      c.append(ed.el, barre(ok, non, ...autres)); return c;
    };
    const clients = lac.liste.map(f => {
      if (ouvert === f.id) return fiche(f.id, { f, photo: o.lireImage(f.id, 'photo').catch(() => null), texture: o.lireImage(f.id, 'texture'), sansEndroit: 'Endroit indiqué par le pêcheur' },
        g => modifierLac(l => { l.liste = l.liste.map(x => (x.id === f.id ? o.nettoyer(g) : x)); }));
      const r = bouton('Retirer', '#d64541'); r.onclick = () => { if (confirm(`Retirer définitivement du lac la prise de ${f.n} ?`)) agir(() => retirer(f)); };
      return rangee(f.id, f, '', '', 'carte-3d.html#clone-' + f.id, [r]);
    });
    const maison = await Promise.all(PRISES.map(async p => {
      const cle = String(p.id), depart = o.ficheDe(p), f = lac.fiches[cle] || depart, changer = g => modifierLac(l => { if (g) l.fiches[cle] = o.nettoyerFiche(g); else delete l.fiches[cle]; });
      if (ouvert === cle) {
        const initial = bouton('Tout remettre comme au départ', '#d64541'); initial.onclick = () => { if (confirm('Effacer toutes vos modifications sur ce poisson ?')) agir(async () => { await changer(null); ouvert = ''; toast('Poisson remis comme au départ ✔'); }); };
        const formes = await (silhouettes ||= fetch('js/carte-3d/prises-formes.json?v=' + VERSION_FORMES).then(r => r.json()));
        return fiche(cle, { f, forme: formes[cle], photo: `images/web/prises/${p.id}.jpg`, texture: `js/carte-3d/prises/${p.id}.jpg?v=20261224l`, sansEndroit: 'Placé automatiquement' }, changer, ...(lac.fiches[cle] ? [initial] : []));
      }
      const b = f.c ? bouton('Remettre', '#2f6b57') : bouton('Retirer', '#d64541'); b.onclick = () => agir(async () => { await changer({ ...f, c: !f.c }); toast(f.c ? 'Poisson remis dans le lac ✔' : 'Poisson retiré du lac'); });
      return rangee(cle, f, f.e === p.espece ? p.nom : '', `images/web/prises/${p.id}.jpg`, 'carte-3d.html#prise-' + p.id, [b]);
    }));
    $('prises-publiees').replaceChildren(...clients, ...maison);
  }
  async function agir(action) {
    if (occupe) return;
    occupe = true;
    try { await action(); await afficherLac(); } catch (e) { console.error('[Prises]', e); toast('Erreur : ' + e.message, 'error'); }
    occupe = false;
  }
  /** Relit et réécrit public/clones dans la même transaction, pour ne jamais perdre une prise. */
  async function modifierLac(changer, ecrire) {
    const o = await charger(); let l;
    await db.runTransaction(async tr => {
      const cur = await tr.get(LISTE());
      l = o.lireClones(cur.exists ? cur.data() : {}); changer(l);
      tr.set(LISTE(), { liste: JSON.stringify(l.liste), fiches: JSON.stringify(l.fiches), maj: firebase.firestore.FieldValue.serverTimestamp() });
      if (ecrire) ecrire(tr);
    });
    lac = l;
  }
  async function publierPrise(a, brute) {
    const f = (await charger()).nettoyer(brute), pub = db.collection('public');
    await modifierLac(l => { l.liste = [f, ...l.liste.filter(x => x.id !== f.id)]; }, tr => {
      tr.set(pub.doc('clone-' + f.id), { texture: a.texture }); tr.set(pub.doc('clone-photo-' + f.id), { photo: a.photo });
      tr.delete(db.collection('prises').doc(a.id));
    });
    toast('Le poisson nage dans le lac ✔');
  }
  async function refuserPrise(a) {
    if (!confirm('Refuser et supprimer définitivement cette prise ?')) return;
    await db.collection('prises').doc(a.id).delete(); (await charger()).oublier(a.id); toast('Prise supprimée');
  }
  async function retirer(f) {
    const pub = db.collection('public');
    await modifierLac(l => { l.liste = l.liste.filter(x => x.id !== f.id); }, tr => { tr.delete(pub.doc('clone-' + f.id)); tr.delete(pub.doc('clone-photo-' + f.id)); });
    (await charger()).oublier(f.id);
    toast('Prise retirée du lac');
  }

  window.openPrisesModal = async function () {
    $('prises-modal').style.display = 'flex';
    afficherAttente();
    if (!lac) {
      try { const o = await charger(), s = await LISTE().get(); lac = o.lireClones(s.exists ? s.data() : {}); } catch (e) { toast('Liste illisible : ' + e.message, 'error'); }
    }
    afficherLac();
  };
  window.closePrisesModal = function () { $('prises-modal').style.display = 'none'; };
  $('prises-modal').addEventListener('click', e => { if (e.target.id === 'prises-modal') closePrisesModal(); });

  auth.onAuthStateChanged(user => {
    if (!user) { if (arret) arret(); arret = null; attente = []; lac = null; cartes.clear(); closePrisesModal(); return; }
    if (arret) return;
    arret = db.collection('prises').where('statut', '==', 'attente').limit(20).onSnapshot(async s => { attente = await Promise.all(s.docs.map(preparer)); afficherAttente(); }, e => { console.warn('[Prises]', e.code); arret = null; });
    // Tant que les règles de la base ne sont pas à jour, les clients ne peuvent rien envoyer
    charger().then(o => o.envoiOuvert()).then(ok => {
      if (ok !== false) return;
      $('prises-regles').style.display = 'block';
      showRulesBanner('Pour que les clients puissent envoyer la photo de leur prise (page « Faites nager votre poisson »), la base doit l\'autoriser.');
    });
  });
})();
