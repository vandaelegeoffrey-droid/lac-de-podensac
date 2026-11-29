(function () {
  const DEFAUT = { palier: 5, taux: 5, validiteMois: 2 };
  const TYPES = { peche: 'Pêche', campingcar: 'Camping-car', tente: 'Tente', canoe: 'Canoë', bateau: 'BBQ boat' };

  let cfg = { ...DEFAUT };
  let clientsCache = [];
  let cartesCache = [];
  const resCache = new Map();
  let premierSnap = true;
  let demarre = false;
  const FID = { client: null, carte: null, rec: null, pending: null };
  let vue = { mode: 'liste', clientId: null, recherche: '' };

  const el = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const euro = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
  const chiffres = s => String(s || '').replace(/\D/g, '');
  const cleNom = (prenom, nom) => (String(prenom || '') + String(nom || '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const aujourdhui = () => iso(new Date());
  const ajoutMois = (s, m) => { const d = new Date(s + 'T00:00:00'); return iso(new Date(d.getFullYear(), d.getMonth() + m, d.getDate())); };
  const fr = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const dateRes = r => r.dateDebut || r.date || '';
  const estExpire = s => !!s && s < aujourdhui();

  function sessionsDuClient(clientId) {
    return Array.from(resCache.values())
      .filter(r => r.clientId === clientId && r.status !== 'cancelled')
      .sort((a, b) => dateRes(a).localeCompare(dateRes(b)) || ((a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)));
  }

  function cartesDuClient(clientId) {
    return cartesCache.filter(c => c.clientId === clientId);
  }

  function restantes(c) {
    return (Number(c.nbSessions) || 0) - (c.utilisations || []).length;
  }

  // ── Synchronisation carte et remise, à partir des réservations ──
  function synchroniserCarte(id, r) {
    cartesCache.forEach(c => {
      const doitEtre = !!r && r.carteId === c.id && r.status !== 'cancelled';
      const present = (c.utilisations || []).some(u => u.resId === id);
      if (doitEtre && !present) {
        const u = [...(c.utilisations || []), { resId: id, date: dateRes(r) }];
        c.utilisations = u;
        db.collection('cartes').doc(c.id).update({ utilisations: u });
      } else if (!doitEtre && present) {
        const u = (c.utilisations || []).filter(x => x.resId !== id);
        c.utilisations = u;
        db.collection('cartes').doc(c.id).update({ utilisations: u });
      }
    });
  }

  function synchroniserRemise(id, r) {
    clientsCache.forEach(cl => {
      const recs = cl.recompenses || [];
      let change = false;
      const maj = recs.map(rec => {
        if (r && r.remiseFidelite && r.remiseFidelite.id === rec.id && r.status !== 'cancelled' && r.clientId === cl.id) {
          if (rec.statut !== 'utilisee' || rec.resId !== id) { change = true; return { ...rec, statut: 'utilisee', resId: id, utiliseeLe: aujourdhui() }; }
        } else if (rec.resId === id && (!r || r.status === 'cancelled' || !r.remiseFidelite)) {
          change = true; return { ...rec, statut: 'active', resId: null, utiliseeLe: null };
        }
        return rec;
      });
      if (change) { cl.recompenses = maj; db.collection('clients').doc(cl.id).update({ recompenses: maj }); }
    });
  }

  function verifierPalier(r) {
    if (!r.clientId || r.status === 'cancelled') return;
    const cl = clientsCache.find(c => c.id === r.clientId);
    if (!cl) return;
    const liste = sessionsDuClient(r.clientId);
    const n = liste.findIndex(x => x.id === r.id) + 1;
    if (!n || n % cfg.palier !== 0) return;
    if ((cl.recompenses || []).some(x => x.rang === n)) return;
    const derniers = liste.slice(n - cfg.palier, n);
    const valeur = derniers.reduce((s, x) => s + (Number(x.totalPrice) || 0) + (Number(x.remiseFidelite?.montant) || 0), 0);
    const montant = Math.round(valeur * cfg.taux) / 100;
    const valideJusqu = ajoutMois(aujourdhui(), cfg.validiteMois);
    const rec = { id: 'rec' + Date.now(), rang: n, montant, creeLe: aujourdhui(), valideJusqu, statut: 'active', resId: r.id };
    const maj = [...(cl.recompenses || []), rec];
    cl.recompenses = maj;
    db.collection('clients').doc(cl.id).update({ recompenses: maj });
    alert(`Session n°${n} de ${cl.prenom || ''} ${cl.nom || ''} : ${euro(montant)} de remise à déduire de la prochaine session, valable jusqu'au ${fr(valideJusqu)}.`);
  }

  function synchroniserTout() {
    resCache.forEach((r, id) => { synchroniserCarte(id, r); synchroniserRemise(id, r); });
  }

  // ── Écoute Firestore ──
  function demarrer() {
    if (demarre) return;
    demarre = true;
    db.collection('config').doc('fidelite').onSnapshot(d => { cfg = { ...DEFAUT, ...(d.data() || {}) }; rafraichirTout(); });
    db.collection('clients').onSnapshot(snap => {
      clientsCache = snap.docs.map(d => ({ id: d.id, recompenses: [], ...d.data() }));
      rafraichirTout();
    });
    db.collection('cartes').onSnapshot(snap => {
      cartesCache = snap.docs.map(d => ({ id: d.id, utilisations: [], ...d.data() }));
      synchroniserTout();
      rafraichirTout();
    });
    db.collection('reservations').onSnapshot(snap => {
      const initial = premierSnap;
      premierSnap = false;
      snap.docChanges().forEach(ch => {
        const id = ch.doc.id;
        const r = ch.type === 'removed' ? null : { id, ...ch.doc.data() };
        if (r) resCache.set(id, r); else resCache.delete(id);
        synchroniserCarte(id, r);
        synchroniserRemise(id, r);
        if (!initial && ch.type === 'added' && r) verifierPalier(r);
      });
      rafraichirTout();
    });
  }

  // ── Résolution du client au moment de l'enregistrement ──
  async function resoudreClient(data) {
    if (FID.client) return FID.client;
    const prenom = (data.prenom || '').trim(), nom = (data.nom || '').trim();
    if (!prenom && !nom) return null;
    const tel = chiffres(data.tel);
    const cle = cleNom(prenom, nom);
    const existant = clientsCache.find(c => (tel && chiffres(c.tel) === tel) || (cle === cleNom(c.prenom, c.nom) && (!tel || !chiffres(c.tel))));
    if (existant) return existant.id;
    const ref = await db.collection('clients').add({
      prenom, nom, tel: data.tel || '', email: data.email || '', recompenses: [],
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    clientsCache.push({ id: ref.id, prenom, nom, tel: data.tel || '', email: data.email || '', recompenses: [] });
    return ref.id;
  }

  // Appelé par saveNewReservation avant écriture
  window.fideliteAvantSauvegarde = async function (data, editId) {
    const clientId = await resoudreClient(data);
    if (clientId) data.clientId = clientId;

    if (data.moyenPaiement === 'carte') {
      if (!FID.carte) throw new Error('Choisissez la carte à débiter');
      const carte = cartesCache.find(c => c.id === FID.carte);
      if (!carte) throw new Error('Carte introuvable');
      if (carte.clientId !== clientId) throw new Error('Cette carte appartient à un autre client');
      const dejaSur = (carte.utilisations || []).some(u => u.resId === editId);
      if (restantes(carte) + (dejaSur ? 1 : 0) <= 0) throw new Error('Cette carte n\'a plus de session disponible');
      if (estExpire(carte.valideJusqu) && !confirm('Cette carte est expirée. L\'utiliser quand même ?')) throw new Error('Annulé');
      const unitaire = Math.round((Number(carte.montant) / Number(carte.nbSessions)) * 100) / 100;
      data.totalPrice = unitaire;
      data.acompte = unitaire;
      data.resteAPayer = 0;
      data.carteId = carte.id;
    } else if (editId) {
      data.carteId = firebase.firestore.FieldValue.delete();
    }

    if (FID.rec && clientId && !(editId && resCache.get(editId)?.remiseFidelite)) {
      const cl = clientsCache.find(c => c.id === clientId);
      const rec = (cl?.recompenses || []).find(x => x.id === FID.rec && x.statut !== 'utilisee');
      if (rec) {
        data.totalPrice = Math.max(0, Math.round(((Number(data.totalPrice) || 0) - rec.montant) * 100) / 100);
        data.remiseFidelite = { id: rec.id, montant: rec.montant };
      }
    }
    return true;
  };

  // ── Formulaire de réservation : suggestions et choix ──
  function selectionnerClient(c) {
    FID.client = c.id;
    FID.carte = null;
    FID.rec = null;
    el('nrm-prenom').value = c.prenom || '';
    el('nrm-nom').value = c.nom || '';
    el('nrm-tel').value = c.tel || '';
    el('nrm-email').value = c.email || '';
    el('nrm-client-suggest').hidden = true;
    rafraichirFormulaire();
  }

  function suggestions() {
    const p = el('nrm-prenom').value.trim(), n = el('nrm-nom').value.trim(), t = chiffres(el('nrm-tel').value);
    const box = el('nrm-client-suggest');
    const q = (p + ' ' + n).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (q.trim().length < 2 && t.length < 4) { box.hidden = true; return; }
    const trouves = clientsCache.filter(c => {
      const nom = ((c.prenom || '') + ' ' + (c.nom || '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      return (q.trim().length >= 2 && nom.includes(q.trim())) || (t.length >= 4 && chiffres(c.tel).includes(t));
    }).slice(0, 6);
    if (!trouves.length) { box.hidden = true; return; }
    box.innerHTML = trouves.map(c => `<button type="button" class="nrm-suggest__item" data-cid="${esc(c.id)}">
      <strong>${esc(c.prenom || '')} ${esc((c.nom || '').toUpperCase())}</strong><small>${esc(c.tel || c.email || '')}</small></button>`).join('');
    box.hidden = false;
  }

  function rafraichirFormulaire() {
    const box = el('nrm-fidelite');
    if (!box) return;
    if (!FID.client) {
      const saisi = el('nrm-nom').value.trim() || el('nrm-prenom').value.trim();
      box.hidden = !saisi;
      box.innerHTML = saisi ? `<div class="nrm-fid__note">Nouvelle fiche client : elle sera créée à l'enregistrement.</div>` : '';
      return;
    }
    const cl = clientsCache.find(c => c.id === FID.client);
    if (!cl) { box.hidden = true; return; }
    const nSessions = sessionsDuClient(cl.id).length;
    const prochaine = cfg.palier - (nSessions % cfg.palier);
    const recs = (cl.recompenses || []).filter(x => x.statut !== 'utilisee');
    const cartes = cartesDuClient(cl.id).filter(c => restantes(c) > 0);
    const moyen = document.querySelector('.nrm-moyen-btn.active')?.dataset.moyen || '';
    if (moyen === 'carte' && cartes.length === 1 && !FID.carte) FID.carte = cartes[0].id;
    box.hidden = false;
    box.innerHTML = `
      <div class="nrm-fid__titre">👤 ${esc(cl.prenom || '')} ${esc((cl.nom || '').toUpperCase())} · ${nSessions} session${nSessions > 1 ? 's' : ''}</div>
      <div class="nrm-fid__note">Prochaine remise dans ${prochaine} session${prochaine > 1 ? 's' : ''}</div>
      ${recs.length ? `<div class="nrm-fid__bloc"><strong>🎁 Remises fidélité</strong>${recs.map(x => `
        <label class="nrm-fid__ligne"><input type="radio" name="nrm-rec" value="${esc(x.id)}" ${FID.rec === x.id ? 'checked' : ''}>
        ${euro(x.montant)} · ${estExpire(x.valideJusqu) ? 'expirée le' : 'valable jusqu\'au'} ${fr(x.valideJusqu)}</label>`).join('')}
        <label class="nrm-fid__ligne"><input type="radio" name="nrm-rec" value="" ${!FID.rec ? 'checked' : ''}> Ne pas appliquer</label></div>` : ''}
      ${cartes.length ? `<div class="nrm-fid__bloc"><strong>🎫 Cartes</strong>
        <select id="nrm-carte-sel" class="nrm-input"><option value="">— Choisir une carte —</option>${cartes.map(c => `
          <option value="${esc(c.id)}" ${FID.carte === c.id ? 'selected' : ''}>${esc(c.nom)} · ${restantes(c)} session${restantes(c) > 1 ? 's' : ''} restante${restantes(c) > 1 ? 's' : ''}${estExpire(c.valideJusqu) ? ' (expirée)' : ''}</option>`).join('')}</select>
        <div class="nrm-fid__note">Pour débiter une session, choisissez le moyen « 🎫 Carte ».</div></div>` : ''}`;
  }

  function initFormulaire() {
    const entrees = ['nrm-nom', 'nrm-prenom', 'nrm-tel'];
    entrees.forEach(id => el(id).addEventListener('input', () => {
      if (FID.client) { FID.client = null; FID.carte = null; FID.rec = null; }
      suggestions();
      rafraichirFormulaire();
    }));
    el('nrm-client-suggest').addEventListener('click', e => {
      const b = e.target.closest('[data-cid]'); if (!b) return;
      const c = clientsCache.find(x => x.id === b.dataset.cid);
      if (c) selectionnerClient(c);
    });
    el('nrm-fidelite').addEventListener('change', e => {
      if (e.target.name === 'nrm-rec') FID.rec = e.target.value || null;
      if (e.target.id === 'nrm-carte-sel') FID.carte = e.target.value || null;
    });
    document.querySelector('.nrm-moyen-row').addEventListener('click', () => setTimeout(rafraichirFormulaire, 0));
    new MutationObserver(() => {
      if (!el('new-res-overlay').classList.contains('open')) return;
      if (nrmEditId) {
        const r = resCache.get(nrmEditId) || {};
        FID.client = r.clientId || null;
        FID.carte = r.carteId || null;
        FID.rec = null;
      } else {
        FID.client = null; FID.carte = null; FID.rec = null;
      }
      if (FID.pending) { const c = clientsCache.find(x => x.id === FID.pending); FID.pending = null; if (c) selectionnerClient(c); }
      rafraichirFormulaire();
    }).observe(el('new-res-overlay'), { attributes: true, attributeFilter: ['class'] });
  }

  function rafraichirTout() {
    rafraichirFormulaire();
    if (el('clients-overlay') && el('clients-overlay').classList.contains('open')) rendreClients();
  }

  // ── Fenêtre Clients ──
  function ouvrirClients() {
    vue = { mode: 'liste', clientId: null, recherche: '' };
    el('clients-overlay').classList.add('open');
    rendreClients();
  }
  window.openClients = ouvrirClients;

  function fermerClients() { el('clients-overlay').classList.remove('open'); }

  function rendreClients() {
    const box = el('clients-contenu');
    if (vue.mode === 'fiche') return rendreFiche(box);
    if (vue.mode === 'parametres') return rendreParametres(box);
    const q = vue.recherche.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const liste = clientsCache.filter(c => !q || ((c.prenom || '') + ' ' + (c.nom || '') + ' ' + (c.tel || '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q))
      .sort((a, b) => (a.nom || '').localeCompare(b.nom || '', 'fr'));
    box.innerHTML = `
      <div class="cl-tete"><h2>Clients</h2><button class="cl-btn" data-act="fermer">✕</button></div>
      <div class="cl-outils">
        <input class="cl-input" id="cl-recherche" placeholder="Rechercher un nom ou un téléphone" value="${esc(vue.recherche)}">
        <button class="cl-btn cl-btn--plein" data-act="nouveau">＋ Nouveau client</button>
        <button class="cl-btn" data-act="parametres">⚙️ Fidélité</button>
        <button class="cl-btn" data-act="rattacher">🔗 Rattacher l'historique</button>
      </div>
      <div class="cl-liste">${liste.map(c => {
        const n = sessionsDuClient(c.id).length;
        const cartes = cartesDuClient(c.id).filter(x => restantes(x) > 0).length;
        return `<button class="cl-ligne" data-cid="${esc(c.id)}"><span><strong>${esc(c.prenom || '')} ${esc((c.nom || '').toUpperCase())}</strong><small>${esc(c.tel || c.email || '')}</small></span>
          <span class="cl-chips">${n} session${n > 1 ? 's' : ''}${cartes ? ` · 🎫 ${cartes}` : ''}${(c.recompenses || []).some(x => x.statut !== 'utilisee') ? ' · 🎁' : ''}</span></button>`;
      }).join('') || '<div class="cl-vide">Aucun client pour l\'instant.</div>'}</div>`;
    const rech = el('cl-recherche');
    rech.addEventListener('input', () => { vue.recherche = rech.value; rendreClients(); el('cl-recherche').focus(); el('cl-recherche').setSelectionRange(rech.value.length, rech.value.length); });
    box.onclick = onClickClients;
  }

  function onClickClients(e) {
    const act = e.target.closest('[data-act]');
    const ligne = e.target.closest('[data-cid]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'fermer') return fermerClients();
      if (a === 'retour') { vue.mode = 'liste'; return rendreClients(); }
      if (a === 'parametres') { vue.mode = 'parametres'; return rendreClients(); }
      if (a === 'rattacher') return rattacherHistorique();
      if (a === 'nouveau') return creerClient();
      if (a === 'sauver-client') return sauverClient();
      if (a === 'nouvelle-carte') { vue.carteForm = true; return rendreClients(); }
      if (a === 'annuler-carte') { vue.carteForm = false; return rendreClients(); }
      if (a === 'creer-carte') return creerCarte();
      if (a === 'sauver-param') return sauverParametres();
      if (a === 'reserver') {
        vue.mode = 'liste';
        fermerClients();
        FID.pending = vue.clientId;
        openNewResModal(aujourdhui());
        return;
      }
    }
    if (ligne) { vue.mode = 'fiche'; vue.clientId = ligne.dataset.cid; vue.carteForm = false; rendreClients(); }
  }

  function rendreFiche(box) {
    const cl = clientsCache.find(c => c.id === vue.clientId);
    if (!cl) { vue.mode = 'liste'; return rendreClients(); }
    const sessions = sessionsDuClient(cl.id);
    const total = sessions.reduce((s, r) => s + (Number(r.totalPrice) || 0), 0);
    const prochaine = cfg.palier - (sessions.length % cfg.palier);
    const cartes = cartesDuClient(cl.id);
    const recs = (cl.recompenses || []);
    box.innerHTML = `
      <div class="cl-tete"><button class="cl-btn" data-act="retour">← Liste</button><h2>${esc(cl.prenom || '')} ${esc((cl.nom || '').toUpperCase())}</h2><button class="cl-btn" data-act="fermer">✕</button></div>
      <div class="cl-bloc">
        <div class="cl-grille">
          <label>Prénom<input class="cl-input" id="cf-prenom" value="${esc(cl.prenom || '')}"></label>
          <label>Nom<input class="cl-input" id="cf-nom" value="${esc(cl.nom || '')}"></label>
          <label>Téléphone<input class="cl-input" id="cf-tel" value="${esc(cl.tel || '')}"></label>
          <label>Email<input class="cl-input" id="cf-email" value="${esc(cl.email || '')}"></label>
        </div>
        <div class="cl-actions"><button class="cl-btn cl-btn--plein" data-act="sauver-client">Enregistrer la fiche</button>
        <button class="cl-btn" data-act="reserver">📅 Nouvelle réservation</button></div>
      </div>
      <div class="cl-bloc"><strong>Historique</strong>
        <div class="cl-stats"><div><b>${sessions.length}</b><span>sessions</span></div><div><b>${euro(total)}</b><span>total</span></div><div><b>${prochaine}</b><span>avant la prochaine remise</span></div></div>
        <div class="cl-sessions">${sessions.slice().reverse().slice(0, 12).map(r => `<div>${fr(dateRes(r))} · ${esc(TYPES[r.type] || r.type)} · ${euro(r.totalPrice)}${r.remiseFidelite ? ` · <em>remise ${euro(r.remiseFidelite.montant)}</em>` : ''}${r.carteId ? ' · 🎫' : ''}</div>`).join('') || '<div class="cl-vide">Aucune session.</div>'}</div>
      </div>
      <div class="cl-bloc"><strong>🎁 Remises fidélité</strong>
        ${recs.map(x => `<div class="cl-rec cl-rec--${esc(x.statut)}">${euro(x.montant)} · palier ${x.rang} sessions · ${x.statut === 'utilisee' ? 'utilisée' : (estExpire(x.valideJusqu) ? 'expirée' : 'valable jusqu\'au ' + fr(x.valideJusqu))}</div>`).join('') || '<div class="cl-vide">Aucune remise pour l\'instant.</div>'}
      </div>
      <div class="cl-bloc"><strong>🎫 Cartes</strong>
        ${cartes.map(c => `<div class="cl-carte ${estExpire(c.valideJusqu) ? 'cl-carte--expiree' : ''}">
          <div><b>${esc(c.nom)}</b> · ${euro(c.montant)} · ${restantes(c)} / ${c.nbSessions} sessions restantes</div>
          <small>Achetée le ${fr(c.achatLe)} · valable jusqu'au ${fr(c.valideJusqu)}${estExpire(c.valideJusqu) ? ' (expirée, utilisable exceptionnellement)' : ''} · contenu : ${(c.contenu || []).map(t => esc(TYPES[t] || t)).join(', ') || '—'}</small>
          ${(c.utilisations || []).length ? `<small>Utilisées : ${(c.utilisations || []).map(u => fr(u.date)).join(', ')}</small>` : ''}
        </div>`).join('') || '<div class="cl-vide">Aucune carte.</div>'}
        ${vue.carteForm ? formulaireCarte() : `<div class="cl-actions"><button class="cl-btn cl-btn--plein" data-act="nouvelle-carte">＋ Vendre une carte</button></div>`}
      </div>`;
    box.onclick = onClickClients;
  }

  function formulaireCarte() {
    const achat = aujourdhui();
    return `<div class="cl-carteform">
      <div class="cl-grille">
        <label>Nom de la carte<input class="cl-input" id="cc-nom" placeholder="Carte 10 sessions pêche"></label>
        <label>Montant payé (€)<input class="cl-input" id="cc-montant" type="number" min="0" step="0.01"></label>
        <label>Nombre de sessions<input class="cl-input" id="cc-nb" type="number" min="1" value="10"></label>
        <label>Date d'achat<input class="cl-input" id="cc-achat" type="date" value="${achat}"></label>
        <label>Valable jusqu'au<input class="cl-input" id="cc-fin" type="date" value="${ajoutMois(achat, 12)}"></label>
      </div>
      <div class="cl-contenu">Contenu : ${Object.entries(TYPES).map(([k, v]) => `<label><input type="checkbox" class="cc-type" value="${k}" ${k === 'peche' ? 'checked' : ''}> ${v}</label>`).join('')}</div>
      <div class="cl-actions"><button class="cl-btn cl-btn--plein" data-act="creer-carte">Enregistrer la carte</button><button class="cl-btn" data-act="annuler-carte">Annuler</button></div>
    </div>`;
  }

  async function sauverClient() {
    const data = {
      prenom: el('cf-prenom').value.trim(), nom: el('cf-nom').value.trim(),
      tel: el('cf-tel').value.trim(), email: el('cf-email').value.trim(),
    };
    if (!data.prenom && !data.nom) return toast_('Prénom ou nom requis');
    await db.collection('clients').doc(vue.clientId).update(data);
    toast_('Fiche enregistrée');
  }

  async function creerClient() {
    const prenom = prompt('Prénom ?') || '';
    const nom = prompt('Nom ?') || '';
    if (!prenom.trim() && !nom.trim()) return;
    const tel = prompt('Téléphone (facultatif) ?') || '';
    const ref = await db.collection('clients').add({ prenom: prenom.trim(), nom: nom.trim(), tel: tel.trim(), email: '', recompenses: [], createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    vue.mode = 'fiche'; vue.clientId = ref.id; rendreClients();
  }

  async function creerCarte() {
    const nom = el('cc-nom').value.trim();
    const montant = Number(el('cc-montant').value);
    const nb = Math.floor(Number(el('cc-nb').value));
    const contenu = [...document.querySelectorAll('.cc-type:checked')].map(c => c.value);
    if (!nom || !(montant > 0) || !(nb >= 1) || !contenu.length) return toast_('Nom, montant, nombre de sessions et contenu requis');
    await db.collection('cartes').add({
      clientId: vue.clientId, nom, montant, nbSessions: nb, contenu,
      achatLe: el('cc-achat').value || aujourdhui(), valideJusqu: el('cc-fin').value || ajoutMois(aujourdhui(), 12),
      utilisations: [], createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    vue.carteForm = false;
    toast_('Carte enregistrée');
  }

  function rendreParametres(box) {
    box.innerHTML = `
      <div class="cl-tete"><button class="cl-btn" data-act="retour">← Liste</button><h2>Règles de fidélité</h2><button class="cl-btn" data-act="fermer">✕</button></div>
      <div class="cl-bloc">
        <div class="cl-grille">
          <label>Palier (toutes les … sessions)<input class="cl-input" id="p-palier" type="number" min="1" value="${cfg.palier}"></label>
          <label>Remise (% de la valeur des sessions du palier)<input class="cl-input" id="p-taux" type="number" min="0" step="0.5" value="${cfg.taux}"></label>
          <label>Validité de la remise (mois)<input class="cl-input" id="p-validite" type="number" min="1" value="${cfg.validiteMois}"></label>
        </div>
        <p class="cl-note">Les sessions comptent à vie. Les changements s'appliquent aux prochaines sessions enregistrées ; les remises déjà créées ne bougent pas.</p>
        <div class="cl-actions"><button class="cl-btn cl-btn--plein" data-act="sauver-param">Enregistrer les règles</button></div>
      </div>`;
    box.onclick = onClickClients;
  }

  async function sauverParametres() {
    const palier = Math.floor(Number(el('p-palier').value));
    const taux = Number(el('p-taux').value);
    const validiteMois = Math.floor(Number(el('p-validite').value));
    if (!(palier >= 1) || !(taux >= 0) || !(validiteMois >= 1)) return toast_('Valeurs invalides');
    await db.collection('config').doc('fidelite').set({ palier, taux, validiteMois });
    toast_('Règles enregistrées');
  }

  // Crée les fiches clients à partir des anciennes réservations sans client
  async function rattacherHistorique() {
    const sans = Array.from(resCache.values()).filter(r => !r.clientId && (r.nom || r.prenom));
    if (!sans.length) return toast_('Toutes les réservations sont déjà rattachées');
    if (!confirm(`${sans.length} réservation(s) à rattacher. Les fiches clients seront créées à partir des noms et téléphones. Continuer ?`)) return;
    const groupes = new Map();
    sans.forEach(r => {
      const cle = cleNom(r.prenom, r.nom) + '|' + chiffres(r.tel);
      if (!groupes.has(cle)) groupes.set(cle, []);
      groupes.get(cle).push(r);
    });
    let crees = 0;
    for (const [, liste] of groupes) {
      const ref = liste[0];
      const tel = chiffres(ref.tel);
      const cle = cleNom(ref.prenom, ref.nom);
      let cl = clientsCache.find(c => (tel && chiffres(c.tel) === tel) || (cle === cleNom(c.prenom, c.nom) && (!tel || !chiffres(c.tel))));
      if (!cl) {
        const doc = await db.collection('clients').add({ prenom: ref.prenom || '', nom: ref.nom || '', tel: ref.tel || '', email: ref.email || '', recompenses: [], createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        cl = { id: doc.id, prenom: ref.prenom || '', nom: ref.nom || '', tel: ref.tel || '', email: ref.email || '', recompenses: [] };
        clientsCache.push(cl);
        crees++;
      }
      for (let i = 0; i < liste.length; i += 400) {
        const batch = db.batch();
        liste.slice(i, i + 400).forEach(r => batch.update(db.collection('reservations').doc(r.id), { clientId: cl.id }));
        await batch.commit();
      }
      liste.forEach(r => { r.clientId = cl.id; });
    }
    toast_(`${crees} fiche(s) client créée(s), ${sans.length} réservation(s) rattachée(s)`);
    rendreClients();
  }

  function toast_(msg) {
    if (typeof toast === 'function') toast(msg, 'success'); else alert(msg);
  }

  // ── Mise en page ──
  function injecterInterface() {
    const style = document.createElement('style');
    style.textContent = `
      .nrm-suggest { margin-top:6px; display:grid; gap:4px; }
      .nrm-suggest[hidden] { display:none; }
      .nrm-suggest__item { text-align:left; border:1.5px solid var(--border,#ddd); border-radius:9px; padding:7px 10px; background:#fff; cursor:pointer; display:flex; justify-content:space-between; gap:8px; }
      .nrm-suggest__item small { color:var(--gray,#777); }
      .nrm-fid { margin-top:12px; padding:12px 14px; border-radius:12px; background:rgba(61,138,128,0.07); border:1px solid rgba(61,138,128,0.25); font-size:0.84rem; }
      .nrm-fid[hidden] { display:none; }
      .nrm-fid__titre { font-weight:700; margin-bottom:4px; }
      .nrm-fid__note { color:var(--gray,#777); margin:2px 0; font-size:0.8rem; }
      .nrm-fid__bloc { margin-top:8px; display:grid; gap:4px; }
      .nrm-fid__ligne { display:flex; gap:8px; align-items:center; cursor:pointer; }
      .nrm-fid select { margin-top:4px; }
      #clients-overlay .detail-modal { max-width:760px; width:95vw; max-height:90vh; overflow:auto; padding:20px; }
      .cl-tete { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
      .cl-tete h2 { font-size:1.2rem; margin:0; flex:1; text-align:center; }
      .cl-btn { border:1.5px solid var(--border,#ddd); background:#fff; border-radius:9px; padding:8px 12px; font-weight:600; cursor:pointer; font-size:0.85rem; }
      .cl-btn--plein { background:var(--primary,#3d8a80); color:#fff; border-color:var(--primary,#3d8a80); }
      .cl-input { width:100%; padding:9px 11px; border:1.5px solid var(--border,#ddd); border-radius:9px; font:inherit; }
      .cl-outils { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; }
      .cl-outils .cl-input { flex:1; min-width:200px; }
      .cl-liste { display:grid; gap:6px; }
      .cl-ligne { display:flex; justify-content:space-between; gap:10px; text-align:left; border:1px solid var(--border,#ddd); background:#fff; border-radius:11px; padding:10px 12px; cursor:pointer; }
      .cl-ligne small { display:block; color:var(--gray,#777); }
      .cl-chips { color:var(--gray,#777); font-size:0.82rem; white-space:nowrap; }
      .cl-bloc { border:1px solid var(--border,#ddd); border-radius:12px; padding:14px; margin-bottom:12px; background:#fff; }
      .cl-bloc > strong { display:block; margin-bottom:8px; }
      .cl-grille { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
      .cl-grille label { font-size:0.8rem; font-weight:600; display:grid; gap:4px; }
      .cl-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
      .cl-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:10px; text-align:center; }
      .cl-stats b { display:block; font-size:1.15rem; }
      .cl-stats span { font-size:0.75rem; color:var(--gray,#777); }
      .cl-sessions { display:grid; gap:4px; font-size:0.84rem; }
      .cl-sessions em { color:#1e8a4a; font-style:normal; font-weight:700; }
      .cl-rec, .cl-carte { font-size:0.84rem; padding:8px 10px; border-radius:9px; background:rgba(35,32,28,0.04); margin-top:6px; }
      .cl-rec--utilisee { opacity:0.55; }
      .cl-carte small { display:block; color:var(--gray,#777); margin-top:2px; }
      .cl-carte--expiree { opacity:0.6; }
      .cl-carteform { margin-top:12px; padding-top:12px; border-top:1px dashed var(--border,#ddd); }
      .cl-contenu { margin-top:10px; display:flex; gap:12px; flex-wrap:wrap; font-size:0.84rem; }
      .cl-note, .cl-vide { color:var(--gray,#777); font-size:0.84rem; }
      @media (max-width:600px) { .cl-grille { grid-template-columns:1fr; } .cl-stats { grid-template-columns:1fr 1fr 1fr; } }
    `;
    document.head.appendChild(style);

    const fond = document.createElement('div');
    fond.className = 'detail-modal-overlay';
    fond.id = 'clients-overlay';
    fond.innerHTML = '<div class="detail-modal" id="clients-contenu"></div>';
    document.body.appendChild(fond);
    fond.addEventListener('click', e => { if (e.target === fond) fermerClients(); });

    const ligneTel = el('nrm-tel').closest('.nrm-row');
    ligneTel.insertAdjacentHTML('afterend', '<div class="nrm-suggest" id="nrm-client-suggest" hidden></div><div class="nrm-fid" id="nrm-fidelite" hidden></div>');
  }

  function init() {
    injecterInterface();
    initFormulaire();
    auth.onAuthStateChanged(u => { if (u) demarrer(); });
    const bouton = document.createElement('button');
    bouton.className = 'btn-logout';
    bouton.textContent = '👥 Clients';
    bouton.onclick = ouvrirClients;
    document.querySelector('.admin-nav__right').insertBefore(bouton, document.getElementById('partners-btn'));
  }

  init();
})();
