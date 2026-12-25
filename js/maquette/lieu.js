// ================================================================
// Le vrai décor du lac, d'après les photos et vidéos de Geoffrey
// (2025 et 2026, positions GPS des prises de vue) : zone d'accueil,
// passerelle et ponton des barques, sanitaires, et ce qui se voit sur chaque poste.
// 1 unité = 1 mètre. Les formes sont posées par js/maquette/maquette.js.
// ================================================================
import { maille, hasard, teinte } from './formes.js?v=20261225d';

const PIN = teinte('#c98a4b'), PIN2 = teinte('#b67a40'), CLAIR = teinte('#d8b06a'), BRUN = teinte('#6b4632'), GRIS_BOIS = teinte('#a08f78'), NOIR = teinte('#25272a'), TOLE = teinte('#7f8785'), TOLE_VERTE = teinte('#54705c'),
  BLANC = teinte('#eceae3'), ECORCE = teinte('#978b7b'), ECORCE2 = teinte('#7b6e5f'), COUPE = teinte('#c9ab7c'), LIERRE = teinte('#3f5a2a'), VITRE = teinte('#5b6d72'), ACIER = teinte('#8b9194');
const fonce = (c, k) => c.map(v => v * k);

/** Mur de planches : lames le long de l'axe donné, légèrement différentes les unes des autres. */
function planches(m, x, y, z, l, h, e, col, pas = .16, al = hasard(9)) {
  const surX = l > e, L = surX ? l : e, n = Math.max(1, Math.round(L / pas));
  for (let i = 0; i < n; i++) { const d = -L / 2 + (i + .5) * L / n, c = fonce(col, .86 + al() * .22); m.boite(x + (surX ? d : 0), y, z + (surX ? 0 : d), surX ? L / n - .012 : l, h, surX ? e : L / n - .012, c); }
}
const lisse = (m, A, B, r, col, al) => {      // rondin un peu tordu
  let p = A; for (let i = 1; i <= 3; i++) { const q = A.map((v, j) => v + (B[j] - v) * i / 3 + (i < 3 && j === 1 ? (al() - .5) * .12 : 0)); m.tige(p, q, r, r, col, 5); p = q; }
};
const DRAPEAUX = {
  nl: (u, v) => teinte(v < .33 ? '#b23a3f' : v < .67 ? '#f0efea' : '#34508c'),
  us: (u, v) => (u < .42 && v < .54 ? teinte((Math.floor(u * 26) + Math.floor(v * 20)) % 3 ? '#33446f' : '#e8e8ec') : teinte(Math.floor(v * 13) % 2 ? '#f0efea' : '#b5383f')),
  uk: (u, v) => { const x = Math.abs(u - .5), y = Math.abs(v - .5), d = Math.abs(x - y); return teinte(x < .06 || y < .09 ? '#b5383f' : x < .11 || y < .16 || d < .07 ? '#f0efea' : '#2f4278'); },
};

/** Le tablier : sections [y, demi-épaisseur, demi-largeur], et la bande du nom (hauteur, demi-angle). */
export const TABLIER = { sections: [[.5, .19, .25], [.75, .172, .235], [1.02, .15, .214]], nom: { bas: .7, haut: .83, angle: .95 } };

