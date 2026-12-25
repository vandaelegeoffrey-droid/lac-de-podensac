// ================================================================
// Poissons de la visite sous l'eau : formes, robes et lieux de vie.
// Espèces : celles des fiches des postes (js/postes.js). Répartition :
// conseils des pages peche-*.html (perches et black-bass sur les
// hauts-fonds, sandres sur les cassures, silures dans les fosses…).
// Ce n'est PAS un relevé de poissons : les emplacements sont imaginés.
// ================================================================
import { BufferGeometry, BufferAttribute } from './three-r188.min.js?v=20261224e';

// Profils : [x, dos, ventre, demi-largeur], tête en x = 0,5, longueur totale 1
const CARPE = [[.5, .008, -.012, .012], [.47, .032, -.034, .03], [.42, .062, -.054, .046], [.35, .092, -.076, .06], [.26, .124, -.098, .072], [.14, .146, -.112, .078], [0, .138, -.106, .07], [-.12, .108, -.084, .054], [-.22, .072, -.058, .036], [-.30, .048, -.042, .022], [-.35, .044, -.04, .014]];
const MIROIR = CARPE.map(([x, h, b, l]) => { const k = 1 + .16 * Math.exp(-(((x - .1) / .2) ** 2)); return [x, h * k, b * k, l * (k + .04)]; });
const AMOUR = CARPE.map(([x, h, b, l]) => [x, h * .74, b * .78, l * .92]);

// ── Nageoires ───────────────────────────────────────────────────
// Chaque nageoire est une nappe tendue entre une base (sur le corps) et un bord libre, parcourue de
// rayons. Rôles : 0 queue, 1 dorsale à épines, 2 dorsale molle, 3 anale, 4 pectorale, 5 ventrale.
//   queue    : bord [recul, hauteur] de la pointe haute à la pointe basse, depuis la fin du corps
//   dorsales, anale : [avant, arrière] sur le corps, puis bord [x, hauteur au-dessus du corps]
//   paires   : [x, hauteur relative (-1 ventre, 1 dos), longueur, inclinaison vers le bas, ouverture, écart]
const queue = (bord, n = 18, bombe = .012) => ({ nom: 'queue', role: 0, bord, n, bombe });
const impaire = (nom, role, a, b, bord, n) => ({ nom, role, a, b, bord, n });
const paire = (nom, x, y, l, inc, ouv, z, n = 11) => ({ nom, role: nom === 'pect' ? 4 : 5, x, y, l, inc, ouv, z, n });
const FOURCHE = k => [[.158, .122], [.146, .098], [.122, .055], [.094, .004], [.118, -.05], [.14, -.092], [.15, -.115]].map(([x, y]) => [x, y * k]);
const DORSALE_CARPE = k => impaire('dorsale', 2, .13, -.17, [[.092, .088], [.05, .08], [0, .058], [-.05, .046], [-.1, .042], [-.15, .038], [-.198, .024]].map(([x, y]) => [x, y * k]), 22);
const ANALE_CARPE = impaire('anale', 3, -.17, -.235, [[-.21, .078], [-.238, .076], [-.262, .056], [-.268, .022]], 8);

