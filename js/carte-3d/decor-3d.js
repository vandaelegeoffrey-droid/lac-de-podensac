// ================================================================
// Décor du lac en 3D : formes et couleurs des arbres, algues, rochers…
// placés dans l'admin (voir decor.js). Repère de la scène : y accentué
// (× exag) sous l'eau, x et z en mètres.
// ================================================================
import { BufferGeometry, BufferAttribute, Mesh, InstancedMesh, DoubleSide, Matrix4, Quaternion, Euler, Vector3 } from './three-r188.min.js?v=20261224e';
import { TYPES } from './decor.js?v=20261225m';

/** Tirage répétable : un élément garde la même allure d'une visite à l'autre. */
export function hasard(id) {
  let s = 2166136261; for (const c of id) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822519); s = Math.imul(s ^ (s >>> 13), 3266489917); return ((s ^= s >>> 16) >>> 0) / 4294967296; };
}
/** Assemble des morceaux de surface : position, normale et une donnée `d` (usage selon la matière). */
export function maille() {
  const p = [], n = [], d = [], ix = [];
  return {
    get nb() { return p.length / 3; },
    point(x, y, z, nx, ny, nz, a = 0, b = 0) { p.push(x, y, z); n.push(nx, ny, nz); d.push(a, b); return p.length / 3 - 1; },
    face(...i) { ix.push(...i); },
    /** Donne la même matière à tous les points ajoutés depuis `k`. */
    marquer(k, code) { for (; k < p.length / 3; k++) { d[k * 2] = code; d[k * 2 + 1] = 0; } },
    finir() {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
      g.setAttribute('donnee', new BufferAttribute(new Float32Array(d), 2)); g.setIndex(new BufferAttribute(new Uint32Array(ix), 1));
      return g;
    },
  };
}
/** Tube de rayon variable le long d'une suite de points : tronc, branche ou racine. */
export function tube(m, pts, rayons, cotes) {
  const T = new Vector3(), A = new Vector3(), B = new Vector3(); let long = 0;
  pts.forEach((q, i) => {
    T.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
    if (!i) A.set(Math.abs(T.y) > .8 ? 1 : 0, Math.abs(T.y) > .8 ? 0 : 1, 0);      // le repère suit la branche, sans se vriller
    A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A);
    if (i) long += q.distanceTo(pts[i - 1]);
    for (let c = 0; c <= cotes; c++) {
      const g = c / cotes * Math.PI * 2, x = Math.cos(g), y = Math.sin(g), nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y, r = rayons[i];
      const k = m.point(q.x + nx * r, q.y + ny * r, q.z + nz * r, nx, ny, nz, c / cotes * Math.max(3, Math.round(rayons[0] * 60)), long * 9);
      if (i && c) m.face(k - cotes - 2, k - cotes - 1, k - 1, k - 1, k - cotes - 1, k);
    }
  });
}
/** Arbre mort de hauteur 1, sans feuilles : tronc noueux, branches cassées qui remontent, racines. */
function arbre(al, racines) {
  const m = maille(), H = new Vector3();
  const pousser = (base, dir, long, r0, niveau) => {
    const n = niveau ? 4 : 8, pts = [base.clone()], ray = [r0 * (niveau ? 1 : 1.5)], d = dir.clone();
    for (let i = 1; i <= n; i++) {
      d.x += (al() - .5) * (niveau ? .5 : .13); d.z += (al() - .5) * (niveau ? .5 : .13); d.y += niveau ? .13 : 0; d.normalize();
      pts.push(pts[i - 1].clone().addScaledVector(d, long / n)); ray.push(r0 * (1 - i / n * (niveau > 1 ? .85 : .74)));
    }
    tube(m, pts, ray, niveau ? (niveau > 1 ? 4 : 6) : 10);
    if (niveau > 2) return;
    const combien = niveau === 0 ? 11 : niveau === 1 ? 5 : 2;
    for (let b = 0; b < combien; b++) {
      const t = niveau ? .3 + .68 * (b + al()) / combien : .26 + .72 * (b + al() * .7) / combien, i = Math.min(n - 1, t * n | 0), f = t * n - i;
      const g = b * 2.4 + al() * 1.2, ecart = niveau ? .75 : 1.15 - t * .5;
      H.copy(pts[i]).lerp(pts[i + 1], f);
      const axe = pts[i + 1].clone().sub(pts[i]).normalize(), dd = new Vector3(Math.cos(g), .1, Math.sin(g)).multiplyScalar(ecart).add(axe.multiplyScalar(.6)).normalize();
      pousser(H.clone(), dd, long * (niveau ? .5 : .5 - t * .2) * (.55 + al() * .6), (ray[i] * (1 - f) + ray[i + 1] * f) * .56, niveau + 1);
    }
  };
  pousser(new Vector3(0, -.03, 0), new Vector3((al() - .5) * .12, 1, (al() - .5) * .12), 1, .034, 0);
  for (let i = 0; i < racines; i++) {
    const g = i / racines * 6.283 + al() * .5, c = Math.cos(g), s = Math.sin(g), l = .06 + al() * .08;
    tube(m, [new Vector3(c * .015, .05, s * .015), new Vector3(c * .05, .012, s * .05), new Vector3(c * l, -.02 - al() * .015, s * l), new Vector3(c * l * 1.5, -.06, s * l * 1.5)], [.024, .015, .008, .002], 6);
  }
  return m.finir();
}
/** Souche de largeur 1 : pied évasé, coupe irrégulière et grosses racines. */
function souche(al) {
  const m = maille(), N = 22, haut = .5 + al() * .25, dent = Array.from({ length: N }, () => al() * .09), nervure = g => 1 + .1 * Math.sin(g * 5 + 1) + .05 * Math.sin(g * 9);
  const anneaux = [[-.12, .4], [.03, .3], [.16, .235], [.32, .21], [1, .2]];
  anneaux.forEach(([y, r], i) => { for (let c = 0; c <= N; c++) {
    const g = c / N * 6.2832, q = r * nervure(g), k = m.point(Math.cos(g) * q, y === 1 ? haut + dent[c % N] : y * (haut / .55), Math.sin(g) * q, Math.cos(g), .25, Math.sin(g), c / N * 14, y * 4);
    if (i && c) m.face(k - N - 2, k - 1, k - N - 1, k - N - 1, k - 1, k);
  } });
  const centre = m.point(0, haut - .05, 0, 0, 1, 0, -1, 0);
  for (let c = 0; c <= N; c++) { const g = c / N * 6.2832, q = .2 * nervure(g), k = m.point(Math.cos(g) * q, haut + dent[c % N], Math.sin(g) * q, 0, 1, 0, -1, q * 5); if (c) m.face(centre, k, k - 1); }
  for (let i = 0; i < 7; i++) {
    const g = i * .9 + al() * .5, c = Math.cos(g), s = Math.sin(g), l = .42 + al() * .22, t = (al() - .5) * .3;
    tube(m, [new Vector3(c * .14, .16, s * .14), new Vector3(c * .28, .07, s * .28), new Vector3(c * l - s * t * .5, .02, s * l + c * t * .5), new Vector3(c * l * 1.35 - s * t, -.09, s * l * 1.35 + c * t)], [.09, .07, .045, .012], 7);
  }
  return m.finir();
}
/** Tas de rochers de largeur 1. */
function rochers(al) {
  const m = maille(), LA = 12, LO = 20;
  for (let q = 0; q < 8; q++) {
    const g = q * 2.4, e = q ? .16 + .24 * Math.sqrt(q / 8) : 0, r = q ? .09 + al() * .1 : .24, f = [al() * 9, al() * 9, al() * 9], ap = [.8 + al() * .5, .55 + al() * .3, .8 + al() * .5];
    for (let i = 0; i <= LA; i++) for (let j = 0; j <= LO; j++) {
      const a = i / LA * Math.PI, b = j / LO * 6.2832, x = Math.sin(a) * Math.cos(b), y = Math.cos(a), z = Math.sin(a) * Math.sin(b);
      const d = 1 + .16 * Math.sin(x * 3 + f[0]) * Math.cos(z * 3.4 + f[1]) + .1 * Math.sin(y * 5 + z * 4 + f[2]), plat = v => Math.sign(v) * Math.pow(Math.abs(v), .8);
      const k = m.point(Math.cos(g) * e + plat(x) * d * r * ap[0], plat(y) * d * r * ap[1] + r * .2, Math.sin(g) * e + plat(z) * d * r * ap[2], x, y, z, q * 3.1, 0);
      if (i && j) m.face(k - LO - 2, k - LO - 1, k - 1, k - 1, k - LO - 1, k);
    }
  }
  return m.finir();
}
/** Barque de longueur 1, bordages en bois et bancs, à fond plat. */
function barque() {
  const m = maille(), N = 18, prof = [[1, .13], [.86, .07], [.7, .012], [0, 0], [-.7, .012], [-.86, .07], [-1, .13]];
  const large = t => .19 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t), 2.6)), .75) * (t < 0 ? 1 - .22 * t * t : 1);
  for (const [ep, sens] of [[0, 1], [.012, -1]]) for (let i = 0; i <= N; i++) {
    const t = i / N * 2 - 1, l = Math.max(.002, large(t) - ep), releve = .05 * Math.max(0, t) ** 3 + .015 * t * t;
    prof.forEach(([u, h], j) => {
      const k = m.point(t * .5, h + releve + ep * (Math.abs(u) < .8 ? 1 : 0), u * l, 0, -sens * (Math.abs(u) < .75 ? 1 : .15), sens * Math.sign(u) * (Math.abs(u) < .75 ? 0 : 1), t * 6 + 10, j * 1.4 + 20);
      if (i && j) m.face(k - 8, k - 7, k - 1, k - 1, k - 7, k);
    });
  }
  const planche = (x0, x1, y, l) => { const k = m.nb; for (const [x, z] of [[x0, -l], [x1, -l], [x1, l], [x0, l]]) m.point(x, y, z, 0, 1, 0, z * 20 + 10, x * 30 + 40); m.face(k, k + 2, k + 1, k, k + 3, k + 2); };
  planche(-.3, -.22, .1, .155); planche(.02, .1, .1, .175); planche(-.5, -.44, .135, .145);
  for (const s of [-1, 1]) {      // plat-bord
    const pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N * 2 - 1; return new Vector3(t * .5, .135 + .05 * Math.max(0, t) ** 3 + .015 * t * t, s * large(t)); });
    tube(m, pts, pts.map(() => .008), 5);
  }
  return m.finir();
}
/** Boîte orientée selon les axes ; `d` : teinte de départ. */
function boite(m, x0, x1, y0, y1, z0, z1, d = 0) {
  const s = [[x0, x1], [y0, y1], [z0, z1]];
  for (let a = 0; a < 3; a++) for (const c of [0, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, n = [0, 0, 0]; n[a] = c ? 1 : -1; const k = m.nb;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = []; q[a] = s[a][c]; q[u] = s[u][i]; q[v] = s[v][j]; m.point(...q, ...n, d + (a === 0 ? q[2] : q[2] * 6), q[0] * 3); }
    if (c) m.face(k, k + 1, k + 2, k, k + 2, k + 3); else m.face(k, k + 2, k + 1, k, k + 3, k + 2);
  }
}
const LARGEUR_PONTON = 2.4;
/**
 * Ponton flottant du lac, en mètres, d'après la photo et la description de Geoffrey : flotteurs carrés, cadre en
 * aluminium, dessus en plastique crème, lisse de bois sur les côtés. Amarré à la berge : rien ne descend au fond.
 * `donnee.x` : 1 flotteur, 2 aluminium, 3 plastique crème, 4 bois.
 */
