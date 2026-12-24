// ================================================================
// Clone 3D d'une prise de client : même modèle que les vraies prises
// d'outils/prises.py (fabriquerPrise), mais la silhouette se déduit de
// la fiche et la peau vient de decoupe.js.
// ================================================================
import { ESPECES, formeDe } from './poissons.js?v=20261224l';
import { GROSSIR } from './prises.js?v=20261224l';
import { REPERES, REPERES_V1, uvQueue } from './decoupe.js?v=20261224l';
import { longueur, embonpoint } from './clients.js?v=20261224l';

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const queueType = espece => formeDe(espece).voiles[0][0];

/** Silhouette au format attendu par fabriquerPrise : l'espèce, à la corpulence relevée sur la photo. */
export function silhouette(fiche) {
  const type = formeDe(fiche.e).coupe, xq = type[type.length - 1][0], X = [.5, ...(fiche.g.length === REPERES.length ? REPERES : REPERES_V1), xq], G = [1, ...fiche.g, 1];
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

/** Taille dans la scène et embonpoint (largeur du corps, d'après le poids). */
export function gabarit(fiche) {
  const E = ESPECES[fiche.e], cm = longueur(fiche);
  return { taille: cm ? borne(cm / 100 * GROSSIR, .4, 4.4) : (E.taille[0] + E.taille[1]) / 2, large: embonpoint(fiche) };
}