const FORMES = {
  carpe: { coupe: CARPE, oeil: [.395, .028, .018], nageoires: [queue(FOURCHE(1)), DORSALE_CARPE(1), ANALE_CARPE, paire('pect', .25, -.7, .135, .75, .75, .06), paire('ventrale', .03, -.96, .105, .8, .8, .035, 9)], barbes: [[.475, -.02, .02, .03, .045], [.46, -.024, .028, .02, .03]] },
  miroir: { coupe: MIROIR, oeil: [.395, .03, .018], nageoires: [queue(FOURCHE(1.04)), DORSALE_CARPE(1.06), ANALE_CARPE, paire('pect', .25, -.7, .14, .75, .75, .06), paire('ventrale', .03, -.96, .11, .8, .8, .035, 9)], barbes: [[.475, -.02, .02, .03, .045], [.46, -.024, .028, .02, .03]] },
  amour: { coupe: AMOUR, oeil: [.41, .012, .016], nageoires: [queue(FOURCHE(1)), impaire('dorsale', 2, .045, -.055, [[.012, .088], [-.02, .078], [-.055, .052], [-.082, .018]], 9), ANALE_CARPE, paire('pect', .25, -.7, .13, .7, .7, .055), paire('ventrale', .02, -.96, .1, .8, .8, .035, 9)] },
  perche: { coupe: [[.5, .003, -.012, .01], [.488, .016, -.03, .022], [.45, .036, -.05, .034], [.37, .076, -.072, .046], [.26, .126, -.094, .056], [.12, .136, -.104, .057], [-.02, .114, -.094, .048], [-.16, .076, -.068, .032], [-.28, .043, -.04, .019], [-.36, .034, -.032, .011]], oeil: [.405, .03, .023],
    nageoires: [queue([[.138, .1], [.132, .078], [.116, .04], [.1, 0], [.114, -.038], [.13, -.076], [.136, -.098]]), impaire('dorsale', 1, .23, -.01, [[.212, .062], [.175, .1], [.125, .112], [.075, .1], [.03, .07], [-.015, .03]], 13),
      impaire('dorsale2', 2, -.035, -.2, [[-.065, .078], [-.11, .074], [-.16, .056], [-.205, .036], [-.228, .012]], 12), impaire('anale', 3, -.11, -.2, [[-.142, .08], [-.18, .08], [-.215, .056], [-.23, .018]], 9), paire('pect', .22, -.35, .125, .45, .8, .05), paire('ventrale', .17, -.96, .115, .85, .6, .03, 7)] },
  bass: { coupe: [[.5, .008, -.022, .014], [.487, .022, -.05, .03], [.45, .042, -.068, .042], [.36, .08, -.088, .056], [.24, .115, -.1, .062], [.1, .12, -.104, .06], [-.05, .102, -.092, .05], [-.18, .072, -.066, .034], [-.29, .048, -.045, .02], [-.36, .044, -.042, .012]], oeil: [.41, .032, .02],
    nageoires: [queue([[.128, .105], [.138, .08], [.13, .04], [.116, 0], [.13, -.04], [.138, -.08], [.128, -.105]]), impaire('dorsale', 1, .15, 0, [[.135, .036], [.1, .056], [.06, .054], [.02, .038], [-.008, .018]], 9),
      impaire('dorsale2', 2, -.015, -.165, [[-.045, .078], [-.085, .092], [-.13, .084], [-.17, .058], [-.19, .018]], 12), impaire('anale', 3, -.1, -.195, [[-.135, .078], [-.17, .084], [-.205, .062], [-.218, .02]], 10), paire('pect', .22, -.3, .125, .4, .8, .055), paire('ventrale', .165, -.96, .1, .85, .7, .03, 7)] },
  // Brochet : museau plat en bec de canard, corps long et haut, dorsale et anale rondes tout à l'arrière
  brochet: { coupe: [[.5, .004, -.018, .016], [.49, .016, -.032, .029], [.46, .024, -.04, .034], [.41, .033, -.046, .036], [.36, .046, -.053, .04], [.3, .058, -.064, .046], [.23, .07, -.073, .052], [.1, .08, -.083, .056], [-.04, .08, -.082, .055], [-.15, .07, -.07, .046], [-.24, .05, -.05, .032], [-.31, .034, -.035, .019], [-.37, .028, -.028, .011]], oeil: [.345, .03, .0145],
    nageoires: [queue([[.112, .098], [.142, .096], [.148, .07], [.128, .034], [.108, 0], [.126, -.034], [.145, -.07], [.138, -.098], [.108, -.1]], 18, .008), impaire('dorsale', 2, -.105, -.25, [[-.135, .058], [-.175, .088], [-.225, .1], [-.268, .084], [-.29, .05], [-.285, .016]], 15),
      impaire('anale', 3, -.135, -.25, [[-.165, .06], [-.205, .088], [-.25, .088], [-.282, .058], [-.283, .018]], 13), paire('pect', .235, -.86, .1, .8, .7, .04, 10), paire('ventrale', -.03, -.97, .1, .75, .75, .035, 9)] },
  sandre: { coupe: [[.5, .003, -.012, .01], [.488, .015, -.026, .022], [.45, .029, -.04, .032], [.37, .052, -.054, .042], [.25, .082, -.07, .052], [.1, .088, -.076, .052], [-.05, .078, -.07, .044], [-.18, .058, -.054, .032], [-.29, .038, -.036, .019], [-.37, .032, -.03, .011]], oeil: [.41, .025, .021],
    nageoires: [queue([[.134, .1], [.13, .078], [.108, .038], [.086, 0], [.106, -.036], [.128, -.076], [.132, -.098]]), impaire('dorsale', 1, .205, -.01, [[.19, .05], [.155, .082], [.11, .092], [.06, .078], [.015, .05], [-.02, .02]], 13),
      impaire('dorsale2', 2, -.04, -.22, [[-.065, .072], [-.11, .072], [-.165, .054], [-.215, .034], [-.245, .012]], 15), impaire('anale', 3, -.09, -.18, [[-.122, .07], [-.155, .07], [-.195, .046], [-.21, .014]], 9), paire('pect', .22, -.45, .11, .5, .7, .045), paire('ventrale', .165, -.96, .11, .8, .7, .03, 7)] },
  // Silure : tête large et plate, ventre rond, arrière comprimé bordé par l'anale jusqu'à la queue. Coupe reprise dans outils/silure.py
  silure: { coupe: [[.5, -.006, -.0065, .046], [.494, .017, -.03, .068], [.475, .031, -.045, .085], [.43, .044, -.057, .096], [.37, .055, -.066, .096], [.3, .064, -.078, .088], [.2, .069, -.09, .073], [.08, .064, -.087, .056], [-.05, .054, -.067, .04], [-.18, .045, -.05, .028], [-.3, .035, -.037, .018], [-.41, .024, -.026, .009]], oeil: [.438, .028, .008],
    nageoires: [queue([[.03, .042], [.062, .045], [.084, .032], [.092, .008], [.092, -.016], [.082, -.04], [.058, -.054], [.02, -.052]], 16, .006), impaire('dorsale', 2, .175, .14, [[.16, .04], [.138, .05], [.12, .036], [.115, .012]], 5),
      impaire('anale', 3, .01, -.405, [[-.02, .032], [-.09, .05], [-.18, .054], [-.28, .05], [-.37, .044], [-.43, .03]], 40), paire('pect', .265, -.62, .105, .3, 1, .06, 11), paire('ventrale', .035, -.96, .062, .7, .9, .03, 8)],
    barbes: [[.462, .012, .078, .24, .06, .1], [.445, -.05, .03, .03, .05], [.425, -.056, .052, .045, .045]] },
  esturgeon: { coupe: [[.5, .003, -.004, .007], [.45, .014, -.014, .02], [.39, .028, -.024, .034], [.31, .05, -.036, .046], [.18, .066, -.046, .052], [.02, .064, -.046, .048], [-.13, .05, -.038, .036], [-.27, .032, -.024, .02], [-.38, .022, -.012, .009]], oeil: [.385, .012, .008], ecussons: 11,
    nageoires: [queue([[.165, .128], [.125, .072], [.08, .024], [.056, -.018], [.062, -.052], [.066, -.084], [.05, -.092]], 18, -.012), impaire('dorsale', 2, -.2, -.292, [[-.245, .068], [-.268, .062], [-.292, .038], [-.318, .01]], 12),
      impaire('anale', 3, -.24, -.3, [[-.278, .056], [-.3, .052], [-.32, .03], [-.328, .01]], 8), paire('pect', .28, -.7, .135, .3, .7, .05), paire('ventrale', -.1, -.9, .075, .55, .7, .03, 8)], barbes: [[.44, -.016, .008, .0, .035], [.44, -.016, .014, .0, .035]] },
};
const melange = (a, b, t) => a + (b - a) * t;
/** Point d'une courbe lisse passant par P, pour t de 0 à 1. */
function courbe(P, t) {
  const n = P.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, [a, b, c, d] = [-1, 0, 1, 2].map(k => P[Math.min(n, Math.max(0, i + k))]);
  return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
}
// Contour de la queue type, du dos au ventre : sert à découper la queue sur les photos (clone.js, decoupe.js)
for (const F of Object.values(FORMES)) {
  const [xq, h, b] = F.coupe[F.coupe.length - 1], q = F.nageoires[0], bord = q.bord.map(([x, y]) => [xq - x, y, 0]);
  const arete = (r, p, sens) => [melange(r[0], p[0], .5), melange(r[1], p[1], .5) + q.bombe * sens, 0];
  F.voiles = [[[[xq, h, 0], arete([xq, h], bord[0], 1), ...bord, arete([xq, b], bord[bord.length - 1], -1), [xq, b, 0]], true]];
}