function ponton(long) {
  const m = maille(), L = long / 2, W = LARGEUR_PONTON / 2, piece = (code, ...b) => { const k = m.nb; boite(m, ...b); m.marquer(k, code); };
  const NX = Math.max(1, Math.round(long / 1.2)), px = (long - .1) / NX;
  for (let i = 0; i < NX; i++) for (const s of [-1, 1]) piece(3, -L + .05 + i * px + .006, -L + .05 + (i + 1) * px - .006, -.05, -.02, s > 0 ? .006 : -W + .05, s > 0 ? W - .05 : -.006);      // dalles
  for (const s of [-1, 1]) {
    piece(2, -L, L, -.17, -.012, s * W - (s > 0 ? .05 : 0), s * W + (s > 0 ? 0 : .05)); piece(2, s * L - (s > 0 ? .05 : 0), s * L + (s > 0 ? 0 : .05), -.17, -.012, -W, W);      // cadre
    piece(4, -L + .05, L - .05, -.13, -.03, s > 0 ? W : -W - .045, s > 0 ? W + .045 : -W);
  }
  for (let i = 1; i < NX; i++) piece(2, -L + .05 + i * px - .03, -L + .05 + i * px + .03, -.12, -.05, -W, W);
  piece(2, -L, L, -.12, -.05, -.03, .03);
  // flotteurs : cubes aux arêtes arrondies, sur trois rangs
  const nx = Math.max(2, Math.floor(long / .62)), C = .27, LA = 14, LO = 24, carre = v => Math.sign(v) * Math.pow(Math.abs(v), .22);
  for (let i = 0; i < nx; i++) for (const r of [-1, 0, 1]) {
    const x = -L + (i + .5) * long / nx, z = r * (W - C - .06), k0 = m.nb;
    for (let a = 0; a <= LA; a++) for (let b = 0; b <= LO; b++) {
      const u = a / LA * Math.PI, v = b / LO * 6.2832, X = Math.sin(u) * Math.cos(v), Y = Math.cos(u), Z = Math.sin(u) * Math.sin(v), q = carre(Math.sin(u));
      const n = new Vector3(X ** 3, Y ** 3, Z ** 3).normalize(), k = m.point(x + q * carre(Math.cos(v)) * C, -.32 + carre(Y) * .2, z + q * carre(Math.sin(v)) * C, n.x, n.y, n.z);
      if (a && b) m.face(k - LO - 2, k - LO - 1, k - 1, k - 1, k - LO - 1, k);
    }
    m.marquer(k0, 1);
  }
  return m.finir();
}
/** Carcasse de voiture des années 50, longueur 1 : capot et malle bombés, ailes rondes, toit, vitres disparues. */
function voiture() {
  const m = maille(), lisse = (t, l) => { let i = 1; while (i < l.length - 1 && t > l[i][0]) i++; const [a, u] = l[i - 1], [b, v] = l[i], q = Math.min(1, Math.max(0, (t - a) / (b - a))); return u + (v - u) * q * q * (3 - 2 * q); };
  // profils le long de la caisse (0 = arrière, 1 = calandre) : dessus, demi-largeur
  const dessus = t => lisse(t, [[0, .1], [.05, .165], [.2, .215], [.34, .225], [.68, .225], [.8, .22], [.94, .195], [1, .13]]);
  const large = t => lisse(t, [[0, .1], [.08, .135], [.3, .165], [.65, .162], [.85, .12], [1, .075]]);
  const N = 30, TOUR = 14;
  for (let i = 0; i <= N; i++) {            // caisse ouverte au-dessus, là où se trouve l'habitacle
    const t = i / N, y1 = dessus(t), l = large(t), x = t - .5, trou = t > .27 && t < .66;
    for (let c = 0; c <= TOUR; c++) {
      const g = c / TOUR * Math.PI, cz = Math.cos(g), z = Math.sign(cz) * Math.pow(Math.abs(cz), .45) * l, haut = Math.pow(Math.sin(g), .5);
      const y = trou && Math.abs(cz) < .8 ? y1 - .02 : .05 + (y1 - .05) * haut;
      const zz = trou && Math.abs(cz) < .8 ? Math.sign(cz || 1) * l * .93 : z;
      const k = m.point(x, y, zz, 0, .25 + Math.sin(g) * .75, cz, x * 5 + 3, y * 9);
      if (i && c) { const milieu = trou && c > 3 && c <= TOUR - 3 && t > .29; if (!milieu) m.face(k - TOUR - 2, k - 1, k - TOUR - 1, k - TOUR - 1, k - 1, k); }
    }
  }
  boite(m, -.46, .47, .045, .06, -.12, .12, 3);                       // plancher
  // toit bombé et montants
  const T0 = -.27, T1 = .13, NT = 12;
  for (let i = 0; i <= NT; i++) for (let c = 0; c <= 10; c++) {
    const u = i / NT, v = c / 10 * 2 - 1, bord = Math.pow(1 - Math.pow(Math.abs(u * 2 - 1), 4), .5), k = m.point(T0 + (T1 - T0) * u, .33 + .045 * bord * (1 - .55 * v * v), v * (.118 + .012 * bord), (u - .5) * .8, 1, v * .6, u * 3 + .5, v * 2);
    if (i && c) m.face(k - 12, k - 11, k - 1, k - 1, k - 11, k);
  }
  for (const s of [-1, 1]) for (const [bx, hx] of [[-.32, T0 + .02], [-.1, -.09], [.02, .02], [.19, T1 - .02]]) tube(m, [new Vector3(bx, .2, s * (bx < -.3 ? .132 : .152)), new Vector3((bx + hx) / 2 + (hx - bx) * .06, .28, s * .138), new Vector3(hx, .345, s * .119)], [.011, .009, .01], 6);
  for (const s of [-1, 1]) tube(m, Array.from({ length: 9 }, (_, i) => { const u = i / 8, b = Math.pow(1 - Math.pow(Math.abs(u * 2 - 1), 4), .5); return new Vector3(T0 + (T1 - T0) * u, .33 + .02 * b, s * (.118 + .012 * b)); }), Array(9).fill(.008), 5);      // gouttières
  // ailes, roues, phares
  for (const s of [-1, 1]) for (const [x, r, e] of [[.3, .105, .055], [-.29, .1, .05]]) {
    const z = s * (x > 0 ? .125 : .15);
    for (let i = 0; i <= 10; i++) for (let c = 0; c <= 14; c++) {
      const a = i / 10 * Math.PI / 2, g = c / 14 * Math.PI, X = Math.cos(g) * Math.cos(a), Y = Math.sin(g) * Math.cos(a), Z = Math.sin(a);
      const k = m.point(x + X * r * 1.28, .07 + Y * r * 1.08, z + s * Z * e, X, Y, s * Z, X * 2 + 7, Y * 3);
      if (i && c) m.face(k - 16, k - 15, k - 1, k - 1, k - 15, k);
    }
    const jante = [[0, .03], [.012, .031], [.012, .052], [.03, .056], [.034, .066], [.028, .074], [0, .076], [-.02, .072]];
    jante.forEach(([dz, rr], i) => { for (let c = 0; c <= 18; c++) { const g = c / 18 * 6.2832, k = m.point(x + Math.cos(g) * rr, .055 + Math.sin(g) * rr, z + s * (e * .72 + dz), Math.cos(g) * .5, Math.sin(g) * .5, s * .8, i > 3 ? -2 : 5, g); if (i && c) m.face(k - 20, k - 19, k - 1, k - 1, k - 19, k); } });
  }
  for (const s of [-1, 1]) tube(m, [.4, .43, .455, .457, .45].map(x => new Vector3(x, .16, s * .118)), [.004, .024, .03, .026, .001], 12);
  for (const x of [.52, -.51]) tube(m, [-.155, -.1, 0, .1, .155].map((z, i) => new Vector3(x - (i % 4 ? 0 : Math.sign(x) * .03), .085, z)), [.007, .011, .012, .011, .007], 6);
  for (let i = -3; i <= 3; i++) tube(m, [new Vector3(.503, .06, i * .014), new Vector3(.492, .15, i * .012)], [.003, .003], 4);      // calandre
  tube(m, Array.from({ length: 13 }, (_, i) => new Vector3(.09 + Math.sin(i / 6 * Math.PI) * .012, .215 + Math.cos(i / 6 * Math.PI) * .035, .06 + Math.sin(i / 6 * Math.PI) * .035)), Array(13).fill(.004), 5);   // volant
  for (const [x, z] of [[-.02, .06], [-.02, -.06], [-.2, 0]]) { const l = z ? .045 : .11; boite(m, x - .05, x + .04, .06, .12, z - l, z + l, 1); boite(m, x - .07, x - .045, .1, .225, z - l, z + l, 1); }
  return m.finir();
}
/** Plante d'herbier de hauteur 1 : tiges garnies de feuilles. */
function plante() {
  const m = maille(), TIGES = 5, NF = 14;
  for (let s = 0; s < TIGES; s++) {
    const g = s * 2.4, ox = Math.cos(g) * .1 * (s ? 1 : 0), oz = Math.sin(g) * .1 * (s ? 1 : 0), h = 1 - s * .11, ev = .12;
    for (let e = 0; e <= 6; e++) { const t = e / 6, k = m.nb; for (const c of [-1, 1]) m.point(ox * (1 + t * ev * 9) + c * .008, t * h, oz * (1 + t * ev * 9), 0, 0, 1, t * h, 0); if (e) m.face(k - 2, k - 1, k, k, k - 1, k + 1); }
    for (let f = 0; f < NF; f++) {
      const t = (f + 1) / (NF + .3), a = g + f * 2.4, x = ox * (1 + t * ev * 9), z = oz * (1 + t * ev * 9), y = t * h, l = .16 * (1.15 - t * .7), c = Math.cos(a), si = Math.sin(a);
      const k = m.nb;
      m.point(x, y, z, 0, 1, 0, y, .3); m.point(x + c * l * .5 - si * .014, y + .045, z + si * l * .5 + c * .014, 0, 1, 0, y, .7); m.point(x + c * l * .5 + si * .014, y + .045, z + si * l * .5 - c * .014, 0, 1, 0, y, .7); m.point(x + c * l, y + .02, z + si * l, 0, 1, 0, y, 1);
      m.face(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  return m.finir();
}
/** Feuille ondulée, de `L` sur `l`, attachée en (x, y, z) et tournée vers `a` ; `d(t)` : hauteur le long de la feuille, `h` : donnée de houle, `onde` : ondulation du bord. */
function limbe(m, x, y, z, a, L, l, d, h, onde) {
  const c = Math.cos(a), s = Math.sin(a), N = 5;
  for (let i = 0; i <= N; i++) {
    const t = i / N, w = l * Math.pow(Math.sin(Math.PI * Math.min(.97, .06 + t * .92)), .7);
    for (const j of [-1, 0, 1]) { const u = t * L, v = j * w, k = m.point(x + c * u - s * v, y + d(t) + (j ? onde * Math.sin(t * 17 + j * 2) : -onde * .5), z + s * u + c * v, 0, 1, 0, h, Math.abs(j)); if (i && j > -1) m.face(k - 4, k - 3, k - 1, k - 1, k - 3, k); }
  }
}
/** Potamot de hauteur 1 : longues tiges et grandes feuilles ondulées, alternées. */
function potamot() {
  const m = maille(), NF = 15;
  for (let s = 0; s < 3; s++) {
    const g = s * 2.1, h = 1 - s * .13, ax = t => Math.cos(g) * (s ? .07 + t * .2 : t * .05), az = t => Math.sin(g) * (s ? .07 + t * .2 : t * .05);
    for (let e = 0; e <= 6; e++) { const t = e / 6, k = m.nb; for (const c of [-1, 1]) m.point(ax(t) + c * .006, t * h, az(t), 0, 0, 1, t * h, -1); if (e) m.face(k - 2, k - 1, k, k, k - 1, k + 1); }
    for (let f = 0; f < NF; f++) { const t = .1 + .9 * Math.pow((f + 1) / NF, .85), y = t * h; limbe(m, ax(t), y, az(t), g + f * 2.75, .36 - .1 * t, .046, q => .014 * q - .026 * q * q, y, .0016); }
  }
  return m.finir();
}
/** Feuilles ovales du potamot, étalées en surface (y = 1). */
function rosette() {
  const m = maille();
  for (let i = 0; i < 5; i++) { const g = i * 1.35, r = .05 + i * .035; limbe(m, Math.cos(g) * r, 1, Math.sin(g) * r, g + .3, .27 - i * .015, .062, () => 0, 1, 0); }
  return m.finir();
}
/** Nénuphar : feuille ronde fendue en y = 1, tige jusqu'au fond en y = 0. */
function nenuphar() {
  const m = maille(), N = 16, c = m.point(0, 1, 0, 0, 1, 0, 1, 0);
  for (let i = 0; i <= N; i++) { const g = .22 + i / N * (6.2832 - .44), k = m.point(Math.cos(g) * .5, 1, Math.sin(g) * .5, 0, 1, 0, 1, 1); if (i) m.face(c, k - 1, k); }
  for (let e = 0; e <= 8; e++) { const t = e / 8, k = m.nb; for (const s of [-1, 1]) m.point(s * .018, t * .998, 0, 0, 0, 1, t, 2); if (e) m.face(k - 2, k - 1, k, k, k - 1, k + 1); }
  return m.finir();
}

/**
 * Fabrique le décor. `mat` : fabrique de matières de carte-3d.js, `glsl` : bruit et eau, `exag` : accentuation sous l'eau.
 * Renvoie { objets, solides, montrer(mode, x, z) }.
 */
export function creerDecor(liste, { sol, depuisGPS, mat, glsl, exag, tactile, axe }) {
  const SOMMET = `attribute vec2 donnee; varying vec3 vP,vN; varying vec2 vD;
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vD=donnee; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FIN = `if(uSous>.5){ float d=max(0.,-vP.y/${exag.toFixed(1)}); vec2 cp=vP.xz*.42+vP.y*.2; float ca=pow(1.-min(1.,(abs(bruit(cp+uT*.25)-.5)+abs(bruit(cp*1.6-uT*.3+9.)-.5))*1.9),5.);
      c+=vec3(.5,.56,.38)*ca*exp(-d*.3)*.35*max(0.,n.y+.3); c*=exp(-d*vec3(.13,.05,.065)*.55);
      vec3 v=vP-cameraPosition; float r=length(v); c=mix(c,teinteEau(v.y/r,uCamProf),brume(r)); }
    gl_FragColor=vec4(c,1.); }`;
  const TETE = `uniform float uT,uSous,uCamProf; varying vec3 vP,vN; varying vec2 vD; ${glsl}
    void main(){ vec3 n=normalize(vN); `, SOLEIL = 'float l=.42+.72*max(0.,dot(n,normalize(vec3(-.3,.9,-.25))));';
  const bois = mat({ side: DoubleSide, vertexShader: SOMMET, fragmentShader: TETE + `if(!gl_FrontFacing) n=-n; ${SOLEIL}
      float ec=bruit(vec2(vD.x*2.,vD.y*.5)), fi=bruit(vec2(vD.x*7.,vD.y*1.3)); vec3 c=mix(vec3(.17,.12,.075),vec3(.47,.37,.25),ec*.6+fi*.4);
      if(vD.x<-.5) c=mix(vec3(.62,.48,.31),vec3(.40,.28,.17),.5+.5*sin(vD.y*34.));
      float mo=smoothstep(.1,.75,n.y+bruit(vP.xz*3.+vP.y)*.7-.35)*step(vP.y,0.); c=mix(c,mix(vec3(.20,.27,.08),vec3(.37,.42,.15),fi),mo*.75); c*=l;` + FIN });
  const pierre = mat({ side: DoubleSide, vertexShader: SOMMET, fragmentShader: TETE + `if(!gl_FrontFacing) n=-n; vec2 q=vP.xz*1.7+vP.y*1.3+vD.x;
      n=normalize(n+vec3(bruit(q*2.2)-.5,0.,bruit(q*2.2+31.)-.5)*.7); ${SOLEIL} float g=fbm(q*1.6);
      vec3 c=mix(vec3(.27,.27,.24),vec3(.62,.59,.50),g+(fract(vD.x*.37)-.5)*.3); c=mix(c,vec3(.27,.34,.13),smoothstep(.45,.95,n.y*.8+bruit(q*3.)*.5)*.6); c*=l;` + FIN });
  // tôle rouillée, avec des restes de peinture et des trous
  const tole = mat({ side: DoubleSide, vertexShader: SOMMET, fragmentShader: TETE + `if(!gl_FrontFacing) n=-n; ${SOLEIL}
      vec2 q=vD*vec2(3.,2.)+vP.y*1.5; float g=fbm(q*1.3+4.), f=bruit(q*9.); if(g>.8&&vD.x>0.) discard;
      vec3 rouille=mix(vec3(.24,.12,.06),vec3(.56,.30,.13),g*.7+f*.4), c=mix(rouille,vec3(.36,.47,.44)*(.8+.3*f),smoothstep(.44,.36,g)*.85); if(vD.x<-1.) c=vec3(.09,.09,.08)*(.8+.5*f);
      c=mix(c,mix(vec3(.21,.27,.09),vec3(.38,.41,.17),f),smoothstep(.35,.95,n.y*.75+bruit(vP.xz*4.)*.6)*.7*step(vP.y,0.)); c*=l;` + FIN });
  // ponton : la lumière du jour vient d'en haut et du fond clair, le dessous n'est donc jamais noir
  const pontonM = mat({ side: DoubleSide, vertexShader: SOMMET.replace('varying vec2 vD;', 'varying vec2 vD; varying vec3 vL;').replace('vD=donnee;', 'vD=donnee; vL=position;'),
    fragmentShader: TETE.replace('varying vec2 vD;', 'varying vec2 vD; varying vec3 vL;') + `if(!gl_FrontFacing) n=-n; float l=.62+.25*abs(n.y)+.3*max(0.,dot(n,normalize(vec3(-.3,.5,-.6)))), g=fbm(vL.xz*3.+vL.y*4.); vec3 c;
      if(vD.x<1.5){ float cote=max(smoothstep(.93,1.,sin(vL.y*48.)),0.); c=vec3(.15,.17,.19)*(.85+.4*g)*(1.-.35*cote);
        c=mix(c,vec3(.27,.32,.15),smoothstep(-.18,-.5,vL.y+(g-.5)*.35)*.6); }
      else if(vD.x<2.5) c=vec3(.66,.69,.71)*(.82+.3*bruit(vec2(vL.x*2.+vL.z*2.,vL.y*90.)));
      else if(vD.x<3.5){ vec2 t=abs(fract(vL.xz*11.)-.5); c=vec3(.84,.74,.55)*(.86+.2*g)*(1.-.22*smoothstep(.34,.46,max(t.x,t.y))*smoothstep(.5,.15,max(fwidth(vL.x),fwidth(vL.z))*11.)); }
      else c=mix(vec3(.62,.45,.24),vec3(.78,.60,.35),bruit(vec2(vL.x*1.5,vL.y*40.)));
      c*=l;` + FIN });
  const VERDURE = corps => mat({ side: DoubleSide, vertexShader: `attribute vec2 donnee; uniform float uT; varying vec3 vP,vN; varying vec2 vD; varying float vR;
      void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vec3 o=(modelMatrix*instanceMatrix[3]).xyz; float y=donnee.x; vR=fract(o.x*3.7+o.z*1.9); vD=donnee; vN=normalize(normal);
        float a=${corps.houle}; w.x+=sin(uT*.8+o.x*.5+y*2.2)*a; w.z+=cos(uT*.65+o.z*.45+y*2.)*a*.8; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: TETE.replace('varying vec2 vD;', 'varying vec2 vD; varying float vR;') + corps.couleur + FIN });
  const algue = VERDURE({ houle: 'y*y*.45', couleur: 'vec3 c=mix(vec3(.08,.17,.05),mix(vec3(.30,.55,.16),vec3(.48,.56,.20),vR),vD.x*.75+vD.y*.25);' });
  // potamot : feuilles translucides vert bronze, nervure claire ; la houle est la même pour la tige et ses feuilles en surface
  const HOULE_POTAMOT = 'y*(1.-y)*1.3+y*.06';
  const potamotM = VERDURE({ houle: HOULE_POTAMOT, couleur: 'vec3 c=vD.y<-.5 ? vec3(.40,.36,.16) : mix(vec3(.46,.55,.20),mix(vec3(.24,.42,.12),vec3(.42,.38,.14),vR*.8),smoothstep(.05,.3,vD.y))*(.55+.6*vD.x);' });
  const rosetteM = VERDURE({ houle: HOULE_POTAMOT, couleur: 'vec3 c=mix(vec3(.60,.62,.26),mix(vec3(.30,.44,.13),vec3(.45,.36,.15),vR),smoothstep(.05,.3,vD.y))*1.05;' });
  // vues de dessous, les feuilles laissent passer un peu de jour
  const feuille = VERDURE({ houle: '(1.-y)*y*.5', couleur: `vec3 c=vD.y>1.5 ? vec3(.36,.30,.14) : mix(vec3(.30,.46,.13),vec3(.46,.34,.15),vR*vR)*(uSous>.5 ? .62+.5*(1.-vD.y) : 1.1); c*=1.-.25*step(vD.y,1.5)*smoothstep(.35,.5,abs(fract(atan(vP.z,vP.x)*4.)-.5));` });

  const objets = [], solides = [], M = new Matrix4(), Q = new Quaternion(), E = new Euler(), S = new Vector3(), V = new Vector3();
  const cache = {};                 // trois allures par type : assez pour varier, sans tout refabriquer
  const forme = (nom, al, f) => (cache[nom + (al() * 3 | 0)] ||= f(al));
  for (const e of liste) {
    const { x, z } = depuisGPS(e.a, e.o), h = sol(x, z), fond = h * exag, al = hasard(e.id), k = e.k, cap = axe - e.r * Math.PI / 180;
    if (h > (e.t === 'ponton' ? .3 : -.2)) continue;          // hors de l'eau
    const o = { ...e, x, z, hauteur: 0, vues: [] };
    const poser = (g, matiere, y, sx, sy, sz) => { const m = new Mesh(g, matiere); m.position.set(x, y, z); m.rotation.set(0, cap, 0, 'YXZ'); m.scale.set(sx, sy, sz); o.vues.push(m); return m; };
    if (e.t === 'immerge' || e.t === 'emerge') {
      const emerge = e.t === 'emerge', haut = emerge ? Math.max(k, -h + 2) * exag : Math.min(k * exag, -fond - .6);
      const m = poser(forme('arbre', al, a => arbre(a, 6)), bois, fond, k * 1.25, haut, k * 1.25); if (!e.r) m.rotation.y = al() * 6.28;
      m.userData = { fond: h, haut: haut / exag }; o.hauteur = Math.min(haut, -fond);
      if (emerge) o.dehors = m;
    } else if (e.t === 'couche') {
      const dx = Math.cos(cap) * k, dz = -Math.sin(cap) * k, bout = sol(x + dx, z + dz) * exag, r = k * .05;
      const m = poser(forme('chablis', al, a => arbre(a, 9)), bois, fond + r, k, k, k);
      m.quaternion.setFromEuler(E.set(0, cap, Math.max(-.6, Math.min(.6, Math.atan2(Math.min(bout, -1) - fond, k))) + .05 - Math.PI / 2, 'YZX')); o.hauteur = 1 + r;
    } else if (e.t === 'souche') { poser(forme('souche', al, souche), bois, fond - .05, k, k * 1.2, k); o.hauteur = k * .7; }
    else if (e.t === 'rochers') { poser(forme('rochers', al, rochers), pierre, fond - .05, k, k * 1.25, k); o.hauteur = k * .4; }
    else if (e.t === 'voiture') { const m = poser(cache.voiture ||= voiture(), tole, fond - .12, k, k * 1.35, k); m.rotation.z = Math.max(-.35, Math.min(.35, Math.atan2(sol(x + Math.cos(cap), z - Math.sin(cap)) * exag - fond, 1))); m.rotation.x = .06; o.hauteur = k * .45; }
    else if (e.t === 'ponton') { poser(ponton(k), pontonM, 0, 1, 1, 1); o.hauteur = -fond; o.flotte = true; }
    else if (e.t === 'barque') { poser(cache.barque ||= barque(), bois, fond - .1, k, k * 1.4, k).rotation.x = .28; o.hauteur = k * .25; }
    else if (e.t === 'potamot') {
      const n = Math.round(Math.min(tactile ? 90 : 170, 6 + k * k * 1.3)), m = new InstancedMesh(cache.potamot ||= potamot(), potamotM, n), f = new InstancedMesh(cache.rosette ||= rosette(), rosetteM, n);
      let c = 0, cf = 0;
      for (let i = 0; i < n * 3 && c < n; i++) {
        const g = al() * 6.2832, r = Math.sqrt(al()) * k / 2 * (.8 + .2 * Math.sin(g * 3 + k)), px = x + Math.cos(g) * r, pz = z + Math.sin(g) * r, p = -sol(px, pz) * exag;
        if (p < .8) continue;
        const l = 1.3 + al() * .8, libre = (2 + al() * 2.6) * exag * (1.1 - r / k * .8), y = Math.min(p - .07 - al() * .05, libre), touche = libre > y;
        M.compose(V.set(px, -p, pz), Q.setFromEuler(E.set(0, al() * 6.28, 0, 'XYZ')), S.set(l, y, l)); m.setMatrixAt(c++, M); if (touche) f.setMatrixAt(cf++, M);      // les tiges qui atteignent la surface y étalent leurs feuilles
        o.hauteur = Math.max(o.hauteur, y);
      }
      m.count = c; f.count = cf; m.frustumCulled = f.frustumCulled = false; o.vues.push(m, f);
    } else {
      const nen = e.t === 'nenuphars', n = Math.round(Math.min(nen ? 90 : tactile ? 170 : 320, 8 + k * k * (nen ? .8 : 2.6))), m = new InstancedMesh(cache[e.t] ||= nen ? nenuphar() : plante(), nen ? feuille : algue, n);
      let c = 0;
      for (let i = 0; i < n * 3 && c < n; i++) {
        const g = al() * 6.2832, r = Math.sqrt(al()) * k / 2 * (.8 + .2 * Math.sin(g * 3 + k)), px = x + Math.cos(g) * r, pz = z + Math.sin(g) * r, p = -sol(px, pz) * exag;
        if (p < .5) continue;
        const l = nen ? .5 + al() * .75 : 1.1 + al() * .9, y = nen ? p - .05 - al() * .06 : Math.min(p * .82, (1.6 + al() * 2.6) * (1.15 - r / k));
        m.setMatrixAt(c++, M.compose(V.set(px, -p - (nen ? 0 : .08), pz), Q.setFromEuler(E.set(0, al() * 6.28, 0, 'XYZ')), S.set(l, y, l)));
      }
      m.count = c; m.frustumCulled = false; o.vues.push(m); o.hauteur = nen ? -fond : 3;
    }
    o.vues.forEach(v => { v.visible = false; });
    objets.push(o);
    const s = TYPES[e.t].solide; if (s) solides.push({ x, z, r: Math.max(.35, s * k) + .5, haut: fond + o.hauteur });
  }
  return {
    objets, solides,
    /** Sous l'eau, seuls les éléments proches sont dessinés ; vus d'en haut, les arbres qui dépassent. */
    montrer(sous, x, z, visi, exagCarte) {
      objets.forEach(o => {
        o.d = Math.hypot(o.x - x, o.z - z);
        const v = sous ? o.d < visi + o.k : !!(o.dehors || o.flotte);
        o.vues.forEach(m => { m.visible = v; });
        if (o.flotte && v) o.vues[0].position.y = sous ? 0 : .5;      // vu d'en haut, le plancher passe au-dessus de l'eau
        if (o.dehors && v) { const u = o.dehors.userData, ex = sous ? exag : exagCarte; o.dehors.position.y = u.fond * ex; o.dehors.scale.y = sous ? u.haut * exag : -u.fond * ex + (u.haut + u.fond) * 2; }
      });
    },
  };
}
