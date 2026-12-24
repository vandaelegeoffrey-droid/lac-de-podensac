// ================================================================
// Admin : prises envoyées par les clients (ma-prise.html).
// Publier = copier la prise dans les documents publics lus par la
// visite sous l'eau (voir js/carte-3d/clients.js), puis l'enlever de
// la file d'attente. Utilise db, auth, toast, mEsc et showRulesBanner d'admin.html.
// ================================================================
(function () {
  let outils = null, attente = [], publiees = null, arret = null, occupe = false;
  const $ = id => document.getElementById(id);
  const charger = () => (outils ||= import('./carte-3d/clients.js?v=20261224l'));
  const LISTE = () => db.collection('public').doc('clones');
  const bouton = (t, coul, plein) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = `min-height:40px;padding:8px 16px;border:1px solid ${coul};border-radius:8px;font-weight:700;cursor:pointer;background:${plein ? coul : '#fff'};color:${plein ? '#fff' : coul};`; return b; };
  const lire = async s => { try { return (await charger()).nettoyer(JSON.parse(s)); } catch (e) { return null; } };

  async function preparer(doc) {
    const o = await charger(), d = doc.data(), f = await lire(d.fiche);
    const ok = f && f.id === doc.id && o.imageValide(d.texture) && o.imageValide(d.photo);
    return { id: doc.id, f: ok ? f : null, texture: d.texture, photo: d.photo };
  }
  function ligne(f, o) {
    return [o.NOMS[f.e], f.p && f.p.toLocaleString('fr-FR') + ' kg', f.t && f.t.toLocaleString('fr-FR') + ' cm', f.d && new Date(f.d + 'T12:00').toLocaleDateString('fr-FR'), f.a].filter(Boolean).join(' · ');
  }
  function champ(titre, valeur, max) {
    const l = document.createElement('label'), i = document.createElement('input');
    l.style.cssText = 'display:block;font-size:0.8rem;color:#555;margin-bottom:8px;'; l.textContent = titre;
    i.value = valeur; i.maxLength = max; i.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:8px 10px;border:1px solid #ccc;border-radius:8px;font-size:16px;';
    l.append(i); return [l, i];
  }
  async function afficher() {
    const n = attente.length, badge = $('prises-badge');
    badge.textContent = n; badge.style.display = n ? 'inline-block' : 'none';
    if ($('prises-modal').style.display === 'none') return;
    const o = await charger(), zone = $('prises-attente');
    zone.replaceChildren(...attente.map(a => {
      const c = document.createElement('div'); c.style.cssText = 'border:1px solid #3d8a80;border-radius:12px;padding:14px;margin-bottom:12px;background:#f4fbf9;';
      const refuser = bouton('Refuser', '#d64541'); refuser.onclick = () => agir(() => refuserPrise(a));
      if (!a.f) { c.append('Envoi illisible. ', refuser); return c; }
      const vues = document.createElement('div'); vues.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px;';
      const boite = document.createElement('div'); boite.style.cssText = 'flex:1 1 380px;min-width:0;position:relative;aspect-ratio:3/2;border-radius:10px;overflow:hidden;background:linear-gradient(#4f9d8c,#12463f);';
      const toile = document.createElement('canvas'); toile.style.cssText = 'display:block;width:100%;height:100%;'; toile.setAttribute('aria-label', 'Le poisson en 3D : glissez pour le faire tourner');
      const aide = document.createElement('div'); aide.style.cssText = 'position:absolute;left:0;right:0;bottom:8px;text-align:center;color:#fff;font-size:0.8rem;pointer-events:none;text-shadow:0 1px 3px #000;'; aide.textContent = 'Glissez pour le faire tourner';
      boite.append(toile, aide);
      const im = document.createElement('img'); im.src = a.photo; im.alt = 'Photo envoyée'; im.style.cssText = 'flex:1 1 200px;min-width:0;max-width:100%;max-height:300px;object-fit:contain;border-radius:10px;';
      vues.append(boite, im);
      import('./carte-3d/apercu.js?v=20261224l').then(m => { const v = m.creerApercu(toile); if (!v) throw new Error('3D indisponible'); return v.montrer(a.f, a.texture); })
        .catch(e => { console.warn('[Prises] aperçu 3D', e.message); aide.textContent = 'L\'aperçu 3D ne marche pas sur cet appareil.'; });
      const t = document.createElement('div'); t.style.cssText = 'font-weight:700;margin-bottom:10px;'; t.textContent = ligne(a.f, o);
      const [l1, nom] = champ('Nom affiché', a.f.n, 40), [l2, mot] = champ('Message affiché', a.f.m, 200), [l3, appat] = champ('Appât ou leurre', a.f.a, 60);
      const corrigee = () => ({ ...a.f, n: nom.value, m: mot.value, a: appat.value });
      const publier = bouton('Publier dans le lac', '#2e7d32', true); publier.onclick = () => agir(() => publierPrise(a, corrigee()));
      const lac = bouton('Le voir dans le lac', '#2f6b57'); lac.onclick = () => {   // comme le pêcheur : visible sur cet appareil seulement
        o.garder({ fiche: o.nettoyer(corrigee()), texture: a.texture, photo: a.photo, envoyee: true });
        window.open('carte-3d.html#clone-' + a.f.id, '_blank');
      };
      const actions = document.createElement('div'); actions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;'; actions.append(publier, lac, refuser);
      c.append(vues, t, l1, l3, l2, actions); return c;
    }));
    if (!n) zone.textContent = 'Aucune prise en attente.';
    $('prises-publiees').replaceChildren(...(publiees || []).map(f => {
      const c = document.createElement('div'); c.style.cssText = 'display:flex;gap:8px 14px;align-items:center;flex-wrap:wrap;padding:10px 0;border-top:1px solid #eee;font-size:0.88rem;';
      const t = document.createElement('span'); t.style.cssText = 'flex:1 1 200px;overflow-wrap:anywhere;'; t.textContent = `${f.n} : ${ligne(f, o)}`;
      const v = document.createElement('a'); v.href = 'carte-3d.html#clone-' + f.id; v.target = '_blank'; v.textContent = 'Voir nager'; v.style.color = '#2f6b57';
      const r = bouton('Retirer', '#d64541'); r.onclick = () => { if (confirm(`Retirer définitivement du lac la prise de ${f.n} ?`)) agir(() => retirer(f)); };
      const p = bouton(f.a ? 'Modifier l\'appât' : 'Ajouter l\'appât', '#2f6b57'); p.onclick = () => {
        const a = prompt(`Appât ou leurre utilisé par ${f.n} :`, f.a);
        if (a !== null) agir(async () => { await modifierListe(l => l.map(x => (x.id === f.id ? o.nettoyer({ ...x, a }) : x)), () => {}); toast('Appât enregistré ✔'); });
      };
      c.append(t, v, p, r); return c;
    }));
    if (publiees && !publiees.length) $('prises-publiees').textContent = 'Aucune prise publiée pour l\'instant.';
  }
  async function agir(action) {
    if (occupe) return;
    occupe = true;
    try { await action(); } catch (e) { console.error('[Prises]', e); toast('Erreur : ' + e.message, 'error'); }
    occupe = false; afficher();
  }
  /** Relit et réécrit la liste publique dans la même transaction, pour ne jamais perdre une prise. */
  async function modifierListe(changer, ecrire) {
    const o = await charger(); let l;
    await db.runTransaction(async tr => {
      const cur = await tr.get(LISTE());
      l = changer(cur.exists ? JSON.parse(cur.data().liste || '[]').map(o.nettoyer).filter(Boolean) : []);
      tr.set(LISTE(), { liste: JSON.stringify(l), maj: firebase.firestore.FieldValue.serverTimestamp() });
      ecrire(tr);
    });
    publiees = l;
  }
  async function publierPrise(a, brute) {
    const f = (await charger()).nettoyer(brute), pub = db.collection('public');
    await modifierListe(l => [f, ...l.filter(x => x.id !== f.id)], tr => {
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
    await modifierListe(l => l.filter(x => x.id !== f.id), tr => { tr.delete(pub.doc('clone-' + f.id)); tr.delete(pub.doc('clone-photo-' + f.id)); });
    (await charger()).oublier(f.id);
    toast('Prise retirée du lac');
  }

  window.openPrisesModal = async function () {
    $('prises-modal').style.display = 'flex';
    afficher();
    if (!publiees) {
      try { const o = await charger(), s = await LISTE().get(); publiees = s.exists ? JSON.parse(s.data().liste || '[]').map(o.nettoyer).filter(Boolean) : []; } catch (e) { toast('Liste illisible : ' + e.message, 'error'); }
      afficher();
    }
  };
  window.closePrisesModal = function () { $('prises-modal').style.display = 'none'; };
  $('prises-modal').addEventListener('click', e => { if (e.target.id === 'prises-modal') closePrisesModal(); });

  auth.onAuthStateChanged(user => {
    if (!user) { if (arret) arret(); arret = null; attente = []; publiees = null; closePrisesModal(); return; }
    if (arret) return;
    arret = db.collection('prises').where('statut', '==', 'attente').limit(20).onSnapshot(async s => { attente = await Promise.all(s.docs.map(preparer)); afficher(); }, e => { console.warn('[Prises]', e.code); arret = null; });
    // Tant que les règles de la base ne sont pas à jour, les clients ne peuvent rien envoyer
    charger().then(o => o.envoiOuvert()).then(ok => {
      if (ok !== false) return;
      $('prises-regles').style.display = 'block';
      showRulesBanner('Pour que les clients puissent envoyer la photo de leur prise (page « Faites nager votre poisson »), la base doit l\'autoriser.');
    });
  });
})();
