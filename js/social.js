// SVG logos & social links
// Les nombres d'abonnés à jour sont dans js/abonnes.json (outils/abonnes.py) ; countTarget ne sert que si ce fichier ne se charge pas.
const SOCIAL = {
  fb: {
    url: 'https://www.facebook.com/profile.php?id=61556716980611',
    label: 'Facebook',
    cls: 'fb',
    svg: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.532-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>`,
    countTarget: 8226,
    countLabel: 'abonnés',
    cta: '👍 Suivre la page',
  },
  ig: {
    url: 'https://www.instagram.com/peche.au.lac.de.podensac?igsh=MWdmdWt6ZTU3eGpuMQ==',
    label: 'Instagram',
    cls: 'ig',
    svg: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>`,
    countTarget: 1207,
    countLabel: 'abonnés',
    cta: '❤️ S\'abonner',
  },
  tt: {
    url: 'https://www.tiktok.com/@lacdepodensac?_r=1&_t=ZN-97W0n2ey1A7',
    label: 'TikTok',
    cls: 'tt',
    svg: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.79 1.52V6.75a4.85 4.85 0 01-1.02-.06z"/></svg>`,
    countTarget: 1940,
    countLabel: 'abonnés',
    cta: '🎵 Suivre',
  },
};

// Animated counter (la cible est relue à chaque image : elle peut arriver pendant l'animation)
function animateCount(el) {
  const duration = 1800;
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = Math.round(eased * parseInt(el.dataset.target));
    el.textContent = val.toLocaleString('fr-FR');
    if (progress < 1) requestAnimationFrame(step);
    else el.dataset.fini = '1';
  };
  requestAnimationFrame(step);
}

// Render social cards into a container element
function renderSocialCards(container) {
  if (!container) return;
  container.innerHTML = Object.entries(SOCIAL).map(([cle, s]) => `
    <a href="${s.url}" target="_blank" rel="noopener" class="social-card ${s.cls}" aria-label="${s.label}">
      <div class="social-card__logo">${s.svg}</div>
      <div class="social-card__count" data-reseau="${cle}" data-target="${s.countTarget}">0</div>
      <div class="social-card__label">${s.countLabel} ${s.label}</div>
      <div class="social-card__cta">${s.cta}</div>
    </a>
  `).join('');

  // Animate on scroll into view
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('[data-target]').forEach(el => {
          animateCount(el);
        });
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });
  observer.observe(container);
  chargerAbonnes(container);
}

// Remplace les nombres de secours par ceux du jour
function chargerAbonnes(container) {
  fetch('/js/abonnes.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : {}))
    .then(nombres => {
      container.querySelectorAll('[data-reseau]').forEach(el => {
        const n = nombres[el.dataset.reseau];
        if (!Number.isInteger(n) || n <= 0) return;
        el.dataset.target = n;
        if (el.dataset.fini) el.textContent = n.toLocaleString('fr-FR');
      });
    })
    .catch(() => {});
}

// Render footer social icons
function renderFooterSocial() {
  document.querySelectorAll('.footer__social').forEach(el => {
    el.innerHTML = `
      <a href="${SOCIAL.fb.url}" target="_blank" rel="noopener" class="footer__social-link fb" aria-label="Facebook">${SOCIAL.fb.svg}</a>
      <a href="${SOCIAL.ig.url}" target="_blank" rel="noopener" class="footer__social-link ig" aria-label="Instagram">${SOCIAL.ig.svg}</a>
      <a href="${SOCIAL.tt.url}" target="_blank" rel="noopener" class="footer__social-link tt" aria-label="TikTok">${SOCIAL.tt.svg}</a>
    `;
  });
}

document.addEventListener('DOMContentLoaded', () => {
  renderFooterSocial();
  renderSocialCards(document.getElementById('social-cards'));
});