/** motif : robe dessinée par le shader ; taille en mètres (poissons un peu grossis pour être visibles). */
export const ESPECES = {
  lineaire: { nom: 'Carpe linéaire', forme: 'miroir', motif: 1, taille: [1, 1.7], teintes: [[.62, .44, .22], [.52, .38, .2], [.68, .5, .27]], vit: 1.3 },
  miroir: { nom: 'Carpe miroir', forme: 'miroir', motif: 2, taille: [1, 1.7], teintes: [[.55, .42, .24], [.48, .37, .22], [.62, .46, .24]], vit: 1.3 },
  commune: { nom: 'Carpe commune', forme: 'carpe', motif: 0, taille: [.9, 1.7], teintes: [[.52, .42, .2], [.44, .37, .22], [.58, .47, .22]], vit: 1.5 },
  koi: { nom: 'Carpe koï', forme: 'carpe', motif: 3, taille: [.8, 1.2], teintes: [[.95, .42, .12], [.92, .3, .12]], vit: 1.4 },
  amour: { nom: 'Amour blanc', forme: 'amour', motif: 10, taille: [1.2, 1.9], teintes: [[.56, .5, .3]], vit: 1.4 },
  perche: { nom: 'Perche', forme: 'perche', motif: 4, taille: [.6, .95], teintes: [[.5, .55, .24], [.45, .52, .26]], vit: 1.8 },
  bass: { nom: 'Black-bass', forme: 'bass', motif: 5, taille: [.8, 1.2], teintes: [[.4, .5, .24], [.44, .5, .28]], vit: 1.3 },
  brochet: { nom: 'Brochet', forme: 'brochet', motif: 6, taille: [1.6, 2.3], teintes: [[.4, .48, .22], [.36, .44, .22]], vit: .35 },
  sandre: { nom: 'Sandre', forme: 'sandre', motif: 7, taille: [1.1, 1.6], teintes: [[.5, .5, .36], [.46, .48, .36]], vit: 1.1 },
  silure: { nom: 'Silure', forme: 'silure', motif: 8, taille: [2.4, 3.4], teintes: [[.3, .3, .24], [.27, .28, .25]], vit: .6 },
  baeri: { nom: 'Esturgeon baeri', forme: 'esturgeon', motif: 9, taille: [1.4, 2.1], teintes: [[.44, .4, .32], [.4, .37, .3]], vit: 1.5 },
  noir: { nom: 'Esturgeon noir', forme: 'esturgeon', motif: 9, taille: [1.4, 2.1], teintes: [[.15, .16, .17]], vit: 1.5 },
};

// Robe et silhouette des habitants : celles de vrais poissons du lac (outils/prises.py). Les autres espèces sont dessinées.
export const MODELES = { lineaire: 16, miroir: 7, commune: 3, perche: 22, bass: 23, brochet: 'brochet', silure: 'silure', sandre: 10, baeri: 6, noir: 20 };

// Groupes de poissons par type de lieu : [espèce, nombre, hauteur au-dessus du fond (m), rayon (m)]
export const PEUPLEMENT = {
  hautfond: [
    [['perche', 9, 1.6, 6], ['lineaire', 2, .7, 9]],
    [['commune', 4, .7, 10], ['koi', 1, 1.2, 8], ['bass', 2, 1.8, 8]],
    [['bass', 4, 1.5, 7], ['miroir', 3, .7, 9]],
    [['lineaire', 3, .7, 8], ['perche', 7, 1.8, 6], ['brochet', 1, .9, 5]],
    [['miroir', 2, .7, 8], ['commune', 3, .8, 9], ['perche', 6, 1.6, 6]],
  ],
  fosse: [
    [['silure', 2, .3, 9], ['baeri', 2, .5, 15]],
    [['noir', 2, .5, 15], ['sandre', 4, .9, 9]],
    [['silure', 1, .3, 8], ['commune', 4, .8, 12], ['noir', 1, .5, 14]],
    [['baeri', 3, .5, 16], ['silure', 1, .3, 8]],
  ],
  cassure: [
    [['sandre', 5, .7, 8]],
    [['brochet', 1, 1.2, 5], ['sandre', 3, .7, 8]],
    [['baeri', 1, .5, 13], ['commune', 3, .8, 10]],
    [['silure', 1, .4, 8], ['sandre', 3, .8, 8]],
  ],
  bordure: [
    [['bass', 3, 1.1, 7]],
    [['brochet', 1, .9, 4], ['perche', 6, 1.2, 5]],
    [['koi', 2, .9, 8], ['miroir', 2, .7, 8]],
  ],
};
export const NOMS_LIEUX = { hautfond: 'Haut-fond', fosse: 'Fosse', cassure: 'Cassure', bordure: 'Bordure' };

