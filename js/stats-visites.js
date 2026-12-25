// ── Statistiques : onglet « Visites du site » ──
// Lit les compteurs journaliers écrits par js/visites.js (collection visites,
// un document par jour AAAA-MM-JJ). Utilise hbars/escHtml/isoOf de stats-dashboard.js.

const PAGE_LABELS = {
  accueil: '🏠 Accueil', peche: '🎣 Pêche & réservation', peche_carpe: '🐟 Pêche de la carpe', peche_carnassier: '🐊 Pêche du carnassier',
  peche_au_coup: '🪱 Pêche au coup', barque_canoe: '🛶 Barque & canoë', camping_bord_du_lac: '⛺ Camping bord du lac',
  barbecue_groupes: '🔥 Barbecue & groupes', carte: '🗺️ Cartes du lac', carte_3d: '🐟 Carte 3D', galerie: '📸 Galerie', contact: '✉️ Contact', questions_frequentes: '❓ Questions fréquentes',
  reglement: '📜 Règlement', youtubeurs_peche: '▶️ Vu sur YouTube', mentions_legales: 'Mentions légales', confidentialite: 'Confidentialité',
  page_404: '⚠️ Page introuvable (404)',
};
const SOURCE_LABELS = { direct: '🔗 Accès direct / favori', recherche: '🔎 Moteurs de recherche', reseaux: '📱 Réseaux sociaux', sites: '🌐 Autres sites', ia: '🤖 Assistants IA', email: '📧 E-mail', campagne: '📣 Campagnes' };
const REF_LABELS = { direct: 'Direct', google: 'Google', bing: 'Bing', qwant: 'Qwant', duckduckgo: 'DuckDuckGo', ecosia: 'Ecosia', yahoo: 'Yahoo', facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', whatsapp: 'WhatsApp', x: 'X (Twitter)', pinterest: 'Pinterest', snapchat: 'Snapchat', linkedin: 'LinkedIn', assistants_ia: 'ChatGPT, Gemini…' };
const DEV_LABELS = { mobile: '📱 Mobile', ordinateur: '💻 Ordinateur', tablette: '📲 Tablette' };
const OS_LABELS = { android: 'Android', ios: 'iPhone / iPad', windows: 'Windows', macos: 'Mac', linux: 'Linux', autre: 'Autre' };
const BR_LABELS = { chrome: 'Chrome', safari: 'Safari', samsung: 'Samsung Internet', firefox: 'Firefox', edge: 'Edge', opera: 'Opera', appli_facebook_instagram: 'Appli Facebook / Instagram', autre: 'Autre' };
const LANG_LABELS = { fr: '🇫🇷 Français', en: '🇬🇧 Anglais', es: '🇪🇸 Espagnol', de: '🇩🇪 Allemand', nl: '🇳🇱 Néerlandais', it: '🇮🇹 Italien', pt: '🇵🇹 Portugais' };
const ACTION_LABELS = {
  reservation_envoyee: '✅ Demande de réservation envoyée', debut_booking_form: '📝 Formulaire de réservation commencé',
  message_contact_envoye: '✉️ Message de contact envoyé', debut_contact_form: '📝 Formulaire de contact commencé',
  demande_carte_cadeau: '🎁 Demande de carte cadeau envoyée', debut_carte_cadeau: '📝 Formulaire de carte cadeau commencé',
  clic_telephone: '📞 Clic sur le téléphone', clic_email: '📧 Clic sur l\'e-mail', clic_whatsapp: '💬 Clic WhatsApp',
  clic_itineraire: '🗺️ Clic itinéraire / carte', clic_reseaux_sociaux: '📱 Clic vers les réseaux sociaux',
};

let visitesDocs = null;      // { 'AAAA-MM-JJ': data }
let visitesPeriod = 30;
let visitesError = null;

function vLabel(map, k) { return map[k] || escHtml(String(k).replace(/_/g, map === REF_LABELS ? '.' : ' ')); }
function vNum(n) { return Math.round(n || 0).toLocaleString('fr-FR'); }
function vPct(a, b) { return b ? Math.round(a / b * 100) : 0; }

window.showStatsTab = function (tab) {
  document.querySelectorAll('.stats-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('tab-activite').style.display = tab === 'activite' ? '' : 'none';
  document.getElementById('tab-visites').style.display = tab === 'visites' ? '' : 'none';
  try { sessionStorage.setItem('stats_tab', tab); } catch (e) {}
  if (tab === 'visites') {
    if (visitesDocs === null) loadVisites(); else renderVisites();
  }
};

window.loadVisites = function (force) {
  if (visitesDocs !== null && !force) return;
  const box = document.getElementById('visites-content');
  if (box && visitesDocs === null) box.innerHTML = '<div class="viz-empty">Chargement des visites…</div>';
  const from = new Date(); from.setDate(from.getDate() - 800);
  return db.collection('visites').where(firebase.firestore.FieldPath.documentId(), '>=', isoOf(from)).get().then(snap => {
    visitesDocs = {};
    snap.docs.forEach(d => { visitesDocs[d.id] = d.data(); });
    visitesError = null;
    if (document.getElementById('tab-visites').style.display !== 'none') renderVisites();
  }).catch(err => {
    console.error('Visites :', err);
    visitesError = err.message || String(err);
    visitesDocs = {};
    renderVisites();
  });
};

window.setVisitesPeriod = function (p) { visitesPeriod = p; renderVisites(); };

function sumDays(days) {
  const t = { pv: 0, visites: 0, nouveaux: 0, multi: 0 };
  const maps = ['pages', 'entrees', 'heures', 'sources', 'referents', 'appareils', 'systemes', 'navigateurs', 'langues', 'actions'];
  maps.forEach(m => { t[m] = {}; });
  days.forEach(iso => {
    const d = visitesDocs[iso];
    if (!d) return;
    ['pv', 'visites', 'nouveaux', 'multi'].forEach(k => { t[k] += Number(d[k]) || 0; });
    maps.forEach(m => { Object.entries(d[m] || {}).forEach(([k, v]) => { t[m][k] = (t[m][k] || 0) + (Number(v) || 0); }); });
  });
  return t;
}

function dayList(endIso, n) {
  const out = [];
  const d = new Date(endIso + 'T12:00:00');
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push(isoOf(x)); }
  return out;
}

function mapBars(obj, labels, opts = {}) {
  const total = Object.values(obj).reduce((s, v) => s + v, 0);
  const rows = Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, opts.limit || 12).map(([k, v]) => ({
    label: vLabel(labels || {}, k), value: v, text: vNum(v), sub: total ? vPct(v, total) + ' %' : '',
    tip: `<b>${vLabel(labels || {}, k)}</b><br>${vNum(v)} ${opts.unit || ''} (${vPct(v, total)} %)`,
  }));
  return hbars(rows, { noDrill: true, empty: 'Pas encore de données sur cette période.' });
}

