// ================================================================
// Page Postes de pêche : liste des postes, filtres par espèce,
// fiche détaillée (modale) et disponibilités du jour.
// (La carte est un Google My Maps intégré, sans Leaflet.)
// ================================================================
document.addEventListener('DOMContentLoaded', function () {
  const grid = document.getElementById('all-spots-grid');
  if (!grid || typeof POSTES === 'undefined') return;

  const localISO = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  const today = localISO(new Date());
  let booked = {}; // posteId → Set de dates occupées
  let currentSpecies = 'all';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function nextFree(id) {
    const set = booked[id] || new Set();
    const d = new Date(today + 'T12:00:00');
    for (let i = 0; i < 180; i++) {
      const s = d.toISOString().split('T')[0];
      if (!set.has(s)) return s;
      d.setDate(d.getDate() + 1);
    }
    return null;
  }
  function availInfo(p) {
    if (p.coming_soon) return { cls: 'partial', label: '🚧 Bientôt' };
    if (!p.disponible) return { cls: 'busy', label: '● Fermé' };
    if (p.sur_demande) return { cls: 'partial', label: '📞 Sur demande' };
    const set = booked[p.id] || new Set();
    if (!set.has(today)) return { cls: 'available', label: '✓ Disponible' };
    const n = nextFree(p.id);
    return { cls: 'busy', label: n ? `Dispo le ${new Date(n + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : '● Complet' };
  }

  function render() {
    const list = currentSpecies === 'all' ? POSTES
      : POSTES.filter(p => p.poissons.some(f => f.toLowerCase().includes(currentSpecies.toLowerCase())));
    grid.innerHTML = list.length ? '' : '<p style="grid-column:1/-1;text-align:center;color:var(--gray);">Aucun poste pour cette espèce.</p>';
    list.forEach(p => {
      const a = availInfo(p);
      const img = p.images && p.images[0];
      const card = document.createElement('div');
      card.className = 'spot-card';
      card.style.cursor = 'pointer';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Voir le détail du ${p.nom}`);
      card.innerHTML = `
        <div class="spot-card__header"${img ? '' : ' style="background:linear-gradient(135deg,#2a6059,#3d8a80);"'}>
          ${img ? `<img src="${esc(img)}" alt="${esc(p.nom)}" class="spot-card__header-img" loading="lazy"><div class="spot-card__header-overlay"></div>` : `<div class="spot-card__illustration" style="font-size:2rem;">${p.icon || '🎣'}</div>`}
          <span class="spot-card__number">${p.id}</span>
          <span class="spot-card__avail ${a.cls}">${a.label}</span>
        </div>
        <div class="spot-card__body">
          <div class="spot-card__name">${esc(p.nom)}</div>
          <div style="font-size:0.8rem;color:var(--gray);margin-bottom:8px;">${esc(p.profondeur)} · ${p.capacite} pêcheur${p.capacite > 1 ? 's' : ''} max${p.zone_ha ? ` · ${String(p.zone_ha).replace('.', ',')} ha` : ''}</div>
          <div class="spot-card__fish">${p.poissons.slice(0, 4).map(f => `<span class="fish-tag">${esc(f)}</span>`).join('')}</div>
          <div class="spot-card__meta"><div class="spot-card__price">${p.prix_jour}€ <small>/ jour</small></div></div>
        </div>`;
      card.addEventListener('click', () => openSpotModal(p.id));
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSpotModal(p.id); } });
      grid.appendChild(card);
    });
    const count = document.getElementById('available-count');
    if (count) {
      const carpe = POSTES.filter(p => p.id >= 1 && p.id <= 6);
      count.textContent = `${carpe.filter(p => availInfo(p).cls === 'available').length}/${carpe.length}`;
    }
  }

  document.querySelectorAll('#species-filters .filter-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#species-filters .filter-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      currentSpecies = this.dataset.species;
      render();
    });
  });

  // ── Fiche détaillée ──────────────────────────────────────────
  const overlay = document.getElementById('modal-overlay');
  window.openSpotModal = function (id) {
    const p = POSTES.find(x => x.id === id);
    if (!p || !overlay) return;
    const a = availInfo(p);
    document.getElementById('modal-title').textContent = `${p.icon || ''} ${p.nom}`.trim();
    document.getElementById('modal-badge').innerHTML = `Poste #${p.id}${p.zone_ha ? ' · ' + String(p.zone_ha).replace('.', ',') + ' ha' : ''} · <span style="color:${a.cls === 'available' ? '#7ecfa0' : '#f0a09a'};">${a.label}</span>`;
    const imgs = p.images || [];
    const gallery = imgs.length ? `
      <div class="modal__gallery" id="gallery-${p.id}">
        <div class="modal__gallery-track">
          ${imgs.map((src, i) => `<img src="${esc(src)}" alt="${esc(p.nom)} — photo ${i + 1}" class="modal__gallery-img${i === 0 ? ' active' : ''}" loading="lazy">`).join('')}
        </div>
        ${imgs.length > 1 ? `
          <button class="modal__gallery-btn modal__gallery-btn--prev" aria-label="Photo précédente" onclick="galleryNav(${p.id},-1)">‹</button>
          <button class="modal__gallery-btn modal__gallery-btn--next" aria-label="Photo suivante" onclick="galleryNav(${p.id},1)">›</button>
          <div class="modal__gallery-dots">${imgs.map((_, i) => `<span class="modal__gallery-dot${i === 0 ? ' active' : ''}" onclick="galleryGoto(${p.id},${i})"></span>`).join('')}</div>` : ''}
      </div>` : '';
    const canBook = p.disponible && !p.coming_soon && !p.sur_demande;
    document.getElementById('modal-body').innerHTML = `
      ${gallery}
      <div class="modal__section">
        <p style="color:var(--gray-dark);line-height:1.8;">${esc(p.description)}</p>
        ${p.sur_demande ? `<div style="margin-top:10px;padding:10px 14px;background:rgba(242,165,65,0.12);border-radius:8px;font-size:0.85rem;color:var(--accent-text);border-left:3px solid var(--accent);">📞 Ce poste se réserve uniquement sur demande, principalement en hiver.</div>` : ''}
        ${p.note ? `<div style="margin-top:10px;padding:10px 14px;background:rgba(61,138,128,0.08);border-radius:8px;font-size:0.82rem;color:var(--primary);border-left:3px solid var(--primary-light);">📋 ${esc(p.note)}</div>` : ''}
      </div>
      <div class="modal__section">
        <div class="modal__section-title">Le poste</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:0.82rem;">
          ${[['Poissons', p.poissons.join(', ')], ['Profondeur', p.profondeur], ['Fond', p.fond], ['Capacité', `${p.capacite} pêcheur${p.capacite > 1 ? 's' : ''}`]].filter(x => x[1]).map(([k, v]) => `<span style="background:var(--gray-bg);padding:6px 12px;border-radius:8px;color:var(--gray-dark);"><strong>${k} :</strong> ${esc(v)}</span>`).join('')}
        </div>
      </div>
      ${p.equipements && p.equipements.length ? `
      <div class="modal__section">
        <div class="modal__section-title">Équipements</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">${p.equipements.map(e => `<span style="background:var(--gray-bg);padding:6px 12px;border-radius:8px;font-size:0.8rem;color:var(--gray-dark);">✓ ${esc(e)}</span>`).join('')}</div>
      </div>` : ''}
      <div class="modal__section">
        <div class="modal__section-title">Tarifs par pêcheur</div>
        <div class="modal__pricing">
          <div class="modal__price-card"><div class="modal__price-label">Demi-journée</div><div class="modal__price-amount">${p.prix_demi}€</div></div>
          <div class="modal__price-card"><div class="modal__price-label">Journée</div><div class="modal__price-amount">${p.prix_jour}€</div></div>
          <div class="modal__price-card featured"><div class="modal__price-label">24 heures</div><div class="modal__price-amount">${p.prix_nuit}€</div></div>
        </div>
      </div>
      <div style="display:flex;gap:12px;margin-top:4px;flex-wrap:wrap;">
        ${canBook
          ? `<button onclick="selectPosteAndBook(${p.id});closeModal();" class="btn btn--success btn--lg" style="flex:1;justify-content:center;">📅 Réserver ce poste</button>`
          : p.sur_demande && p.disponible
          ? `<a href="tel:+33672514714" class="btn btn--success btn--lg" style="flex:1;justify-content:center;">📞 Réserver sur demande · 06 72 51 47 14</a>`
          : `<button class="btn btn--lg" style="flex:1;justify-content:center;background:#6c7a89;color:#fff;cursor:not-allowed;" disabled>${p.coming_soon ? '🚧 Ouverture prochaine' : '● Poste fermé pour le moment'}</button>`}
        <a href="maquette.html#poste-${p.id}-berge" class="btn btn--secondary btn--lg" style="flex:1;justify-content:center;">Voir ce poste en 3D</a>
      </div>`;
    overlay.classList.add('open');
  };
  window.closeModal = function () { if (overlay) overlay.classList.remove('open'); };
  window.galleryNav = function (id, dir) {
    const g = document.getElementById('gallery-' + id); if (!g) return;
    const imgs = g.querySelectorAll('.modal__gallery-img'), dots = g.querySelectorAll('.modal__gallery-dot');
    let cur = [...imgs].findIndex(i => i.classList.contains('active'));
    imgs[cur].classList.remove('active'); if (dots[cur]) dots[cur].classList.remove('active');
    cur = (cur + dir + imgs.length) % imgs.length;
    imgs[cur].classList.add('active'); if (dots[cur]) dots[cur].classList.add('active');
  };
  window.galleryGoto = function (id, idx) {
    const g = document.getElementById('gallery-' + id); if (!g) return;
    g.querySelectorAll('.modal__gallery-img').forEach((i, n) => i.classList.toggle('active', n === idx));
    g.querySelectorAll('.modal__gallery-dot').forEach((d, n) => d.classList.toggle('active', n === idx));
  };
  const closeBtn = document.getElementById('modal-close');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (overlay) overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  // Réserver ce poste : ouvre le formulaire sur la pêche, avec ce poste présélectionné
  window.selectPosteAndBook = function (id) {
    const cat = document.querySelector('input[name="category"][value="peche"]');
    if (cat && !cat.checked) { cat.checked = true; cat.dispatchEvent(new Event('change', { bubbles: true })); }
    window.__preselectPoste = id;
    if (id >= 1 && id <= 6) {
      const act = document.querySelector('input[name="activity"][value="carpe-batterie"]');
      if (act) { act.checked = true; act.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    const sec = document.getElementById('reservation');
    if (sec) sec.scrollIntoView({ behavior: 'smooth' });
  };

  render();
  if (typeof LacDB !== 'undefined') {
    LacDB.watchBookedByPoste(b => { booked = b; render(); });
  }
});