export const LIEU = {
  /** Grand abri : quatre travées, tôle ondulée, tables d'accueil. x = longueur, +z = côté pelouse. */
  abri() {
    const m = maille(), X = [-5.1, -2.6, 0, 2.6, 5.1];
    X.forEach((x, i) => {
      const c = i % 4 ? BRUN : CLAIR;
      for (const [z, h] of [[2, 2.55], [-2, 2.3]]) { m.boite(x, 0, z, .14, h, .14, c); for (const s of [-1, 1]) if (X[i + s] !== undefined) m.tige([x, h - .65, z], [x + s * .6, h - .08, z], .045, .045, c, 4); }
      m.tige([x, 2.5, 2.2], [x, 2.26, -2.2], .07, .07, c, 4);
    });
    for (let i = 0; i < 4; i++) { const c = i % 3 ? BRUN : CLAIR; for (const [z, h] of [[2, 2.55], [0, 2.44], [-2, 2.3]]) m.boite((X[i] + X[i + 1]) / 2, h, z, 2.6, .13, .07, c); }
    for (let i = 0; i < 60; i++) { const x = -5.4 + i * .18; m.boite(x + .09, 0, 0, 0, 0, 0, TOLE); m.plan([[x, 2.72, 2.4], [x + .09, 2.76, 2.4], [x + .09, 2.48, -2.4], [x, 2.44, -2.4]], TOLE, [-.4, .9, -.1]); m.plan([[x + .09, 2.76, 2.4], [x + .18, 2.72, 2.4], [x + .18, 2.44, -2.4], [x + .09, 2.48, -2.4]], fonce(TOLE, .82), [.4, .9, -.1]); }
    for (const x of [-2.9, -.95, 1]) {      // tables pliantes et bancs blancs
      m.boite(x, .72, -.2, 1.8, .05, .75, BLANC); for (const s of [-1, 1]) { m.boite(x, .43, -.2 + s * .72, 1.8, .04, .28, BLANC); for (const e of [-.7, .7]) { m.tige([x + e, 0, -.2 + s * .3], [x + e, .72, -.2 + s * .3], .016, .016, ACIER, 4); m.tige([x + e, 0, -.2 + s * .72], [x + e, .43, -.2 + s * .72], .016, .016, ACIER, 4); } }
    }
    return m.finir();
  },
  drapeau(pays) {
    const m = maille(), N = 14, M = 13, pli = (u, v) => [.1 + u * 1.05 * (1 - .12 * v), 1.7 - v * .85 - u * u * .34, Math.sin(u * 9 + v * 2) * .07 * u];
    m.tige([0, 0, 0], [0, 1.8, 0], .02, .016, GRIS_BOIS, 5);
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i / N, b = (i + 1) / N, c = j / M, d = (j + 1) / M; m.plan([pli(a, c), pli(b, c), pli(b, d), pli(a, d)], DRAPEAUX[pays]((a + b) / 2, (c + d) / 2)); }
    return m.finir();
  },
  /** Brasero-plancha en acier noir. */
  brasero() {
    const m = maille(); m.boite(0, 0, 0, .85, .05, .85, COUPE);
    for (const x of [-.32, .32]) for (const z of [-.32, .32]) m.boite(x, .05, z, .07, .72, .07, NOIR); m.boite(0, .05, -.32, .64, .7, .02, NOIR); m.boite(-.32, .05, 0, .02, .7, .64, NOIR); m.boite(0, .72, 0, .74, .06, .74, NOIR);
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) m.plan([[a[0] * .3, .78, a[1] * .3], [b[0] * .3, .78, b[1] * .3], [b[0] * .62, 1.08, b[1] * .62], [a[0] * .62, 1.08, a[1] * .62]], fonce(NOIR, 1.25), [a[0] + b[0], -.5, a[1] + b[1]].map(v => v / 2));
    m.boite(0, 1.08, 0, 1.26, .03, 1.26, fonce(NOIR, 1.5)); for (let i = 0; i < 16; i++) { const a = i * .3927, b = a + .3927; for (const [r, y] of [[.27, 1.13], [.27, 1.3], [.18, 1.3], [.09, 1.3]]) m.tige([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], .014, .014, NOIR, 4); }
    const al = hasard(12), MORCEAUX = ['#a8622f', '#c2432e', '#d9a02f', '#b0713c', '#6f8a35'].map(teinte);
    for (const z of [-.45, -.36, .36, .45]) for (let i = 0; i < 5; i++) { const x = -.48 + i * .235; m.tige([x - .1, 1.13, z], [x + .13, 1.13, z], .005, .005, CLAIR, 4); for (let j = 0; j < 4; j++) m.boite(x - .06 + j * .045, 1.11, z, .04, .042, .05, fonce(MORCEAUX[al() * 5 | 0], .85 + al() * .3)); }
    for (let i = 0; i < 5; i++) m.tige([-.25, .13 + (i % 2) * .12, -.2 + i * .1], [.28, .13 + (i % 2) * .12, -.2 + i * .1], .055, .055, ECORCE, 6);
    return m.finir();
  },
  /** Therycook au brasero, à sa demande : personnage stylisé à son allure (casquette et veste noires, cheveux gris ras, sourire). Il regarde vers +x, le brasero à sa gauche (-z).
   *  Le nom du tablier est ajouté par maquette.js, sur la surface décrite par TABLIER. */
  therycook() {
    const m = maille(), VESTE = teinte('#26272b'), TOILE = teinte('#34363b'), BAS = teinte('#30323a'), PEAU = teinte('#c99676'), CHEVEUX = teinte('#b9b6b0'), SABOT = teinte('#e4e3de'), ROUGE = teinte('#c0392f');
    // coque lisse passant par des sections elliptiques [y, demi-épaisseur, demi-largeur, x, z]
    const coque = (sections, col, de = 0, a = 6.28319, n = 18) => {
      const k = sections.map(([y, rx, rz, x = 0, z = 0]) => Array.from({ length: n + 1 }, (_, i) => { const t = de + (a - de) * i / n, c = Math.cos(t), q = Math.sin(t), l = Math.hypot(c / rx, q / rz); return m.point([x + rx * c, y, z + rz * q], [c / rx / l, 0, q / rz / l], col); }));
      for (let j = 1; j < k.length; j++) for (let i = 0; i < n; i++) m.face(k[j - 1][i], k[j][i], k[j - 1][i + 1], k[j - 1][i + 1], k[j][i], k[j][i + 1]);
    };
    for (const z of [-.11, .11]) { coque([[.06, .075, .075, 0, z], [.5, .085, .085, 0, z], [.92, .11, .11, 0, z]], BAS); m.dome(.05, 0, z, .15, .1, .065, SABOT, 0, 12, 4); }
    coque([[.88, .13, .2], [1.02, .135, .2], [1.2, .14, .215], [1.36, .135, .225], [1.46, .1, .17], [1.5, .065, .075], [1.53, .06, .07]], VESTE);
    coque(TABLIER.sections, TOILE, -1.75, 1.75, 16); coque([[1, .152, .216], [1.045, .15, .214]], fonce(TOILE, .8));
    m.boite(.139, 1.29, -.1, .012, .05, .03, ROUGE);
    for (let i = 0; i < 12; i++) { const a = (i < 6 ? -1 : .28) + (i % 6) * .12, b = a + .12; m.plan([[a, 1.5], [b, 1.512], [b, 1.527], [a, 1.527]].map(([t, y]) => [.069 * Math.cos(t), y, .079 * Math.sin(t)]), teinte(['#34508c', '#f0efea', '#b5383f'][i % 3])); }      // liseré de drapeaux au col
    coque([[1.5, .05, .055], [1.58, .052, .055]], PEAU);
    // tête : mâchoire, joues, crâne, puis le visage en relief simple
    coque([[1.54, .03, .036, .035], [1.55, .062, .057, .022], [1.58, .085, .074, .008], [1.62, .093, .081, .002], [1.66, .096, .083], [1.71, .1, .084], [1.76, .1, .084]], PEAU, 0, 6.28319, 24);
    coque([[1.595, .06, .08, -.02], [1.64, .1, .088, -.008], [1.68, .106, .091, .002], [1.74, .108, .092, .002]], CHEVEUX, 1.12, 5.16);
    for (const e of [-1, 1]) {
      m.dome(0, 1.632, e * .087, .02, .038, .012, PEAU, 0, 10, 4); m.tige([.005, 1.612, e * .088], [.002, 1.64, e * .094], .009, .013, PEAU, 6);      // oreilles
      m.tige([.0915, 1.668, e * .022], [.0885, 1.668, e * .044], .0075, .006, teinte('#f3efe8'), 6); m.tige([.0975, 1.6675, e * .0315], [.0985, 1.6675, e * .0315], .0065, .0055, teinte('#3a2a20'), 8); m.dome(.0985, 1.6675, e * .0315, .001, .005, .005, teinte('#3a2a20'), 0, 8, 2);
      m.tige([.097, 1.691, e * .016], [.0945, 1.695, e * .034], .005, .005, teinte('#6d6058'), 5); m.tige([.0945, 1.695, e * .034], [.086, 1.689, e * .05], .005, .003, teinte('#6d6058'), 5);      // sourcils
      m.tige([.095, 1.628, e * .021], [.089, 1.602, e * .037], .0028, .0015, fonce(PEAU, .88), 5); m.dome(.07, 1.612, e * .043, .022, .02, .018, fonce(PEAU, 1.06), 0, 10, 4);      // ride du sourire et pommette
    }
    m.tige([.094, 1.68, 0], [.112, 1.638, 0], .008, .0125, PEAU, 8); m.dome(.106, 1.628, 0, .014, .014, .017, fonce(PEAU, 1.03), 0, 10, 4);      // nez
    for (let i = 0; i < 8; i++) { const P = k => { const t = (k / 8 - .5) * 2; return [.0945 - t * t * .0085, 1.594 + t * t * .012, t * .03]; }; const a = P(i), b = P(i + 1), g = (1 - ((i + .5) / 4 - 1) ** 2) * .011; m.plan([[a[0] + .002, a[1], a[2]], [b[0] + .002, b[1], b[2]], [b[0] + .003, b[1] + g, b[2]], [a[0] + .003, a[1] + g, a[2]]], teinte('#f6f2ea'), [1, 0, 0]); m.tige([a[0], a[1] - .002, a[2]], [b[0], b[1] - .002, b[2]], .0035, .0035, teinte('#a8604f'), 5); }      // sourire
    m.dome(0, 1.708, 0, .114, .108, .096, VESTE, 0, 20, 6); coque([[1.702, .1145, .0965], [1.722, .114, .096]], fonce(VESTE, .75)); m.plan([[.08, 1.728, -.084], [.17, 1.706, -.07], [.2, 1.7, -.036], [.206, 1.698, 0], [.2, 1.7, .036], [.17, 1.706, .07], [.08, 1.728, .084]], fonce(VESTE, 1.5), [.45, .8, 0]);      // casquette et visière
    for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) { const Q = (u, v) => [.055 - .1 * u + .01, 1.335 - v * .065, .294 + v * .024 - ((u - .5) ** 2) * .03]; m.plan([Q(i / 8, k / 6), Q((i + 1) / 8, k / 6), Q((i + 1) / 8, (k + 1) / 6), Q(i / 8, (k + 1) / 6)], DRAPEAUX.uk((i + .5) / 8, (k + .5) / 6), [0, .3, .95]); }      // drapeau sur la manche
    // bras droit le long du corps, bras gauche vers le brasero, pince à la main
    m.tige([0, 1.41, .2], [.02, 1.17, .29], .066, .062, VESTE, 9); m.tige([.02, 1.17, .29], [.1, .93, .3], .042, .034, PEAU, 8); m.tige([.1, .93, .3], [.13, .85, .29], .04, .025, PEAU, 7);
    m.tige([0, 1.41, -.2], [.07, 1.2, -.33], .066, .06, VESTE, 9); m.tige([.07, 1.2, -.33], [.12, 1.2, -.56], .042, .034, PEAU, 8); m.tige([.12, 1.2, -.56], [.13, 1.21, -.65], .04, .025, PEAU, 7); for (const e of [-.012, .012]) m.tige([.13 + e, 1.23, -.64], [.13 + e * 2, 1.17, -.92], .006, .006, ACIER, 4);
    return m.finir();
  },
  /** Desserte en inox à roulettes. */
  desserte() { const m = maille(); for (const y of [.2, .52, .86]) m.boite(0, y, 0, .85, .025, .5, fonce(ACIER, 1.2)); for (const x of [-.42, .42]) { for (const z of [-.24, .24]) { m.tige([x, .1, z], [x, .98, z], .014, .014, ACIER, 5); m.dome(x, 0, z, .04, .09, .025, NOIR, 0, 8, 3); } m.tige([x, .98, -.24], [x, .98, .24], .014, .014, ACIER, 5); } m.boite(-.15, .885, 0, .45, .05, .32, ACIER); return m.finir(); },

  // ── Parking et entrée ──────────────────────────────────────────
  /** Portail ouvert : pilier de béton d'un côté, vantail gris repoussé de l'autre. z = largeur du passage. */
  portail() { const m = maille(), BETON = teinte('#8f8a80'); m.boite(0, -.3, -2.3, .25, 1.9, .25, BETON); m.boite(0, .02, 0, .12, .03, 4.4, ACIER); m.boite(0, -.3, 2.4, .35, .75, .5, teinte('#a5886a')); m.boite(-.12, .15, 4.3, .08, 1.15, 3.6, teinte('#3b4045')); for (const y of [.15, 1.24]) m.boite(-.12, y, 4.3, .12, .07, 3.6, teinte('#4a5056')); m.tige([.3, 0, 2.9], [.3, 2.4, 2.9], .035, .035, ACIER, 5); m.boite(.3, 1.6, 2.9, .06, .5, .4, BLANC); return m.finir(); },
  palissade() { const m = maille(); planches(m, 0, .12, 0, .05, 1.75, 3.6, GRIS_BOIS, .14, hasard(21)); m.boite(-.06, .35, 0, .05, .1, 3.6, fonce(GRIS_BOIS, .7)); m.boite(-.06, 1.5, 0, .05, .1, 3.6, fonce(GRIS_BOIS, .7)); m.boite(.05, 0, 0, .2, .14, 3.6, BRUN); return m.finir(); },
  /** Pilier d'entrée, sa plaque et l'oriflamme vert d'eau. */
  entree() {
    const m = maille(), PIERRE = teinte('#8d877c'), EAU = teinte('#6fa398'), al = hasard(23); m.boite(0, -.3, 0, .45, 2.1, .45, PIERRE); m.dome(0, 1.8, 0, .24, .12, .24, PIERRE, 0, 8, 3); m.boite(.235, 1.15, 0, .02, .45, .32, EAU);
    for (let i = 0; i < 26; i++) m.boite(-.1 + al() * .1, (i % 3) * .28 - .1, .45 + i * .1, .3, .27, .3, fonce(PIERRE, .75 + al() * .4));
    m.tige([-.1, 1.7, 0], [-.1, 4.9, 0], .02, .012, ACIER, 5); for (let i = 0; i < 12; i++) { const y = 2.3 + i * .22, l = k => .5 * Math.sqrt(Math.max(0, 1 - ((k - 6) / 6.6) ** 2)) * (1 - k * .02); m.plan([[-.1, y, 0], [-.1, y, -l(i)], [-.1, y + .22, -l(i + 1)], [-.1, y + .22, 0]], EAU, [1, .2, 0]); }
    return m.finir();
  },
  poubelle(col = '#d8b52b') { const m = maille(), G = teinte('#33363a'); m.boite(0, .08, 0, .5, .9, .55, G); m.boite(0, .98, 0, .58, .07, .62, teinte(col)); for (const z of [-.24, .24]) m.dome(-.25, 0, z, .1, .18, .04, NOIR, 0, 8, 3); return m.finir(); },
  /** Chalet d'accueil en bois, toit de tôle verte. x = longueur, +z = côté chemin. */
  chalet() {
    const m = maille(); planches(m, 0, 0, 1.9, 7, 2.2, .08, PIN); planches(m, 0, 0, -1.9, 7, 2.2, .08, PIN2); for (const s of [-1, 1]) { planches(m, s * 3.5, 0, 0, .08, 2.2, 3.8, PIN); m.plan([[s * 3.5, 2.2, -1.9], [s * 3.5, 2.2, 1.9], [s * 3.5, 3.15, 0]], PIN2, [s, 0, 0]); }
    for (const s of [-1, 1]) for (let i = 0; i < 40; i++) { const x = -3.9 + i * .195; m.plan([[x, 2.02, s * 2.35], [x + .195, 2.02, s * 2.35], [x + .195, 3.2, 0], [x, 3.2, 0]], fonce(TOLE_VERTE, i % 2 ? 1 : .8), [0, .9, s * .43]); }
    m.boite(-2.4, .05, 1.96, .95, 2, .04, fonce(PIN, .62)); m.boite(-2.4, 1.2, 1.99, .6, .6, .02, VITRE); m.boite(.6, 1, 1.96, 2.6, .95, .03, NOIR); m.boite(.6, .93, 2.15, 2.8, .06, .45, CLAIR); m.boite(-2.4, 0, 2.5, 1.6, .12, 1, GRIS_BOIS);
    return m.finir();
  },
  mangeDebout() {
    const m = maille(); m.tige([0, 0, 0], [0, 1.08, 0], .03, .03, ACIER, 6); m.dome(0, 1.08, 0, .36, .04, .36, BLANC, 0, 14, 2); m.dome(0, 0, 0, .25, .04, .25, ACIER, 0, 12, 2);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + .4, x = Math.cos(a) * .8, z = Math.sin(a) * .8; m.boite(x, .72, z, .36, .04, .36, BLANC); m.boite(x + Math.cos(a) * .17, .76, z + Math.sin(a) * .17, .05, .3, .34, BLANC); for (const e of [-.15, .15]) for (const f of [-.15, .15]) m.tige([x + e * 1.25, 0, z + f * 1.25], [x + e, .72, z + f], .014, .014, ACIER, 4); }
    return m.finir();
  },
  /** Chalet des toilettes et de la douche. Façade vers +x, fenêtre à gauche de la porte. */
  sanitaires() {
    const m = maille(), al = hasard(4), F = 1.9, toit = z => 3.02 - Math.abs(z) * .23;
    for (let i = 0; i < 15; i++) m.boite(F, .22 + i * .135, 0, .09, .13, 4.7, fonce(PIN2, .84 + al() * .2)); m.plan([[F + .04, 2.24, -2.35], [F + .04, 2.24, 2.35], [F + .04, 2.5, 2.3], [F + .04, 3, 0], [F + .04, 2.5, -2.3]], PIN2, [1, 0, 0]);
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const z = s * (2.45 + i * .25), h = toit(z) - .1; m.boite(F, .05, z, .07, h, .235, fonce(PIN, .9 + al() * .2)); } planches(m, 0, .05, s * 3.85, 3.8, 2.02, .07, PIN); m.boite(F, .25, s * 2.36, .16, 2.15, .1, PIN2); }
    planches(m, -1.9, .05, 0, .07, 2.1, 7.7, PIN2, .3); m.boite(0, .1, 0, 3.6, 2, 7.5, fonce(PIN2, .7));
    for (const s of [-1, 1]) { m.plan([[-2.2, toit(0), 0], [2.35, toit(0), 0], [2.35, toit(4.15), s * 4.15], [-2.2, toit(4.15), s * 4.15]], fonce(TOLE, .72), [0, .97, s * .22]); m.tige([2.3, toit(0) - .09, 0], [2.3, toit(2.5) - .09, s * 2.5], .07, .07, CLAIR, 4); m.tige([2.3, toit(2.5) - .05, s * 2.5], [2.3, toit(4.1) - .05, s * 4.1], .05, .05, TOLE, 4); }
    const cadre = (z, y, l, h) => { m.boite(F + .06, y, z, .05, h, l, PIN); m.boite(F + .09, y + .08, z, .02, h - .16, l - .16, teinte('#c9ccc8')); for (let i = 1; i < 3; i++) m.boite(F + .11, y + h * i / 3 - .02, z, .02, .035, l - .1, PIN); for (let i = 1; i < 3; i++) m.boite(F + .11, y + .05, z - l / 2 + l * i / 3, .02, h - .1, .035, PIN); };
    cadre(1.15, 1.15, 1, 1.15); for (const z of [-.38, -1.27]) { m.boite(F + .05, .24, z, .06, 2.05, .86, PIN); cadre(z, 1.35, .7, .82); } m.boite(F + .13, 1.2, -.83, .04, .2, .04, ACIER); m.boite(F + .07, 2.42, 1.0, .1, .26, .16, NOIR);
    for (let i = 0; i < 9; i++) m.boite(F + .55 + (i - 4) * .11, .02, -.35, .1, .2, 3.4, fonce(GRIS_BOIS, .9 + al() * .2));
    return m.finir();
  },
  /** Cabane sur sa terrasse haute, matériel nautique dessous. +x = côté pelouse. */
  cabaneHaute() {
    const m = maille(), R = teinte('#7a4636'), O = teinte('#e0692f'), J = teinte('#e3a92f'); for (const x of [-2.2, 0, 2.2]) for (const z of [-1.9, 1.9]) m.boite(x, 0, z, .18, 2.7, .18, BRUN);
    for (let i = 0; i < 18; i++) m.boite(0, 2.7, -2.1 + i * .247, 5, .12, .235, fonce(GRIS_BOIS, i % 2 ? 1 : .9)); m.boite(2.5, 2.55, 0, .06, .25, 4.4, BLANC);
    planches(m, -1, 2.82, 0, 2.6, 1.9, 2.8, R, .25); for (const s of [-1, 1]) m.plan([[-2.5, 4.65, s * 1.7], [.6, 4.65, s * 1.7], [.6, 5.35, 0], [-2.5, 5.35, 0]], fonce(BRUN, .8), [0, .9, s * .4]); m.plan([[.31, 4.72, -1.4], [.31, 4.72, 1.4], [.31, 5.3, 0]], R, [1, 0, 0]); m.boite(.32, 3.5, .5, .04, .7, .8, VITRE);
    for (let i = 0; i < 28; i++) m.boite(2.45, 2.82, -2.1 + i * .155, .03, .9, .11, PIN2); m.boite(2.45, 3.7, 0, .07, .07, 4.4, PIN2);
    for (let i = 0; i < 16; i++) { const a = i * .3927, b = a + .3927; m.tige([2.53, 3.25 + Math.cos(a) * .32, 1.2 + Math.sin(a) * .32], [2.53, 3.25 + Math.cos(b) * .32, 1.2 + Math.sin(b) * .32], .08, .08, i % 4 < 2 ? BLANC : teinte('#3565a0'), 6); }
    m.boite(-1.6, 0, -1.2, 1.6, 2.2, 2, teinte('#2c5f9e')); for (let i = 0; i < 6; i++) m.boite(1.9, 1.3, -.9 + i * .3, .16, .55, .26, i % 3 ? O : teinte('#d9482b')); m.tige([1.9, 1.9, -1.2], [1.9, 1.9, 1], .02, .02, ACIER, 4);
    m.dome(.6, .25, 1.4, 1.5, .3, .36, J, 0, 14, 4); m.dome(.6, .62, 1.4, 1.5, .3, .36, O, 0, 14, 4);
    return m.finir();
  },
  /** Passerelle à rambardes : part du haut de la berge (origine) et descend vers +x. */
  passerelle(L, H) {
    const m = maille(), n = Math.round(L / .17), y = x => -H * Math.min(1, Math.max(0, x / (L - 1))), al = hasard(6); for (let i = 0; i < 6; i++) m.boite(-.6, .02, -.62 + i * .248, 1.1, .1, .235, fonce(CLAIR, .92 + al() * .14));
    for (let i = 0; i < n; i++) { const x = (i + .5) * L / n; m.boite(x, y(x), 0, .125, .05, 1.3, fonce(i % 3 ? GRIS_BOIS : CLAIR, .88 + al() * .16)); }
    for (const z of [-.66, .66]) { m.tige([0, -.1, z], [L - 1, -H - .1, z], .08, .08, PIN2, 4); m.tige([-.1, 1.02, z], [L - 1, .98 - H, z], .055, .055, CLAIR, 4); for (let i = 0; i <= 11; i++) { const x = (L - 1) * i / 11; m.boite(x, y(x) - .5, z, .08, 1.5, .08, PIN); } }
    return m.finir();
  },
  /** Petite passerelle plate entre la berge et un ponton. */
  planche(L) { const m = maille(), al = hasard(8); for (let i = 0; i < 6; i++) m.boite(0, 0, -.6 + i * .24, L, .06, .225, fonce(GRIS_BOIS, .85 + al() * .2)); for (const z of [-.75, .75]) m.tige([-L / 2 + .3, -1.4, z], [-L / 2 + .3, .85, z], .07, .06, BRUN); return m.finir(); },
  eolienne() {
    const m = maille(); m.tige([0, 0, 0], [0, 2.3, 0], .03, .03, ACIER, 6);
    for (let k = 0; k < 5; k++) { const a = k * 1.2566, P = i => { const f = i / 8 * Math.PI, r = .34 * Math.sin(f) + .02, b = a + i * .13; return [Math.cos(b) * r, 2.35 + .3 * (1 - Math.cos(f)), Math.sin(b) * r]; }; for (let i = 0; i < 8; i++) m.tige(P(i), P(i + 1), .035, .035, BLANC, 4); } return m.finir();
  },
  /** Portique métallique et coffre du ponton. */
  portique() { const m = maille(); for (const x of [-.7, .7]) for (const z of [-.5, .5]) m.boite(x, 0, z, .08, 4.2, .08, NOIR); for (const y of [1.2, 2.2, 4.1]) for (const z of [-.5, .5]) m.boite(0, y, z, 1.4, .07, .06, NOIR); for (const z of [-.5, .5]) { m.tige([-.7, 2.2, z], [.7, 3.2, z], .02, .02, NOIR, 4); m.tige([.7, 3.2, z], [-.7, 4.1, z], .02, .02, NOIR, 4); } m.boite(0, 1.28, 0, 1.6, .06, 1.2, GRIS_BOIS); m.boite(-2.4, 0, .3, 1.1, .85, .7, NOIR); return m.finir(); },
  canoe(col = '#e3a92f') { const m = maille(); m.dome(0, .02, 0, 2, .32, .4, teinte(col), 0, 20, 5); m.boite(0, .3, 0, 1.6, .05, .4, fonce(teinte(col), .5)); return m.finir(); },

  // ── Sur les postes ─────────────────────────────────────────────
  /** Saule pleureur : de vraies retombées de feuilles, hauteur h. */
  saule(h = 8, graine = 1) {
    const m = maille(), al = hasard(graine), V = [teinte('#7d9447'), teinte('#6a853c'), teinte('#93a552'), teinte('#587337')], R = h * .42;
    m.tige([0, -.3, 0], [.12, h * .34, .05], .3, .22, ECORCE2, 9); const tete = [.12, h * .34, .05];
    for (let b = 0; b < 13; b++) {
      const a = b * 2.4 + al() * .5, e = .45 + .55 * Math.sqrt((b + 1) / 13), S = [tete[0] + Math.cos(a) * R * e * .5, h * (.74 + al() * .16), tete[2] + Math.sin(a) * R * e * .5], F = [Math.cos(a) * R * e, h * (.62 + al() * .2), Math.sin(a) * R * e];
      m.tige(tete, S, .11, .045, ECORCE2, 5); m.tige(S, F, .045, .012, ECORCE2, 4);
      for (let s = 0; s < 170; s++) {      // touffes de feuilles le long des branches
        const t = al(), A = s % 3 ? S : tete, B = s % 3 ? F : S, q = al() * 6.28, d = al() * .5, x = A[0] + (B[0] - A[0]) * t + Math.cos(q) * d, y = A[1] + (B[1] - A[1]) * t + (al() - .25) * .6, z = A[2] + (B[2] - A[2]) * t + Math.sin(q) * d, l = .22 + al() * .16, lx = Math.cos(q) * l, lz = Math.sin(q) * l;
        m.plan([[x, y, z], [x + lx * .5 - lz * .14, y + .02, z + lz * .5 + lx * .14], [x + lx, y - l * .6, z + lz], [x + lx * .5 + lz * .14, y - .02, z + lz * .5 - lx * .14]], fonce(V[al() * 4 | 0], .75 + al() * .45), [lx, .8, lz]);
      }
      for (let s = 0; s < 40; s++) {      // rameaux tombants, feuilles fines alternées
        const t = al(), sur = al() < .4 ? tete.map((v, j) => v + (S[j] - v) * (.3 + t * .7)) : S.map((v, j) => v + (F[j] - v) * t), g = al() * 6.28, d = al() * R * .3, x0 = sur[0] + Math.cos(g) * d, z0 = sur[2] + Math.sin(g) * d, y0 = sur[1] + (al() - .1) * .7, bas = Math.max(.7 + al() * 1.7, y0 - h * (.34 + al() * .4)), n = Math.ceil((y0 - bas) / .13), c = V[al() * 4 | 0], o = al() * 6.28;
        for (let i = 0; i < n; i++) { const y = y0 - i * .13, w = Math.min(1, i * .1), x = x0 + Math.cos(o) * .3 * w, z = z0 + Math.sin(o) * .3 * w, q = o + i * 2.2 + al(), lx = Math.cos(q), lz = Math.sin(q), l = .09 + al() * .05, k = fonce(c, .75 + al() * .45); m.plan([[x, y, z], [x + lx * l * .5 - lz * .013, y - l * .55, z + lz * l * .5 + lx * .013], [x + lx * l * .7, y - l * 1.35, z + lz * l * .7], [x + lx * l * .45 + lz * .013, y - l * .7, z + lz * l * .45 - lx * .013]], k, [lx * .5, .75, lz * .5]); }
      }
    }
    return m.finir();
  },
  /** Gros tronc de peuplier, un peu penché, avec lierre au pied. */
  tronc(r = .3, h = 9, penche = .06, lierre = 0) {
    const m = maille(), al = hasard(Math.round(r * 100) + h); let p = [0, -.4, 0]; for (let i = 1; i <= 5; i++) { const t = i / 5, q = [penche * h * t * t + (al() - .5) * .08, h * t, (al() - .5) * .1]; m.tige(p, q, r * (1.18 - .75 * (t - .2)) * (i === 1 ? 1.25 : 1), r * (1.18 - .75 * t), fonce(ECORCE, .9 + al() * .15), 10); p = q; }
    for (let i = 0; i < lierre * 520; i++) { const a = al() * 6.28, y = al() * al() * 2.6, d = r * 1.15 + al() * .22 * (1.6 - y * .4), x = Math.cos(a) * d + penche * y * y / h, z = Math.sin(a) * d, s = .03 + al() * .04; m.plan([[x, y - s, z], [x + Math.sin(a) * s, y, z - Math.cos(a) * s], [x, y + s, z], [x - Math.sin(a) * s, y, z + Math.cos(a) * s]], fonce(LIERRE, .7 + al() * .7), [Math.cos(a) * .8, .5, Math.sin(a) * .8]); }
    return m.finir();
  },
  souche(r = .3, h = .55) { const m = maille(), al = hasard(r * 100); m.tige([0, -.4, 0], [.02, h, 0], r * 1.35, r, ECORCE2, 10); m.dome(.02, h - .01, 0, r, .02, r, COUPE, 0, 12, 2); for (let i = 0; i < 6; i++) { const a = i * 1.05 + al(); m.tige([Math.cos(a) * r, .12, Math.sin(a) * r], [Math.cos(a) * r * 2.3, -.12, Math.sin(a) * r * 2.3], r * .3, .03, ECORCE2, 5); } return m.finir(); },
  buches() { const m = maille(), al = hasard(12); for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j; i++) { const x = -1 + i * .33 + j * .16, y = .15 + j * .27, r = .13 + al() * .035, z = (al() - .5) * .15; m.tige([x, y, -.55 + z], [x, y, .55 + z], r, r, fonce(ECORCE, 1.1), 9); for (const e of [-.56, .56]) m.plan(Array.from({ length: 9 }, (_, k) => [x + Math.cos(k * .698) * r, y + Math.sin(k * .698) * r, e + z]), COUPE, [0, 0, Math.sign(e)]); } return m.finir(); },
  /** Poteau de bois du poste 6, avec sa planchette. */
  poteau() { const m = maille(); m.tige([0, -.4, 0], [-.28, 1.25, 0], .09, .08, GRIS_BOIS, 7); m.boite(-.27, .98, .02, .42, .2, .05, fonce(GRIS_BOIS, 1.15)); return m.finir(); },
  /** Herbier de surface (potamot) : feuilles flottantes. */
  potamot(l = 7, e = 4, nb = 420, graine = 3) { const m = maille(), al = hasard(graine), C = [teinte('#a59a4c'), teinte('#8c9a4a'), teinte('#74883f'), teinte('#b9a766')]; for (let i = 0; i < nb; i++) { const g = Math.floor(al() * 9), x = ((g % 3) / 3 - .35 + al() * .42) * l, z = (Math.floor(g / 3) / 3 - .35 + al() * .42) * e, a = al() * 6.28, L = .07 + al() * .09, w = L * .3, c = Math.cos(a), s = Math.sin(a); m.plan([[x - c * L, 0, z - s * L], [x - s * w, .004, z + c * w], [x + c * L, 0, z + s * L], [x + s * w, .004, z - c * w]], fonce(C[al() * 4 | 0], .8 + al() * .4), [0, 1, 0]); } return m.finir(); },
};