/** Repère les endroits marquants du relief. `sol(x, z)` : altitude en m, négative sous l'eau. */
export function trouverLieux(sol, LX, LZ) {
  const PAS = 5, cand = { hautfond: [], fosse: [], cassure: [], bordure: [] };
  for (let x = -LX / 2 + 10; x < LX / 2 - 10; x += PAS) for (let z = -LZ / 2 + 10; z < LZ / 2 - 10; z += PAS) {
    const d = -sol(x, z);
    if (d < 1.9) continue;
    let s = 0, n = 0, terre = 0, max = 0, min = 99;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, r = -sol(x + Math.cos(a) * 17, z + Math.sin(a) * 17), p = -sol(x + Math.cos(a) * 5, z + Math.sin(a) * 5);
      if (r < 1) terre++; else { s += r; n++; }
      max = Math.max(max, p); min = Math.min(min, p);
    }
    if (n < 5) continue;
    const relief = s / n - d, pente = (max - min) / 10;
    if (relief > .5 && d < 6 && min > 1) cand.hautfond.push({ x, z, d, note: relief });
    if (d > 6 && relief < -.02 && !terre) cand.fosse.push({ x, z, d, note: d - relief });
    if (pente > .13 && d > 3.6 && d < 7 && !terre) cand.cassure.push({ x, z, d, note: pente });
    if (terre >= 2 && terre <= 4 && d < 4.2 && min > 1) cand.bordure.push({ x, z, d, note: 5 - d });
  }
  const lieux = [], ecart = { hautfond: 46, fosse: 85, cassure: 70, bordure: 75 };
  for (const type of ['hautfond', 'cassure', 'fosse', 'bordure']) {
    cand[type].sort((a, b) => b.note - a.note).forEach(c => {
      if (lieux.every(l => Math.hypot(l.x - c.x, l.z - c.z) > (l.type === type ? ecart[type] : 26))) lieux.push({ ...c, type });
    });
  }
  return lieux;
}

// ── Construction des poissons ───────────────────────────────────
// nageoire : 0 = corps, 2 = œil, 3 = barbillon, 20 + rôle = nageoire photographiée, 40 + rôle + 100 × motif = nageoire dessinée
// aile : place sur la nageoire (long des rayons = y), nombre de rayons, côté (-1, 0, 1)
function chantier() {
  const p = [], uv = [], f = [], rel = [], aile = [], ix = [];
  const pt = (v, t = [0, 0], code = 0, r = 0, a = [0, 0, 0, 0]) => { p.push(...v); uv.push(...t); f.push(code); rel.push(r); aile.push(...a); return p.length / 3 - 1; };
  const nappe = (n, m, faire) => {         // grille (n + 1) x (m + 1)
    const o = p.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { faire(i / n, j / m); if (i && j) { const k = o + i * (m + 1) + j; ix.push(k, k - 1, k - m - 2, k, k - m - 2, k - m - 1); } }
  };
  const finir = () => {
    const g = new BufferGeometry();
    for (const [nom, tab, n] of [['position', p, 3], ['uv', uv, 2], ['nageoire', f, 1], ['rel', rel, 1], ['aile', aile, 4]]) g.setAttribute(nom, new BufferAttribute(new Float32Array(tab), n));
    g.setIndex(ix); g.computeVertexNormals();
    return g;
  };
  return { p, ix, pt, nappe, finir };
}
/** Valeur k du tableau `tab`, trié par x croissant, à l'abscisse x. */
function lire(tab, x, k) {
  let i = 1; while (i < tab.length - 1 && tab[i][0] < x) i++;
  const a = tab[i - 1], b = tab[i], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
  return a[k] + (b[k] - a[k]) * t;
}
/** Corps, nageoires dessinées et barbillons. coupe : [x, dos, ventre, …] croissant ; large(x) : demi-largeur ; peau(x, y) : uv. */
function nageoires(C, F, motif, coupe, large, peau, sauf = new Set()) {
  const xq = coupe[0][0], type = [...F.coupe].reverse(), dos = x => lire(coupe, x, 1), ventre = x => lire(coupe, x, 2);
  const flanc = (x, y) => { const h = dos(x), b = ventre(x), r = (2 * y - h - b) / (h - b || 1); return large(x) * Math.sqrt(Math.max(.05, 1 - r * r)); };
  F.nageoires.forEach(N => {
    if (sauf.has(N.nom)) return;
    const code = 40 + N.role + 100 * motif, nr = N.n;
    if (N.role === 0) {
      const h = coupe[0][1], b = coupe[0][2], cy = (h + b) / 2, bord = N.bord.map(([x, y]) => [xq - x, cy + y]);
      C.nappe(20, 6, (s, t) => {
        const o = [xq + .012 + .012 * Math.sin(s * Math.PI), melange(h, b, s) * .96 + cy * .04], q = courbe(bord, s), e = (1 - 2 * s), k = Math.sin(t * Math.PI) * N.bombe * Math.sign(e) * Math.min(1, Math.abs(e) * 1.6) ** 2;
        C.pt([melange(o[0], q[0], t), melange(o[1], q[1], t) + k, 0], peau(xq + .03, melange(h, b, .15 + .7 * s)), code, 0, [s, t, nr, 0]);
      });
    } else if (N.role < 4) {
      const haut = N.role < 3, S = haut ? 1 : -1, corps = haut ? dos : ventre, a = Math.max(N.a, xq + .01), b = Math.max(N.b, xq + .01);
      C.nappe(Math.min(24, 8 + nr), 4, (s, t) => {
        const x = melange(a, b, s), q = courbe(N.bord, s), y = corps(x), base = y - S * .006, bout = corps(Math.max(q[0], xq)) + S * q[1];
        C.pt([melange(x, q[0], t) + .006 * Math.sin(t * Math.PI), melange(base, bout, t), 0], peau(x, y * .9 + (dos(x) + ventre(x)) * .05), code, 0, [s, t, nr, 0]);
      });
    } else {
      const x = N.x, m = (dos(x) + ventre(x)) / 2, y = m + N.y * (N.y < 0 ? m - ventre(x) : dos(x) - m), z = flanc(x, y) * .93, w = N.l * .2;
      for (const c of [-1, 1]) C.nappe(9, 4, (s, t) => {
        const an = N.inc + N.ouv * (.5 - s), r = N.l * (.93 + .1 * Math.sin((.15 + s * .8) * Math.PI) - .34 * s * s), bx = x - w * s, by = y + w * .45 * s;
        const e = t * (1 - .25 * t);       // légèrement creusée, comme une main
        C.pt([bx - Math.cos(an) * r * t, by - Math.sin(an) * r * t, (z + N.z * 1.15 * e + .014 * Math.sin(s * Math.PI) * t) * c], peau(x, y), code, 0, [s, t, nr, c]);
      });
    }
  });
  for (let i = 0; i < (F.ecussons || 0); i++) {        // plaques osseuses de l'esturgeon : petites pyramides sur le dos
    const x = .29 - i * .043, h = dos(x), l = .017, e = .011 + .005 * Math.sin((i + 1.5) / 12 * Math.PI), u = peau(x, h * .9), som = [[x - .006, h + e, 0], [x + l, h - .004, 0], [x, h - .006, .011], [x - l, h - .004, 0], [x, h - .006, -.011]];
    const o = C.p.length / 3; som.forEach(v => C.pt(v, u, 0, .8));
    for (let k = 1; k < 5; k++) C.ix.push(o, o + k, o + k % 4 + 1);
  }
  (F.barbes || []).forEach(([x, y, z, dx, dy, large = 0]) => {      // `large` : long barbillon qui s'écarte avant de filer vers l'arrière
    const d = ventre(x) - lire(type, x, 2), ep = large ? .0046 : Math.max(.0016, Math.hypot(dx, dy) * .035);
    for (const c of [-1, 1]) C.nappe(large ? 6 : 3, large ? 16 : 7, (s, t) => {  // tube effilé, arqué
      if (large) {
        const a = s * Math.PI * 2, r = ep * (1 - .82 * t), e = Math.min(1, t * 1.5), z0 = z + large * Math.sin(e * Math.PI / 2);
        return C.pt([x + .016 * Math.sin(Math.min(1, t * 2.5) * Math.PI) - dx * t * t + Math.cos(a) * r * .7, y + d + .018 * Math.sin(t * Math.PI) - dy * t * t + Math.sin(a) * r, (z0 + Math.cos(a) * r * .7) * c], peau(x, melange(ventre(x), dos(x), .8)), 3, 0, [s, t, 0, c]);
      }
      const a = s * Math.PI * 2, r = ep * (1 - .85 * t), px = x - dx * t, py = y + d - dy * t * (dx < 0 ? t : 1);
      C.pt([px + Math.cos(a) * r, py + (dx < 0 ? .02 * Math.sin(t * Math.PI) : 0) + Math.sin(a) * r, (z * (1 + .8 * Math.sin(t * 1.5)) + Math.sin(a) * r) * c], peau(x, melange(ventre(x), dos(x), .3)), 3, 0, [s, t, 0, c]);
    });
  });
}

