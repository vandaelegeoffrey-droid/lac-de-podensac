// ================================================================
// Cartes cadeaux : ce qui est en vente, offres en cours et image de la carte.
// Partagé par la page publique (carte-cadeau.html), l'accueil et l'admin.
//
// Les prix viennent de js/tarifs.js (modifiables dans l'admin, « 💶 Tarifs »).
//   prix   = ce que paie l'acheteur
//   valeur = ce que la carte permet de régler (plus élevé que le prix en cas d'offre)
// ================================================================
(function (root) {
  'use strict';

  // Offres de fin d'année 2026 (publications des 11 et 12/12/2026), jusqu'au 31 décembre inclus, heure de Paris.
  // La remise ne se cumule pas avec la carte 5 journées en barque.
  const OFFRE = { fin: Date.parse('2027-01-01T00:00:00+01:00'), remise: 0.15 };

  const enBarque = T => T.peche.jour + T.barquePoste.j1;
  // quand : 'offre' = seulement pendant l'offre, 'hors' = seulement en dehors
  // (pendant l'offre, la remise rend les sessions à l'unité moins chères que les cartes 5 et 10).
  const CARTES = [
    { id: 'barque5', quand: 'offre', nom: 'Carte 5 journées de pêche en barque', prestation: 'jour de pêche en barque', sessions: 5, valeur: T => 5 * enBarque(T), prix: () => 149 },
    { id: 'jour', nom: 'Journée de pêche', prestation: 'jour de pêche', sessions: 1, valeur: T => T.peche.jour },
    { id: 'nuit', nom: 'Session de pêche de 24 h', prestation: 'session de pêche de 24 h', sessions: 1, valeur: T => T.peche.n1 },
    { id: 'barque', nom: 'Journée de pêche en barque', prestation: 'jour de pêche en barque', sessions: 1, valeur: enBarque },
    { id: 'balade', nom: 'Journée en barque, sans pêche', prestation: 'journée en barque', sessions: 1, valeur: T => T.barque.jour },
    { id: 'canoe', nom: 'Journée en canoë', prestation: 'journée en canoë', sessions: 1, valeur: T => T.canoe.jour },
    { id: 'jours5', quand: 'hors', nom: 'Carte 5 journées', prestation: 'jour de pêche', sessions: 5, valeur: T => 5 * T.peche.jour, prix: T => T.cartesJours.c5 },
    { id: 'jours10', quand: 'hors', nom: 'Carte 10 journées', prestation: 'jour de pêche', sessions: 10, valeur: T => 10 * T.peche.jour, prix: T => T.cartesJours.c10 },
    { id: 'nuits5', quand: 'hors', nom: 'Carte 5 nuitées', prestation: 'session de pêche de 24 h', sessions: 5, valeur: T => 5 * T.peche.n1, prix: T => T.cartesNuits.c5 },
    { id: 'nuits10', quand: 'hors', nom: 'Carte 10 nuitées', prestation: 'session de pêche de 24 h', sessions: 10, valeur: T => 10 * T.peche.n1, prix: T => T.cartesNuits.c10 },
  ];
  const MAX = 10;
  const arrondi = x => Math.round(x * 100) / 100;

  const offreEnCours = t => (t == null ? Date.now() : t) < OFFRE.fin;
  const enVente = (c, t) => !c.quand || (c.quand === 'offre') === offreEnCours(t);

  // Prix d'une commande ; null si la carte n'existe pas ou n'est pas en vente à cette date
  function calculer(id, quantite, t) {
    const c = CARTES.find(x => x.id === id);
    if (!c || !enVente(c, t)) return null;
    const T = root.LacTarifs.get(), n = Math.min(MAX, Math.max(1, parseInt(quantite, 10) || 1));
    const valeur = arrondi(c.valeur(T) * n);
    const remise = !c.prix && offreEnCours(t);
    const prix = c.prix ? arrondi(c.prix(T) * n) : arrondi(valeur * (remise ? 1 - OFFRE.remise : 1));
    return { id, nom: c.nom, prestation: c.prestation, quantite: n, sessions: c.sessions * n, prix: Math.min(prix, valeur), valeur, remise };
  }

  // Valable jusqu'au 31 décembre de l'année suivante
  const validite = t => (new Date(t == null ? Date.now() : t).getFullYear() + 1) + '-12-31';

  // ── Image de la carte (fond exporté de Canva + textes, toujours en français) ──
  let fond = null;
  function chargerFond() {
    if (!fond) fond = new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => { fond = null; rej(new Error('fond de carte introuvable')); };
      img.src = '/images/carte-cadeau-fond.jpg';
    });
    return fond;
  }
  function ajuster(ctx, texte, largeur, taille, style) {
    let s = taille;
    do { ctx.font = `${style || ''} ${s}px Georgia, "Times New Roman", serif`; s -= 1; }
    while (ctx.measureText(texte).width > largeur && s > 14);
  }
  function dateFr(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}.${m}.${y}`;
  }
  // g : { nbSessions, prestation, deLaPartDe, pour, validite, code }
  async function dessiner(g) {
    const bg = await chargerFond();
    const cv = document.createElement('canvas');
    cv.width = bg.naturalWidth; cv.height = bg.naturalHeight;   // 1588 × 1134 (Canva ×2)
    const k = cv.width / 1588;
    const ctx = cv.getContext('2d');
    ctx.drawImage(bg, 0, 0);
    ctx.fillStyle = '#000';
    ctx.textBaseline = 'middle';
    const n = g.nbSessions || 1;
    const ligne1 = `Un bon pour : ${n > 1 ? n + ' × ' : '1 '}${g.prestation || 'session'}`;
    const ligne2 = `De la part de : ${g.deLaPartDe || ''}`;
    const ligne3 = `Valable jusqu’au : ${dateFr(g.validite)}`;
    // Champs blancs du modèle (coordonnées du fond, à l'échelle)
    [[ligne1, 198, 613], [ligne2, 206, 684], [ligne3, 206, 759]].forEach(([t, x, y]) => {
      ajuster(ctx, t, 690 * k, 31 * k);
      ctx.textAlign = 'left';
      ctx.fillText(t, (x + 16) * k, (y + 3) * k);
    });
    if (g.pour) {
      ctx.fillStyle = '#fff';
      ajuster(ctx, `Pour : ${g.pour}`, 700 * k, 34 * k, 'italic');
      ctx.fillText(`Pour : ${g.pour}`, 214 * k, 845 * k);
      ctx.fillStyle = '#000';
    }
    // Numéro du bon sous la phrase d'accueil
    ctx.textAlign = 'center';
    ctx.font = `italic ${30 * k}px Georgia, "Times New Roman", serif`;
    ctx.fillText(`bon numéro : ${g.code}`, 1171 * k, 300 * k);
    return cv;
  }

  root.CartesCadeaux = { CARTES, MAX, OFFRE, offreEnCours, enVente, calculer, validite, dessiner };

  // Textes liés à l'offre : data-offre="oui" pendant l'offre, data-offre="non" en dehors
  if (typeof document !== 'undefined') document.querySelectorAll('[data-offre]').forEach(e => { e.hidden = (e.dataset.offre === 'oui') !== offreEnCours(); });
})(window);
