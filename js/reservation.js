// ================================================================
// Système de réservation — pêche, location, emplacement
// ================================================================

const ACTIVITY_SECTIONS = {
  'carnassier-bord':     { peche:true, poste:true, zones:[{id:'zone-carnassier', label:'Zone carnassier'}], formule:true, calendar:true, nbPecheurs:true, optionsPeche:true, materiel:true },
  'carnassier-barque':   { peche:true, poste:true, zones:[{id:'zone-carnassier', label:'Zone carnassier'}], formule:true, calendar:true, nbPecheurs:true, optionsPeche:true, materiel:true },
  'carnassier-proprio':  { peche:true, poste:true, zones:[{id:'zone-carnassier', label:'Zone carnassier'}], formule:true, calendar:true, nbPecheurs:true, optionsPeche:true, materiel:true },
  'carpe-batterie':      { peche:true, poste:true, posteFilter:[1,2,3,4,5,6], formule:true, calendar:true, nbPecheurs:true, optionsPeche:true, materiel:true, barqueOption:true },
  'coup':                { peche:true, poste:true, formule:true, calendar:true, nbPecheurs:true, optionsPeche:true, materiel:true },
  'feeder':              { peche:true, poste:true, formule:true, calendar:true, nbPecheurs:true, optionsPeche:true, materiel:true },
  'carnassier-pose':     { peche:true, poste:true, formule:true, calendar:true, nbPecheurs:true, optionsPeche:true, materiel:true },
  'canoe':               { location:true, formule:true, calendar:true, materiel:true },
  'barque-sans-peche':   { location:true, formule:true, calendar:true, materiel:true, barqueEquipee:true },
  'emplacement-bbq':     { emplacementBBQ:true },
  'emplacement-camping': { emplacement:true, materiel:true },
};

// Texte français de l'option choisie : sur les pages traduites, js/langue.js garde l'original dans data-fr
function texteFr(select) {
  const o = select?.options[select.selectedIndex];
  return o ? (o.dataset.fr || o.text) : '';
}

const ACTIVITY_LABELS = {
  'carnassier-bord':     'Pêche au carnassier du bord',
  'carnassier-barque':   'Pêche au carnassier en barque équipée',
  'carnassier-proprio':  'Pêche au carnassier — embarcation personnelle',
  'carpe-batterie':      'Pêche à la carpe en batterie',
  'coup':                'Pêche au coup',
  'feeder':              'Pêche au feeder',
  'carnassier-pose':     'Pêche du carnassier au posé',
  'canoe':               'Location de canoé',
  'barque-sans-peche':   'Location de barque sans pêche',
  'emplacement-bbq':     'Location emplacement barbecue',
  'emplacement-camping': 'Location tente / Van / Camping-car',
};


function parseFormule(formule) {
  if (!formule) return { type: null, duree: 1 };
  if (formule === 'demi') return { type: 'demi', duree: 1 };
  if (formule === 'jour') return { type: 'jour', duree: 1 };
  if (formule.startsWith('nuit-')) return { type: 'nuit', duree: parseInt(formule.split('-')[1]) || 1 };
  return { type: formule, duree: 1 };
}

// Tous les prix viennent de js/tarifs.js (LacTarifs), modifiables dans l'admin.
// Tarif par pêcheur. À partir de 5 pêcheurs : tarif groupe, sauf si le tarif
// normal est plus avantageux (longs séjours).
const _T = () => (window.LacTarifs ? window.LacTarifs.get() : null);
// Locations nautiques à tarif propre (par embarcation). Les formules absentes sont masquées.
const TARIFS_LOCATION = {
  get 'canoe'()             { const t = _T(); return t ? t.canoe : { demi: 15, jour: 20 }; },
  get 'barque-sans-peche'() { const t = _T(); return t ? t.barque : { demi: 20, jour: 30 }; },
};

// Options louées avec l'emplacement barbecue (quantités choisies > 0)
function bbqOptions() {
  return Array.from(document.querySelectorAll('.bbq-opt-qty'))
    .map(sel => ({ label: sel.dataset.label || sel.id, price: parseFloat(sel.dataset.price) || 0, qty: parseInt(sel.value) || 0 }))
    .filter(o => o.qty > 0);
}
// Emplacement tente / van / camping-car, par nuit et par unité
const tarifEmplacementNuit = () => { const t = _T(); return t ? t.emplacement.nuit : 15; };
const tarifBbqPersonne = () => { const t = _T(); return t ? t.bbq.personne : 5; };
const TARIF_GROUPE_SEUIL = 5;
const tarifCanne4 = () => { const t = _T(); return t ? t.canne4 : { jour: 10, nuit: 10 }; };
const tarifGroupe = () => { const t = _T(); return t ? t.groupe : { demi: 10, jour: 15, nuit: 25 }; };
function prixParPecheur(fType, duree, nb, groupeApplicable) {
  const tarifs = window.TARIFS_NUITS || { 1:35,2:70,3:90,4:110,5:130,6:150,7:170 };
  const normal = fType === 'nuit' ? (tarifs[duree] || duree * tarifs[1]) : (fType === 'demi' ? (window.TARIF_DEMI || 15) : (window.TARIF_JOUR || 20));
  if (!groupeApplicable || nb < TARIF_GROUPE_SEUIL) return { prix: normal, groupe: false };
  const G = tarifGroupe();
  const groupe = fType === 'nuit' ? G.nuit * duree : (fType === 'demi' ? G.demi : G.jour);
  return groupe < normal ? { prix: groupe, groupe: true } : { prix: normal, groupe: false };
}

