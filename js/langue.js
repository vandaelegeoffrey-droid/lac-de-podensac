// ================================================================
// Langues du site : français à la racine, versions traduites dans /en/, /es/, /de/ et /nl/.
//
// 1. bouton « choisir la langue » dans le menu (la même page s'ouvre dans l'autre langue) ;
// 2. petite proposition si le navigateur du visiteur est dans une autre langue ;
// 3. sur les pages traduites, traduction des textes écrits par les scripts
//    (dictionnaire js/i18n/<langue>.js, fabriqué par outils/i18n/construire.py).
// ================================================================
(function () {
  'use strict';
  var LANGUES = {
    fr: { nom: 'Français', choisir: 'Choisir la langue' },
    en: { nom: 'English', choisir: 'Choose your language', propose: 'This site is available in English.', aller: 'View in English', fermer: 'Close' },
    es: { nom: 'Español', choisir: 'Elegir idioma', propose: 'Este sitio está disponible en español.', aller: 'Ver en español', fermer: 'Cerrar' },
    de: { nom: 'Deutsch', choisir: 'Sprache wählen', propose: 'Diese Website gibt es auch auf Deutsch.', aller: 'Auf Deutsch ansehen', fermer: 'Schließen' },
    nl: { nom: 'Nederlands', choisir: 'Taal kiezen', propose: 'Deze website is ook in het Nederlands.', aller: 'Bekijk in het Nederlands', fermer: 'Sluiten' },
  };
  var LOCALES = { en: 'en-GB', es: 'es-ES', de: 'de-DE', nl: 'nl-NL' };
  var CLE = 'lac-langue';
  var langue = LANGUES[document.documentElement.lang] ? document.documentElement.lang : 'fr';

  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function noter(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navigation privée */ } }

  // Adresse de la page actuelle dans une autre langue (recherche et ancre gardées)
  function adresse(l) {
    var page = location.pathname.replace(/^\/(en|es|de|nl)(?=\/|$)/, '').replace(/^\//, '').replace(/^index\.html$/, '');
    return '/' + (l === 'fr' ? '' : l + '/') + page + location.search + location.hash;
  }

  // ── Traduction des textes écrits par les scripts ─────────────────
  if (langue !== 'fr' && window.LAC_TEXTES) traduireLesScripts(window.LAC_TEXTES);

  function traduireLesScripts(textes) {
    var ATTRIBUTS = ['title', 'aria-label', 'placeholder', 'alt'];
    var exacts = new Map(), modeles = [], memoire = new Map();
    var espaces = function (t) { return t.replace(/\s+/g, ' ').trim(); };
    Object.keys(textes).forEach(function (fr) {
      var cle = espaces(fr);
      if (cle.indexOf('{}') < 0) { exacts.set(cle, textes[fr]); return; }
      var bouts = cle.split('{}');
      modeles.push({
        re: new RegExp('^' + bouts.map(function (b) { return b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('(.+?)') + '$'),
        poids: bouts.join('').length, tr: textes[fr],
      });
    });
    modeles.sort(function (a, b) { return b.poids - a.poids; });    // le modèle le plus précis d'abord

    function morceau(t) {
      if (/^[\d\s.,]+$/.test(t)) return langue === 'en' ? t.replace(/(\d),(\d)/g, '$1.$2') : t;
      return traduire(t);
    }
    function traduire(t) {
      if (!/[A-Za-zÀ-ÿ]/.test(t)) return t;
      var cle = espaces(t);
      if (memoire.has(cle)) return memoire.get(cle);
      var r = exacts.get(cle);
      for (var i = 0; r === undefined && i < modeles.length; i++) {
        var m = modeles[i].re.exec(cle);
        if (m) { var n = 0; r = modeles[i].tr.replace(/\{\}/g, function () { return morceau(m[++n]); }); }
      }
      if (r === undefined) {
        var deco = /^([^A-Za-zÀ-ÿ\d#]+ )(.+)$/.exec(cle), liste = cle.split(', ');     // « 🌿 Poste 1 », « Carpe commune, Brochet »
        if (deco) r = deco[1] + traduire(deco[2]);
        else if (liste.length > 1 && liste.every(function (x) { return exacts.has(x); })) r = liste.map(function (x) { return exacts.get(x); }).join(', ');
      }
      if (r === undefined) r = langue === 'en' ? cle.replace(/^(\d+),(\d+)(?= (?:m|ha|kg|cm|€)\b)/, '$1.$2') : cle;
      if (memoire.size > 4000) memoire.clear();
      memoire.set(cle, r);
      return r;
    }

    var ecrits = new WeakMap();      // dernière traduction posée sur chaque texte : ne pas la retraduire
    function texte(n) {
      var v = n.nodeValue;
      if (ecrits.get(n) === v || !/[A-Za-zÀ-ÿ]/.test(v)) return;
      var p = n.parentNode;
      if (p && /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(p.nodeName)) return;
      var cle = espaces(v), t = traduire(v);
      if (t === cle) return;
      if (p && p.nodeName === 'OPTION' && !p.dataset.fr) p.dataset.fr = cle;   // l'admin reçoit le texte français
      var s = v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0];
      ecrits.set(n, s);
      n.nodeValue = s;
    }
    function attribut(e, a) {
      var v = e.getAttribute(a);
      if (!v) return;
      var t = traduire(v);
      if (t !== espaces(v)) e.setAttribute(a, t);
    }
    function noeud(n) {
      if (n.nodeType === 3) { texte(n); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.nodeName)) return;
      ATTRIBUTS.forEach(function (a) { if (n.hasAttribute(a)) attribut(n, a); });
      for (var c = n.firstChild; c; c = c.nextSibling) noeud(c);
    }
    new MutationObserver(function (liste) {
      liste.forEach(function (m) {
        if (m.type === 'childList') m.addedNodes.forEach(noeud);
        else if (m.type === 'characterData') texte(m.target);
        else attribut(m.target, m.attributeName);
      });
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });

    // Dates et nombres : les scripts demandent « fr-FR »
    [[Date.prototype, 'toLocaleDateString'], [Date.prototype, 'toLocaleString'], [Number.prototype, 'toLocaleString']].forEach(function (x) {
      var origine = x[0][x[1]];
      x[0][x[1]] = function (l, o) { return origine.call(this, l === 'fr-FR' ? LOCALES[langue] : l, o); };
    });
  }

  // ── Bouton de langue ─────────────────────────────────────────────
  var STYLE = '.langue{position:relative;flex-shrink:0;font-family:Inter,system-ui,sans-serif}'
    + '.langue__bouton{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border:1px solid rgba(255,255,255,.35);border-radius:999px;background:rgba(8,24,19,.35);color:#fff;font:600 .86rem/1 inherit;font-family:inherit;cursor:pointer}'
    + '.langue__bouton:hover,.langue__bouton[aria-expanded="true"]{background:rgba(255,255,255,.18)}'
    + '.langue__bouton svg{width:17px;height:17px;flex-shrink:0}'
    + '.langue__liste{position:absolute;z-index:1200;top:calc(100% + 8px);right:0;min-width:176px;margin:0;padding:6px;list-style:none;border-radius:14px;background:#fff;box-shadow:0 12px 34px rgba(8,24,19,.35)}'
    + '.langue__liste[hidden]{display:none}'
    + '.langue__liste a{display:flex;align-items:center;justify-content:space-between;min-height:44px;padding:0 14px;border-radius:9px;color:#12302a;font-size:.98rem;font-weight:500;text-decoration:none;text-shadow:none}'
    + '.langue__liste a:hover{background:#eef5f1}'
    + '.langue__liste a[aria-current]{background:#e3efe9;font-weight:700}'
    + '.langue__liste a[aria-current]::after{content:"✓";color:#2f6b57}'
    + '.langue :focus-visible,.langue-propose :focus-visible{outline:3px solid #f2a541;outline-offset:2px}'
    + '.langue--barre{display:none;margin-left:auto;margin-right:6px}'
    + '@media (max-width:900px){.langue--barre{display:block}}'
    + '.langue-propose{position:fixed;z-index:950;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:460px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:12px 12px 12px 18px;border-radius:16px;background:#12302a;color:#fff;font:500 .95rem/1.35 Inter,system-ui,sans-serif;box-shadow:0 12px 34px rgba(8,24,19,.45)}'
    + '.langue-propose span{flex:1 1 170px}'
    + '.langue-propose a{display:inline-flex;align-items:center;min-height:42px;padding:0 16px;border-radius:999px;background:#f2a541;color:#12302a;font-weight:700;text-decoration:none}'
    + '.langue-propose button{width:42px;height:42px;border:0;border-radius:50%;background:none;color:#fff;font-size:1.15rem;cursor:pointer}'
    + '.haut .langue__bouton{background:rgba(8,24,19,.6);min-height:44px}'
    + '@media (max-width:480px){.haut h1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.haut .langue__bouton{width:44px;padding:0;justify-content:center;font-size:0;gap:0}.haut .langue__bouton svg{width:20px;height:20px}}'
    + '@media print{.langue,.langue-propose{display:none!important}}';
  var GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/></svg>';

  function choisir(l) {
    noter(CLE, l);
    if (window.lacTrack) window.lacTrack('langue_' + l);
  }
  function lien(l) {
    var a = document.createElement('a');
    a.lang = a.hreflang = l;
    a.href = adresse(l);
    a.addEventListener('click', function () { a.href = adresse(l); choisir(l); });   // l'ancre a pu changer
    return a;
  }
  function selecteur(classe) {
    var boite = document.createElement('div'), bouton = document.createElement('button'), liste = document.createElement('ul');
    boite.className = 'langue ' + (classe || '');
    bouton.type = 'button';
    bouton.className = 'langue__bouton';
    bouton.innerHTML = GLOBE + langue.toUpperCase();
    bouton.setAttribute('aria-label', LANGUES[langue].choisir + ' (' + LANGUES[langue].nom + ')');
    bouton.setAttribute('aria-expanded', 'false');
    liste.className = 'langue__liste';
    liste.hidden = true;
    Object.keys(LANGUES).forEach(function (l) {
      var a = lien(l), li = document.createElement('li');
      a.textContent = LANGUES[l].nom;
      if (l === langue) a.setAttribute('aria-current', 'true');
      li.appendChild(a); liste.appendChild(li);
    });
    function ouvrir(o) { liste.hidden = !o; bouton.setAttribute('aria-expanded', String(o)); }
    bouton.addEventListener('click', function () { ouvrir(liste.hidden); });
    document.addEventListener('click', function (e) { if (!boite.contains(e.target)) ouvrir(false); });
    boite.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !liste.hidden) { e.stopPropagation(); ouvrir(false); bouton.focus(); }
    });
    boite.append(bouton, liste);
    return boite;
  }

  function proposer() {
    if (langue !== 'fr' || lire(CLE + '-non') || !document.querySelector('.nav')) return;   // pas sur la visite 3D
    var voulue = lire(CLE) || String(navigator.language || 'fr').slice(0, 2).toLowerCase();
    if (voulue === 'fr') return;
    if (!LANGUES[voulue]) voulue = 'en';
    var T = LANGUES[voulue], bande = document.createElement('div'), phrase = document.createElement('span'), a = lien(voulue), x = document.createElement('button');
    bande.className = 'langue-propose';
    bande.lang = voulue;
    phrase.textContent = T.propose;
    a.textContent = T.aller;
    x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', T.fermer);
    x.addEventListener('click', function () { noter(CLE + '-non', '1'); bande.remove(); });
    bande.append(phrase, a, x);
    document.body.appendChild(bande);
  }

  function installer() {
    var style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);
    var menu = document.querySelector('.nav__menu'), barre = document.querySelector('.nav__hamburger'), haut = document.querySelector('.haut');
    if (menu) menu.insertBefore(selecteur(), menu.querySelector('.dark-toggle'));
    if (barre) barre.parentNode.insertBefore(selecteur('langue--barre'), barre);
    if (haut) haut.appendChild(selecteur());
    proposer();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installer); else installer();
})();