function evoBadge(cur, prev, invert) {
  if (!prev) return '';
  const e = Math.round((cur - prev) / prev * 100);
  const good = invert ? e <= 0 : e >= 0;
  return `<span class="v-evo ${good ? 'up' : 'down'}">${e >= 0 ? '▲ +' : '▼ '}${e} %</span>`;
}

function renderVisites() {
  const box = document.getElementById('visites-content');
  if (!box || visitesDocs === null) return;
  const P = visitesPeriod;
  const today = todayIso();
  const days = dayList(today, P);
  const prevDays = dayList(isoOf(new Date(new Date(days[0] + 'T12:00:00').getTime() - 86400000)), P);
  const t = sumDays(days), p = sumDays(prevDays);
  const firstDay = Object.keys(visitesDocs).sort()[0];

  document.querySelectorAll('.v-period').forEach(b => b.classList.toggle('active', Number(b.dataset.p) === P));

  if (!firstDay) {
    box.innerHTML = `<div class="viz-card">
      <h4>📡 Le compteur de visites vient d'être installé</h4>
      <p class="v-help">Les visites apparaîtront ici au fur et à mesure (vos propres visites depuis cet appareil ne sont pas comptées, puisque vous ouvrez l'admin dessus).</p>
      ${visitesError ? `<p class="v-help" style="color:var(--danger)">Erreur de lecture : ${escHtml(visitesError)}</p>` : ''}
      <p class="v-help"><b>Une étape à faire une seule fois :</b> pour que le site ait le droit d'enregistrer les visites, il faut publier les nouvelles règles Firestore.
      Console Firebase → Firestore Database → onglet <b>Règles</b> : remplacez tout le texte par celui copié avec ce bouton, puis « Publier ».</p>
      <button class="filter-btn" onclick="copyFirestoreRules(this)">📋 Copier les règles</button>
    </div>`;
    return;
  }

  const rebond = t.visites ? 100 - vPct(t.multi, t.visites) : 0;
  const rebondPrev = p.visites ? 100 - vPct(p.multi, p.visites) : 0;
  const ppv = t.visites ? t.pv / t.visites : 0, ppvPrev = p.visites ? p.pv / p.visites : 0;
  const resa = t.actions.reservation_envoyee || 0, resaPrev = p.actions.reservation_envoyee || 0;
  const conv = t.visites ? resa / t.visites * 100 : 0;
  const tel = t.actions.clic_telephone || 0;
  const contacts = t.actions.message_contact_envoye || 0;
  const partial = firstDay > days[0];

  // Courbe : visites par jour (ou par semaine sur 1 an)
  const weekly = P > 90;
  const buckets = [];
  if (weekly) {
    for (let i = 0; i < days.length; i += 7) buckets.push(days.slice(i, i + 7));
  } else days.forEach(d => buckets.push([d]));
  const series = buckets.map(b => ({ days: b, v: b.reduce((s, d) => s + ((visitesDocs[d] || {}).visites || 0), 0), pv: b.reduce((s, d) => s + ((visitesDocs[d] || {}).pv || 0), 0) }));
  const maxV = Math.max(...series.map(s => s.v), 1);
  const fmtD = iso => `${parseInt(iso.slice(8))} ${MOIS_COURT[parseInt(iso.slice(5, 7)) - 1].toLowerCase()}`;
  const labelEvery = Math.ceil(series.length / (window.innerWidth < 600 ? 6 : 12));
  const chart = `<div class="v-chart">${series.map((s, i) => {
    const d0 = s.days[0], dow = (new Date(d0 + 'T12:00:00').getDay() + 6) % 7;
    const lab = weekly ? `Semaine du ${fmtD(d0)}` : `${JOURS_COURT[dow]} ${fmtD(d0)}`;
    return `<div class="v-col" data-tip="<b>${lab}</b><br>${vNum(s.v)} visite${s.v > 1 ? 's' : ''}<br>${vNum(s.pv)} pages vues">
      <div class="v-bar${!weekly && dow >= 5 ? ' we' : ''}" style="height:${s.v / maxV * 100}%"></div>
      <div class="v-x">${i % labelEvery === 0 ? fmtD(d0) : ''}</div></div>`;
  }).join('')}</div>`;

  // Jours de la semaine (moyenne de visites)
  const dowSum = Array(7).fill(0), dowN = Array(7).fill(0);
  days.forEach(d => { if (d < firstDay) return; const w = (new Date(d + 'T12:00:00').getDay() + 6) % 7; dowSum[w] += (visitesDocs[d] || {}).visites || 0; dowN[w]++; });
  const dowAvg = dowSum.map((s, i) => dowN[i] ? s / dowN[i] : 0);
  const maxDow = Math.max(...dowAvg, 0.0001);
  const dowHtml = `<div class="vb-wrap" style="height:160px">${dowAvg.map((v, i) => `
    <div class="vb-col" data-tip="<b>${JOURS_COURT[i]}</b><br>${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} visites en moyenne">
      <div class="vb-val">${v ? v.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : '—'}</div>
      <div class="vb-track"><div class="vb-fill${i >= 5 ? ' we' : ''}" style="height:${v / maxDow * 100}%"></div></div>
      <div class="vb-label">${JOURS_COURT[i]}</div></div>`).join('')}</div>`;

  // Heures
  const hrs = Array.from({ length: 24 }, (_, h) => t.heures['h' + String(h).padStart(2, '0')] || 0);
  const maxH = Math.max(...hrs, 1);
  const hrsHtml = `<div class="v-hours">${hrs.map((v, h) => `
    <div class="v-hcol" data-tip="<b>${h} h – ${h + 1} h</b><br>${vNum(v)} pages vues">
      <div class="v-htrack"><div class="v-hbar" style="height:${v / maxH * 100}%"></div></div>
      <div class="v-x">${h % 3 === 0 ? h + 'h' : ''}</div></div>`).join('')}</div>`;

  // Entonnoir de réservation
  const pecheViews = t.pages.peche || 0;
  const started = t.actions.debut_booking_form || 0;
  const funnel = [
    { label: '👀 Visites du site', value: t.visites },
    { label: '🎣 Pages « Pêche & réservation » vues', value: pecheViews },
    { label: '📝 Formulaire de réservation commencé', value: started },
    { label: '✅ Demande de réservation envoyée', value: resa },
  ].map((r, i, a) => ({ ...r, text: vNum(r.value), sub: i ? `${vPct(r.value, a[0].value)} % des visites` : '' }));

  const kpi = (val, label, evo, tip) => `<div class="kpi-card primary" ${tip ? `data-tip="${escHtml(tip)}"` : ''}><div class="kpi-value">${val}</div><div class="kpi-label">${label}</div>${evo || ''}</div>`;

  box.innerHTML = `
    ${partial ? `<div class="v-notice">ℹ️ Le compteur tourne depuis le ${fmtD(firstDay)} ${firstDay.slice(0, 4)} : la période choisie n'est que partiellement couverte${p.visites ? '' : ', et il n\'y a pas encore de période précédente pour comparer'}.</div>` : ''}
    <div class="kpi-grid">
      ${kpi(vNum(t.visites), '👥 Visites', evoBadge(t.visites, p.visites), 'Une visite = une personne qui arrive sur le site (plusieurs pages possibles)')}
      ${kpi(vNum(t.pv), '📄 Pages vues', evoBadge(t.pv, p.pv))}
      ${kpi(ppv.toLocaleString('fr-FR', { maximumFractionDigits: 1 }), '📚 Pages par visite', evoBadge(ppv, ppvPrev))}
      ${kpi(rebond + ' %', '↩️ Taux de rebond', evoBadge(rebond, rebondPrev, true), 'Part des visites qui repartent après une seule page. Plus c\'est bas, mieux c\'est.')}
      ${kpi(vPct(t.nouveaux, t.visites) + ' %', '🆕 Nouveaux visiteurs', '', `${vNum(t.nouveaux)} nouveaux, ${vNum(t.visites - t.nouveaux)} visites de personnes déjà venues`)}
      ${kpi(vNum(resa), '✅ Demandes de réservation', evoBadge(resa, resaPrev), 'Formulaires de réservation envoyés depuis le site')}
      ${kpi(conv.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %', '🎯 Taux de conversion', '', 'Demandes de réservation ÷ visites')}
      ${kpi(vNum(tel), '📞 Clics sur le téléphone', evoBadge(tel, p.actions.clic_telephone || 0))}
      ${kpi(vNum(contacts), '✉️ Messages de contact', evoBadge(contacts, p.actions.message_contact_envoye || 0))}
    </div>
    <div class="viz-grid">
      <div class="viz-card wide"><h4>📈 Visites ${weekly ? 'par semaine' : 'par jour'}</h4><div class="viz-help">Week-ends en orange. Survolez ou touchez une barre pour le détail.</div>${chart}</div>
      <div class="viz-card"><h4>🎯 Parcours de réservation</h4><div class="viz-help">Combien de visiteurs vont jusqu'à la demande de réservation.</div>${hbars(funnel, { noDrill: true, empty: 'Pas encore de données sur cette période.' })}</div>
      <div class="viz-card"><h4>🧭 D'où viennent les visiteurs</h4><div class="viz-help">Type de source, à l'arrivée sur le site.</div>${mapBars(t.sources, SOURCE_LABELS, { unit: 'visites' })}</div>
      <div class="viz-card"><h4>🔗 Sites et réseaux d'origine</h4><div class="viz-help">Le détail : Google, Facebook, Instagram, autres sites…</div>${mapBars(t.referents, REF_LABELS, { unit: 'visites', limit: 15 })}</div>
      <div class="viz-card"><h4>📄 Pages les plus vues</h4><div class="viz-help">Toutes les pages vues, y compris en cours de visite.</div>${mapBars(t.pages, PAGE_LABELS, { unit: 'vues', limit: 20 })}</div>
      <div class="viz-card"><h4>🚪 Pages d'arrivée</h4><div class="viz-help">La première page vue : souvent celle trouvée sur Google ou partagée.</div>${mapBars(t.entrees, PAGE_LABELS, { unit: 'visites', limit: 15 })}</div>
      <div class="viz-card"><h4>🖱️ Actions des visiteurs</h4><div class="viz-help">Formulaires, appels, itinéraires, réseaux sociaux.</div>${mapBars(t.actions, ACTION_LABELS, { unit: 'fois', limit: 15 })}</div>
      <div class="viz-card"><h4>📱 Appareils</h4><div class="viz-help">Sur quoi le site est consulté.</div>${mapBars(t.appareils, DEV_LABELS, { unit: 'visites' })}
        <div style="margin-top:10px"></div>${mapBars(t.systemes, OS_LABELS, { unit: 'visites' })}</div>
      <div class="viz-card"><h4>🌐 Navigateurs</h4><div class="viz-help">Utile pour savoir sur quoi tester le site.</div>${mapBars(t.navigateurs, BR_LABELS, { unit: 'visites' })}</div>
      <div class="viz-card"><h4>🗣️ Langue des visiteurs</h4><div class="viz-help">Langue réglée sur leur téléphone ou ordinateur.</div>${mapBars(t.langues, LANG_LABELS, { unit: 'visites' })}</div>
      <div class="viz-card"><h4>📆 Jours de visite</h4><div class="viz-help">Visites moyennes selon le jour : le bon jour pour publier.</div>${dowHtml}</div>
      <div class="viz-card"><h4>🕐 Heures de visite</h4><div class="viz-help">Pages vues selon l'heure de la journée.</div>${hrsHtml}</div>
    </div>
    <p class="v-help" style="margin-bottom:24px">Mesure anonyme, sans cookie : aucun nom, adresse IP ni identifiant n'est enregistré, uniquement des totaux par jour. Vos visites depuis un appareil où vous avez ouvert l'admin ou les statistiques ne sont pas comptées.</p>`;
}

window.copyFirestoreRules = async function (btn) {
  try {
    const txt = await (await fetch('firestore.rules', { cache: 'no-store' })).text();
    await navigator.clipboard.writeText(txt);
    btn.textContent = '✔ Règles copiées : collez-les dans la console Firebase';
  } catch (e) {
    btn.textContent = 'Copie impossible : ouvrez firestore.rules sur GitHub';
  }
};
