// ── Statistiques : vue calendrier d'un mois + graphiques de pilotage ──
// Chargé par stats.html après le script principal (utilise allReservations,
// selectedYear, calculatePrice, resCategory, drillOpen, MOIS_COURT…).

const MOIS_LONG = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const JOURS_COURT = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
const CAT_SHORT = {
  'peche-postes':'🎣 Pêche postes', 'peche-carnassier':'🐟 Carnassier', bateau:'🔥 Bateau BBQ',
  canoe:'🛶 Canoé', campingcar:'🚐 Camping-car', tente:'⛺ Tente',
};

function eur(v) {
  const n = Math.round((v || 0) * 100) / 100;
  return n.toLocaleString('fr-FR', { maximumFractionDigits: n % 1 ? 2 : 0 }) + ' €';
}
function eurRound(v) { return Math.round(v || 0).toLocaleString('fr-FR') + ' €'; }
function pad2(n) { return String(n).padStart(2, '0'); }
function isoOf(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function todayIso() { return isoOf(new Date()); }
function startOf(r) { return r.dateDebut || r.date || ''; }
function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function clientName(r) { return `${r.prenom || ''} ${(r.nom || '').toUpperCase()}`.trim() || '—'; }
function createdMs(r) {
  const c = r.createdAt;
  if (!c) return null;
  if (typeof c.toMillis === 'function') return c.toMillis();
  if (typeof c.seconds === 'number') return c.seconds * 1000;
  if (typeof c._seconds === 'number') return c._seconds * 1000;
  const t = Date.parse(c);
  return isNaN(t) ? null : t;
}

// Nombre de nuits d'un séjour (0 pour une activité à la journée).
function nightsOf(r) {
  const s = startOf(r);
  if (s && r.dateFin && r.dateFin > s) {
    return Math.max(0, Math.round((new Date(r.dateFin + 'T12:00:00') - new Date(s + 'T12:00:00')) / 86400000));
  }
  if (r.formule && String(r.formule).startsWith('nuit-')) return parseInt(String(r.formule).split('-')[1]) || r.duree || 1;
  if (r.type === 'campingcar' || r.type === 'tente') return r.duree || 1;
  return 0;
}
function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

// ── Cartes cadeaux (collection cartesCadeaux) ──
// Le montant d'une carte compte comme chiffre d'affaires le jour de sa VENTE.
// Quand elle sert ensuite à payer une réservation, cette part (r.carteCadeau.montant)
// est retirée du « CA total » pour ne pas compter deux fois le même argent.
window._cartes = [];
const CARTES_CACHE_KEY = 'stats_cartes_cache';
function giftPart(r) { return (r && r.carteCadeau && Number(r.carteCadeau.montant)) || 0; }
function applyCartes(list) {
  window._cartes = list;
  if (typeof allReservations !== 'undefined' && allReservations.length) renderStats();
  if (document.getElementById('cal-overlay')?.classList.contains('open')) renderCalendar();
}
window.loadCartes = function (force) {
  if (!force) {
    try {
      const c = JSON.parse(localStorage.getItem(CARTES_CACHE_KEY) || 'null');
      if (c && Date.now() - c.ts < 3600000) { applyCartes(c.data); return; }
    } catch (e) {}
  }
  db.collection('cartesCadeaux').get().then(snap => {
    const data = snap.docs.map(d => {
      const g = d.data();
      const ms = createdMs(g);
      return { id: d.id, code: g.code || '', clientNom: g.clientNom || '', pour: g.pour || '', montant: Number(g.montant) || 0, valeur: Number(g.valeur || g.montant) || 0,
        montantUtilise: Number(g.montantUtilise) || 0, prestation: g.prestation || '', vente: ms ? isoOf(new Date(ms)) : '' };
    });
    try { localStorage.setItem(CARTES_CACHE_KEY, JSON.stringify({ ts: Date.now(), data })); } catch (e) {}
    applyCartes(data);
  }).catch(err => console.warn('[Cartes cadeaux]', err.code || err.message));
};
function cartesSold(prefix) { return (window._cartes || []).filter(c => c.vente && c.vente.startsWith(prefix)); }
function cartesSum(list) { return list.reduce((t, c) => t + c.montant, 0); }
window.cartesByMonth = function (y) {
  const out = Array(12).fill(0);
  cartesSold(y + '-').forEach(c => { out[parseInt(c.vente.slice(5, 7)) - 1] += c.montant; });
  return out;
};
// Ligne affichable dans la liste détaillée (même format qu'une réservation, sans bouton ✏️)
function carteRow(c) {
  return { _noEdit: true, id: c.id, prenom: `🎁 Carte ${c.code}`.trim() + ' —', nom: c.clientNom || c.pour || '',
    dateDebut: c.vente, totalPrice: c.montant, status: 'confirmed', type: 'carte' };
}

const activeRes = () => allReservations.filter(r => r.status !== 'cancelled' && startOf(r));

// ── Infobulle partagée ──
let vizTip = null;
function tipEl() {
  if (!vizTip) {
    vizTip = document.createElement('div');
    vizTip.className = 'viz-tip';
    document.body.appendChild(vizTip);
  }
  return vizTip;
}
function showTip(html, x, y) {
  const t = tipEl();
  t.innerHTML = html;
  t.style.display = 'block';
  const w = t.offsetWidth, h = t.offsetHeight;
  let left = x + 14, top = y + 14;
  if (left + w > window.innerWidth - 8) left = x - w - 14;
  if (top + h > window.innerHeight - 8) top = y - h - 14;
  t.style.left = Math.max(8, left) + 'px';
  t.style.top = Math.max(8, top) + 'px';
}
function hideTip() { if (vizTip) vizTip.style.display = 'none'; }
document.addEventListener('mousemove', e => {
  const el = e.target.closest && e.target.closest('[data-tip]');
  if (el) showTip(el.dataset.tip, e.clientX, e.clientY);
  else if (!e.target.closest || !e.target.closest('.line-chart')) hideTip();
});
document.addEventListener('scroll', hideTip, true);

// ══════════════════════════════════════════
//  VUE CALENDRIER D'UN MOIS
// ══════════════════════════════════════════
let calYear = null, calMonth = null;

function monthData(y, m) {
  const prefix = `${y}-${pad2(m + 1)}-`;
  const nbDays = new Date(y, m + 1, 0).getDate();
  const days = Array.from({ length: nbDays }, (_, i) => ({ iso: prefix + pad2(i + 1), arrivals: [], ca: 0, nights: [], cartes: [], caCartes: 0, partCarte: 0 }));
  cartesSold(prefix).forEach(c => { const d = days[parseInt(c.vente.slice(8, 10)) - 1]; if (d) { d.cartes.push(c); d.caCartes += c.montant; } });
  activeRes().forEach(r => {
    const s = startOf(r);
    if (s.startsWith(prefix)) {
      const d = days[parseInt(s.slice(8, 10)) - 1];
      if (d) { d.arrivals.push(r); d.ca += calculatePrice(r); d.partCarte += giftPart(r); }
    }
    const n = nightsOf(r);
    for (let i = 0; i < n; i++) {
      const iso = addDays(s, i);
      if (iso.startsWith(prefix)) {
        const d = days[parseInt(iso.slice(8, 10)) - 1];
        if (d) d.nights.push(r);
      } else if (iso > prefix + '31') break;
    }
  });
  return days;
}

window.openCalendar = function(y, m) {
  calYear = y; calMonth = m;
  renderCalendar();
  document.getElementById('cal-overlay').classList.add('open');
};
window.closeCalendar = function() {
  document.getElementById('cal-overlay').classList.remove('open');
  hideTip();
};
window.calShift = function(delta) {
  let m = calMonth + delta, y = calYear;
  if (m < 0) { m = 11; y--; }
  if (m > 11) { m = 0; y++; }
  calYear = y; calMonth = m;
  renderCalendar();
};

function renderCalendar() {
  const y = calYear, m = calMonth;
  const days = monthData(y, m);
  window._calDays = days;
  const ca = days.reduce((s, d) => s + d.ca, 0);
  const nb = days.reduce((s, d) => s + d.arrivals.length, 0);
  const nuitees = days.reduce((s, d) => s + d.nights.length, 0);
  const actifs = days.filter(d => d.arrivals.length || d.nights.length).length;
  const best = days.reduce((b, d) => (d.ca > (b ? b.ca : 0) ? d : b), null);
  const prevCa = monthData(y - 1, m).reduce((s, d) => s + d.ca, 0);
  const evo = prevCa > 0 ? Math.round((ca - prevCa) / prevCa * 100) : null;
  const maxCa = Math.max(...days.map(d => d.ca), 1);
  const caCartes = days.reduce((s, d) => s + d.caCartes, 0);
  const nbCartes = days.reduce((s, d) => s + d.cartes.length, 0);
  const partCarte = days.reduce((s, d) => s + d.partCarte, 0);
  const caTotal = ca - partCarte + caCartes;

  document.getElementById('cal-title').textContent = `${MOIS_LONG[m]} ${y}`;
  document.getElementById('cal-summary').innerHTML = `
    <div class="cal-kpi"><b>${eurRound(ca)}</b><span>CA prestations</span></div>
    <div class="cal-kpi" data-tip="${escHtml(`Montant des cartes cadeaux vendues ce mois-ci (${nbCartes} carte${nbCartes > 1 ? 's' : ''})`)}"><b>${eurRound(caCartes)}</b><span>🎁 cartes vendues${nbCartes ? ' (' + nbCartes + ')' : ''}</span></div>
    <div class="cal-kpi" data-tip="${escHtml(`Prestations ${eurRound(ca)} − déjà payé par carte cadeau ${eurRound(partCarte)} + cartes vendues ${eurRound(caCartes)}. Chaque euro n'est compté qu'une fois.`)}"><b>${eurRound(caTotal)}</b><span>🧾 CA total du mois</span></div>
    <div class="cal-kpi"><b>${nb}</b><span>réservation${nb > 1 ? 's' : ''}</span></div>
    <div class="cal-kpi"><b>${nb ? eurRound(ca / nb) : '—'}</b><span>panier moyen</span></div>
    <div class="cal-kpi" data-tip="Postes 1 à 6, emplacements camping-car et tente réservés ÷ places disponibles sur le mois"><b>${(() => { if (!occIndex) buildOccIndex(); return pctTxt(occRange(days.map(d => d.iso), 'all').rate); })()}</b><span>📅 taux de réservation</span></div>
    <div class="cal-kpi"><b>${nuitees}</b><span>nuitée${nuitees > 1 ? 's' : ''} occupée${nuitees > 1 ? 's' : ''}</span></div>
    <div class="cal-kpi"><b>${actifs}/${days.length}</b><span>jours avec du monde</span></div>
    <div class="cal-kpi"><b>${best ? parseInt(best.iso.slice(8)) + ' ' + MOIS_COURT[m].toLowerCase() : '—'}</b><span>meilleur jour${best ? ' (' + eurRound(best.ca) + ')' : ''}</span></div>
    <div class="cal-kpi"><b class="${evo == null ? '' : evo >= 0 ? 'up' : 'down'}">${evo == null ? '—' : (evo >= 0 ? '▲ +' : '▼ ') + evo + ' %'}</b><span>vs ${MOIS_COURT[m].toLowerCase()} ${y - 1} (${eurRound(prevCa)})</span></div>`;

  const firstDow = (new Date(y, m, 1).getDay() + 6) % 7; // lundi = 0
  const today = todayIso();
  let html = JOURS_COURT.map((j, i) => `<div class="cal-dow${i >= 5 ? ' we' : ''}">${j}</div>`).join('');
  for (let i = 0; i < firstDow; i++) html += '<div class="cal-day empty"></div>';
  days.forEach((d, i) => {
    const t = d.ca / maxCa;
    const lvl = d.ca <= 0 ? 0 : t < 0.25 ? 1 : t < 0.5 ? 2 : t < 0.75 ? 3 : 4;
    const dow = (firstDow + i) % 7;
    const n = d.arrivals.length;
    const tip = `<b>${JOURS_COURT[dow]} ${i + 1} ${MOIS_COURT[m].toLowerCase()}</b><br>${n} réservation${n > 1 ? 's' : ''} · ${eur(d.ca)}`
      + (d.nights.length ? `<br>🌙 ${d.nights.length} nuitée${d.nights.length > 1 ? 's' : ''}` : '')
      + (() => { if (!occIndex) buildOccIndex(); const o = occDay(d.iso, 'all'); return `<br>📅 ${o.used} / ${o.cap} places réservées (${pctTxt(o.used / o.cap)})`; })()
      + d.arrivals.slice(0, 6).map(r => `<br>· ${escHtml(clientName(r))} — ${CAT_SHORT[resCategory(r)] || r.type}`).join('')
      + (n > 6 ? `<br>… et ${n - 6} autre(s)` : '')
      + d.cartes.map(c => `<br>🎁 Carte ${escHtml(c.code)} vendue : ${eur(c.montant)}`).join('');
    const clickable = n || d.nights.length || d.cartes.length;
    html += `<div class="cal-day lvl-${lvl}${dow >= 5 ? ' we' : ''}${d.iso === today ? ' today' : ''}${clickable ? ' clickable' : ''}"
        ${clickable ? `onclick="openCalDay(${i})"` : ''} data-tip="${escHtml(tip)}">
      <div class="cal-num">${i + 1}</div>
      ${n ? `<div class="cal-nb">${n} rés.</div><div class="cal-ca">${eurRound(d.ca)}</div>` : d.cartes.length ? '' : '<div class="cal-none">—</div>'}
      ${d.cartes.length ? `<div class="cal-gift">🎁 ${eurRound(d.caCartes)}</div>` : ''}
      ${d.nights.length ? `<div class="cal-nights" title="Nuitées occupées">🌙 ${d.nights.length}</div>` : ''}
    </div>`;
  });
  document.getElementById('cal-grid').innerHTML = html;
}

window.openCalDay = function(i) {
  const d = (window._calDays || [])[i];
  if (!d) return;
  const ids = new Set(d.arrivals.map(r => r.id));
  const list = d.arrivals.concat(d.nights.filter(r => !ids.has(r.id)), d.cartes.map(carteRow));
  hideTip();
  drillOpen(`${parseInt(d.iso.slice(8))} ${MOIS_LONG[calMonth].toLowerCase()} ${calYear}`, list);
};
window.openCalMonthList = function() {
  const prefix = `${calYear}-${pad2(calMonth + 1)}-`;
  drillOpen(`${MOIS_LONG[calMonth]} ${calYear}`, activeRes().filter(r => startOf(r).startsWith(prefix)));
};

// ══════════════════════════════════════════
//  GRAPHIQUES DE PILOTAGE
// ══════════════════════════════════════════
window._dashLists = {};
let dashSeq = 0;
function dashList(list) { const k = 'd' + (dashSeq++); window._dashLists[k] = list; return k; }

// Barres horizontales : rows = [{label, value, text, sub, list}]
function hbars(rows, opts = {}) {
  const max = Math.max(...rows.map(r => r.value), 1);
  if (!rows.length || rows.every(r => !r.value)) return `<div class="viz-empty">${opts.empty || `Pas encore de données pour ${selectedYear}.`}</div>`;
  return rows.map(r => {
    const drill = r.list && r.list.length && !opts.noDrill ? `drill-trigger" data-src="dash" data-key="${dashList(r.list)}" data-label="${escHtml(r.label)} — ${selectedYear}` : '';
    return `<div class="hb-row ${drill}" data-tip="${escHtml(r.tip || `<b>${r.label}</b><br>${r.text}`)}">
      <div class="hb-label">${r.label}</div>
      <div class="hb-val">${r.text}${r.sub ? `<small>${r.sub}</small>` : ''}</div>
      <div class="hb-track"><div class="hb-fill" style="width:${Math.max(r.value > 0 ? 1.5 : 0, r.value / max * 100)}%${opts.color ? ';background:' + opts.color : ''}"></div></div>
    </div>`;
  }).join('');
}

function cumulByDay(year) {
  const isLeap = new Date(year, 1, 29).getDate() === 29;
  const n = isLeap ? 366 : 365;
  const daily = new Array(n).fill(0);
  const t0 = new Date(year, 0, 1, 12);
  activeRes().forEach(r => {
    const s = startOf(r);
    if (!s.startsWith(year + '-')) return;
    const idx = Math.round((new Date(s + 'T12:00:00') - t0) / 86400000);
    if (idx >= 0 && idx < n) daily[idx] += calculatePrice(r);
  });
  let acc = 0;
  return daily.map(v => (acc += v));
}

function renderCumulChart() {
  const y = selectedYear;
  const cur = cumulByDay(y), prev = cumulByDay(y - 1);
  const hasPrev = prev[prev.length - 1] > 0;
  const box = document.getElementById('cumul-chart');
  const W = Math.max(300, Math.round(box.clientWidth || 640)), H = W < 520 ? 220 : 280, L = 56, R = 14, T = 14, B = 26;
  const max = Math.max(cur[cur.length - 1], hasPrev ? prev[prev.length - 1] : 0, 1);
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const tick = [1, 2, 2.5, 5, 10].map(k => k * step).find(t => max / t <= 5) || step * 10;
  const top = Math.ceil(max / tick) * tick;
  const x = i => L + i / 365 * (W - L - R);
  const yy = v => T + (1 - v / top) * (H - T - B);
  const path = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${yy(v).toFixed(1)}`).join('');
  let grid = '';
  for (let v = 0; v <= top; v += tick) {
    grid += `<line x1="${L}" x2="${W - R}" y1="${yy(v)}" y2="${yy(v)}" class="lc-grid"/>
      <text x="${L - 6}" y="${yy(v) + 4}" text-anchor="end" class="lc-axis">${v >= 1000 ? (v / 1000).toLocaleString('fr-FR') + ' k' : v} €</text>`;
  }
  let months = '';
  for (let m = 0; m < 12; m++) {
    if (W < 520 && m % 2) continue;
    const i = Math.round((new Date(y, m, 15, 12) - new Date(y, 0, 1, 12)) / 86400000);
    months += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="lc-axis">${MOIS_COURT[m]}</text>`;
  }
  // aujourd'hui (année en cours) : on coupe la courbe « réalisé » et on pointille la suite (réservé)
  const now = new Date();
  const todayIdx = y === now.getFullYear() ? Math.round((new Date(y, now.getMonth(), now.getDate(), 12) - new Date(y, 0, 1, 12)) / 86400000) : null;
  const curDone = todayIdx != null ? cur.slice(0, todayIdx + 1) : cur;
  const curFuture = todayIdx != null && todayIdx < cur.length - 1 ? cur.slice(todayIdx) : null;
  const svg = `<svg viewBox="0 0 ${W} ${H}" class="line-chart" id="cumul-svg">
    ${grid}${months}
    ${hasPrev ? `<path d="${path(prev)}" class="lc-prev"/>` : ''}
    <path d="${path(curDone)}" class="lc-cur"/>
    ${curFuture ? `<path d="${curFuture.map((v, k) => `${k ? 'L' : 'M'}${x(todayIdx + k).toFixed(1)},${yy(v).toFixed(1)}`).join('')}" class="lc-cur future"/>` : ''}
    ${todayIdx != null ? `<line x1="${x(todayIdx)}" x2="${x(todayIdx)}" y1="${T}" y2="${H - B}" class="lc-today"/><text x="${x(todayIdx) + (todayIdx > 300 ? -4 : 4)}" y="${T + 10}" text-anchor="${todayIdx > 300 ? 'end' : 'start'}" class="lc-axis">aujourd'hui</text>` : ''}
    <text x="${x(cur.length - 1) - 4}" y="${yy(cur[cur.length - 1]) - 8}" text-anchor="end" class="lc-endlabel">${y} : ${eurRound(cur[cur.length - 1])}</text>
    ${hasPrev ? `<text x="${x(prev.length - 1) - 4}" y="${yy(prev[prev.length - 1]) + (Math.abs(yy(prev[prev.length - 1]) - yy(cur[cur.length - 1])) < 16 ? 22 : 16)}" text-anchor="end" class="lc-endlabel muted">${y - 1} : ${eurRound(prev[prev.length - 1])}</text>` : ''}
    <line id="lc-cross" y1="${T}" y2="${H - B}" class="lc-cross" style="display:none"/>
    <circle id="lc-dot-cur" r="4" class="lc-dot" style="display:none"/>
    <circle id="lc-dot-prev" r="4" class="lc-dot prev" style="display:none"/>
    <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent" id="lc-hit"/>
  </svg>`;
  document.getElementById('cumul-chart').innerHTML = svg + `
    <div class="viz-legend"><span><i class="sw cur"></i>${y}${curFuture ? ' (pointillé = déjà réservé, à venir)' : ''}</span>${hasPrev ? `<span><i class="sw prev"></i>${y - 1}</span>` : ''}</div>`;

  const svgEl = document.getElementById('cumul-svg');
  const hit = document.getElementById('lc-hit');
  const move = ev => {
    const pt = ev.touches ? ev.touches[0] : ev;
    const rect = svgEl.getBoundingClientRect();
    const sx = (pt.clientX - rect.left) / rect.width * W;
    const i = Math.max(0, Math.min(cur.length - 1, Math.round((sx - L) / (W - L - R) * 365)));
    const d = new Date(y, 0, 1 + i);
    const cross = document.getElementById('lc-cross');
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.style.display = '';
    const dc = document.getElementById('lc-dot-cur');
    dc.setAttribute('cx', x(i)); dc.setAttribute('cy', yy(cur[i])); dc.style.display = '';
    const dp = document.getElementById('lc-dot-prev');
    if (hasPrev) { const pv = prev[Math.min(i, prev.length - 1)]; dp.setAttribute('cx', x(i)); dp.setAttribute('cy', yy(pv)); dp.style.display = ''; }
    const pv = hasPrev ? prev[Math.min(i, prev.length - 1)] : null;
    const diff = pv ? Math.round((cur[i] - pv) / pv * 100) : null;
    showTip(`<b>Au ${d.getDate()} ${MOIS_COURT[d.getMonth()].toLowerCase()}</b><br>${y} : ${eurRound(cur[i])}`
      + (hasPrev ? `<br>${y - 1} : ${eurRound(pv)}${diff != null ? ` <b class="${diff >= 0 ? 'up' : 'down'}">(${diff >= 0 ? '+' : ''}${diff} %)</b>` : ''}` : ''), pt.clientX, pt.clientY);
  };
  const leave = () => {
    ['lc-cross', 'lc-dot-cur', 'lc-dot-prev'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
    hideTip();
  };
  hit.addEventListener('mousemove', move);
  hit.addEventListener('touchmove', move, { passive: true });
  hit.addEventListener('touchstart', move, { passive: true });
  hit.addEventListener('mouseleave', leave);
  hit.addEventListener('touchend', () => setTimeout(leave, 1500));
}

function renderDashboard() {
  window._dashLists = {}; dashSeq = 0;
  occIndex = null;
  if (typeof renderOccupation === 'function') renderOccupation();
  const y = selectedYear;
  const now = new Date();
  const isCurrent = y === now.getFullYear();
  const today = todayIso();
  const res = activeRes().filter(r => startOf(r).startsWith(y + '-'));
  const all = allReservations.filter(r => startOf(r).startsWith(y + '-'));
  const prevAll = activeRes().filter(r => startOf(r).startsWith((y - 1) + '-'));

  // ── KPI supplémentaires ──
  const ca = res.reduce((s, r) => s + calculatePrice(r), 0);
  const panier = res.length ? ca / res.length : 0;
  const mmdd = isCurrent ? today.slice(5) : '12-31';
  const caTo = res.filter(r => startOf(r).slice(5) <= mmdd).reduce((s, r) => s + calculatePrice(r), 0);
  const prevTo = prevAll.filter(r => startOf(r).slice(5) <= mmdd);
  const caPrevTo = prevTo.reduce((s, r) => s + calculatePrice(r), 0);
  const evo = caPrevTo > 0 ? Math.round((caTo - caPrevTo) / caPrevTo * 100) : null;
  const annul = all.length ? Math.round(all.filter(r => r.status === 'cancelled').length / all.length * 100) : 0;
  const aVenir = activeRes().filter(r => startOf(r) >= today);
  const caVenir = aVenir.reduce((s, r) => s + calculatePrice(r), 0);
  const nuitees = res.reduce((s, r) => s + nightsOf(r), 0);
  const ventes = cartesSold(y + '-');
  const caCartes = cartesSum(ventes);
  const partCarte = res.reduce((s, r) => s + giftPart(r), 0);
  const caTotal = ca - partCarte + caCartes;
  const kpi = document.getElementById('kpi-grid');
  kpi.insertAdjacentHTML('beforeend', `
    <div class="kpi-card accent drill-trigger" data-src="dash" data-key="${dashList(ventes.map(carteRow))}" data-label="Cartes cadeaux vendues ${y}" data-tip="Montant des cartes cadeaux vendues en ${y}, compté le jour de la vente">
      <div class="kpi-value">${eurRound(caCartes)}</div><div class="kpi-label">🎁 Cartes cadeaux vendues (${ventes.length})</div></div>
    <div class="kpi-card success" data-tip="${escHtml(`Prestations ${eurRound(ca)} − part déjà payée par carte cadeau ${eurRound(partCarte)} + cartes vendues ${eurRound(caCartes)}. Une carte compte le jour où elle est vendue, pas une 2e fois quand elle est utilisée.`)}">
      <div class="kpi-value">${eurRound(caTotal)}</div><div class="kpi-label">🧾 CA total (avec cartes cadeaux)</div></div>
    <div class="kpi-card accent" data-tip="CA estimé ÷ nombre de réservations non annulées"><div class="kpi-value">${eurRound(panier)}</div><div class="kpi-label">🧺 Panier moyen</div></div>
    <div class="kpi-card ${evo == null ? '' : evo >= 0 ? 'success' : 'danger'}" data-tip="CA ${y} comparé au CA ${y - 1} ${isCurrent ? 'à la même date (du 1er janvier au ' + now.getDate() + ' ' + MOIS_COURT[now.getMonth()].toLowerCase() + ')' : 'sur l\'année entière'} : ${eurRound(caTo)} contre ${eurRound(caPrevTo)}">
      <div class="kpi-value ${evo == null ? '' : evo >= 0 ? 'up' : 'down'}">${evo == null ? '—' : (evo >= 0 ? '+' : '') + evo + ' %'}</div><div class="kpi-label">📈 vs ${y - 1} ${isCurrent ? 'à date' : ''}</div></div>
    <div class="kpi-card primary drill-trigger" data-src="dash" data-key="${dashList(aVenir)}" data-label="Réservations à venir" data-tip="Réservations non annulées dont l'arrivée est aujourd'hui ou plus tard (toutes années)">
      <div class="kpi-value">${eurRound(caVenir)}</div><div class="kpi-label">📅 À venir (${aVenir.length} rés.)</div></div>
    <div class="kpi-card primary" data-tip="Nuits réservées (camping-car, tente, pêche de nuit) en ${y}"><div class="kpi-value">${nuitees}</div><div class="kpi-label">🌙 Nuitées</div></div>
    <div class="kpi-card danger" data-tip="Part des réservations ${y} annulées"><div class="kpi-value">${annul} %</div><div class="kpi-label">↩️ Taux d'annulation</div></div>
  `);

  renderCumulChart();

  // ── CA par activité ──
  const byCat = {};
  res.forEach(r => { const k = resCategory(r); (byCat[k] = byCat[k] || { ca: 0, list: [] }).ca += calculatePrice(r); byCat[k].list.push(r); });
  document.getElementById('viz-activite').innerHTML = hbars(Object.entries(byCat).sort((a, b) => b[1].ca - a[1].ca).map(([k, d]) => ({
    label: CAT_SHORT[k] || k, value: d.ca, text: eurRound(d.ca), sub: `${ca ? Math.round(d.ca / ca * 100) : 0} % · ${d.list.length} rés.`, list: d.list,
    tip: `<b>${CAT_SHORT[k] || k}</b><br>${eur(d.ca)} (${ca ? Math.round(d.ca / ca * 100) : 0} % du CA)<br>${d.list.length} réservations · panier ${eurRound(d.ca / d.list.length)}`,
  })));

  // ── Jour de la semaine (jour d'arrivée) ──
  const byDow = JOURS_COURT.map(() => ({ ca: 0, list: [] }));
  res.forEach(r => { const d = (new Date(startOf(r) + 'T12:00:00').getDay() + 6) % 7; byDow[d].ca += calculatePrice(r); byDow[d].list.push(r); });
  const maxDow = Math.max(...byDow.map(d => d.ca), 1);
  document.getElementById('viz-semaine').innerHTML = res.length ? `<div class="vb-wrap">${byDow.map((d, i) => `
    <div class="vb-col ${d.list.length ? 'drill-trigger' : ''}" ${d.list.length ? `data-src="dash" data-key="${dashList(d.list)}" data-label="Arrivées le ${JOURS_COURT[i].toLowerCase()}. — ${y}"` : ''}
      data-tip="<b>${JOURS_COURT[i]}</b><br>${d.list.length} réservation(s)<br>${eur(d.ca)}">
      <div class="vb-val">${d.ca ? eurRound(d.ca) : '—'}</div>
      <div class="vb-track"><div class="vb-fill${i >= 5 ? ' we' : ''}" style="height:${d.ca / maxDow * 100}%"></div></div>
      <div class="vb-label">${JOURS_COURT[i]}</div><div class="vb-sub">${d.list.length} rés.</div>
    </div>`).join('')}</div>` : `<div class="viz-empty">Pas encore de données pour ${y}.</div>`;

  // ── Anticipation (délai entre la prise de réservation et l'arrivée) ──
  const buckets = [
    { label: 'Le jour même', max: 0 }, { label: '1 à 7 jours avant', max: 7 }, { label: '8 à 30 jours avant', max: 30 },
    { label: '1 à 3 mois avant', max: 91 }, { label: 'Plus de 3 mois avant', max: Infinity },
  ].map(b => ({ ...b, list: [] }));
  let leadSum = 0, leadN = 0;
  res.forEach(r => {
    const c = createdMs(r);
    if (!c || r.source === 'import-manuel') return;
    const lead = Math.floor((new Date(startOf(r) + 'T12:00:00') - c) / 86400000) + 1;
    if (lead < 0) return; // saisie après coup
    buckets.find(b => lead <= b.max).list.push(r);
    leadSum += lead; leadN++;
  });
  document.getElementById('viz-anticipation').innerHTML = hbars(buckets.map(b => ({
    label: b.label, value: b.list.length, text: `${b.list.length} rés.`, sub: leadN ? Math.round(b.list.length / leadN * 100) + ' %' : '', list: b.list,
  }))) + (leadN ? `<div class="viz-note">En moyenne, on réserve <b>${Math.round(leadSum / leadN)} jours</b> avant de venir (${leadN} réservations datées).</div>` : '');

  // ── Moyens de paiement (montants encaissés) ──
  const MOYENS = { especes: '💵 Espèces', tpe: '💳 TPE', lien: '🔗 Lien de paiement', virement: '🏦 Virement', site: '🌐 Plateforme en ligne', carte: '🎁 Carte cadeau (encaissée à la vente)', autre: '❔ Non précisé' };
  const byMoyen = {};
  const addPay = (k, v, r) => { if (!(v > 0)) return; const e = (byMoyen[k] = byMoyen[k] || { v: 0, list: [] }); e.v += v; if (!e.list.includes(r)) e.list.push(r); };
  res.forEach(r => {
    const pays = Array.isArray(r.paiements) ? r.paiements.filter(p => Number(p.montant) > 0) : [];
    if (pays.length) pays.forEach(p => addPay(MOYENS[p.moyen] ? p.moyen : 'autre', Number(p.montant), r));
    else if (Number(r.acompte) > 0) addPay(MOYENS[r.moyenPaiement] ? r.moyenPaiement : 'autre', Number(r.acompte), r);
    if (r.carteCadeau && Number(r.carteCadeau.montant) > 0) addPay('carte', Number(r.carteCadeau.montant), r);
  });
  const totPay = Object.values(byMoyen).reduce((s, e) => s + e.v, 0);
  document.getElementById('viz-paiements').innerHTML = hbars(Object.entries(byMoyen).sort((a, b) => b[1].v - a[1].v).map(([k, e]) => ({
    label: MOYENS[k], value: e.v, text: eurRound(e.v), sub: totPay ? Math.round(e.v / totPay * 100) + ' %' : '', list: e.list,
  })));

  // ── Canal de réservation ──
  const byCanal = {};
  res.forEach(r => {
    const src = String(r.source || '').trim();
    const k = !src ? 'Direct (site / admin)' : src === 'import-manuel' ? 'Import manuel' : src;
    (byCanal[k] = byCanal[k] || { ca: 0, list: [] }).ca += calculatePrice(r);
    byCanal[k].list.push(r);
  });
  document.getElementById('viz-canal').innerHTML = hbars(Object.entries(byCanal).sort((a, b) => b[1].ca - a[1].ca).map(([k, d]) => ({
    label: escHtml(k), value: d.ca, text: eurRound(d.ca), sub: `${d.list.length} rés.`, list: d.list,
  })));

  // ── Cartes cadeaux ──
  const giftEl = document.getElementById('viz-cartes');
  if (giftEl) {
    const all = window._cartes || [];
    const reste = all.reduce((t, c) => t + Math.max(0, (c.valeur || c.montant) - c.montantUtilise), 0);
    const byM = cartesByMonth(y);
    const usedList = res.filter(r => giftPart(r) > 0);
    giftEl.innerHTML = `
      <div class="cl-kpis">
        <div class="drill-trigger" data-src="dash" data-key="${dashList(ventes.map(carteRow))}" data-label="Cartes cadeaux vendues ${y}"><b>${eurRound(caCartes)}</b><span>vendues en ${y} (${ventes.length})</span></div>
        <div class="drill-trigger" data-src="dash" data-key="${dashList(usedList)}" data-label="Réservations ${y} payées par carte cadeau"><b>${eurRound(partCarte)}</b><span>utilisées en ${y}</span></div>
        <div data-tip="Toutes cartes confondues : valeur des cartes pas encore utilisée par les clients"><b>${eurRound(reste)}</b><span>restent à utiliser</span></div>
      </div>
      ${hbars(byM.map((v, i) => ({ label: MOIS_COURT[i], value: v, text: v ? eurRound(v) : '—',
        sub: v ? `${cartesSold(y + '-' + pad2(i + 1) + '-').length} carte(s)` : '', list: cartesSold(y + '-' + pad2(i + 1) + '-').map(carteRow) })),
        { empty: `Aucune carte cadeau vendue en ${y}.` })}`;
  }

  // ── Clients : fidélité et meilleurs clients ──
  const keyOf = r => {
    const tel = String(r.telephone || r.tel || '').replace(/\D/g, '').replace(/^33/, '0');
    if (tel.length >= 9) return 'tel-' + tel.slice(-9);
    const n = `${r.prenom || ''} ${r.nom || ''}`.trim().toLowerCase();
    return n ? 'nom-' + n : null;
  };
  const histo = {};
  activeRes().forEach(r => { const k = keyOf(r); if (k) (histo[k] = histo[k] || []).push(r); });
  const yearClients = {};
  res.forEach(r => { const k = keyOf(r); if (!k) return; const e = (yearClients[k] = yearClients[k] || { ca: 0, list: [] }); e.ca += calculatePrice(r); e.list.push(r); });
  const keys = Object.keys(yearClients);
  const fideles = keys.filter(k => histo[k].length > 1).length;
  const nouveaux = keys.filter(k => !histo[k].some(r => startOf(r) < y + '-01-01')).length;
  const top = keys.map(k => ({ k, ...yearClients[k], tot: histo[k].length })).sort((a, b) => b.ca - a.ca).slice(0, 10);
  document.getElementById('viz-clients').innerHTML = keys.length ? `
    <div class="cl-kpis">
      <div><b>${keys.length}</b><span>clients en ${y}</span></div>
      <div><b>${nouveaux}</b><span>nouveaux clients</span></div>
      <div><b>${Math.round(fideles / keys.length * 100)} %</b><span>sont déjà venus plusieurs fois</span></div>
    </div>
    <table class="cl-table"><thead><tr><th>#</th><th>Client</th><th class="td-num">Rés. ${y}</th><th class="td-num">Rés. total</th><th class="td-euro">CA ${y}</th></tr></thead>
    <tbody>${top.map((c, i) => `<tr class="drill-trigger" data-src="dash" data-key="${dashList(histo[c.k])}" data-label="${escHtml(clientName(c.list[0]))} — tout l'historique">
      <td>${i + 1}</td><td>${escHtml(clientName(c.list[0]))}</td><td class="td-num">${c.list.length}</td><td class="td-num">${c.tot}</td><td class="td-euro">${eurRound(c.ca)}</td></tr>`).join('')}
    </tbody></table>` : `<div class="viz-empty">Pas encore de clients pour ${y}.</div>`;
}

let _cumulResize = null, _cumulW = 0;
window.addEventListener('resize', () => {
  clearTimeout(_cumulResize);
  _cumulResize = setTimeout(() => {
    const box = document.getElementById('cumul-chart');
    if (box && box.clientWidth && box.clientWidth !== _cumulW && allReservations.length) { _cumulW = box.clientWidth; renderCumulChart(); }
  }, 200);
});

// ══════════════════════════════════════════
//  TAUX DE RÉSERVATION (occupation)
// ══════════════════════════════════════════
// Pour chaque jour : nombre de postes / emplacements occupés ÷ nombre disponible.
// Un séjour avec nuitées occupe sa place chaque nuit (du jour d'arrivée à la veille
// du départ) ; une activité à la journée occupe sa place le jour même.
// Réservations confirmées et en attente comptées, annulées exclues.
const OCC_CATS = {
  peche: { label: '🎣 Postes de pêche', short: 'Postes 1 à 6', cap: 6,
    match: r => r.type === 'peche' && !isCarnassier(r) && +r.posteId >= 1 && +r.posteId <= 6, unit: r => 'p' + r.posteId },
  campingcar: { label: '🚐 Camping-car', short: '', cap: 10,
    match: r => r.type === 'campingcar', unit: r => r.emplacement ? 'e' + r.emplacement : 'r' + r.id },
  tente: { label: '⛺ Tente', short: '', cap: 5,
    match: r => r.type === 'tente', unit: r => r.emplacement ? 'e' + r.emplacement : 'r' + r.id },
};
if (window.EMPLACEMENTS) {
  OCC_CATS.campingcar.cap = Object.keys(EMPLACEMENTS.campingcar || {}).length || 10;
  OCC_CATS.tente.cap = Object.keys(EMPLACEMENTS.tente || {}).length || 5;
}
OCC_CATS.campingcar.short = OCC_CATS.campingcar.cap + ' emplacements';
OCC_CATS.tente.short = OCC_CATS.tente.cap + ' emplacements';
const OCC_ALL_CAP = () => Object.values(OCC_CATS).reduce((s, c) => s + c.cap, 0);
let occCat = 'all', occView = 'mois';
let occIndex = null; // { iso: { cat: Set(unités) } }

function buildOccIndex() {
  occIndex = {};
  activeRes().forEach(r => {
    const cat = Object.keys(OCC_CATS).find(k => OCC_CATS[k].match(r));
    if (!cat) return;
    const unit = OCC_CATS[cat].unit(r);
    const n = nightsOf(r);
    const s = startOf(r);
    for (let i = 0; i < Math.max(1, n); i++) {
      const iso = i ? addDays(s, i) : s;
      const d = (occIndex[iso] = occIndex[iso] || {});
      (d[cat] = d[cat] || new Set()).add(unit);
    }
  });
}
// Unités occupées ce jour-là (plafonnées à la capacité), et capacité
function occDay(iso, cat) {
  const d = occIndex[iso] || {};
  const cats = cat === 'all' ? Object.keys(OCC_CATS) : [cat];
  let used = 0, cap = 0;
  cats.forEach(k => { used += Math.min(d[k] ? d[k].size : 0, OCC_CATS[k].cap); cap += OCC_CATS[k].cap; });
  return { used, cap };
}
function occRange(isoList, cat) {
  let used = 0, cap = 0;
  isoList.forEach(iso => { const o = occDay(iso, cat); used += o.used; cap += o.cap; });
  return { used, cap, rate: cap ? used / cap : 0 };
}
function daysOfMonth(y, m) { const n = new Date(y, m + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => `${y}-${pad2(m + 1)}-${pad2(i + 1)}`); }
function daysOfYear(y) { let out = []; for (let m = 0; m < 12; m++) out = out.concat(daysOfMonth(y, m)); return out; }
function pctTxt(rate) { const p = rate * 100; return (p > 0 && p < 1 ? p.toFixed(1).replace('.', ',') : Math.round(p)) + ' %'; }
function occLvl(rate) { return rate <= 0 ? 0 : rate < 0.25 ? 1 : rate < 0.5 ? 2 : rate < 0.75 ? 3 : 4; }

window.setOccCat = function (c) { occCat = c; renderOccupation(); };
window.setOccView = function (v) { occView = v; renderOccupation(); };

function renderOccupation() {
  const box = document.getElementById('occ-content');
  if (!box) return;
  if (!occIndex) buildOccIndex();
  const y = selectedYear;
  const yearDays = daysOfYear(y);
  const today = todayIso();
  const catLabel = occCat === 'all' ? 'Toutes les places' : OCC_CATS[occCat].label;
  const unitWord = occCat === 'peche' ? 'postes' : occCat === 'all' ? 'places' : 'emplacements';

  // Tuiles : taux de l'année par catégorie (cliquables pour filtrer)
  const tiles = [['all', '📊 Global', `${OCC_ALL_CAP()} places`]].concat(Object.entries(OCC_CATS).map(([k, c]) => [k, c.label, c.short]))
    .map(([k, lab, sub]) => {
      const o = occRange(yearDays, k);
      const past = occRange(yearDays.filter(d => d <= today), k);
      return `<button class="occ-tile${occCat === k ? ' active' : ''}" onclick="setOccCat('${k}')"
        data-tip="${escHtml(`<b>${lab} — ${y}</b><br>${vfmt(o.used)} jours-${k === 'peche' ? 'postes' : 'places'} réservés sur ${vfmt(o.cap)} possibles`
          + (y === new Date().getFullYear() ? `<br>Jusqu'à aujourd'hui : ${pctTxt(past.rate)}` : ''))}">
        <b>${pctTxt(o.rate)}</b><span>${lab}</span><small>${sub}</small></button>`;
    }).join('');

  const views = [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année']]
    .map(([v, l]) => `<button class="year-btn${occView === v ? ' active' : ''}" onclick="setOccView('${v}')">${l}</button>`).join('');

  let chart = '';
  if (occView === 'jour') {
    // Grille : une ligne par mois, une case par jour
    chart = `<div class="occ-days">${Array.from({ length: 12 }, (_, m) => {
      const ds = daysOfMonth(y, m);
      return `<div class="occ-drow"><div class="occ-dlab">${MOIS_COURT[m]}</div>${ds.map(iso => {
        const o = occDay(iso, occCat);
        const r = o.cap ? o.used / o.cap : 0;
        const dow = (new Date(iso + 'T12:00:00').getDay() + 6) % 7;
        return `<div class="occ-cell lvl-${occLvl(r)}${iso === today ? ' today' : ''}" onclick="openCalendar(${y}, ${m})"
          data-tip="${escHtml(`<b>${JOURS_COURT[dow]} ${parseInt(iso.slice(8))} ${MOIS_COURT[m].toLowerCase()}</b><br>${pctTxt(r)} — ${o.used} / ${o.cap} ${unitWord}`)}"></div>`;
      }).join('')}</div>`;
    }).join('')}
    <div class="occ-daxis"><span></span>${Array.from({ length: 31 }, (_, i) => `<span>${(i + 1) % 5 === 0 || i === 0 ? i + 1 : ''}</span>`).join('')}</div></div>
    <div class="cal-foot" style="justify-content:flex-start"><span class="cal-scale">Taux : 0 % <i style="background:var(--bg)"></i><i style="background:#e1f1ed"></i><i style="background:#bfe0d8"></i><i style="background:#8cc6b9"></i><i style="background:#3d8a80"></i> 100 %</span><span>· touchez un jour pour ouvrir le mois</span></div>`;
  } else {
    let rows = [];
    if (occView === 'mois') {
      rows = Array.from({ length: 12 }, (_, m) => ({ lab: MOIS_COURT[m], full: `${MOIS_LONG[m]} ${y}`, o: occRange(daysOfMonth(y, m), occCat), m,
        prev: occRange(daysOfMonth(y - 1, m), occCat) }));
    } else if (occView === 'semaine') {
      // Semaines du lundi au dimanche qui commencent dans l'année
      const d = new Date(y, 0, 1, 12); while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
      let w = 1;
      while (d.getFullYear() === y) {
        const ds = Array.from({ length: 7 }, (_, i) => addDays(isoOf(d), i));
        rows.push({ lab: w % 4 === 1 ? 'S' + w : '', full: `Semaine ${w} (du ${d.getDate()} ${MOIS_COURT[d.getMonth()].toLowerCase()})`, o: occRange(ds, occCat), m: d.getMonth() });
        d.setDate(d.getDate() + 7); w++;
      }
    } else {
      const years = [...new Set(allReservations.map(getYear).filter(Boolean))].sort();
      rows = years.map(yy => ({ lab: String(yy), full: String(yy), o: occRange(daysOfYear(yy), occCat), yy }));
    }
    const top = Math.max(0.1, Math.ceil(Math.max(...rows.map(r => Math.max(r.o.rate, r.prev ? r.prev.rate : 0))) * 10) / 10);
    chart = `<div class="occ-scale">Échelle : 0 à ${Math.round(top * 100)} %</div><div class="occ-bars${occView === 'semaine' ? ' dense' : ''}">${rows.map(r => {
      const evo = r.prev && r.prev.cap && r.prev.used ? Math.round((r.o.rate - r.prev.rate) * 100) : null;
      const tip = `<b>${r.full}</b><br>${pctTxt(r.o.rate)} — ${vfmt(r.o.used)} jours-${unitWord} sur ${vfmt(r.o.cap)}`
        + (r.prev ? `<br>${y - 1} : ${pctTxt(r.prev.rate)}${evo != null ? ` <b class="${evo >= 0 ? 'up' : 'down'}">(${evo >= 0 ? '+' : ''}${evo} pts)</b>` : ''}` : '')
        + (r.m != null ? '<br><i>Touchez pour le calendrier</i>' : '');
      const click = r.m != null ? `onclick="openCalendar(${y}, ${r.m})"` : r.yy ? `onclick="selectYear(${r.yy})"` : '';
      return `<div class="occ-col" ${click} data-tip="${escHtml(tip)}">
        ${occView !== 'semaine' ? `<div class="vb-val">${pctTxt(r.o.rate)}</div>` : ''}
        <div class="vb-track">${r.prev ? `<div class="occ-prev" style="height:${Math.min(100, r.prev.rate / top * 100)}%"></div>` : ''}<div class="vb-fill" style="height:${Math.min(100, r.o.rate / top * 100)}%"></div></div>
        <div class="vb-label">${r.lab}</div></div>`;
    }).join('')}</div>
    ${occView === 'mois' ? `<div class="viz-legend"><span><i class="sw cur" style="height:8px"></i>${y}</span><span><i class="sw prev" style="height:8px"></i>${y - 1}</span></div>` : ''}`;
  }

  // Jours de la semaine (taux moyen sur l'année)
  const dowR = JOURS_COURT.map((_, i) => occRange(yearDays.filter(d => (new Date(d + 'T12:00:00').getDay() + 6) % 7 === i), occCat).rate);
  const maxDow = Math.max(...dowR, 0.0001);

  box.innerHTML = `
    <div class="occ-tiles">${tiles}</div>
    <div class="viz-grid">
      <div class="viz-card wide">
        <div class="occ-head"><h4>📅 Taux de réservation — ${escHtml(catLabel)} — ${y}</h4><div class="occ-views">${views}</div></div>
        <div class="viz-help">Part des ${unitWord} ${unitWord === 'places' ? 'réservées sur celles' : 'réservés sur ceux'} disponibles. Les jours à venir comptent ce qui est déjà réservé.</div>
        ${chart}
      </div>
      <div class="viz-card">
        <h4>📆 Selon le jour de la semaine</h4>
        <div class="viz-help">Taux moyen ${y} : les jours qui se remplissent et ceux à promouvoir.</div>
        <div class="vb-wrap" style="height:170px">${dowR.map((r, i) => `<div class="vb-col" data-tip="<b>${JOURS_COURT[i]}</b><br>${pctTxt(r)} en moyenne">
          <div class="vb-val">${pctTxt(r)}</div><div class="vb-track"><div class="vb-fill${i >= 5 ? ' we' : ''}" style="height:${r / maxDow * 100}%"></div></div>
          <div class="vb-label">${JOURS_COURT[i]}</div></div>`).join('')}</div>
      </div>
      <div class="viz-card">
        <h4>🏆 Les places les plus réservées</h4>
        <div class="viz-help">Jours réservés en ${y}, par poste ou emplacement.</div>
        ${occUnitsHtml(y)}
      </div>
    </div>`;
}
function vfmt(n) { return Math.round(n).toLocaleString('fr-FR'); }

function occUnitsHtml(y) {
  const prefix = y + '-';
  const counts = {};
  Object.entries(occIndex).forEach(([iso, d]) => {
    if (!iso.startsWith(prefix)) return;
    Object.entries(d).forEach(([cat, set]) => {
      if (occCat !== 'all' && occCat !== cat) return;
      set.forEach(u => {
        if (u.startsWith('r')) u = '?';
        const k = cat + '|' + u;
        counts[k] = (counts[k] || 0) + 1;
      });
    });
  });
  const nDays = daysOfYear(y).length;
  const postes = typeof POSTES !== 'undefined' ? POSTES : [];
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => {
    const [cat, u] = k.split('|');
    let lab;
    if (cat === 'peche') { const p = postes.find(x => 'p' + x.id === u); lab = p ? `🎣 ${p.nom}` : `🎣 Poste ${u.slice(1)}`; }
    else lab = `${cat === 'tente' ? '⛺ Tente' : '🚐 Camping-car'} ${u === '?' ? '(non attribué)' : u.slice(1)}`;
    return { label: escHtml(lab), value: v, text: `${v} j`, sub: u === '?' ? '' : pctTxt(v / nDays) };
  });
  return hbars(rows, { noDrill: true, empty: `Aucune réservation de place en ${y}.` });
}