/** Poisson entièrement dessiné (espèce sans photo). */
export function fabriquerPoisson(nomForme, motif = 0) {
  const F = FORMES[nomForme], C = chantier(), N = 26, coupe = [...F.coupe].reverse(), L = (coupe.length - 1) * 3, large = x => lire(coupe, x, 3);
  C.nappe(L, N, (i, k) => {
    const [x, h, b, l] = courbe(coupe, i), a = k * Math.PI * 2, s = Math.sin(a);
    C.pt([x, s > 0 ? s * h : -s * b, Math.cos(a) * l], [0, 0], 0, s);
  });
  nageoires(C, F, motif, coupe, large, () => [0, 0]);
  const [ox, oy, or] = F.oeil, oz = large(ox) * Math.sqrt(Math.max(.1, 1 - (oy / lire(coupe, ox, 1)) ** 2));
  for (const c of [-1, 1]) C.nappe(12, 5, (s, t) => {   // œil bombé
    const a = s * Math.PI * 2, e = t * Math.PI / 2, r = Math.sin(e) * or;
    C.pt([ox + Math.cos(a) * r, oy + Math.sin(a) * r, (oz - or * .25 + Math.cos(e) * or * .5) * c], [0, 0], 2, 0, [0, t, 0, c]);
  });
  return C.finir();
}

/** Triangles d'un polygone quelconque (« oreilles » coupées une à une) : indices des sommets. */
export function trianguler(P) {
  const croix = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), t = [];
  let r = P.map((_, i) => i);
  if (P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0) r.reverse();
  while (r.length > 2) {
    const n = r.length, k = r.findIndex((v, i) => {
      const a = P[r[(i + n - 1) % n]], b = P[v], c = P[r[(i + 1) % n]];
      return croix(a, b, c) > 0 && !r.some((w, j) => j !== i && j !== (i + 1) % n && j !== (i + n - 1) % n && croix(a, b, P[w]) >= 0 && croix(b, c, P[w]) >= 0 && croix(c, a, P[w]) >= 0);
    });
    if (k >= 0) t.push(r[(k + n - 1) % n], r[k], r[(k + 1) % n]);
    r.splice(Math.max(0, k), 1);          // tracé qui se croise : on saute le point gênant
  }
  return t;
}

/**
 * Poisson d'une vraie prise, d'après les silhouettes relevées sur sa photo (outils/prises.py).
 * coupe : [x, dos, ventre, u] de la queue au museau ; voiles : [x, y, u, v]. Les nageoires cachées
 * sur la photo (mains, nageoires repliées) sont dessinées comme celles de l'espèce.
 */