// ── Zone d'accueil ───────────────────────────────────────────────
// Repère de l'abri : u = le long de la clôture (vers l'est du site), n = vers le lac.
const O = [-366.5, -64.5], CAP = .735, UX = Math.cos(CAP), UZ = Math.sin(CAP);
export const enAccueil = (u, n) => ({ x: O[0] + u * UX + n * UZ, z: O[1] + u * UZ - n * UX });
const LAC = CAP - Math.PI / 2;
export const ACCUEIL = {
  cap: CAP, lac: LAC, passerelle: { u: 11.3, n: 3.6, longueur: 10.9 }, oeil: enAccueil(-1.5, -13), regard: enAccueil(4.5, 2), centre: enAccueil(5, 4),
  /** [forme, u, n, cap ajouté, options…] : posés sur le sol */
  objets: [
    ['abri', 0, 0, 0], ['chalet', 18.4, -1, 0], ['brasero', 7.6, 2.3, 0], ['desserte', 9.3, 2.5, 0], ['mangeDebout', 13, -3.6, .3], ['mangeDebout', 9.6, -3.2, 1.1], ['table', -11, -8, .4], ['table', 23.5, 1.4, .1], ['canoe', -8.5, 1.4, .25], ['canoe', -9.2, 2.4, .1, '#d9702c'],
    ['cabaneHaute', -14.5, -5.5, 1.1],
  ],
  /** Therycook à côté du brasero, tourné vers la pelouse ; vue = d'où on le regarde. */
  therycook: { u: 6.45, n: 2.15, vue: [5.7, -1.7] },
  drapeaux: [['uk', -2.6], ['nl', 0], ['us', 2.6]],
  sanitaires: { x: -388.6, z: -55.5, cap: 1.43 },
  arbre: { x: -383.5, z: -56.5 },
  saules: [[-358.6, -47.4, 7.5, 2], [-354, -43.6, 8.5, 3]],
  /** Chemin de gravier depuis le parking, puis la terrasse de gravier sous l'abri. */
  chemin: [[-404, -21], [-401, -32], [-393, -43], [-384, -50], [-374, -52.5], [-364, -54.5], [-357, -58.5]],
};

