// ================================================================
// Mesure d'audience du site, sans cookie et sans donnée personnelle.
//
// Chaque page vue ajoute +1 à des compteurs dans UN document par jour
// (Firestore : visites/AAAA-MM-JJ). Aucune adresse IP, aucun identifiant
// n'est enregistré : seulement des totaux (pages, sources, appareils…).
// Un indicateur « déjà venu » reste au plus 13 mois dans le navigateur
// (exemption de consentement CNIL pour la mesure d'audience).
// Les visites depuis l'admin / les statistiques ne sont pas comptées.
// ================================================================
(function () {
  'use strict';
  var PROJECT = 'lac-de-podensac';
  var API_KEY = 'AIzaSyAa3VmJepGZa7tcqWZ5Q3-qB-lkumfLmuA';
  var host = location.hostname;
  var enabled = /(^|\.)lacdepodensac\.fr$/.test(host) || /github\.io$/.test(host) || window.LAC_TRACK_TEST;

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  var ua = navigator.userAgent || '';
  if (!enabled || navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit/i.test(ua)
      || ls('lac_no_track') === '1') {
    window.lacTrack = function () {};
    return;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function key(s) { return String(s || 'autre').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'autre'; }
  function fp(a, b) { return b === undefined ? '`' + a + '`' : '`' + a + '`.`' + key(b) + '`'; }

  function send(paths) {
    var doc = 'projects/' + PROJECT + '/databases/(default)/documents/visites/' + today();
    var body = { writes: [{
      update: { name: doc, fields: {} },
      updateMask: { fieldPaths: [] },
      updateTransforms: paths.map(function (p) { return { fieldPath: p, increment: { integerValue: '1' } }; }),
    }] };
    try {
      fetch('https://firestore.googleapis.com/v1/' + 'projects/' + PROJECT + '/databases/(default)/documents:commit?key=' + API_KEY, {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      }).catch(function () {});
    } catch (e) {}
  }

  // ── Page vue ──
  var path = location.pathname.replace(/\/+$/, '/').replace(/^\/(en|es|de|nl)(?=\/)/, '');   // versions traduites : comptées avec la page française
  var page = path === '/' || /\/index\.html$/.test(path) || path === '/lac-de-podensac/' || path === '/lac-de-podensac' ? 'accueil'
    : key(path.split('/').pop().replace(/\.html$/, ''));
  if (document.title && /introuvable|404/i.test(document.title)) page = 'page_404';

  var paths = ['pv', fp('pages', page), fp('heures', 'h' + pad(new Date().getHours()))];

  var nb = parseInt(ss('lac_v_pages') || '0', 10) + 1;
  ss('lac_v_pages', String(nb));
  if (nb === 1) {
    // Nouvelle visite
    paths.push('visites', fp('entrees', page));
    // Source
    var params = new URLSearchParams(location.search);
    var utm = params.get('utm_source');
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, '') : ''; } catch (e) {}
    if (ref === host) ref = '';
    var cat, name;
    var known = [
      [/google\./, 'google', 'recherche'], [/bing\./, 'bing', 'recherche'], [/qwant/, 'qwant', 'recherche'],
      [/duckduckgo/, 'duckduckgo', 'recherche'], [/ecosia/, 'ecosia', 'recherche'], [/yahoo/, 'yahoo', 'recherche'],
      [/facebook|fb\.com|fb\.me/, 'facebook', 'reseaux'], [/instagram/, 'instagram', 'reseaux'], [/tiktok/, 'tiktok', 'reseaux'],
      [/youtube|youtu\.be/, 'youtube', 'reseaux'], [/whatsapp/, 'whatsapp', 'reseaux'], [/^t\.co$|twitter|x\.com/, 'x', 'reseaux'],
      [/pinterest/, 'pinterest', 'reseaux'], [/snapchat/, 'snapchat', 'reseaux'], [/linkedin/, 'linkedin', 'reseaux'],
      [/chatgpt|openai|perplexity|claude\.ai|gemini|copilot/, 'assistants_ia', 'ia'],
    ];
    if (utm) { name = key(utm); cat = /facebook|instagram|tiktok|youtube|fb|ig|social|whatsapp/i.test(utm) ? 'reseaux' : /mail|newsletter/i.test(utm) ? 'email' : 'campagne'; }
    else if (!ref) { name = 'direct'; cat = 'direct'; }
    else {
      for (var i = 0; i < known.length; i++) if (known[i][0].test(ref)) { name = known[i][1]; cat = known[i][2]; break; }
      if (!name) { name = ref; cat = 'sites'; }
    }
    paths.push(fp('sources', cat), fp('referents', name));
    // Appareil, système, navigateur, langue
    var dev = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? 'tablette' : /Mobi|iPhone|Android/i.test(ua) ? 'mobile' : 'ordinateur';
    var os = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Windows/i.test(ua) ? 'windows' : /Mac OS X|Macintosh/i.test(ua) ? 'macos' : /Linux|CrOS/i.test(ua) ? 'linux' : 'autre';
    var br = /SamsungBrowser/i.test(ua) ? 'samsung' : /Edg\//i.test(ua) ? 'edge' : /OPR\/|Opera/i.test(ua) ? 'opera' : /Firefox|FxiOS/i.test(ua) ? 'firefox'
      : /FBAN|FBAV|Instagram/i.test(ua) ? 'appli_facebook_instagram' : /CriOS|Chrome/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'autre';
    paths.push(fp('appareils', dev), fp('systemes', os), fp('navigateurs', br), fp('langues', (navigator.language || 'autre').slice(0, 2)));
    // Nouveau visiteur ? (indicateur gardé 13 mois maximum)
    var first = ls('lac_v_first');
    var age = first ? (Date.now() - Date.parse(first)) / 86400000 : Infinity;
    if (!(age < 395)) { paths.push('nouveaux'); ls('lac_v_first', new Date().toISOString().slice(0, 10)); }
  } else if (nb === 2) {
    paths.push('multi'); // visite de plus d'une page (pour le taux de rebond)
  }
  send(paths);

  // ── Actions (réservation envoyée, clic téléphone…) ──
  var sentEvents = {};
  window.lacTrack = function (ev) {
    var k = key(ev);
    if (sentEvents[k] && /^(clic_|debut_)/.test(k)) return; // un clic de chaque type par page suffit
    sentEvents[k] = 1;
    send([fp('actions', k)]);
  };
  // Premier champ rempli dans un formulaire (pour voir combien commencent sans aller au bout)
  document.addEventListener('change', function (e) {
    var f = e.target.closest && e.target.closest('form[id]');
    if (f) lacTrack('debut_' + f.id);
  }, true);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/^tel:/i.test(h)) lacTrack('clic_telephone');
    else if (/^mailto:/i.test(h)) lacTrack('clic_email');
    else if (/wa\.me|whatsapp/i.test(h)) lacTrack('clic_whatsapp');
    else if (/google\.[a-z.]+\/maps|maps\.app\.goo|goo\.gl\/maps|waze\.com/i.test(h)) lacTrack('clic_itineraire');
    else if (/facebook\.com|instagram\.com|tiktok\.com|youtube\.com/i.test(h)) lacTrack('clic_reseaux_sociaux');
  }, true);
})();