export function fabriquerPrise({ forme, coupe, voiles, espece }) {
  const F = FORMES[forme], N = 28, C = chantier(), HR = 288 / 512, type = [...F.coupe].reverse();
  const large = x => lire(type, x, 3) * Math.min(1.25, Math.max(.8, (lire(coupe, x, 1) - lire(coupe, x, 2)) / (lire(type, x, 1) - lire(type, x, 2)))) ** .7;
  const flanc = (x, y) => { const h = lire(coupe, x, 1), b = lire(coupe, x, 2), r = (2 * y - h - b) / (h - b || 1); return large(x) * Math.sqrt(Math.max(.08, 1 - r * r)); };
  const peau = (x, y) => { const h = lire(coupe, x, 1), b = lire(coupe, x, 2); return [lire(coupe, x, 3) * .996 + .002, Math.min(1, Math.max(0, (h - y) / (h - b || 1))) * (HR - .008) + .004]; };
  C.nappe(coupe.length - 1, N, (i, k) => {
    const [x, h, b, u] = coupe[Math.round(i * (coupe.length - 1))], a = k * Math.PI * 2, s = Math.sin(a);
    C.pt([x, (h + b) / 2 + s * (h - b) / 2, Math.cos(a) * large(x)], [u * .996 + .002, (1 - s) / 2 * (HR - .008) + .004], 0, s);
  });
  const ROLES = { queue: 0, dorsale: forme === 'perche' || forme === 'bass' || forme === 'sandre' ? 1 : 2, dorsale2: 2, anale: 3, pect: 4, ventrale: 5 };
  voiles.forEach(({ nom, p: pts, libre }) => {      // nageoires photographiées : contour adouci, puis découpé en triangles
    const role = ROLES[nom], doux = [];
    if (libre) doux.push(...pts);
    else { const n = (pts.length - 1) * 3; for (let i = 0; i <= n; i++) doux.push(courbe(pts, i / n)); }
    if (role > 0 && role < 4) {            // la base suit le dos ou le ventre : pas de jour entre la nageoire et le corps
      const [f, d] = [pts[pts.length - 1], pts[0]], k = role === 3 ? 2 : 1, S = role === 3 ? 1 : -1;
      for (let i = 1; i < 6; i++) { const m = f.map((v, c) => melange(v, d[c], i / 6)), y = lire(coupe, m[0], k) + S * .008; doux.push([m[0], S < 0 ? Math.min(y, m[1]) : Math.max(y, m[1]), m[2], m[3]]); }
    }
    const z = pts.length - 1, r = [(pts[0][0] + pts[z][0]) / 2, (pts[0][1] + pts[z][1]) / 2], d = q => Math.hypot(q[0] - r[0], q[1] - r[1]), loin = Math.max(...doux.map(d));
    const z0 = role > 3 ? flanc(r[0], Math.max(r[1], lire(coupe, r[0], 2))) * .92 : 0, tri = trianguler(doux);
    for (const c of role > 3 ? [-1, 1] : [0]) {
      const o = C.p.length / 3;
      doux.forEach(q => C.pt([q[0], q[1], (z0 + d(q) * (role === 4 ? .75 : .45)) * c], [q[2], q[3]], 20 + role, 0, [0, d(q) / loin, 0, c]));
      C.ix.push(...tri.map(i => o + i));
    }
  });
  const vues = new Set(voiles.map(v => v.nom));
  if (forme === 'bass' && vues.has('ventrale')) vues.add('pect');      // déjà visible, plaquée sur le flanc
  const motif = espece ? ESPECES[espece].motif : Object.values(ESPECES).find(e => e.forme === forme).motif;
  nageoires(C, F, motif, coupe, large, peau, vues);
  return C.finir();
}

