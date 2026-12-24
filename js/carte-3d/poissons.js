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

/** Voiles (nageoires) : listes de points du bord d'attaque vers l'arrière, remplies en éventail. */
const queueFourche = (x, h, e = .5) => [[[x, h * .3, 0], [x - .07, h * .75, 0], [-e - .01, h * 1.12, 0], [-e + .06, 0, 0], [-e - .01, -h * 1.05, 0], [x - .07, -h * .7, 0], [x, -h * .3, 0]], true];
const queueRonde = (x, h) => [[[x, h * .5, 0], [x - .05, h, 0], [-.48, h * .85, 0], [-.5, 0, 0], [-.48, -h * .85, 0], [x - .05, -h, 0], [x, -h * .5, 0]], true];
const paire = (x, y, z, l, t) => [-1, 1].map(s => [[[x, y, z * s], [x - l * .45, y - t * .2, z * s], [x - l, y - t, (z + l * .7) * s], [x - l * .35, y - t * .75, (z + l * .75) * s]]]);

const FORMES = {
  carpe: { coupe: CARPE, oeil: [.395, .028, .018], voiles: [queueFourche(-.34, .135), [[[.15, .14, 0], [.11, .215, 0], [.02, .195, 0], [-.1, .16, 0], [-.17, .125, 0], [-.15, .09, 0], [0, .12, 0]]], [[[-.16, -.06, 0], [-.21, -.125, 0], [-.27, -.115, 0], [-.24, -.045, 0]]], ...paire(.27, -.07, .055, .13, .05), ...paire(.05, -.1, .035, .1, .05)], barbes: [[.475, -.02, .02, .03, .045], [.46, -.024, .028, .02, .03]] },
  miroir: { coupe: MIROIR, oeil: [.395, .03, .018], voiles: [queueFourche(-.34, .14), [[[.15, .16, 0], [.11, .245, 0], [.02, .222, 0], [-.1, .175, 0], [-.18, .13, 0], [-.15, .09, 0], [0, .14, 0]]], [[[-.16, -.06, 0], [-.21, -.13, 0], [-.27, -.12, 0], [-.24, -.045, 0]]], ...paire(.27, -.075, .058, .14, .055), ...paire(.05, -.115, .038, .11, .05)], barbes: [[.475, -.02, .02, .03, .045], [.46, -.024, .028, .02, .03]] },
  amour: { coupe: AMOUR, oeil: [.41, .012, .016], voiles: [queueFourche(-.34, .13), [[[.06, .1, 0], [.03, .185, 0], [-.04, .15, 0], [-.07, .085, 0]]], [[[-.17, -.045, 0], [-.21, -.11, 0], [-.27, -.09, 0], [-.25, -.035, 0]]], ...paire(.27, -.055, .05, .13, .05), ...paire(.03, -.08, .032, .1, .05)] },
  perche: { coupe: [[.5, .008, -.014, .012], [.45, .036, -.042, .03], [.37, .074, -.068, .044], [.26, .126, -.094, .054], [.12, .134, -.104, .055], [-.02, .112, -.094, .047], [-.16, .076, -.068, .032], [-.28, .043, -.04, .019], [-.36, .034, -.032, .011]], oeil: [.405, .03, .023], voiles: [queueFourche(-.35, .11), [[[.24, .12, 0], [.2, .225, 0], [.12, .235, 0], [.02, .165, 0], [-.04, .1, 0]]], [[[-.05, .1, 0], [-.08, .165, 0], [-.2, .115, 0], [-.22, .055, 0]]], [[[-.12, -.075, 0], [-.16, -.15, 0], [-.23, -.115, 0], [-.23, -.05, 0]]], ...paire(.24, -.04, .05, .12, .04), ...paire(.18, -.095, .03, .1, .06)] },
  bass: { coupe: [[.5, .012, -.03, .016], [.45, .04, -.06, .038], [.36, .078, -.085, .054], [.24, .115, -.1, .062], [.1, .12, -.104, .06], [-.05, .102, -.092, .05], [-.18, .072, -.066, .034], [-.29, .048, -.045, .02], [-.36, .044, -.042, .012]], oeil: [.41, .032, .02], voiles: [queueFourche(-.35, .115), [[[.16, .115, 0], [.12, .165, 0], [.03, .16, 0], [-.03, .125, 0], [-.03, .09, 0]]], [[[-.03, .09, 0], [-.07, .185, 0], [-.17, .15, 0], [-.21, .06, 0]]], [[[-.1, -.075, 0], [-.14, -.155, 0], [-.21, -.12, 0], [-.22, -.05, 0]]], ...paire(.24, -.05, .056, .12, .04), ...paire(.17, -.1, .03, .1, .045)] },
  brochet: { coupe: [[.5, .012, -.018, .024], [.45, .017, -.024, .03], [.38, .024, -.03, .032], [.31, .042, -.042, .038], [.18, .062, -.056, .044], [0, .068, -.064, .046], [-.15, .064, -.06, .04], [-.27, .045, -.044, .026], [-.37, .028, -.028, .011]], oeil: [.355, .026, .014], voiles: [queueFourche(-.36, .1), [[[-.14, .062, 0], [-.18, .135, 0], [-.27, .12, 0], [-.29, .04, 0]]], [[[-.17, -.055, 0], [-.21, -.13, 0], [-.28, -.11, 0], [-.3, -.035, 0]]], ...paire(.26, -.045, .034, .1, .03), ...paire(-.02, -.06, .03, .09, .035)] },
  sandre: { coupe: [[.5, .008, -.016, .014], [.45, .028, -.036, .03], [.37, .052, -.052, .042], [.25, .082, -.07, .052], [.1, .088, -.076, .052], [-.05, .078, -.07, .044], [-.18, .058, -.054, .032], [-.29, .038, -.036, .019], [-.37, .032, -.03, .011]], oeil: [.41, .025, .021], voiles: [queueFourche(-.36, .105), [[[.22, .082, 0], [.18, .165, 0], [.08, .16, 0], [-.01, .105, 0], [-.03, .072, 0]]], [[[-.05, .075, 0], [-.08, .145, 0], [-.2, .1, 0], [-.23, .045, 0]]], [[[-.09, -.062, 0], [-.13, -.13, 0], [-.19, -.095, 0], [-.2, -.045, 0]]], ...paire(.25, -.045, .045, .11, .035), ...paire(.18, -.07, .03, .1, .04)] },
  silure: { coupe: [[.5, .012, -.018, .05], [.47, .032, -.036, .072], [.4, .05, -.05, .086], [.3, .062, -.062, .082], [.18, .064, -.074, .064], [.04, .055, -.072, .046], [-.12, .045, -.055, .032], [-.28, .034, -.036, .019], [-.41, .024, -.026, .009]], oeil: [.445, .03, .009], voiles: [queueRonde(-.4, .055), [[[.17, .062, 0], [.15, .115, 0], [.12, .1, 0], [.12, .06, 0]]], [[[.02, -.068, 0], [-.02, -.12, 0], [-.2, -.095, 0], [-.4, -.06, 0], [-.42, -.02, 0], [-.2, -.04, 0]]], ...paire(.28, -.045, .07, .12, .03), ...paire(.08, -.065, .035, .07, .025)], barbes: [[.47, .012, .055, -.2, .03], [.46, -.034, .03, .02, .06], [.45, -.036, .045, .03, .05]] },
  esturgeon: { coupe: [[.5, .004, -.006, .008], [.45, .014, -.014, .02], [.39, .028, -.024, .034], [.31, .05, -.036, .046], [.18, .066, -.046, .052], [.02, .064, -.046, .048], [-.13, .05, -.038, .036], [-.27, .032, -.024, .02], [-.38, .022, -.012, .009]], oeil: [.385, .012, .008], voiles: [[[[-.37, .02, 0], [-.45, .075, 0], [-.54, .135, 0], [-.44, .015, 0], [-.45, -.075, 0], [-.39, -.03, 0]], true], [[[-.2, .042, 0], [-.24, .11, 0], [-.31, .075, 0], [-.31, .027, 0]]], [[[-.24, -.026, 0], [-.27, -.075, 0], [-.32, -.05, 0], [-.31, -.02, 0]]], ...paire(.29, -.03, .044, .14, .02), ...paire(-.1, -.036, .034, .08, .02),
    ...Array.from({ length: 11 }, (_, i) => { const x = .29 - i * .043, h = .052 + .014 * Math.sin((i + 1.5) / 12 * Math.PI); return [[[x + .02, h - .006, 0], [x - .004, h + .024, 0], [x - .022, h - .006, 0]]]; })], barbes: [[.44, -.016, .008, .0, .035], [.44, -.016, .014, .0, .035]] },
};