// ── Postes : f = mètres depuis le bord de l'eau (négatif = sur la berge), c = mètres vers la droite ──
export const DECOR_POSTES = {
  1: { large: 3.4, panneau: [-4.2, 4.4], objets: [['buches', -7.4, -4.6, .6], ['tronc', -6.2, -4.1, 0, .3, 10, .05, .2], ['tronc', -4.2, 4.6, .5, .2, 10, .05, 0], ['tronc', -3.4, 5.6, 1.4, .15, 9, .1, 0], ['tronc', -4.6, 7.4, 2, .17, 9, -.04, 0]], potamot: [[5, 9], [4, -8]], buissons: [[-1.5, 4, 1.6], [-1.6, -3.8, 1.5], [-3, 7, 2], [-2.5, -6.5, 2.4]], biwy: [-13, 4] },
  2: { large: 6, panneau: [-4.6, -3.6], objets: [['saule', -4.6, -3.9, 0, 8, 1], ['table', -4.4, 2.6, .5], ['tronc', -1.6, 4.6, 0, .19, 10, .05, 0], ['tronc', -1.2, 5.3, 1, .17, 10, .06, 0], ['tronc', -1.7, 6, 2.2, .18, 10, -.03, 0], ['tronc', -3.8, 8.3, 0, .42, 11, .04, .8]], potamot: [], buissons: [[-1.4, 7.2, 1.7], [-1.2, -7.4, 1.8]], biwy: [-13.5, 6] },
  3: { large: 7, panneau: [-4.6, 6.2], objets: [['tronc', -4.6, 6.5, 0, .3, 11, .02, .7], ['tronc', -3.6, 5, 2.6, .22, 10, .12, .5], ['tronc', -5, 9, 0, .2, 10, .08, 0]], potamot: [[6, 0], [5, 7], [7, -7]], buissons: [[-1.2, -5.8, 2.6], [-1.6, -8, 3.4], [-1, -3.9, 1.5], [-3, 6.2, 1.5], [-.9, 3.1, .8]], biwy: [-13, -4] },
  4: { large: 6.5, panneau: [-2.4, 4.6], objets: [['souche', -1.3, -4.4, 0, .3, .35], ['souche', -1, -2.3, 1, .27, .6], ['tronc', -.9, 1.9, 0, .09, .75, 0, 0], ['tronc', -2.4, 5, 0, .42, 11, .03, .15], ['tronc', -2.8, 6.4, .4, .3, 10, .12, .2]], potamot: [[7, -5]], buissons: [[-1.6, -8.5, 3], [-3, -10.5, 4], [-1, 3.2, .7]], joncs: [[-.7, 2.9]], biwy: [-13, -5] },
  5: { large: 5, panneau: [-3, 5.4], objets: [['tronc', -3, 5.8, 0, .25, 10, .06, .1], ['tronc', -3.4, 7, 1.7, .22, 10, .14, 0], ['tronc', -4, -5.4, 0, .22, 11, -.05, .3], ['tronc', -3, -6.6, 1, .2, 11, .06, .4], ['tronc', -2.8, -8.2, 2, .25, 11, .04, .4], ['tronc', -5.6, -3.7, 0, .06, 5, .02, 0]], potamot: [], buissons: [[-.9, -2.7, 1.5], [-2.6, 9, 3], [-1.4, 7.4, 2]], biwy: [-12.5, 5] },
  6: { large: 10, plage: true, objets: [['poteau', -1.5, 3.4, .5], ['table', -8.6, 2.4, .15], ['souche', -1.1, -1.9, 0, .13, .32], ['tronc', -5, 10.5, 0, .22, 11, -.08, .1], ['tronc', -5.4, 11.8, 0, .25, 11, .05, .2], ['tronc', -6.4, 11.2, 0, .2, 10, .03, 0], ['tronc', -5, -10.5, 1.5, .24, 11, .08, 0], ['tronc', -5.4, -12.2, 0, .22, 11, .03, 0]], potamot: [[7, 3], [8, 11], [6, -5]], buissons: [[-1.6, -6.4, 1.5], [-2.2, -9.3, 2.2]], joncs: [[-2.5, -8.4], [-3, -10]], biwy: [-9.5, 8.4] },
  9: { large: 5, objets: [['souche', -2.6, 3.6, 0, .28, .5], ['table', -6.5, -4.2, .15]], potamot: [], buissons: [[-1.2, 5.5, 1.6]], joncs: [[-1.4, 4.4], [-1.6, 6]], biwy: [-13, -4.5] },
  10: { large: 6, objets: [['tronc', -1.7, -3.6, 0, .25, 10, .05, .1], ['tronc', -1.4, -4.2, 3, .2, 10, .1, .1], ['tronc', -1.9, -4.8, 3.4, .13, 9, .15, 0], ['table', -7.5, 8.6, .4]], potamot: [], buissons: [[-1, 4.2, 1.5], [-3.6, 9.5, 4]], joncs: [[-.6, 3.4], [-.5, 5.2]], biwy: [-6.5, 5.6] },
};
/** Le chemin qui fait le tour du lac et relie les postes : trouées du laser, photo aérienne de l'IGN
 *  et positions des photos ; sous les arbres, tracé au plus plat entre deux points connus. Boucle fermée. */