/** Même mouvement pour tous : corps qui ondule, nageoires souples. Marche aussi pour les groupes (InstancedMesh). */
export const SOMMET_POISSON = `
  attribute vec4 aile; attribute float nageoire, rel;
  #ifdef USE_INSTANCING
  attribute vec3 teinte; attribute vec2 nage;
  #else
  uniform vec2 uNage;
  #endif
  varying vec3 vL,vN,vP,vTe; varying vec4 vA; varying vec2 vUv; varying float vF,vR;
  void main(){
    #ifdef USE_INSTANCING
    vec2 na=nage; mat4 mo=modelMatrix*instanceMatrix; vTe=teinte;
    #else
    vec2 na=uNage; mat4 mo=modelMatrix; vTe=vec3(.5);
    #endif
    vec3 p=position; float q=.5-p.x, role=mod(nageoire,20.), t2=aile.y*aile.y;
    p.z+=sin(na.x-q*4.6)*na.y*q*q*.34;
    if(nageoire>10.){
      if(role<.5) p.z+=sin(na.x-q*4.6-1.1-aile.x*.5)*na.y*t2*.05;
      else if(role<3.5) p.z+=sin(na.x*.8-p.x*16.)*t2*.012;
      else { float b=sin(na.x*.55+(role>4.5?1.4:0.)); p.z+=aile.w*t2*.022*b; p.y+=aile.y*.016*b; }
    } else if(nageoire>2.5) p.y+=sin(na.x*.6+aile.w)*t2*.008;
    vL=position; vF=nageoire; vR=rel; vA=aile; vUv=uv;
    vec4 w=mo*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(mo)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const SOMMET_PRISE = SOMMET_POISSON;

export const GLSL_BRUIT = `
  // tirage en entiers : la version flottante laissait des carreaux visibles sur certaines cartes graphiques (Adreno)
  float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p+.5))); uint n=(q.x*1597334677u)^(q.y*3812015801u);
    n=(n^(n>>15u))*2246822519u; n^=n>>13u; return float(n&0xffffffu)/16777215.; }
  float bruit(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return bruit(p)*.5+bruit(p*2.03+7.)*.27+bruit(p*4.1+3.)*.15+bruit(p*8.3)*.08; }`;

// Nageoires dessinées : rayons, membrane translucide, bord effrangé, couleurs de l'espèce. ch : couleur de peau à la base.
const NAGEOIRE = `
  vec3 membrane(vec3 ch, out float op){
    int code=int(vF+.5), m=code/100, role=code-m*100-40; float n=vA.z, s=vA.x, t=vA.y, x=s*n, w=fwidth(x), net=1.-smoothstep(.35,.9,w);
    float d=abs(fract(x)-.5)*2., d2=abs(fract(x*2.+.5)-.5)*2.;
    float frange=(role==1?.26:m==8?.02:.075)*d*d+.05*h21(vec2(floor(x),7.)); if(net>.01&&t>1.-frange*net) discard;
    float rayon=mix(1.-smoothstep(.12,.5,d), 1.-smoothstep(.2,.7,d2), smoothstep(.45,.75,t)*(role==1?0.:1.)); rayon=mix(.4,rayon,net);
    vec3 c; vec2 g=vec2(x,t*7.); float tache=0.;
    if(m==6){ // brochet : jaune orangé, marbrures brun noir en travers des rayons
      c=mix(vec3(.80,.62,.22),vec3(.93,.60,.13),smoothstep(.1,.8,t));
      if(role<4){ float b=bruit(vec2(x*.95+t*2.+float(role)*9.,t*8.-s*4.+3.)); tache=.85*smoothstep(.46,.78,b)*smoothstep(.02,.16,t)*(.65+.35*rayon); c=mix(c,vec3(.17,.13,.07),tache*.9); }
      else c=mix(vec3(.72,.52,.26),vec3(.86,.44,.15),t); }
    else if(m==4){ // perche : queue, anale et ventrales rouge vif
      c=role==1?vec3(.42,.45,.38):role==2?vec3(.50,.54,.32):role==4?vec3(.80,.66,.36):mix(vec3(.80,.42,.16),vec3(.90,.24,.08),smoothstep(.0,.5,t));
      if(role==0) c=mix(vec3(.45,.42,.22),c,smoothstep(.05,.4,t));
      if(role==1) c=mix(c,vec3(.08),smoothstep(.80,.92,s)*smoothstep(.1,.3,t)*.9); }
    else if(m==7){ // sandre : gris translucide, rangées de points noirs
      c=role>2?vec3(.74,.74,.66):vec3(.52,.55,.48); if(role<3){ float r=length(vec2(d*.55,fract(t*(role==0?5.:6.))-.5)); tache=1.-smoothstep(.2,.34,r); c=mix(c,vec3(.10,.11,.10),tache*.85*step(.06,t)); } }
    else if(m==5){ c=mix(vec3(.46,.48,.26),vec3(.30,.32,.20),t); if(role>3) c=vec3(.62,.60,.36); c*=.85+.3*bruit(g*vec2(.8,1.)); }
    else if(m==8){ float b=bruit(g*vec2(.6,1.1)+3.)*.65+bruit(g*vec2(1.7,2.6))*.35; c=mix(vec3(.15,.14,.11),vec3(.50,.44,.29),smoothstep(.45,.75,b)*(role>2?1.:.75)); }      // silure : brun noir marbré de jaune
    else if(m==9){ c=mix(ch*.9,ch*1.1+.05,smoothstep(.55,1.,t)); }
    else if(m==3){ c=mix(ch,vec3(.96,.93,.88),smoothstep(.05,.75,t)*BLANC); }
    else if(m==10){ c=mix(vec3(.42,.39,.28),vec3(.30,.28,.22),t); }
    else { // carpes : dorsale brun olive, bas de la queue et anale orangés
      vec3 brun=vec3(.40,.34,.22), feu=vec3(.80,.40,.14); float o=role==0?smoothstep(.3,.75,s)*.85+.12:role==3?.85:role>3?.6:.08;
      c=mix(brun,feu,o*smoothstep(.0,.45,t)); if(role>3) c=mix(c,vec3(.72,.55,.32),.35); }
    c=mix(ch,c,smoothstep(.0,.22,t)*(m==9||m==3?1.:.88));
    c*=.84+.24*rayon; c*=1.-.16*smoothstep(.85,1.,t);
    op=mix(.98,.8,smoothstep(.05,.8,t)); op=max(op,rayon*.95); op=max(op,tache*.92); if(m==8||m==9) op=max(op,.93);
    return c; }`;

export const couleurPrise = (fonctions, exag) => `
  #define BLANC .12  // koï photographiée : nageoires de la couleur du corps
  uniform sampler2D uRobe; uniform float uCamProf,uGain,uVise; varying vec2 vUv; varying vec3 vL,vN,vP,vTe; varying vec4 vA; varying float vF,vR; ${fonctions}${NAGEOIRE}
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 c=texture2D(uRobe,vUv).rgb*uGain; float op=1., voile=step(10.,vF);
    #ifdef BROCHET
    if(vF<.5){ // hors de l'eau, le ciel et le flash grisent le brochet : on lui rend son vert olive et son ventre crème
      vec3 ton=mix(vec3(1.12,1.07,.80),vec3(1.10,1.12,.52),smoothstep(-.75,-.1,vR)); float gris=dot(c,vec3(.33)); c=mix(c,gris*ton*mix(1.05,.72,smoothstep(-.2,1.,vR)),.6); }
    #endif
    #ifdef TROUPE
    c*=.84+.3*fract(vTe.r*47.+vTe.g*31.);   // chaque poisson du groupe a sa nuance
    #endif
    if(vF>39.) c=membrane(c,op); else if(vF>10.) op=mix(1.,.84,vA.y*vA.y); else if(vF>2.5) c*=.8;
    vec3 v=vP-cameraPosition; float r=length(v), l=.62+.5*max(0.,n.y*.75+.25)+.22*(1.-voile)*pow(max(0.,dot(n,normalize(vec3(-.3,.8,-.4)))),10.);
    if(voile>.5) l=.86+.16*abs(n.y);         // la lumière traverse les nageoires
    vec3 eau=teinteEau(v.y/r,uCamProf); c*=l*(1.+.3*uVise);
    c*=exp(vP.y/${exag}.*vec3(.045,.012,.02)); c=mix(eau,c,op); gl_FragColor=vec4(mix(c,eau,brume(r)),1.); }`;

/** Robe de chaque espèce. `fonctions` : bruit et teinte de l'eau, partagés avec le décor. */
export const couleurPoisson = (fonctions, exag) => `
  #define BLANC .8
  uniform float uCamProf,uMotif; varying vec3 vL,vN,vP,vTe; varying vec4 vA; varying float vF,vR; ${fonctions}${NAGEOIRE}
  // une rangée de grosses écailles : u le long du corps, v en travers ; renvoie (présence, relief)
  vec2 rangee(float u, float v){ float f=fract(u)-.5; float r=length(vec2(f*.96+.06,v)); float m=smoothstep(.55,.49,r);
    return vec2(m, .72+.75*smoothstep(.5,-.35,f+r*.35)-.55*smoothstep(.36,.52,r)); }
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; int m=int(uMotif+.5);
    float dos=smoothstep(-.35,.95,vR), brillant=.25; vec3 c=mix(vTe*vec3(1.35,1.3,1.1)+.1,vTe*.5,dos);
    float vG=fract(vTe.r*47.+vTe.g*31.)*9., op=1.;
    if(vF<.5){
      if(m==0||m==10){ vec2 e=vec2(vL.x*34.,vL.y*34.); e.x+=.5*mod(floor(e.y),2.); vec2 g=fract(e)-.5;
        c*=1.-.32*smoothstep(.2,.62,length(g+vec2(.12,0.)))*smoothstep(.31,.24,vL.x); }
      else if(m==1||m==2){ // carpes miroir : peau nue, lisse, et quelques très grosses écailles
        brillant=.5; c=mix(vTe*vec3(1.5,1.35,1.05)+.08,vTe*vec3(.55,.52,.5),dos); c*=.9+.2*bruit(vL.xy*26.);
        float corps=smoothstep(-.36,-.33,vL.x)*smoothstep(.285,.265,vL.x); vec3 or=vTe*vec3(1.55,1.38,.98)+.1;
        if(m==1){ float h=.022+.013*smoothstep(-.33,.05,vL.x); vec2 l=rangee((vL.x+.35)*24.,(vL.y-.012-.02*vL.x)/(h*2.)); c=mix(c,or*l.y,l.x*corps); }
        else { vec2 e=vec2(vL.x*17.,vL.y*17.); vec2 i=floor(e); float t=h21(i+40.); if(t>.72){ vec2 l=rangee(e.x,fract(e.y)-.5); c=mix(c,or*l.y*(.8+.4*t),l.x*corps); } }
        vec2 d=rangee((vL.x+.35)*20.,(vR-.93)/.2); c=mix(c,or*.72*d.y,d.x*corps*step(0.,vR)*step(vL.x,.2)); 
        float q=smoothstep(-.27,-.3,vL.x); vec2 e2=rangee(vL.x*30.,fract(vL.y*30.)-.5); c=mix(c,or*.85*e2.y,q*e2.x); }
      else if(m==3){ float t=smoothstep(.42,.5,fbm(vec2(vL.x*7.+vG,vR*1.2+vG))); c=mix(vec3(.95,.92,.84),vTe*1.1,t); c*=.85+.25*(1.-dos); brillant=.4; }
      else if(m==4){ c=mix(vec3(.86,.84,.62),vTe*.75,smoothstep(-.6,.6,vR)); float b=smoothstep(.1,.45,sin(vL.x*46.+1.2+bruit(vL.xy*20.)*.8)); c*=1.-.72*b*smoothstep(-.55,0.,vR)*smoothstep(.36,.3,vL.x)*smoothstep(-.36,-.3,vL.x); }
      else if(m==5){ c=mix(vec3(.86,.86,.68),vTe*.72,smoothstep(-.45,.75,vR)); float b=smoothstep(.34,.1,abs(vR-.1+.3*(bruit(vec2(vL.x*24.,1.))-.5))); c*=1.-.68*b*smoothstep(.46,.4,vL.x)*(.6+.5*bruit(vec2(vL.x*30.,vR*5.))); }
      else if(m==6){ c=mix(vec3(.86,.84,.6),vTe*.8,smoothstep(-.75,.35,vR)); vec2 e=vec2(vL.x*24.,vR*3.2); e.x+=.5*mod(floor(e.y),2.); vec2 g=fract(e)-.5;
        c=mix(c,vec3(.82,.82,.46),smoothstep(.34,.2,length(g*vec2(.8,1.25)))*smoothstep(-.8,-.4,vR)*smoothstep(.95,.7,vR)*.85*smoothstep(.36,.3,vL.x)); }
      else if(m==7){ c=mix(vec3(.88,.87,.76),vTe*.72,smoothstep(-.4,.7,vR)); c*=1.-.24*smoothstep(.2,.9,sin(vL.x*52.+bruit(vL.xy*30.)*2.5))*smoothstep(-.2,.3,vR); brillant=.4; }
      else if(m==8){ c=mix(vec3(.74,.70,.60),vTe*.75,smoothstep(-.7,.1,vR)); c*=.65+.75*fbm(vec2(vL.x*16.+vG,vR*3.)); brillant=.55; }
      else { c=mix(vec3(.82,.79,.70)*mix(.45,1.,step(.25,vTe.x)),vTe,smoothstep(-.6,-.1,vR)); vec2 l=vec2(fract(vL.x*30.)-.5,(vR-.12)*4.2); c=mix(c,vec3(.86,.83,.72),smoothstep(.42,.32,abs(l.x)+abs(l.y))*.85*smoothstep(.33,.3,vL.x)); }
      if(m<4) c*=1.-.35*smoothstep(.012,.0,abs(vL.x-.265+vL.y*vL.y*3.))*step(abs(vL.y),.1);
      // bouche
      float b=m==8?abs(vL.y+.004-.2*(.5-vL.x)*(.5-vL.x)):abs(vL.y+.012+(.5-vL.x)*.35); c*=1.-.6*smoothstep(.0035,.0008,b)*smoothstep(m==8?.44:.455,m==8?.45:.462,vL.x);
    } else if(vF<2.5){ // œil : iris cerclé d'or, pupille, reflet
      float e=vA.y; c=mix(m==8?vec3(.45,.40,.25):vec3(.80,.64,.28),vec3(.10,.08,.05),smoothstep(.82,.95,e)); c=mix(vec3(.015),c,smoothstep(.5,.6,e)); brillant=1.2;
    } else if(vF<10.) c=vTe*.7;
    else { vec3 ch=m==3?vTe:vTe*.8; c=membrane(ch,op); }
    float l=.45+.65*max(0.,n.y*.75+.25)+brillant*pow(max(0.,dot(n,normalize(vec3(-.3,.8,-.4)))),10.);
    if(vF>10.) l=.82+.18*abs(n.y);
    c*=l*1.12; vec3 v=vP-cameraPosition; float r=length(v);
    vec3 eau=teinteEau(v.y/r,uCamProf); c*=exp(vP.y/${exag}.*vec3(.055,.014,.024)); c=mix(eau,c,op); gl_FragColor=vec4(mix(c,eau,brume(r)),1.); }`;
/** Réglages du rendu d'une prise selon l'espèce (ShaderMaterial.defines). */
export const reglages = espece => (espece === 'brochet' ? { BROCHET: 1 } : {});
export const formeDe = e => FORMES[ESPECES[e].forme];