/** motif : robe dessinée par le shader ; taille en mètres (poissons un peu grossis pour être visibles). */
export const ESPECES = {
  lineaire: { nom: 'Carpe linéaire', forme: 'miroir', motif: 1, taille: [1, 1.7], teintes: [[.62, .44, .22], [.52, .38, .2], [.68, .5, .27]], vit: 1.3 },
  miroir: { nom: 'Carpe miroir', forme: 'miroir', motif: 2, taille: [1, 1.7], teintes: [[.55, .42, .24], [.48, .37, .22], [.62, .46, .24]], vit: 1.3 },
  commune: { nom: 'Carpe commune', forme: 'carpe', motif: 0, taille: [.9, 1.7], teintes: [[.52, .42, .2], [.44, .37, .22], [.58, .47, .22]], vit: 1.5 },
  koi: { nom: 'Carpe koï', forme: 'carpe', motif: 3, taille: [.8, 1.2], teintes: [[.95, .42, .12], [.92, .3, .12]], vit: 1.4 },
  amour: { nom: 'Amour blanc', forme: 'amour', motif: 0, taille: [1.2, 1.9], teintes: [[.56, .5, .3]], vit: 1.4 },
  perche: { nom: 'Perche', forme: 'perche', motif: 4, taille: [.6, .95], teintes: [[.5, .55, .24], [.45, .52, .26]], vit: 1.8 },
  bass: { nom: 'Black-bass', forme: 'bass', motif: 5, taille: [.8, 1.2], teintes: [[.4, .5, .24], [.44, .5, .28]], vit: 1.3 },
  brochet: { nom: 'Brochet', forme: 'brochet', motif: 6, taille: [1.6, 2.3], teintes: [[.4, .48, .22], [.36, .44, .22]], vit: .35 },
  sandre: { nom: 'Sandre', forme: 'sandre', motif: 7, taille: [1.1, 1.6], teintes: [[.5, .5, .36], [.46, .48, .36]], vit: 1.1 },
  silure: { nom: 'Silure', forme: 'silure', motif: 8, taille: [2.4, 3.4], teintes: [[.3, .3, .24], [.27, .28, .25]], vit: .6 },
  baeri: { nom: 'Esturgeon baeri', forme: 'esturgeon', motif: 9, taille: [1.4, 2.1], teintes: [[.44, .4, .32], [.4, .37, .3]], vit: 1.5 },
  noir: { nom: 'Esturgeon noir', forme: 'esturgeon', motif: 9, taille: [1.4, 2.1], teintes: [[.15, .16, .17]], vit: 1.5 },
};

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