export const CHEMIN = [      // du poste 1 au poste 6, pointe ouest, postes 10 et 9, parking, accueil, rive sud, pointe est
  [478, 164], [466, 159], [452, 152], [438, 142], [424, 131], [410, 120], [396, 110], [382, 99], [368, 89], [354, 77], [340, 65], [326, 57], [312, 49], [298, 40],
  [285, 31], [271, 20], [257, 9], [243, -4], [229, -12], [215, -17], [201, -25], [189, -38], [177, -46], [163, -53], [149, -59], [135, -66], [121, -73], [107, -78],
  [93, -83], [79, -88], [65, -94], [51, -99], [37, -104], [23, -112], [9, -121], [-5, -128], [-19, -135], [-33, -143], [-41, -155], [-50, -165], [-64, -170], [-78, -178],
  [-92, -186], [-106, -190], [-120, -196], [-134, -201], [-148, -207], [-162, -212], [-176, -214], [-190, -220], [-204, -222], [-218, -225], [-232, -230], [-246, -234], [-260, -238], [-274, -241],
  [-288, -243], [-302, -246], [-316, -249], [-330, -252], [-344, -253], [-358, -255], [-372, -258], [-386, -261], [-400, -265], [-414, -266], [-428, -268], [-442, -266], [-455, -261], [-469, -263],
  [-483, -263], [-497, -264], [-511, -258], [-523, -245], [-527, -231], [-521, -217], [-516, -204], [-513, -190], [-506, -176], [-499, -162], [-491, -149], [-480, -135], [-468, -121], [-454, -113],
  [-445, -108], [-438, -94], [-429, -83], [-425, -71], [-417, -57], [-407, -45], [-401, -34], [-391, -40], [-377, -42], [-363, -37], [-349, -32], [-335, -33], [-321, -26], [-307, -21],
  [-294, -16], [-280, -10], [-266, -2], [-252, 6], [-238, 15], [-224, 22], [-210, 29], [-196, 34], [-182, 39], [-168, 44], [-154, 48], [-140, 52], [-126, 56], [-112, 59],
  [-98, 62], [-84, 67], [-70, 70], [-56, 73], [-42, 76], [-28, 78], [-14, 81], [0, 86], [14, 90], [28, 94], [42, 97], [56, 102], [70, 106], [84, 112],
  [98, 119], [111, 124], [125, 129], [139, 137], [153, 145], [167, 153], [181, 159], [195, 165], [209, 170], [223, 174], [237, 180], [251, 185], [265, 193], [279, 199],
  [293, 204], [307, 209], [321, 213], [335, 218], [349, 225], [363, 232], [377, 238], [391, 244], [405, 249], [419, 255], [433, 260], [447, 264], [461, 266], [473, 262],
  [474, 249], [473, 236], [477, 223], [487, 209], [491, 195], [486, 181], [482, 169],
];
/** Parking : [forme, x, z, cap, options…]. */
export const ENTREE = {
  gravier: [[-411, -18, 9], [-412, -8, 8], [-405, -14, 6]],
  objets: [['portail', -408.4, 2, 1.5708], ['palissade', -421, -7, 0], ['palissade', -421.4, -14, .08], ['entree', -400.6, 112, 1.75], ['poubelle', -409.6, 108, 1.2], ['poubelle', -410.1, 109, 1.2, '#2b2d30']],
};