document.addEventListener('DOMContentLoaded', function () {

  const el = id => document.getElementById(id);

  // ── Peuplement du select des postes ──────────────────────────
  function updatePosteOptions(filter, zones) {
    const posteSelect = el('f-poste');
    if (!posteSelect) return;
    while (posteSelect.options.length > 1) posteSelect.remove(1);

    if (zones) {
      // Zone mode (ex: Zone carnassier)
      zones.forEach(z => {
        const opt = document.createElement('option');
        opt.value = z.id;
        opt.textContent = z.label;
        posteSelect.appendChild(opt);
      });
      if (zones.length === 1) posteSelect.value = zones[0].id;
      return;
    }

    if (typeof POSTES === 'undefined') return;
    const filtered = (filter ? POSTES.filter(p => filter.includes(p.id)) : POSTES).filter(p => !p.sur_demande);
    filtered.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `#${p.id} — ${p.nom}`;
      posteSelect.appendChild(opt);
    });
    if (!filter && POSTES.some(p => p.sur_demande)) {
      const info = document.createElement('option');
      info.disabled = true;
      info.textContent = 'Postes 7 à 10 : sur demande au 06 72 51 47 14';
      posteSelect.appendChild(info);
    }
    posteSelect.value = '';
  }
  updatePosteOptions(null);

  // ── Gestion du type d'activité ────────────────────────────────
  function onActivityChange(type) {
    const cfg = ACTIVITY_SECTIONS[type] || {};

    el('sec-poste').hidden         = !cfg.poste;
    el('sec-formule').hidden       = !cfg.formule;
    el('sec-calendar').hidden      = !cfg.calendar;
    const secDuree = el('sec-duree'); if (secDuree) secDuree.hidden = true;
    el('sec-nb-pecheurs').hidden   = !cfg.nbPecheurs;
    el('sec-emplacement').hidden   = !cfg.emplacement;
    const secEmplBBQ = el('sec-emplacement-bbq'); if (secEmplBBQ) secEmplBBQ.hidden = !cfg.emplacementBBQ;
    el('sec-options-peche').hidden = !cfg.optionsPeche;
    el('sec-materiel').hidden      = !cfg.materiel;
    const barqueCard = el('mcard-barque-location');
    if (barqueCard) {
      barqueCard.style.display = cfg.barqueOption ? 'flex' : 'none';
      if (!cfg.barqueOption) { const cb = barqueCard.querySelector('.materiel-cb'); if (cb) cb.checked = false; }
    }

    // Barque louée : moteur électrique et batterie déjà inclus (30 € la journée),
    // on ne les propose pas en plus pour éviter de les facturer deux fois.
    ['mcard-moteur-electrique', 'mcard-batterie-lithium'].forEach(id => {
      const card = el(id);
      if (!card) return;
      card.style.display = cfg.barqueEquipee ? 'none' : '';
      if (cfg.barqueEquipee) { const cb = card.querySelector('.materiel-cb'); if (cb) cb.checked = false; }
    });

    if (cfg.poste) {
      updatePosteOptions(cfg.posteFilter || null, cfg.zones || null);
      // Poste choisi depuis sa fiche (« Réserver ce poste »)
      if (window.__preselectPoste && el('f-poste')?.querySelector(`option[value="${window.__preselectPoste}"]`)) {
        el('f-poste').value = window.__preselectPoste;
        window.__preselectPoste = null;
      }
      const lbl = el('sec-poste-label');
      if (lbl) lbl.textContent = cfg.zones ? 'Zone de pêche *' : 'Poste de pêche *';
    }

    if (cfg.calendar) {
      const posteId = cfg.poste ? (parseInt(el('f-poste')?.value) || null) : null;
      setupCalendarWatch(posteId);
    } else {
      if (_calUnsubscribe) { _calUnsubscribe(); _calUnsubscribe = null; }
    }

    if (el('sum-activite'))    el('sum-activite').textContent    = ACTIVITY_LABELS[type] || type;
    if (el('sum-poste-line'))  el('sum-poste-line').style.display  = cfg.poste ? '' : 'none';
    if (el('sum-formule-line'))el('sum-formule-line').style.display = cfg.formule ? '' : 'none';
    if (el('sum-duree-line'))  el('sum-duree-line').style.display   = (cfg.formule || cfg.emplacement) ? '' : 'none';
    if (el('sum-nb-line'))     el('sum-nb-line').style.display      = cfg.nbPecheurs ? '' : 'none';

    updateFormuleCards(type);
    updateMaterielUI();
    updateSummary();
  }

  // Prix affichés sur les cartes « Formule » : tarif propre aux locations (ex. barque),
  // formules non proposées masquées ; sinon tarifs pêche d'origine.
  function updateFormuleCards(type) {
    const loc = TARIFS_LOCATION[type];
    document.querySelectorAll('input[name="formule"]').forEach(r => {
      const label = r.closest('label');
      const priceEl = label && label.querySelector('.form-radio__price');
      if (!label || !priceEl) return;
      if (priceEl.dataset.orig == null) priceEl.dataset.orig = priceEl.textContent;
      const { type: fType } = parseFormule(r.value);
      if (loc) {
        const p = loc[fType];
        const ok = p != null;
        label.style.display = ok ? '' : 'none';
        if (!ok && r.checked) r.checked = false;
        if (ok) priceEl.textContent = `${p} €`;
      } else {
        label.style.display = '';
        priceEl.textContent = priceEl.dataset.orig;
      }
    });
  }

  // ── Gestion de la catégorie (premier niveau) ─────────────────
  const CAT_ACTIVITIES = {
    peche:       ['carnassier-bord','carnassier-barque','carnassier-proprio','carpe-batterie','coup','feeder','carnassier-pose'],
    hebergement: ['emplacement-bbq','emplacement-camping'],
    nautique:    ['canoe','barque-sans-peche'],
  };

  function onCategoryChange(cat) {
    const secActivity = el('sec-activity');
    if (!secActivity) return;

    // Reset activité sélectionnée et sections
    document.querySelectorAll('input[name="activity"]').forEach(r => r.checked = false);
    ['sec-poste','sec-formule','sec-calendar','sec-nb-pecheurs','sec-emplacement','sec-emplacement-bbq','sec-options-peche','sec-materiel'].forEach(id => {
      const s = el(id); if (s) s.hidden = true;
    });
    if (el('sum-activite')) el('sum-activite').textContent = '—';
    if (el('sum-total'))    el('sum-total').textContent    = '—';

    // Afficher les groupes correspondant à la catégorie
    document.querySelectorAll('.act-group').forEach(g => {
      g.style.display = g.dataset.cat === cat ? 'contents' : 'none';
    });

    secActivity.hidden = false;

    // Auto-sélection si une seule activité dans la catégorie
    const acts = CAT_ACTIVITIES[cat] || [];
    if (acts.length === 1) {
      const radio = document.querySelector(`input[name="activity"][value="${acts[0]}"]`);
      if (radio) { radio.checked = true; onActivityChange(acts[0]); }
    }
  }

  document.querySelectorAll('input[name="category"]').forEach(r => {
    r.addEventListener('change', e => onCategoryChange(e.target.value));
  });

  document.querySelectorAll('input[name="activity"]').forEach(r => {
    r.addEventListener('change', e => onActivityChange(e.target.value));
  });

  // ── Calcul prix options pêche ─────────────────────────────────
  function calcOptionsPrice(fType, duree, nbAccomp, has4canne) {
    const accomp = window.TARIF_ACCOMPAGNANT || { demi:5, jour:5, nuit:10 };
    let accompPrice = 0, canne4Price = 0;
    if (fType === 'demi') {
      accompPrice = accomp.demi * nbAccomp;
    } else if (fType === 'jour') {
      accompPrice = accomp.jour * nbAccomp;
      canne4Price = has4canne ? tarifCanne4().jour : 0;
    } else if (fType === 'nuit') {
      accompPrice = accomp.nuit * duree * nbAccomp;
      canne4Price = has4canne ? tarifCanne4().nuit * duree : 0;
    }
    return { accompPrice, canne4Price, total: accompPrice + canne4Price };
  }

  // ── Mise à jour du récapitulatif ──────────────────────────────
  function updateSummary() {
    const activity = document.querySelector('input[name="activity"]:checked')?.value;
    const cfg = ACTIVITY_SECTIONS[activity] || {};

    if (el('sum-activite')) el('sum-activite').textContent = ACTIVITY_LABELS[activity] || '—';

    // ── Emplacement BBQ ──
    if (cfg.emplacementBBQ) {
      const date   = el('f-bbq-date')?.value;
      const creneau = el('f-bbq-creneau')?.value || '';
      const nb     = parseInt(el('f-bbq-nb')?.value || 1);
      const basePrice = tarifBbqPersonne() * nb;

      const optsPrice = bbqOptions().reduce((s, o) => s + o.qty * o.price, 0);
      const total = basePrice + optsPrice;

      if (el('sum-date'))  el('sum-date').textContent  = date ? formatDateFR(date) : '—';
      if (el('sum-duree')) el('sum-duree').textContent = creneau || '—';
      if (el('sum-total')) el('sum-total').textContent = `${total} €`;
      const matLine = el('sum-materiel-line');
      if (matLine) matLine.style.display = optsPrice > 0 ? '' : 'none';
      if (el('sum-materiel')) el('sum-materiel').textContent = optsPrice > 0 ? `+${optsPrice} €` : '—';
      if (el('sum-par-pers-line')) el('sum-par-pers-line').style.display = '';
      if (el('sum-par-pers')) el('sum-par-pers').textContent = `${tarifBbqPersonne()} €/pers.`;
      return;
    }

    // ── Emplacement ──
    if (cfg.emplacement) {
      const date    = el('f-empl-date')?.value;
      const dateFin = el('f-empl-date-fin')?.value;
      const duree   = (date && dateFin) ? Math.max(1, Math.round((new Date(dateFin) - new Date(date)) / 86400000)) : 1;
      const unites  = parseInt(el('f-empl-unites')?.value || 1);
      const materielPrice = calcMaterielPrice();
      const emplBase  = duree * unites * tarifEmplacementNuit();
      const emplTotal = emplBase + materielPrice;

      if (el('sum-date'))  el('sum-date').textContent  = date ? formatDateFR(date) : '—';
      if (el('sum-duree')) el('sum-duree').textContent = dateFin ? `${duree} nuit${duree > 1 ? 's' : ''} (départ ${formatDateFR(dateFin)})` : '—';
      if (el('sum-total')) el('sum-total').textContent = dateFin ? `${emplTotal} €` : '—';

      const unitesLine = el('sum-empl-unites-line');
      if (unitesLine) unitesLine.style.display = dateFin ? '' : 'none';
      if (el('sum-empl-unites')) el('sum-empl-unites').textContent = `${unites} unité${unites > 1 ? 's' : ''}`;
      const emplLine = el('sum-empl-line');
      if (emplLine) emplLine.style.display = dateFin ? '' : 'none';
      if (el('sum-empl')) el('sum-empl').textContent = dateFin ? `${duree} nuits × ${unites} unité${unites>1?'s':''} × ${tarifEmplacementNuit()} € = ${emplBase} €` : '—';
      const matLine = el('sum-materiel-line');
      if (matLine) matLine.style.display = materielPrice > 0 ? '' : 'none';
      if (el('sum-materiel')) el('sum-materiel').textContent = materielPrice > 0 ? `+${materielPrice} €` : '—';
      if (el('sum-par-pers-line')) el('sum-par-pers-line').style.display = 'none';
      return;
    }

    // ── Pêche + location nautique ──
    const rawFormule   = document.querySelector('input[name="formule"]:checked')?.value;
    const { type: fType, duree } = parseFormule(rawFormule);
    const posteRaw  = cfg.poste ? (el('f-poste')?.value || '') : '';
    const posteId   = parseInt(posteRaw) || null;
    const zoneLabel = (cfg.poste && !posteId) ? texteFr(el('f-poste')) : null;
    const nb       = parseInt(el('f-nb')?.value || 1);
    const date     = el('f-date-debut')?.value;
    const nbAccomp = cfg.optionsPeche ? parseInt(el('f-accompagnant')?.value || 0) : 0;
    const has4canne = cfg.optionsPeche ? (el('f-4canne')?.checked || false) : false;
    const poste    = (posteId && typeof POSTES !== 'undefined') ? POSTES.find(p => p.id === posteId) : null;

    if (el('sum-poste')) el('sum-poste').textContent = poste ? `#${poste.id} ${poste.nom}` : (zoneLabel || '—');
    const tarifs = window.TARIFS_NUITS || { 1:35,2:70,3:90,4:110,5:130,6:150,7:170 };
    const formuleLabel = rawFormule ? (
      fType === 'demi' ? 'Demi-journée' :
      fType === 'jour' ? 'Journée (12h)' :
      fType === 'nuit' ? `${duree} nuit${duree > 1 ? 's' : ''}` : rawFormule
    ) : '—';
    const locTarif = TARIFS_LOCATION[activity];
    const { prix: unitPrice, groupe: tarifGroupe } = locTarif && locTarif[fType] != null
      ? { prix: locTarif[fType], groupe: false }
      : prixParPecheur(fType, duree, nb, !!cfg.peche);
    const formuleWithPrice = rawFormule && cfg.peche && nb > 1
      ? `${formuleLabel} · ${unitPrice} € × ${nb} pêcheurs${tarifGroupe ? ' (tarif groupe)' : ''}`
      : formuleLabel;
    if (el('sum-formule')) el('sum-formule').textContent = formuleWithPrice;
    if (el('sum-date'))    el('sum-date').textContent    = date ? formatDateFR(date) : '—';
    if (el('sum-duree'))   el('sum-duree').textContent   = formuleLabel !== '—' ? formuleLabel : '—';
    if (el('sum-nb'))      el('sum-nb').textContent      = `${nb} pêcheur${nb > 1 ? 's' : ''}`;

    // Options accompagnant / 4ème canne
    if (cfg.optionsPeche) {
      const accomp = window.TARIF_ACCOMPAGNANT || { demi:5, jour:5, nuit:10 };
      const optAccompPrice = el('opt-accompagnant-price');
      if (optAccompPrice) {
        if (!rawFormule) { const mx = Math.max(accomp.jour, accomp.nuit); optAccompPrice.textContent = mx > accomp.demi ? `+${accomp.demi}–${mx} € / pers.` : `+${accomp.demi} € / pers.`; }
        else if (fType==='demi') optAccompPrice.textContent = `+${accomp.demi} € / pers.`;
        else if (fType==='jour') optAccompPrice.textContent = `+${accomp.jour} € / pers.`;
        else                     optAccompPrice.textContent = `+${accomp.nuit} € / pers. / nuit`;
      }
      const opt4canneCard  = el('opt-4canne-card');
      const opt4cannePrice = el('opt-4canne-price');
      const f4canne        = el('f-4canne');
      if (opt4canneCard) {
        if (fType === 'demi' || !rawFormule) {
          opt4canneCard.classList.add('disabled');
          if (f4canne) f4canne.checked = false;
          if (opt4cannePrice) opt4cannePrice.textContent = 'Non disponible';
        } else {
          opt4canneCard.classList.remove('disabled');
          if (opt4cannePrice) opt4cannePrice.textContent = fType === 'jour'
            ? `+${tarifCanne4().jour} €`
            : `+${tarifCanne4().nuit * duree} € (${duree} × ${tarifCanne4().nuit} €/nuit)`;
        }
      }
      const accompCard = el('opt-accompagnant-card');
      if (accompCard) accompCard.classList.toggle('has-value', nbAccomp > 0);
      if (opt4canneCard) opt4canneCard.classList.toggle('has-value', has4canne && fType !== 'demi');
    }

    // Total
    const hasPoste = cfg.poste ? !!(poste || zoneLabel) : true;
    if (hasPoste && rawFormule) {
      let basePrice   = unitPrice * nb;
      const opts = cfg.optionsPeche ? calcOptionsPrice(fType, duree, nbAccomp, has4canne) : { accompPrice:0, canne4Price:0 };
      const materielPrice = calcMaterielPrice();
      const total = basePrice + opts.accompPrice + opts.canne4Price + materielPrice;
      if (el('sum-total')) el('sum-total').textContent = `${total} €`;

      if (el('sum-par-pers-line')) el('sum-par-pers-line').style.display = cfg.peche ? '' : 'none';
      if (el('sum-par-pers')) el('sum-par-pers').textContent = `${unitPrice} €/pêcheur${tarifGroupe ? ' · tarif groupe' : ''}`;

      const accompLine = el('sum-accompagnant-line');
      if (accompLine) {
        accompLine.style.display = nbAccomp > 0 ? 'flex' : 'none';
        if (el('sum-accompagnant')) el('sum-accompagnant').textContent =
          `${nbAccomp} × ${opts.accompPrice / (nbAccomp || 1)} € = +${opts.accompPrice} €`;
      }
      const canne4Line = el('sum-4canne-line');
      if (canne4Line) {
        canne4Line.style.display = (has4canne && fType !== 'demi') ? 'flex' : 'none';
        if (el('sum-4canne')) el('sum-4canne').textContent = `+${opts.canne4Price} €`;
      }
      const matLine = el('sum-materiel-line');
      if (matLine) {
        matLine.style.display = materielPrice > 0 ? 'flex' : 'none';
        if (el('sum-materiel')) el('sum-materiel').textContent = `+${materielPrice} €`;
      }
    } else {
      if (el('sum-total')) el('sum-total').textContent = '—';
      if (el('sum-par-pers-line')) el('sum-par-pers-line').style.display = 'none';
    }
  }

  // ── Stepper accompagnant ─────────────────────────────────────
  const accompMinus = el('accomp-minus');
  const accompPlus  = el('accomp-plus');
  const accompVal   = el('accomp-val');
  const accompSel   = el('f-accompagnant');
  if (accompMinus && accompPlus && accompVal && accompSel) {
    accompMinus.addEventListener('click', () => {
      const cur = parseInt(accompSel.value) || 0;
      if (cur > 0) { accompSel.value = cur - 1; accompVal.textContent = cur - 1; updateSummary(); }
    });
    accompPlus.addEventListener('click', () => {
      const cur = parseInt(accompSel.value) || 0;
      if (cur < 4) { accompSel.value = cur + 1; accompVal.textContent = cur + 1; updateSummary(); }
    });
  }

  // ── Location de matériel toggle ───────────────────────────────
  const materielToggle = el('materiel-toggle');
  const materielPanel  = el('materiel-panel');
  if (materielToggle && materielPanel) {
    materielToggle.addEventListener('click', () => {
      const open = materielPanel.classList.toggle('open');
      materielToggle.classList.toggle('open', open);
    });
    materielToggle.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); materielToggle.click(); }
    });
  }

  document.querySelectorAll('.materiel-cb').forEach(cb => cb.addEventListener('change', () => { updateMaterielUI(); updateSummary(); }));

  document.querySelectorAll('.materiel-opt-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('.option-toggle')) return;
      const cb = card.querySelector('.materiel-cb');
      if (cb) { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); }
    });
  });

  function barqueParJour(duree) {
    const t = _T(); const b = t ? t.barquePoste : { j1: 30, j2: 20, j3: 15 };
    return duree <= 1 ? b.j1 : duree === 2 ? b.j2 : b.j3;
  }
  function calcBarquePrice(duree) {
    return barqueParJour(duree) * Math.max(1, duree);
  }

  function calcMaterielPrice() {
    const { duree } = parseFormule(document.querySelector('input[name="formule"]:checked')?.value);
    let total = 0;
    document.querySelectorAll('.materiel-cb:checked').forEach(cb => {
      if (cb.dataset.barque) total += calcBarquePrice(duree);
      else total += (parseFloat(cb.dataset.jour) || 0) * duree;
    });
    return total;
  }

  function updateMaterielUI() {
    const { duree } = parseFormule(document.querySelector('input[name="formule"]:checked')?.value);
    const checked = document.querySelectorAll('.materiel-cb:checked').length;
    const price   = calcMaterielPrice();

    const badge = el('materiel-total-badge');
    if (badge) {
      if (checked > 0) {
        badge.textContent = `${checked} article${checked > 1 ? 's' : ''} · +${price} €`;
        badge.style.display = 'inline';
      } else {
        badge.style.display = 'none';
      }
    }

    document.querySelectorAll('.materiel-cb').forEach(cb => {
      const id      = cb.dataset.id;
      const priceEl = el(`mprice-${id}`);
      if (!priceEl) return;
      if (cb.dataset.barque) {
        const bp = calcBarquePrice(duree);
        const perJ = barqueParJour(duree);
        priceEl.textContent = duree > 1 ? `${bp} € (${duree}j × ${perJ} €/j)` : `${bp} €`;
      } else {
        const pJour = parseFloat(cb.dataset.jour) || 0;
        priceEl.textContent = duree > 1 ? `${pJour * duree} € (${duree}j)` : `${pJour} €/j`;
      }
    });
  }

  // ── Sync bidirectionnel dates ↔ formule ──────────────────────
  function updateDepartureDate() {
    const dateDebut  = el('f-date-debut')?.value;
    const rawFormule = document.querySelector('input[name="formule"]:checked')?.value;
    const finInput   = el('f-date-fin');
    if (!finInput) return;
    if (!dateDebut || !rawFormule) { finInput.value = ''; return; }
    const { type: fType, duree } = parseFormule(rawFormule);
    if (fType === 'demi' || fType === 'jour') {
      finInput.value = dateDebut;
    } else if (fType === 'nuit') {
      finInput.value = new Date(new Date(dateDebut + 'T12:00:00').getTime() + duree * 86400000).toISOString().split('T')[0];
    } else {
      finInput.value = '';
    }
    renderCalendar();
  }

  function updateFormuleFromDates() {
    const debut = el('f-date-debut')?.value;
    const fin   = el('f-date-fin')?.value;
    if (!debut || !fin) return;
    const days = Math.round((new Date(fin + 'T12:00:00') - new Date(debut + 'T12:00:00')) / 86400000);
    // 0 days = demi ou jour (impossible de distinguer, on garde la sélection actuelle si déjà demi/jour)
    if (days === 0) {
      const current = document.querySelector('input[name="formule"]:checked')?.value;
      if (current !== 'demi' && current !== 'jour') {
        const radio = document.querySelector('input[name="formule"][value="jour"]');
        if (radio) { radio.checked = true; updateMaterielUI(); updateSummary(); }
      }
    } else if (days > 0) {
      const value = `nuit-${Math.min(days, 7)}`;
      const radio = document.querySelector(`input[name="formule"][value="${value}"]`);
      if (radio && !radio.checked) { radio.checked = true; updateMaterielUI(); updateSummary(); }
    }
    renderCalendar();
  }

  ['f-poste','f-nb','f-date-debut'].forEach(id => {
    const e = el(id);
    if (e) e.addEventListener('change', () => { updateMaterielUI(); updateSummary(); updateDepartureDate(); });
  });
  const finInput = el('f-date-fin');
  if (finInput) finInput.addEventListener('change', updateFormuleFromDates);
  document.querySelectorAll('input[name="formule"]').forEach(r => r.addEventListener('change', () => { updateMaterielUI(); updateSummary(); updateDepartureDate(); }));
  ['f-empl-date','f-empl-date-fin','f-empl-nb','f-empl-unites'].forEach(id => {
    const e = el(id);
    if (e) e.addEventListener('change', updateSummary);
  });
  ['f-bbq-date','f-bbq-creneau','f-bbq-nb'].forEach(id => {
    const e = el(id);
    if (e) e.addEventListener('change', updateSummary);
  });
  document.querySelectorAll('.bbq-opt-qty').forEach(sel => sel.addEventListener('change', updateSummary));
  const f4c = el('f-4canne');
  if (f4c) f4c.addEventListener('change', updateSummary);

  // Date minimum = aujourd'hui
  const dateInput = el('f-date-debut');
  if (dateInput) {
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
    dateInput.min   = today;
    dateInput.value = today;
  }
  const emplDateInput = el('f-empl-date');
  if (emplDateInput) emplDateInput.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];

  // ── Calendrier — données réservées (Firebase temps réel) ──────
  let _bookedDates = [];
  let _calUnsubscribe = null;

  function setupCalendarWatch(posteId) {
    if (_calUnsubscribe) { _calUnsubscribe(); _calUnsubscribe = null; }
    _bookedDates = [];
    renderCalendar();
    if (!posteId || typeof LacDB === 'undefined') return;
    _calUnsubscribe = LacDB.watchPosteBookedDates(posteId, dates => {
      _bookedDates = dates;
      renderCalendar();
    });
  }

  // ── Calendrier ────────────────────────────────────────────────
  let calendarDate = new Date();
  const JOURS = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
  const MOIS  = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

  function renderCalendar() {
    const grid  = el('cal-grid');
    const label = el('cal-month-label');
    if (!grid || !label) return;

    label.textContent = `${MOIS[calendarDate.getMonth()]} ${calendarDate.getFullYear()}`;
    grid.innerHTML = '';

    JOURS.forEach(j => {
      const d = document.createElement('div');
      d.className = 'calendar-day-name';
      d.textContent = j;
      grid.appendChild(d);
    });

    const year     = calendarDate.getFullYear();
    const month    = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay  = new Date(year, month + 1, 0);

    let startDow = firstDay.getDay() - 1;
    if (startDow < 0) startDow = 6;

    const today          = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
    const confirmedDates = Array.isArray(_bookedDates) ? _bookedDates : (_bookedDates.confirmed || []);
    const pendingDates   = Array.isArray(_bookedDates) ? [] : (_bookedDates.pending || []);
    const selectedDate = el('f-date-debut')?.value;
    const dateFin      = el('f-date-fin')?.value;

    for (let i = 0; i < startDow; i++) {
      const blank = document.createElement('div');
      blank.className = 'calendar-day other-month';
      grid.appendChild(blank);
    }

    for (let d = 1; d <= lastDay.getDate(); d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const cell    = document.createElement('div');
      cell.className  = 'calendar-day';
      cell.textContent = d;

      if (dateStr === today) cell.classList.add('today');
      if (confirmedDates.includes(dateStr)) {
        cell.classList.add('booked'); cell.title = 'Déjà réservé';
      } else if (pendingDates.includes(dateStr)) {
        cell.classList.add('pending'); cell.title = 'En attente de confirmation';
      } else if (dateStr === selectedDate) {
        cell.classList.add('selected');
      } else if (selectedDate && dateFin && dateStr > selectedDate && dateStr < dateFin) {
        cell.classList.add('in-range');
      } else if (dateStr === dateFin && dateFin !== selectedDate) {
        cell.classList.add('selected', 'range-end');
      } else if (dateStr >= today) {
        cell.classList.add('available');
        cell.addEventListener('click', () => {
          const di = el('f-date-debut');
          if (di) { di.value = dateStr; di.dispatchEvent(new Event('change')); updateDepartureDate(); }
        });
      }
      grid.appendChild(cell);
    }
  }

  const calPrev = el('cal-prev');
  const calNext = el('cal-next');
  if (calPrev) calPrev.addEventListener('click', () => { calendarDate.setMonth(calendarDate.getMonth() - 1); renderCalendar(); });
  if (calNext) calNext.addEventListener('click', () => { calendarDate.setMonth(calendarDate.getMonth() + 1); renderCalendar(); });

  renderCalendar();

  const posteSelectEl = el('f-poste');
  if (posteSelectEl) {
    posteSelectEl.addEventListener('change', () => {
      const id = parseInt(posteSelectEl.value);
      if (id) setupCalendarWatch(id);
      else renderCalendar();
      updateSummary();
    });
  }

  // ── Soumission du formulaire unifié ──────────────────────────
  const bookingForm = el('booking-form');
  if (bookingForm) {
    bookingForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      const activity = document.querySelector('input[name="activity"]:checked')?.value;
      if (!activity) {
        showToast('Veuillez sélectionner un type d\'activité.', 'error', '⚠️');
        return;
      }

      const prenom = el('f-prenom').value.trim();
      const nom    = el('f-nom').value.trim();
      const email  = el('f-email').value.trim();
      const tel    = el('f-tel').value.trim();

      if (!prenom || !nom || !email || !tel) {
        showToast('Veuillez remplir tous les champs de contact.', 'error', '⚠️');
        return;
      }

      const cfg     = ACTIVITY_SECTIONS[activity] || {};
      const message = el('f-message')?.value?.trim() || '';
      let booking = { status:'pending', prenom, nom, email, tel, activity, activityLabel: ACTIVITY_LABELS[activity], message };
      const langue = document.documentElement.lang;
      if (langue && langue !== 'fr') booking.langue = langue;   // langue du client, affichée dans l'admin
      let total = 0;
      let toastMsg = '';

      if (cfg.emplacementBBQ) {
        const date    = el('f-bbq-date')?.value;
        const creneau = el('f-bbq-creneau')?.value || '';
        const nb      = parseInt(el('f-bbq-nb')?.value || 1);

        if (!date) {
          showToast('Veuillez choisir une date.', 'error', '⚠️');
          return;
        }
        if (!creneau) {
          showToast('Veuillez choisir un créneau (journée ou après-midi).', 'error', '⚠️');
          return;
        }

        const opts      = bbqOptions();
        const optsPrice = opts.reduce((s, o) => s + o.qty * o.price, 0);
        const basePrice = tarifBbqPersonne() * nb;
        total = basePrice + optsPrice;

        Object.assign(booking, {
          type: 'emplacement-bbq', date, creneau, nb,
          options: opts.map(o => `${o.label} ×${o.qty} (${o.qty * o.price} €)`),
          optionsPrice: optsPrice,
          totalPrice: total,
        });
        toastMsg = `🔥 Réservation enregistrée ! Emplacement BBQ — ${creneau}, ${nb} pers. — ${total} €. Nous vous recontactons rapidement pour confirmer.`;

      } else if (cfg.emplacement) {
        const date    = el('f-empl-date')?.value;
        const dateFin = el('f-empl-date-fin')?.value;
        const nb      = parseInt(el('f-empl-nb')?.value || 1);
        const duree   = (date && dateFin) ? Math.max(1, Math.round((new Date(dateFin) - new Date(date)) / 86400000)) : 1;

        if (!date) {
          showToast('Veuillez choisir une date d\'arrivée.', 'error', '⚠️');
          return;
        }
        if (!dateFin || dateFin <= date) {
          showToast('Veuillez choisir une date de départ valide.', 'error', '⚠️');
          return;
        }

        const materielPrice = calcMaterielPrice();
        const tarifNuit = tarifEmplacementNuit();
        const unites = parseInt(el('f-empl-unites')?.value || 1);
        total = tarifNuit * duree * unites + materielPrice;

        Object.assign(booking, {
          type:'emplacement', dateDebut: date, dateFin, duree, nb,
          nbUnites: unites, tarifNuit,
          materiel: Array.from(document.querySelectorAll('.materiel-cb:checked')).map(cb => cb.dataset.id),
          materielPrice,
          totalPrice: total,
        });
        toastMsg = `⛺ Réservation enregistrée ! ${ACTIVITY_LABELS[activity]} — ${duree} nuit${duree>1?'s':''}, ${unites} unité${unites>1?'s':''}, ${nb} pers. — ${total} €. Nous vous recontactons rapidement pour confirmer.`;

      } else {
        // Pêche + location nautique
        const rawFormule = document.querySelector('input[name="formule"]:checked')?.value;
        const { type: fType, duree } = parseFormule(rawFormule);
        const dateDebut = el('f-date-debut')?.value;

        if (!rawFormule || !dateDebut) {
          showToast('Veuillez choisir une formule et une date.', 'error', '⚠️');
          return;
        }

        if (cfg.poste && !el('f-poste')?.value) {
          showToast('Veuillez choisir un poste de pêche.', 'error', '⚠️');
          return;
        }

        const dates = [];
        const d = new Date(dateDebut + 'T12:00:00');
        for (let i = 0; i < duree; i++) {
          dates.push(new Date(d.getTime() + i * 86400000).toISOString().split('T')[0]);
        }

        const tarifs       = window.TARIFS_NUITS || {1:35,2:70,3:90,4:110,5:130,6:150,7:170};
        const nbPecheurs   = cfg.poste ? parseInt(el('f-nb')?.value || 1) : 1;
        const locTarif     = TARIFS_LOCATION[activity];
        const { prix: unitPrice, groupe: tarifGroupe } = locTarif && locTarif[fType] != null
          ? { prix: locTarif[fType], groupe: false }
          : prixParPecheur(fType, duree, nbPecheurs, !!cfg.peche);
        const formuleLabel = fType === 'demi' ? 'Demi-journée' : fType === 'jour' ? 'Journée' : `${duree} nuit${duree>1?'s':''}`;
        const materielPrice    = calcMaterielPrice();
        const selectedMateriel = Array.from(document.querySelectorAll('.materiel-cb:checked')).map(cb => cb.dataset.id);

        if (cfg.poste) {
          const posteRaw  = el('f-poste')?.value || '';
          const posteId   = parseInt(posteRaw) || null;
          const dejaPris = posteId ? dates.filter(x => (_bookedDates.confirmed || []).includes(x)) : [];
          if (dejaPris.length) {
            showToast(`Ce poste est déjà réservé le ${dejaPris.map(formatDateFR).join(', ')}. Choisissez une autre date ou un autre poste.`, 'error', '⚠️');
            return;
          }
          const zoneLabel = posteId ? null : (texteFr(el('f-poste')) || posteRaw);
          const nb        = parseInt(el('f-nb')?.value || 1);
          const nbAccomp  = parseInt(el('f-accompagnant')?.value || 0);
          const has4canne = el('f-4canne')?.checked || false;
          const opts      = calcOptionsPrice(fType, duree, nbAccomp, has4canne);
          const basePrice = unitPrice * nb;
          total = basePrice + opts.accompPrice + opts.canne4Price + materielPrice;

          Object.assign(booking, {
            type:'peche', posteId, zone: zoneLabel, formule: rawFormule, formuleLabel, fType, dateDebut, duree, nb, dates,
            nbAccompagnants: nbAccomp,
            canne4: has4canne && fType !== 'demi',
            tarifGroupe,
            materiel: selectedMateriel, materielPrice,
            totalPrice: total,
          });

          const poste = posteId && typeof POSTES !== 'undefined' ? POSTES.find(p => p.id === posteId) : null;
          const posteLabel = poste ? `Poste #${posteId} — ${poste.nom}` : (zoneLabel || posteRaw);
          toastMsg = `🎣 Réservation enregistrée ! ${posteLabel} — ${total} €. Nous vous recontactons rapidement pour confirmer.`;
        } else {
          total = unitPrice + materielPrice;
          Object.assign(booking, {
            type:'location', formule: rawFormule, formuleLabel, fType, dateDebut, duree, dates,
            materiel: selectedMateriel, materielPrice,
            totalPrice: total,
          });
          toastMsg = `✓ Réservation enregistrée ! ${ACTIVITY_LABELS[activity]} — ${formuleLabel} — ${total} €. Nous vous recontactons rapidement pour confirmer.`;
        }
      }

      const submitBtn = bookingForm.querySelector('[type="submit"]');
      const origHtml  = submitBtn?.innerHTML;
      if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span>Envoi en cours…</span>'; }

      try {
        if (typeof LacDB !== 'undefined') await LacDB.addReservation(booking);
        if (window.lacTrack) window.lacTrack('reservation_envoyee');
        showToast(toastMsg, 'success');
        bookingForm.reset();
        document.querySelectorAll('input[name="category"]').forEach(r => r.checked = false);
        document.querySelectorAll('input[name="activity"]').forEach(r => r.checked = false);
        const secAct = el('sec-activity'); if (secAct) secAct.hidden = true;
        // Reset all sections to hidden
        ['sec-poste','sec-formule','sec-calendar','sec-duree','sec-nb-pecheurs','sec-emplacement','sec-emplacement-bbq','sec-options-peche','sec-materiel'].forEach(id => {
          const s = el(id); if (s) s.hidden = true;
        });
        if (el('sum-activite')) el('sum-activite').textContent = '—';
        if (el('sum-total'))    el('sum-total').textContent    = '—';
        if (dateInput) dateInput.value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
        updateSummary();
      } catch (err) {
        console.error('[Réservation]', err);
        showToast('Erreur de connexion. Veuillez réessayer ou nous appeler.', 'error', '⚠️');
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = origHtml; }
      }
    });
  }

  // Options de l'emplacement barbecue : carte sélectionnée
  document.querySelectorAll('.bbq-opt-qty').forEach(sel => {
    sel.addEventListener('change', function() {
      const card = this.closest('.boat-option-item');
      if (card) card.classList.toggle('selected', (parseInt(this.value) || 0) > 0);
    });
  });

  // Prix modifiables dans l'admin (js/tarifs.js) : on recopie les tarifs
  // dans les attributs lus par les calculs, puis on recalcule l'affichage.
  function syncTarifs() {
    const T = _T();
    if (!T) return;
    document.querySelectorAll('.bbq-opt-qty').forEach(sel => {
      const v = T.bbq[sel.id.replace(/^bbqopt-/, '')];
      if (v != null) sel.dataset.price = v;
    });
    document.querySelectorAll('.materiel-cb[data-id]').forEach(cb => {
      const v = T.materiel[cb.dataset.id];
      if (v != null) cb.dataset.jour = v;
    });
    document.querySelectorAll('input[name="formule"]').forEach(r => {
      const priceEl = r.closest('label')?.querySelector('.form-radio__price');
      if (!priceEl) return;
      const { type: fType, duree } = parseFormule(r.value);
      const p = fType === 'demi' ? T.peche.demi : fType === 'jour' ? T.peche.jour : window.LacTarifs.nuits(duree);
      priceEl.dataset.orig = `${window.LacTarifs.fmt(p)} €`;
    });
    const activity = document.querySelector('input[name="activity"]:checked')?.value;
    updateFormuleCards(activity);
    updateMaterielUI();
    updateSummary();
  }
  document.addEventListener('lac:tarifs', syncTarifs);
  syncTarifs();

  updateSummary();
});