export function fabriquerPoisson(nomForme) {
  const { coupe, voiles, barbes = [] } = FORMES[nomForme];
  const p = [], f = [], rel = [], ix = [], N = 20, SUB = 3;
  const anneaux = [];
  for (let i = 0; i < coupe.length - 1; i++) for (let s = 0; s < SUB; s++) {
    const t = s / SUB, a = coupe[Math.max(0, i - 1)], b = coupe[i], c = coupe[i + 1], d = coupe[Math.min(coupe.length - 1, i + 2)];
    anneaux.push(b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  anneaux.push(coupe[coupe.length - 1]);
  anneaux.forEach(([x, h, b, l], i) => {
    for (let k = 0; k < N; k++) {
      const a = k / N * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      p.push(x, s > 0 ? s * h : -s * b, c * l); f.push(0); rel.push(s);
      if (i) { const q = (i - 1) * N, k2 = (k + 1) % N; ix.push(q + k, q + k2, q + N + k, q + k2, q + N + k2, q + N + k); }
    }
  });
  voiles.forEach(([pts, centre]) => {   // éventail depuis le centre du bord d'attache
    const o = p.length / 3, a = pts[0], z = pts[pts.length - 1];
    const c = centre ? [(a[0] + z[0]) / 2 + .01, (a[1] + z[1]) / 2, 0] : a.map((v, k) => (v + z[k]) / 2);
    [c, ...pts].forEach(v => { p.push(...v); f.push(1); rel.push(0); });
    for (let i = 1; i < pts.length; i++) ix.push(o, o + i, o + i + 1);
  });
  barbes.forEach(([x, y, z, dx, dy]) => [-1, 1].forEach(s => {
    const o = p.length / 3;
    p.push(x + .006, y, z * s, x - .006, y, z * s, x - dx, y - dy, z * 1.7 * s); f.push(1, 1, 1); rel.push(0, 0, 0); ix.push(o, o + 1, o + 2);
  }));
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('nageoire', new BufferAttribute(new Float32Array(f), 1));
  g.setAttribute('rel', new BufferAttribute(new Float32Array(rel), 1));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

// Nageoires de chaque forme, dans l'ordre de `voiles` (les paires comptent double)
const PAIRES = ['pect', 'pect', 'ventrale', 'ventrale'];
const NOMS_VOILES = { carpe: ['queue', 'dorsale', 'anale', ...PAIRES], miroir: ['queue', 'dorsale', 'anale', ...PAIRES], amour: ['queue', 'dorsale', 'anale', ...PAIRES], silure: ['queue', 'dorsale', 'anale', ...PAIRES], perche: ['queue', 'dorsale', 'dorsale2', 'anale', ...PAIRES], bass: ['queue', 'dorsale', 'dorsale2', 'anale', ...PAIRES],
  brochet: ['queue', 'dorsale', 'anale', ...PAIRES], sandre: ['queue', 'dorsale', 'dorsale2', 'anale', ...PAIRES], esturgeon: ['queue', 'dorsale', 'anale', ...PAIRES] };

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
 * sur la photo (mains, nageoires repliées) viennent de la forme type de l'espèce.
 */
export function fabriquerPrise({ forme, coupe, voiles, repliee }) {
  const F = FORMES[forme], N = 24, p = [], uv = [], f = [], rel = [], ix = [], HR = 288 / 512;
  const lire = (tab, x, k) => {   // interpolation dans un tableau trié par x croissant
    let i = 1; while (i < tab.length - 1 && tab[i][0] < x) i++;
    const a = tab[i - 1], b = tab[i], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
    return a[k] + (b[k] - a[k]) * t;
  };
  const type = [...F.coupe].reverse();
  const large = x => lire(type, x, 3) * Math.min(1.25, Math.max(.8, (lire(coupe, x, 1) - lire(coupe, x, 2)) / (lire(type, x, 1) - lire(type, x, 2)))) ** .7;
  const flanc = (x, y) => { const h = lire(coupe, x, 1), b = lire(coupe, x, 2), r = (2 * y - h - b) / (h - b || 1); return large(x) * Math.sqrt(Math.max(.08, 1 - r * r)); };
  coupe.forEach(([x, h, b, u], i) => {
    for (let k = 0; k < N; k++) {
      const a = k / N * Math.PI * 2, s = Math.sin(a);
      p.push(x, (h + b) / 2 + s * (h - b) / 2, Math.cos(a) * large(x)); uv.push(u * .996 + .002, (1 - s) / 2 * (HR - .008) + .004); f.push(0); rel.push(s);
      if (i) { const q = (i - 1) * N, k2 = (k + 1) % N; ix.push(q + k, q + N + k, q + k2, q + k2, q + N + k, q + N + k2); }
    }
  });
  const voile = (pts, uvs, centre) => {
    const o = p.length / 3, z = pts.length - 1, mi = (a, b) => a.map((v, k) => (v + b[k]) / 2);
    const c = mi(pts[0], pts[z]); if (centre) c[0] += .015;
    [c, ...pts].forEach(v => { p.push(...v); f.push(1); rel.push(0); });
    [mi(uvs[0], uvs[z]), ...uvs].forEach(v => uv.push(...v));
    for (let i = 1; i < pts.length; i++) ix.push(o, o + i, o + i + 1);
  };
  const dessinee = (pts, uvs) => {        // contour tracé à la main, découpé en triangles
    const o = p.length / 3;
    pts.forEach((q, i) => { p.push(q[0], q[1], 0); uv.push(...uvs[i]); f.push(1); rel.push(0); });
    ix.push(...trianguler(pts).map(i => o + i));
  };
  const vues = new Set(voiles.map(v => v.nom));
  voiles.forEach(({ nom, p: pts, libre }) => {
    const uvs = pts.map(q => [q[2], q[3]]);
    if (libre) return dessinee(pts, uvs);
    if (nom !== 'pect' && nom !== 'ventrale') return voile(pts.map(q => [q[0], q[1], 0]), uvs, nom === 'queue');
    const r = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2], b = lire(coupe, r[0], 2), z0 = flanc(r[0], Math.max(r[1], b)) * .92;
    for (const s of [-1, 1]) voile(pts.map(q => [q[0], q[1], (z0 + Math.hypot(q[0] - r[0], q[1] - r[1]) * (nom === 'pect' ? .75 : .45)) * s]), uvs);
  });
  // aspect des nageoires manquantes : celui d'une nageoire visible, de la base à la pointe
  const imiter = ordre => {
    const m = ordre.map(n => voiles.find(v => v.nom === n)).find(Boolean).p;
    return { base: [2, 3].map(k => (m[0][k] + m[m.length - 1][k]) / 2), pointe: m[m.length >> 1].slice(2) };
  };
  F.voiles.forEach(([pts, centre], i) => {
    const nom = NOMS_VOILES[forme][i];
    if (nom === 'pect' && forme === 'bass') return;      // déjà visible, plaquée sur le flanc
    if (vues.has(nom) || (nom === 'dorsale2' && !vues.has('dorsale') && vues.has('dorsale2'))) return;
    const haut = !nom || nom.startsWith('dorsale'), k = haut ? 1 : 2, a = pts[0], z = pts[pts.length - 1], r = a.map((v, j) => (v + z[j]) / 2);
    const { base, pointe } = imiter(nom === 'pect' ? ['ventrale', 'anale', 'queue'] : ['anale', 'ventrale', 'pect', 'queue']);
    const x0 = Math.min(...pts.map(q => q[0])), x1 = Math.max(...pts.map(q => q[0]));
    const portee = Math.max(...pts.map(q => Math.hypot(q[0] - r[0], q[1] - r[1])));
    voile(pts.map(q => {
      const x = Math.max(q[0], coupe[0][0]);
      return [q[0], q[1] + (nom === 'queue' ? (coupe[0][1] + coupe[0][2]) / 2 : lire(coupe, x, k) - lire(type, x, k)), q[2] ? q[2] / lire(type, r[0], 3) * large(r[0]) : 0];
    }), pts.map((q, j) => {
      const t = Math.hypot(q[0] - r[0], q[1] - r[1]) / portee;
      if (nom === 'dorsale' && repliee >= 0) return [(repliee + .06 + .88 * (q[0] - x0) / (x1 - x0)) * 200 / 1024, HR + (1 - HR) * (.95 - .9 * t)];
      if (haut) return [lire(coupe, Math.min(.2, q[0]), 3), .03 + .05 * t];
      return [base[0] + (pointe[0] - base[0]) * t * .6, base[1] + (pointe[1] - base[1]) * t * .6 + (j / pts.length - .5) * .03];
    }), centre);
  });
  (F.barbes || []).forEach(([x, y, z, dx, dy]) => [-1, 1].forEach(s => {
    const o = p.length / 3, d = lire(coupe, x, 2) - lire(type, x, 2);
    p.push(x + .006, y + d, z * s, x - .006, y + d, z * s, x - dx, y + d - dy, z * 1.7 * s); uv.push(.9, HR * .8, .9, HR * .8, .9, HR * .8); f.push(1, 1, 1); rel.push(0, 0, 0); ix.push(o, o + 1, o + 2);
  }));
  const g = new BufferGeometry();
  for (const [nom, tab, n] of [['position', p, 3], ['uv', uv, 2], ['nageoire', f, 1], ['rel', rel, 1]]) g.setAttribute(nom, new BufferAttribute(new Float32Array(tab), n));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}

export const SOMMET_PRISE = `
  uniform vec2 uNage; attribute float nageoire; varying vec2 vUv; varying vec3 vN,vP; varying float vF;
  void main(){ vec3 p=position; float q=.5-p.x; p.z+=sin(uNage.x-q*4.6)*uNage.y*q*q*.34;
    vUv=uv; vF=nageoire; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const couleurPrise = (fonctions, exag) => `
  uniform sampler2D uRobe; uniform float uCamProf,uGain,uVise; varying vec2 vUv; varying vec3 vN,vP; varying float vF; ${fonctions}
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 c=texture2D(uRobe,vUv).rgb*uGain;
    float l=.62+.5*max(0.,n.y*.75+.25)+.22*(1.-vF)*pow(max(0.,dot(n,normalize(vec3(-.3,.8,-.4)))),10.);
    vec3 v=vP-cameraPosition; float r=length(v); c*=l*(1.+.3*uVise);
    c*=exp(vP.y/${exag}.*vec3(.045,.012,.02)); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`;

export const SOMMET_POISSON = `
  attribute vec3 teinte; attribute vec2 nage; attribute float nageoire, rel;
  varying vec3 vL,vN,vP,vTe; varying float vF,vR,vG;
  void main(){ vec3 p=position; float q=.5-p.x; p.z+=sin(nage.x-q*4.6)*nage.y*q*q*.34;
    vL=position; vF=nageoire; vR=rel; vTe=teinte; vG=instanceMatrix[3].x*.37+float(gl_InstanceID)*0.; vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vP=w.xyz;
    vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;

/** Robe de chaque espèce. `fonctions` : bruit et teinte de l'eau, partagés avec le décor. */
export const couleurPoisson = (fonctions, forme, exag) => `
  uniform float uCamProf,uMotif; varying vec3 vL,vN,vP,vTe; varying float vF,vR,vG; ${fonctions}
  // une rangée de grosses écailles : u le long du corps, v en travers ; renvoie (présence, relief)
  vec2 rangee(float u, float v){ float f=fract(u)-.5; float r=length(vec2(f*.96+.06,v)); float m=smoothstep(.55,.49,r);
    return vec2(m, .72+.75*smoothstep(.5,-.35,f+r*.35)-.55*smoothstep(.36,.52,r)); }
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; int m=int(uMotif+.5);
    float dos=smoothstep(-.35,.95,vR), brillant=.25; vec3 c=mix(vTe*vec3(1.35,1.3,1.1)+.1,vTe*.5,dos);
    vec2 s=vec2(vL.x,vR);
    if(vF<.5){
      if(m==0){ vec2 e=vec2(vL.x*34.,vL.y*34.); e.x+=.5*mod(floor(e.y),2.); vec2 g=fract(e)-.5;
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
      vec3 oe=vec3(${forme.oeil.map(v => v.toFixed(4)).join(',')}); float o=length(vL.xy-oe.xy)/oe.z;
      c=mix(c,m==7?vec3(.85,.88,.8):vec3(.75,.62,.28),smoothstep(1.1,.9,o)); c=mix(c,vec3(.02),smoothstep(.7,.55,o));
    } else {
      c=vTe*.62; if(m==1||m==2) c=vTe*vec3(.72,.56,.5); if(m==3) c=mix(vec3(.92,.88,.8),vTe,.35); if(m==4) c=vL.y>.06?vTe*.6:vec3(.86,.33,.12); if(m==6) c=vec3(.6,.4,.2);
      c*=.85+.12*sin(vL.y*150.+vL.x*70.); }
    float l=.45+.65*max(0.,n.y*.75+.25)+brillant*pow(max(0.,dot(n,normalize(vec3(-.3,.8,-.4)))),10.);
    c*=l*1.12; vec3 v=vP-cameraPosition; float r=length(v);
    c*=exp(vP.y/${exag}.*vec3(.055,.014,.024)); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`;
export const formeDe = e => FORMES[ESPECES[e].forme];
