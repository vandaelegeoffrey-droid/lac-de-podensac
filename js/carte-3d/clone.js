// ================================================================
// Clone 3D d'une prise de client : même modèle que les vraies prises
// d'outils/prises.py (fabriquerPrise), mais la silhouette se déduit de
// la fiche et la peau vient de decoupe.js.
// ================================================================
import { ESPECES, formeDe } from './poissons.js?v=20261226w';
import { GROSSIR } from './prises.js?v=20261226w';
import { REPERES, REPERES_V2, REPERES_V1, uvQueue } from './decoupe.js?v=20261225d';
import { longueur, embonpoint } from './clients.js?v=20261226w';

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const queueType = espece => formeDe(espece).voiles[0][0];

/** Silhouette au format attendu par fabriquerPrise : l'espèce, à la corpulence relevée sur la photo. */
function silhouetteType(fiche) {
  const type = formeDe(fiche.e).coupe, xq = type[type.length - 1][0], bout = fiche.g.length > REPERES.length;
  const X = [.5, ...(bout ? REPERES : fiche.g.length === REPERES_V2.length ? REPERES_V2 : REPERES_V1), xq], G = [1, ...fiche.g, ...(bout ? [] : [1])];   // le dernier : la base de la queue
  const corpulence = x => {
    let i = 0; while (i < X.length - 2 && x < X[i + 1]) i++;
    const t = borne((X[i] - x) / (X[i] - X[i + 1]), 0, 1); return G[i] + (G[i + 1] - G[i]) * t * t * (3 - 2 * t);
  };
  const coupe = [];
  for (let i = 0; i < type.length - 1; i++) for (let s = 0; s < 3; s++) {       // profil de l'espèce, lissé
    const t = s / 3, [a, b, c, d] = [-1, 0, 1, 2].map(k => type[borne(i + k, 0, type.length - 1)]);
    const v = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    coupe.push([v(0), v(1), v(2)]);
  }
  coupe.push(type[type.length - 1]);
  const queue = fiche.q || queueType(fiche.e), uv = uvQueue(queue, fiche.q ? .03 : .1);
  return {
    forme: ESPECES[fiche.e].forme, espece: fiche.e, gain: 1,
    coupe: coupe.reverse().map(([x, h, b]) => { const g = corpulence(x); return [x, h * g, b * g, borne((x - xq) / (.5 - xq), 0, 1)]; }),
    voiles: [{ nom: 'queue', libre: !!fiche.q, p: queue.map((q, i) => [q[0], q[1], ...uv[i]]) }],
  };
}

/** Applique les réglages de forme de l'admin (REGLAGES dans clients.js) à une silhouette. */
export function remodeler(forme, s) {
  if (!s) return forme;
  const A = [[.42, s[0]], [.1, s[1]], [-.24, s[2]]], C = forme.coupe;
  const k = x => {                         // multiplicateur de hauteur, en fondu entre tête, milieu et arrière
    if (x >= A[0][0]) return A[0][1];
    if (x <= A[2][0]) return A[2][1];
    const i = x > A[1][0] ? 0 : 1, t = (A[i][0] - x) / (A[i][0] - A[i + 1][0]);
    return A[i][1] + (A[i + 1][1] - A[i][1]) * t * t * (3 - 2 * t);
  };
  const bords = x => { let i = 1; while (i < C.length - 1 && C[i][0] < x) i++; const a = C[i - 1], b = C[i], t = borne((x - a[0]) / (b[0] - a[0] || 1), 0, 1); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  const voiles = forme.voiles.map(v => {
    if (v.nom === 'queue') {
      const a = v.p[0], z = v.p[v.p.length - 1], x0 = (a[0] + z[0]) / 2, y0 = (a[1] + z[1]) / 2, k0 = k(C[0][0]);
      return { ...v, p: v.p.map(q => { const d = q[0] - x0, t = borne(-d / .07, 0, 1), e = k0 + (s[4] - k0) * t; return [x0 + (d < 0 ? d * s[4] : d), y0 + (q[1] - y0) * e, q[2], q[3]]; }) };
    }
    const r = (v.p[0][0] + v.p[v.p.length - 1][0]) / 2, ry = (v.p[0][1] + v.p[v.p.length - 1][1]) / 2, [h0, b0] = bords(r), m0 = (h0 + b0) / 2;
    if (v.nom === 'pect') return { ...v, p: v.p.map(q => [q[0], q[1] + (ry - m0) * (k(r) - 1), q[2], q[3]]) };
    const n = v.nom.startsWith('dorsale') ? 0 : 1;   // les autres nageoires suivent le dos ou le ventre
    return { ...v, p: v.p.map(q => { const b = bords(q[0]); return [q[0], q[1] + (b[n] - b[1 - n]) / 2 * (k(q[0]) - 1), q[2], q[3]]; }) };
  });
  return { ...forme, gain: (forme.gain || 1) * s[6], voiles, coupe: C.map(([x, h, b, u]) => { const m = (h + b) / 2, e = k(x); return [x, m + (h - m) * e, m + (b - m) * e, u]; }) };
}
export const silhouette = fiche => remodeler(silhouetteType(fiche), fiche.s);

/** Taille dans la scène et embonpoint (largeur du corps, d'après le poids). */
export function gabarit(fiche) {
  const E = ESPECES[fiche.e], cm = longueur(fiche);
  const [, , , epais, , grand] = fiche.s || [1, 1, 1, 1, 1, 1];
  return { taille: (cm ? borne(cm / 100 * GROSSIR, .4, 4.4) : (E.taille[0] + E.taille[1]) / 2) * grand, large: embonpoint(fiche) * epais };
}
