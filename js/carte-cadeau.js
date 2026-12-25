// ================================================================
// Page « Offrir une carte cadeau » (carte-cadeau.html)
// La demande est enregistrée dans « messages » : elle arrive dans l'admin,
// bouton « ✉️ Messages », avec la carte préremplie. Aucun paiement ici.
// ================================================================
(function () {
  'use strict';
  const CC = window.CartesCadeaux, $ = id => document.getElementById(id), form = $('carte-cadeau');
  const euro = x => x.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 }) + ' €';
  const v = id => $(id).value.trim();
  const cartes = [...form.querySelectorAll('.kdo-choix')];
  let numero = nouveauNumero();

  function nouveauNumero() {     // gardé en cas de nouvel essai : une demande n'arrive jamais deux fois
    return [...crypto.getRandomValues(new Uint8Array(20))].map(x => 'abcdefghijklmnopqrstuvwxyz012345'[x & 31]).join('');
  }
  const choisie = () => (form.querySelector('input[name="carte"]:checked') || {}).value;
  const commande = () => CC.calculer(choisie(), $('kdo-quantite').value);
  const acheteur = () => `${v('kdo-prenom')} ${v('kdo-nom')}`.trim();

  // ── Prix ─────────────────────────────────────────────────────
  function prix() {
    cartes.forEach(e => {
      const input = e.querySelector('input'), c = CC.calculer(input.value, 1);
      e.hidden = !c;
      if (!c) { input.checked = false; return; }
      e.querySelector('.kdo-prix b').textContent = euro(c.prix);
      const barre = e.querySelector('.kdo-prix s');
      barre.hidden = c.prix >= c.valeur;
      barre.textContent = euro(c.valeur);
    });
    if (!choisie()) cartes.find(e => !e.hidden).querySelector('input').checked = true;
    const c = commande();
    $('kdo-total').textContent = euro(c.prix);
    $('kdo-total-avant').textContent = euro(c.valeur);
    $('kdo-total-avant').hidden = c.prix >= c.valeur;
    apercu();
  }

  // ── Aperçu ───────────────────────────────────────────────────
  let tour = 0;
  async function apercu() {
    const c = commande(), t = ++tour;
    try {
      const cv = await CC.dessiner({ nbSessions: c.sessions, prestation: c.prestation, deLaPartDe: v('kdo-de') || acheteur(), pour: v('kdo-pour'), validite: CC.validite(), code: '(aperçu)' });
      if (t !== tour) return;
      const vue = $('kdo-apercu');
      vue.width = cv.width; vue.height = cv.height;
      vue.getContext('2d').drawImage(cv, 0, 0);
    } catch (e) { console.warn('[Carte cadeau]', e.message); }
  }

  form.addEventListener('change', prix);
  form.addEventListener('input', e => { if (e.target.type === 'text') apercu(); });
  document.addEventListener('lac:tarifs', prix);
  prix();

  // ── Envoi ────────────────────────────────────────────────────
  function dire(t) { $('kdo-erreur').textContent = t || ''; $('kdo-erreur').hidden = !t; }
  function verifier() {
    const cas = [
      [!v('kdo-prenom'), 'kdo-prenom', 'Indiquez votre prénom.'],
      [!v('kdo-nom'), 'kdo-nom', 'Indiquez votre nom.'],
      [v('kdo-tel').replace(/\D/g, '').length < 9, 'kdo-tel', 'Indiquez un numéro de téléphone valide : nous vous appelons pour le règlement.'],
      [!$('kdo-email').checkValidity(), 'kdo-email', 'Vérifiez votre adresse e-mail.'],
      [!$('kdo-rgpd').checked, 'kdo-rgpd', 'Cochez la case sur vos données pour envoyer la demande.'],
    ].find(c => c[0]);
    if (!cas) return true;
    dire(cas[2]); $(cas[1]).focus(); return false;
  }

  const champ = x => typeof x === 'number' ? { doubleValue: x }
    : typeof x === 'boolean' ? { booleanValue: x }
    : typeof x === 'object' ? { mapValue: { fields: champs(x) } }
    : { stringValue: x };
  function champs(o) { return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, champ(x)])); }

  async function envoyer(data) {
    const base = 'projects/lac-de-podensac/databases/(default)/documents';
    const r = await fetch(`https://firestore.googleapis.com/v1/${base}:commit?key=AIzaSyAa3VmJepGZa7tcqWZ5Q3-qB-lkumfLmuA`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ writes: [{
        update: { name: `${base}/messages/${numero}`, fields: champs(data) },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false },
      }] }),
    });
    if (!r.ok && r.status !== 409) throw new Error('HTTP ' + r.status);   // 409 : déjà reçue au premier essai
  }

  // Résumé en français, lisible tel quel dans l'admin
  function resume(c) {
    return [
      `${c.quantite} × ${c.nom}`,
      `À payer : ${c.prix.toFixed(2).replace('.', ',').replace(',00', '')} €` + (c.prix < c.valeur ? ` (au lieu de ${c.valeur.toFixed(2).replace('.', ',').replace(',00', '')} €)` : ''),
      `De la part de : ${v('kdo-de') || acheteur()}`,
      v('kdo-pour') && `Pour : ${v('kdo-pour')}`,
      v('kdo-message') && `\n${v('kdo-message')}`,
    ].filter(Boolean).join('\n');
  }

  form.addEventListener('submit', async e => {
    e.preventDefault(); dire();
    if (!verifier()) return;
    const c = commande(), b = $('kdo-envoyer'), texte = b.textContent, message = resume(c);
    const data = {
      prenom: v('kdo-prenom'), nom: v('kdo-nom'), email: v('kdo-email'), tel: v('kdo-tel'),
      sujet: '🎁 Demande de carte cadeau', message, lu: false, page: 'carte-cadeau',
      carte: { id: c.id, quantite: c.quantite, prix: c.prix, deLaPartDe: v('kdo-de') || acheteur(), pour: v('kdo-pour') },
    };
    const langue = document.documentElement.lang;
    if (langue !== 'fr') data.langue = langue;
    b.disabled = true; b.textContent = 'Envoi en cours…';
    try {
      await envoyer(data);
      if (window.lacTrack) window.lacTrack('demande_carte_cadeau');
      form.hidden = true; $('kdo-fini').hidden = false;
      $('kdo-fini').focus(); $('kdo-fini').scrollIntoView({ block: 'center' });
    } catch (err) {
      console.warn('[Carte cadeau]', err.message);
      $('kdo-mail').href = 'mailto:contact@escalesflottantes.fr?subject=' + encodeURIComponent('Demande de carte cadeau')
        + '&body=' + encodeURIComponent(`${message}\n\n${acheteur()}\n${data.tel}\n${data.email}`);
      $('kdo-echec').hidden = false; $('kdo-echec').scrollIntoView({ block: 'center' });
    }
    b.disabled = false; b.textContent = texte;
  });
  $('kdo-autre').addEventListener('click', () => {
    numero = nouveauNumero();
    ['kdo-pour', 'kdo-message'].forEach(id => { $(id).value = ''; });
    $('kdo-echec').hidden = true; $('kdo-fini').hidden = true; form.hidden = false;
    prix(); form.scrollIntoView();
  });
})();
