// ================================================================
// De la photo au clone : « déroule » le flanc du poisson photographié
// sur la forme 3D de son espèce. Aucun service extérieur, tout se passe
// dans le navigateur du pêcheur.
//
// Le résultat a le même format que les vraies prises d'outils/prises.py :
// une image 1024 x 512, robe en haut (queue à gauche, dos en haut), puis
// des cases de nageoires (0 : queue, 1 : dorsale redessinée).
//
// Repère du corps : x = 0,5 au nez, xq au départ de la queue.
// ================================================================
const LARGEUR = 1024, ROBE = 288, NAGEOIRES = 224, CASE = 200;
export const REPERES = [.45, .37, .28, .18, .07, -.05, -.17, -.27];      // où se placent les couples de poignées dos / ventre
export const REPERES_V2 = [.4, .29, .16, .02, -.12, -.25];               // prises envoyées le 24/12/2026
export const REPERES_V1 = [.3, .05, -.2];                    // premières prises publiées : trois couples seulement
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

/** Hauteur du dos et du ventre à l'abscisse x, d'après le profil de l'espèce. */
function profil(coupe, x) {
  for (let i = 1; i < coupe.length; i++) if (x >= coupe[i][0]) {
    const a = coupe[i - 1], b = coupe[i], t = (a[0] - x) / (a[0] - b[0]);
    return [a[1] + (b[1] - a[1]) * t, -(a[2] + (b[2] - a[2]) * t)];
  }
  const f = coupe[coupe.length - 1];
  return [f[1], -f[2]];
}

function repere(pg, coupe) {
  const xq = coupe[coupe.length - 1][0], dx = pg.queue.x - pg.nez.x, dy = pg.queue.y - pg.nez.y, l = Math.hypot(dx, dy) || 1;
  const s = pg.dos;                          // sens du dos par rapport à l'axe nez → queue
  return { xq, ech: l / (.5 - xq), n: { x: -dy / l * s, y: dx / l * s }, axe: x => { const t = (.5 - x) / (.5 - xq); return { x: pg.nez.x + dx * t, y: pg.nez.y + dy * t }; } };
}

/** Sens du dos : vers le haut de la photo ; pour un poisson tenu à la verticale, le côté le plus sombre. */
export function sensDuDos(img, nez, queue, coupe) {
  const dx = queue.x - nez.x, dy = queue.y - nez.y;
  if (Math.abs(dx) > Math.abs(dy) * .6) return dx > 0 ? -1 : 1;
  const lum = s => {
    const r = repere({ nez, queue, dos: s }, coupe); let t = 0;
    for (const x of [.25, .15, .05, -.05, -.15]) { const a = r.axe(x), [h] = profil(coupe, x), c = lire(img, a.x + r.n.x * h * .6 * r.ech, a.y + r.n.y * h * .6 * r.ech); t += c[0] + c[1] + c[2]; }
    return t;
  };
  return lum(1) < lum(-1) ? 1 : -1;
}

function lire(img, x, y) {
  const w = img.width, h = img.height, d = img.data;
  x = borne(x, 0, w - 1.001); y = borne(y, 0, h - 1.001);
  const i = x | 0, j = y | 0, a = x - i, b = y - j, k = (j * w + i) * 4, m = k + w * 4;
  return [0, 1, 2].map(c => (d[k + c] * (1 - a) + d[k + 4 + c] * a) * (1 - b) + (d[m + c] * (1 - a) + d[m + 4 + c] * a) * b);
}

/** Place les poignées du dos et du ventre là où la couleur change le plus, près de la forme attendue. */
export function ajusterContour(img, nez, queue, dos, coupe) {
  const pg = { nez, queue, dos }, r = repere(pg, coupe), etapes = [];
  REPERES.forEach(x => {
    const [h, b] = profil(coupe, x), E = (h + b) * r.ech, a = r.axe(x);
    const pt = u => ({ x: a.x + r.n.x * u, y: a.y + r.n.y * u });
    const bande = u => {                     // couleur moyenne d'un petit segment parallèle à l'axe
      const p = pt(u), t = [0, 0, 0];
      for (let k = -2; k <= 2; k++) { const c = lire(img, p.x - r.n.y * k * E * .06, p.y + r.n.x * k * E * .06); for (let i = 0; i < 3; i++) t[i] += c[i] / 5; }
      return t;
    };
    const u0 = -1.35 * E, pasU = E * .04, N = 68, prof = Array.from({ length: N }, (_, i) => bande(u0 + i * pasU));
    const saut = u => {                      // écart de couleur de part et d'autre
      const i = (u - u0) / pasU; let s = 0;
      for (const k of [1, 2, 3]) { const p = prof[borne(Math.round(i - k), 0, N - 1)], q = prof[borne(Math.round(i + k), 0, N - 1)]; s += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
      return s / 3;
    };
    const essais = [];                       // c : décalage du corps par rapport à l'axe, g : corpulence
    for (let c = -.6; c <= .601; c += .05) for (let g = .76; g <= 1.6; g += .04) {
      const haut = h * r.ech * g + c * E, basU = -b * r.ech * g + c * E;
      essais.push({ c, lg: Math.log(g), haut, basU, note: Math.min(150, saut(haut)) + Math.min(110, saut(basU)) - 70 * Math.abs(Math.log(g / 1.08)) - 30 * Math.abs(c) });
    }
    etapes.push({ pt, essais });
  });
  // Le meilleur enchaînement des repères : un poisson n'a pas de bosse isolée
  for (let i = 1; i < etapes.length; i++) etapes[i].essais.forEach(e => {
    let top = -1e9;
    for (const a of etapes[i - 1].essais) { const n = a.note - 130 * Math.abs(a.c - e.c) - 110 * Math.abs(a.lg - e.lg); if (n > top) { top = n; e.avant = a; } }
    e.note += top;
  });
  let e = etapes[etapes.length - 1].essais.reduce((a, b) => (b.note > a.note ? b : a));
  const hauts = [], bas = [];
  for (let i = etapes.length - 1; i >= 0; i--) { hauts.unshift(etapes[i].pt(e.haut)); bas.unshift(etapes[i].pt(e.basU)); e = e.avant; }
  return { ...pg, hauts, bas };
}

/** Bords du poisson sur la photo : renvoie une fonction x → { d: point du dos, v: point du ventre, h, b }. */
export function contour(pg, coupe) {
  const r = repere(pg, coupe), X = [.5, ...REPERES, r.xq];
  const ecart = (p, x, signe) => { const a = r.axe(x), k = profil(coupe, x)[signe > 0 ? 0 : 1] * r.ech * signe; return { x: p.x - a.x - r.n.x * k, y: p.y - a.y - r.n.y * k }; };
  const ecarts = (pts, signe, bout) => [{ x: 0, y: 0 }, ...REPERES.map((x, i) => ecart(pts[i], x, signe)), bout ? ecart(bout, r.xq, signe) : { x: 0, y: 0 }];
  const D = ecarts(pg.hauts, 1, pg.tour && pg.tour[0]), V = ecarts(pg.bas, -1, pg.tour && pg.tour.at(-1));   // le corps finit où la queue commence
  const lisse = (P, x, k) => {               // courbe douce passant par les écarts
    let i = 0; while (i < X.length - 2 && x < X[i + 1]) i++;
    const pente = j => (j <= 0 || j >= X.length - 1 ? (P[Math.min(j + 1, X.length - 1)][k] - P[Math.max(j - 1, 0)][k]) / (X[Math.min(j + 1, X.length - 1)] - X[Math.max(j - 1, 0)]) : (P[j + 1][k] - P[j - 1][k]) / (X[j + 1] - X[j - 1]));
    const L = X[i + 1] - X[i], t = borne((x - X[i]) / L, 0, 1), t2 = t * t, t3 = t2 * t;
    return P[i][k] * (2 * t3 - 3 * t2 + 1) + pente(i) * L * (t3 - 2 * t2 + t) + P[i + 1][k] * (3 * t2 - 2 * t3) + pente(i + 1) * L * (t3 - t2);
  };
  return x => {
    const a = r.axe(x), [h, b] = profil(coupe, x);
    return { h, b,
      d: { x: a.x + r.n.x * h * r.ech + lisse(D, x, 'x'), y: a.y + r.n.y * h * r.ech + lisse(D, x, 'y') },
      v: { x: a.x - r.n.x * b * r.ech + lisse(V, x, 'x'), y: a.y - r.n.y * b * r.ech + lisse(V, x, 'y') } };
  };
}

const pointes = voile => [voile.reduce((a, b) => (b[1] > a[1] ? b : a)), voile.reduce((a, b) => (b[1] < a[1] ? b : a))];

// ── Contours tracés au doigt par le pêcheur ─────────────────────
const dansTrace = (T, x, y) => { let d = false; for (let i = 0, j = T.length - 1; i < T.length; j = i++) if (T[i].y > y !== T[j].y > y && x < (T[j].x - T[i].x) * (y - T[i].y) / (T[j].y - T[i].y) + T[i].x) d = !d; return d; };

/** Pose les poignées du dos et du ventre sur le tracé `T` (points de la photo, boucle fermée). */
export function suivreTrace(pg, coupe, T) {
  const r = repere(pg, coupe), hauts = [], bas = [];
  REPERES.forEach((x, i) => {
    const a = r.axe(x), u = [];
    T.forEach((p, k) => {                    // là où le tracé coupe la perpendiculaire au corps
      const q = T[(k + 1) % T.length], ax = -r.n.y, ay = r.n.x, s = (p.x - a.x) * ax + (p.y - a.y) * ay, t = (q.x - a.x) * ax + (q.y - a.y) * ay;
      if (s > 0 !== t > 0) { const m = s / (s - t); u.push((p.x + (q.x - p.x) * m - a.x) * r.n.x + (p.y + (q.y - p.y) * m - a.y) * r.n.y); }
    });
    const h = Math.max(...u), b = Math.min(...u), bon = u.length > 1 && h - b > .02 * r.ech;
    hauts.push(bon ? { x: a.x + r.n.x * h, y: a.y + r.n.y * h } : pg.hauts[i]);
    bas.push(bon ? { x: a.x + r.n.x * b, y: a.y + r.n.y * b } : pg.bas[i]);
  });
  return { hauts, bas };
}

/** Le tracé dépasse-t-il assez du corps pour contenir la nageoire de la queue ? */
export const aUneQueue = (pg, coupe, T) => { const r = repere(pg, coupe), l = r.ech * (.5 - r.xq); return Math.max(...T.map(p => ((p.x - pg.queue.x) * (pg.queue.x - pg.nez.x) + (p.y - pg.queue.y) * (pg.queue.y - pg.nez.y)) / l)) > .06 * r.ech; };

const longueurCorps = (bord, xq) => {       // en suivant la courbure du poisson
  const M = [.5, ...REPERES, xq].map(x => { const { d, v } = bord(x); return { x: (d.x + v.x) / 2, y: (d.y + v.y) / 2 }; });
  let arc = 0; for (let i = 1; i < M.length; i++) arc += Math.hypot(M[i].x - M[i - 1].x, M[i].y - M[i - 1].y);
  return arc / (.5 - xq);
};

/** Partage une ligne en `n` points régulièrement espacés, bouts compris. */
function repartir(L, n) {
  const c = [0]; for (let i = 1; i < L.length; i++) c.push(c[i - 1] + Math.hypot(L[i].x - L[i - 1].x, L[i].y - L[i - 1].y));
  return Array.from({ length: n }, (_, k) => {
    const v = c.at(-1) * k / (n - 1); let i = 1; while (i < L.length - 1 && c[i] < v) i++;
    const t = borne((v - c[i - 1]) / (c[i] - c[i - 1] || 1), 0, 1); return { x: L[i - 1].x + (L[i].x - L[i - 1].x) * t, y: L[i - 1].y + (L[i].y - L[i - 1].y) * t };
  });
}
/** Quinze poignées sur un tour de queue (du dos au ventre) : trois par bord, les deux pointes, cinq vers l'arrière. */
function poignees(L, dessus, dessous) {
  return [...repartir(L.slice(0, dessus + 1), 5), ...repartir(L.slice(dessus, dessous + 1), 7).slice(1), ...repartir(L.slice(dessous), 5).slice(1)];
}

/**
 * Tour de la queue proposé au départ : celle de l'espèce, tournée et étirée pour suivre au mieux
 * les changements de couleur de la photo (`img`, facultatif).
 */
export function tourDeQueue(pg, coupe, voile, img) {
  const r = repere(pg, coupe), [h, b] = profil(coupe, r.xq), m = { x: (pg.hauts.at(-1).x + pg.bas.at(-1).x) / 2, y: (pg.hauts.at(-1).y + pg.bas.at(-1).y) / 2 };
  const l = Math.hypot(pg.queue.x - m.x, pg.queue.y - m.y) || 1, ax0 = { x: (pg.queue.x - m.x) / l, y: (pg.queue.y - m.y) / l };
  const [U, D] = pointes(voile), iu = voile.indexOf(U), id = voile.indexOf(D);
  const poser = (tourne, long, ouvre) => {
    const c = Math.cos(tourne), s = Math.sin(tourne), ax = { x: ax0.x * c - ax0.y * s, y: ax0.x * s + ax0.y * c }, n = { x: -ax.y * pg.dos, y: ax.x * pg.dos };
    const T = poignees(voile.map(q => { const d = Math.max(0, r.xq - q[0]) * r.ech * long, y = q[1] * r.ech * ouvre; return { x: pg.queue.x + ax.x * d + n.x * y, y: pg.queue.y + ax.y * d + n.y * y }; }), iu, id);
    T[0] = { x: pg.queue.x + r.n.x * h * r.ech, y: pg.queue.y + r.n.y * h * r.ech }; T[T.length - 1] = { x: pg.queue.x - r.n.x * b * r.ech, y: pg.queue.y - r.n.y * b * r.ech };
    return T;
  };
  if (!img) return poser(0, 1, 1);
  const e = .014 * r.ech, dedans = p => p.x > 2 && p.y > 2 && p.x < img.width - 3 && p.y < img.height - 3;
  const note = T => {                        // écart de couleur moyen entre l'intérieur et l'extérieur de la ligne
    let s = 0, n = 0;
    for (let i = 1; i < T.length - 2; i++) for (const t of [0, .5]) {
      const a = T[i], z = T[i + 1], x = a.x + (z.x - a.x) * t, y = a.y + (z.y - a.y) * t, L = Math.hypot(z.x - a.x, z.y - a.y) || 1, nx = -(z.y - a.y) / L * e, ny = (z.x - a.x) / L * e;
      n++; if (!dedans({ x, y })) { s += 18; continue; }     // hors de la photo : on ne sait pas
      const p = lire(img, x + nx, y + ny), q = lire(img, x - nx, y - ny); s += Math.min(110, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
    return s / n;
  };
  const cout = (t, g, o) => 14 * Math.abs(t) + 16 * Math.abs(Math.log(g)) + 16 * Math.abs(Math.log(o));
  let mieux = null;
  const essai = (t, g, o) => { const v = note(poser(t, g, o)) - cout(t, g, o); if (!mieux || v > mieux.v) mieux = { v, t, g, o }; };
  for (let t = -.9; t <= .91; t += .1) for (const g of [.75, .87, 1, 1.15, 1.32, 1.5]) for (const o of [.7, .85, 1, 1.2, 1.4]) essai(t, g, o);
  const { t, g, o } = mieux;
  for (const dt of [-.05, 0, .05]) for (const dg of [.94, 1, 1.06]) for (const d of [.92, 1, 1.08]) essai(t + dt, g * dg, o * d);
  return poser(mieux.t, mieux.g, mieux.o);
}

/** Transforme un tracé au doigt (boucle fermée) en poignées de queue. */
export function queueDuTrace(pg, coupe, T) {
  const r = repere(pg, coupe), fin = contour({ ...pg, tour: null }, coupe)(r.xq), n = T.length, ax = { x: (pg.queue.x - pg.nez.x), y: (pg.queue.y - pg.nez.y) };
  const proche = p => T.reduce((k, q, i) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(T[k].x - p.x, T[k].y - p.y) ? i : k), 0);
  const a = proche(fin.d), b = proche(fin.v), tour = (i, j) => { const s = []; for (let k = i; ; k = (k + 1) % n) { s.push(T[k]); if (k === j) return s; } };
  const loin = s => Math.max(...s.map(p => p.x * ax.x + p.y * ax.y)), s1 = tour(a, b), s2 = tour(b, a).reverse();
  const L = repartir(loin(s1) > loin(s2) ? s1 : s2, 90);        // des deux moitiés du tracé, celle qui part vers l'arrière
  // Les pointes : le point le plus éloigné de la base, de chaque côté
  const m = { x: (L[0].x + L[89].x) / 2, y: (L[0].y + L[89].y) / 2 }, d = L.map(p => Math.hypot(p.x - m.x, p.y - m.y));
  const c = L.reduce((s, p) => ({ x: s.x + p.x / 90, y: s.y + p.y / 90 }), { x: 0, y: 0 }), cote = p => Math.sign((c.x - m.x) * (p.y - m.y) - (c.y - m.y) * (p.x - m.x));
  const s0 = cote(L[0]) || 1, meilleur = s => d.reduce((k, v, i) => (i > 7 && i < 82 && cote(L[i]) === s && (k < 0 || v > d[k]) ? i : k), -1);
  let u = meilleur(s0), v = meilleur(-s0); if (u < 0 || v < 0 || v - u < 12) { u = 30; v = 60; }
  return poignees(L, u, v);
}

/** Ligne douce passant par toutes les poignées de la queue (6 morceaux entre deux poignées). */
export function lisserTour(P) {
  const L = [], n = P.length, pas = i => Math.max(1e-3, Math.sqrt(Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y)));
  // Pente en chaque poignée, courbe « centripète » : pas de boucle entre deux points serrés
  const pente = (j, k) => {
    if (j === 0) return (P[1][k] - P[0][k]) / pas(0);
    if (j === n - 1) return (P[j][k] - P[j - 1][k]) / pas(j - 1);
    const u = pas(j - 1), v = pas(j); return (P[j][k] - P[j - 1][k]) / u - (P[j + 1][k] - P[j - 1][k]) / (u + v) + (P[j + 1][k] - P[j][k]) / v;
  };
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < 6; s++) {
    const d = pas(i), t = s / 6, t2 = t * t, t3 = t2 * t;
    const v = k => P[i][k] * (2 * t3 - 3 * t2 + 1) + pente(i, k) * d * (t3 - 2 * t2 + t) + P[i + 1][k] * (3 * t2 - 2 * t3) + pente(i + 1, k) * d * (t3 - t2);
    L.push({ x: v('x'), y: v('y') });
  }
  L.push(P[n - 1]); return L;
}

/** Queue ajustée par le pêcheur : ses points [x, y] dans le repère du corps, du dos au ventre, et le passage vers la photo. */
function queueTracee(pg, coupe, bord, ech) {
  const arc = lisserTour(pg.tour), [xq, hq, bq] = coupe[coupe.length - 1], av = bord(xq + .06), Q = { x: (arc[0].x + arc.at(-1).x) / 2, y: (arc[0].y + arc.at(-1).y) / 2 };
  const m = { x: (av.d.x + av.v.x) / 2, y: (av.d.y + av.v.y) / 2 }, l = Math.hypot(Q.x - m.x, Q.y - m.y) || 1, cy = (hq + bq) / 2;
  let ax = { x: (Q.x - m.x) / l, y: (Q.y - m.y) / l };
  const bx = Math.min(...arc.map(p => p.x)), hx = Math.max(...arc.map(p => p.x)), by = Math.min(...arc.map(p => p.y)), hy = Math.max(...arc.map(p => p.y));
  // Hors de l'eau la queue pend : on la remet dans l'axe du corps, d'après le centre de sa surface
  let sx = 0, sy = 0, ns = 0;
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const x = bx + (hx - bx) * (i + .5) / 40, y = by + (hy - by) * (j + .5) / 40; if (dansTrace(arc, x, y)) { sx += x - Q.x; sy += y - Q.y; ns++; } }
  const lc = Math.hypot(sx, sy);
  if (ns && (sx * ax.x + sy * ax.y) / lc > .5) ax = { x: sx / lc, y: sy / lc };
  const nr = { x: -ax.y * pg.dos, y: ax.x * pg.dos }, large = borne(Math.hypot(arc[0].x - arc.at(-1).x, arc[0].y - arc.at(-1).y) / ((hq - bq) * ech), .5, 1.6);
  const corps = p => { const x = p.x - Q.x, y = p.y - Q.y; return [Math.min(xq, xq - (x * ax.x + y * ax.y) / ech), cy + (x * nr.x + y * nr.y) / ech]; };
  let pts = arc.map(corps), tol = .0012, court;
  const simple = P => {                      // ne garde que les points utiles à la forme
    if (P.length < 3) return P;
    const [p, q] = [P[0], P.at(-1)], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let k = 0, d = 0;
    P.forEach((c, i) => { const e = L < 1e-6 ? Math.hypot(c[0] - p[0], c[1] - p[1]) : Math.abs((q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0])) / L; if (e > d) { d = e; k = i; } });
    return d < tol ? [p, q] : [...simple(P.slice(0, k + 1)).slice(0, -1), ...simple(P.slice(k))];
  };
  do { court = simple(pts); tol *= 1.25; } while (court.length > 44);
  pts = [[xq + .012, cy + (hq - cy) * .9 * large], ...court, [xq + .012, cy + (bq - cy) * .9 * large]].map(p => [+borne(p[0], -1, 0).toFixed(4), +borne(p[1], -.5, .5).toFixed(4)]);
  return { pts, arc, large, versPhoto: (x, y) => { const d = (xq - x) * ech, h = (y - cy) * ech; return [Q.x + ax.x * d + nr.x * h, Q.y + ax.y * d + nr.y * h]; } };
}

/** Position dans l'image finale des points de la nageoire de queue (légèrement resserrés pour ne pas prendre le décor). */
export function uvQueue(voile, serre = .1) {
  const xs = voile.map(q => q[0]), ys = voile.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cy = (voile[0][1] + voile[voile.length - 1][1]) / 2;
  return voile.map(q => {
    const x = q[0] + (x1 - q[0]) * serre, y = q[1] + (cy - q[1]) * serre;
    return [(3 + (x - x0) / (x1 - x0) * (CASE - 6)) / LARGEUR, (ROBE + 3 + (y1 - y) / (y1 - y0) * (NAGEOIRES - 6)) / (ROBE + NAGEOIRES)];
  });
}

/**
 * Fabrique la peau du poisson. `gomme(x, y)` : vrai si le pêcheur a gommé ce point (mains, épuisette…).
 * `fin` : 1 = pleine qualité, 0.5 = aperçu rapide. Renvoie { toile, g : corpulence à chaque repère, q : queue dessinée }.
 * `pg.tour` : poignées de la queue ajustées par le pêcheur (points de la photo) ; sans elles, queue type de l'espèce.
 */
export function derouler(img, pg, coupe, voile, gomme, fin = 1) {
  const bord = contour(pg, coupe), { xq } = repere(pg, coupe), vraie = longueurCorps(bord, xq), tracee = pg.tour ? queueTracee(pg, coupe, bord, vraie) : null;
  if (tracee) voile = tracee.pts;
  const W = LARGEUR * fin, H = ROBE * fin, px = new Float32Array(W * H * 3), trou = new Uint8Array(W * H);
  let somme = 0, nb = 0;
  for (let i = 0; i < W; i++) {
    const { d, v, h, b } = bord(xq + (i + .5) / W * (.49 - xq));
    const ox = (d.x * b + v.x * h) / (h + b), oy = (d.y * b + v.y * h) / (h + b);
    for (let j = 0; j < H; j++) {
      const w = 1 - 2 * (j + .5) / H, e = w > 0 ? d : v, f = Math.abs(w) * .93;   // on reste un peu à l'intérieur du bord
      const x = ox + (e.x - ox) * f, y = oy + (e.y - oy) * f, c = lire(img, x, y), k = j * W + i;
      px[k * 3] = c[0]; px[k * 3 + 1] = c[1]; px[k * 3 + 2] = c[2];
      if (gomme && gomme(x, y)) trou[k] = 1; else { somme += c[0] * .3 + c[1] * .59 + c[2] * .11; nb++; }
    }
  }
  boucher(px, trou, W, H);

  // Exposition : une photo trop sombre ou brûlée donne quand même un poisson bien visible
  const gain = borne(112 / Math.max(20, somme / Math.max(1, nb)), .8, 1.7);
  const toile = document.createElement('canvas'); toile.width = W; toile.height = (ROBE + NAGEOIRES) * fin;
  const g2 = toile.getContext('2d'), robe = g2.createImageData(W, H), dos = [0, 0, 0]; let m = 0;
  for (let k = 0; k < W * H; k++) {
    for (let c = 0; c < 3; c++) robe.data[k * 4 + c] = px[k * 3 + c] * gain;
    robe.data[k * 4 + 3] = 255;
    const j = k / W | 0, i = k % W;
    if (j > H * .04 && j < H * .16 && i > W * .25 && i < W * .7) { m++; for (let c = 0; c < 3; c++) dos[c] += Math.min(255, px[k * 3 + c] * gain); }
  }
  g2.putImageData(robe, 0, 0);

  // Nageoire de la queue : le triangle (base, pointe haute, pointe basse) de la photo est posé sur celui de l'espèce
  const L = CASE * fin, N = NAGEOIRES * fin, queue = g2.createImageData(L, N);
  const xs = voile.map(q => q[0]), ys = voile.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const B = [xq, (voile[0][1] + voile[voile.length - 1][1]) / 2], [U, D] = pointes(voile);
  const ux = U[0] - B[0], uy = U[1] - B[1], dx = D[0] - B[0], dy = D[1] - B[1], det = ux * dy - dx * uy || 1e-6, mg = 3 * fin;
  // Couleurs de référence : la fin du corps et la racine de la nageoire. Ce qui en est loin (herbe, eau, vêtement) est remplacé.
  const bouts = tracee ? tracee.arc : [pg.qh, pg.qb], mi = { x: bouts.reduce((s, p) => s + p.x, 0) / bouts.length - pg.queue.x, y: bouts.reduce((s, p) => s + p.y, 0) / bouts.length - pg.queue.y }, fond = [0, 0, 0]; let nf = 0;
  for (let j = H * .3 | 0; j < H * .7; j += 2) for (let i = 0; i < W * .08; i += 2) { nf++; for (let c = 0; c < 3; c++) fond[c] += px[(j * W + i) * 3 + c]; }
  const racine = [.12, .2, .28, .36, .44].map(t => lire(img, pg.queue.x + mi.x * t, pg.queue.y + mi.y * t)).sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])[2];
  const corps = fond.map(v => v / nf), refs = [corps, racine.map((v, c) => (Math.hypot(...racine.map((r, k) => r - corps[k])) > 130 ? corps[c] : v))];
  const effaces = [], proches = new Map();
  for (let j = 0; j < N; j++) for (let i = 0; i < L; i++) {
    const x = x0 + (i - mg) / (L - 2 * mg) * (x1 - x0) - B[0], y = y1 - (j - mg) / (N - 2 * mg) * (y1 - y0) - B[1];
    const s = (x * dy - dx * y) / det, t = (ux * y - x * uy) / det, q = pg.queue;
    const [fx, fy] = tracee ? tracee.versPhoto(x + B[0], y + B[1]) : [q.x + (pg.qh.x - q.x) * s + (pg.qb.x - q.x) * t, q.y + (pg.qh.y - q.y) * s + (pg.qb.y - q.y) * t];
    const c = lire(img, fx, fy), k = (j * L + i) * 4;
    const loin = Math.min(...refs.map(r => Math.hypot(c[0] - r[0], c[1] - r[1], c[2] - r[2])));
    const main = gomme && gomme(fx, fy), m2 = main ? 1 : tracee ? +!dansTrace(tracee.arc, fx, fy) : borne((loin - 50) / 40, 0, 1);   // queue dessinée : on fait confiance au tracé
    const rayon = .84 + .2 * (.5 + .5 * Math.sin((s - t) / (Math.abs(s) + Math.abs(t) + .05) * 34));
    if (main) effaces.push([k, i, j, rayon]);
    else if (gomme && m2 < .2) { const q = (j >> 4) * 64 + (i >> 4), v = proches.get(q) || [i, j, 0, 0, 0, 0]; v[2]++; for (let a = 0; a < 3; a++) v[3 + a] += c[a]; proches.set(q, v); }
    for (let a = 0; a < 3; a++) queue.data[k + a] = (c[a] * (1 - m2) + refs[1][a] * rayon * m2) * gain;
    queue.data[k + 3] = 255;
  }
  // Main effacée sur la queue : couleur de la nageoire juste à côté, en écartant les coins d'ombre
  if (effaces.length && proches.size > 5) {
    const clair = v => (v[3] + v[4] + v[5]) / v[2], tous = [...proches.values()], med = tous.map(clair).sort((a, b) => a - b)[tous.length >> 1], nets = tous.filter(v => clair(v) > med * .7 && clair(v) < med * 1.5);
    for (const [k, i, j, rayon] of effaces) {
      let t = 0; const m = [0, 0, 0];
      for (const v of nets) { const p = 1 / (60 + (v[0] - i) ** 2 + (v[1] - j) ** 2) ** 1.7; t += p; for (let a = 0; a < 3; a++) m[a] += v[3 + a] / v[2] * p; }
      for (let a = 0; a < 3; a++) queue.data[k + a] = m[a] / t * (.94 + (rayon - .94) * .6 + .06) * gain;
    }
  }
  g2.putImageData(queue, 0, H);

  // Nageoire dorsale, souvent repliée ou cachée : redessinée aux couleurs du dos
  const nag = g2.createImageData(L, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < L; i++) {
    const v = j / N, r = .5 + .5 * Math.sin((i / L + (1 - v) * .12) * Math.PI * 30), ton = (.68 + .3 * r ** 3) * (.82 + .3 * v), k = (j * L + i) * 4;
    for (let c = 0; c < 3; c++) nag.data[k + c] = Math.min(165, dos[c] / m) * ton;
    nag.data[k + 3] = 255;
  }
  g2.putImageData(nag, L, H);

  return { toile, q: tracee ? voile : undefined, g: [...REPERES.map(x => { const { d, v, h, b } = bord(x); return +borne(Math.hypot(d.x - v.x, d.y - v.y) / ((h + b) * vraie), .7, 1.5).toFixed(3); }), tracee ? +tracee.large.toFixed(3) : 1] };
}

/**
 * Remplit les zones gommées : la couleur est celle de la peau la plus proche, et seul le grain des
 * écailles est repris ailleurs sur le corps. Ce qui n'est pas de la peau (reste de doigt, ombre,
 * herbe, nageoire sombre) est repéré par sa couleur et n'est jamais recopié.
 */
function boucher(px, trou, W, H) {
  if (!trou.includes(1)) return;
  const T = W / 64, NX = 64, NY = Math.round(H / T), N = NX * NY, moy = new Float32Array(N * 3), nb = new Float32Array(N);
  // Le bord d'une main garde son ombre : on déborde un peu, en fondu
  const R = Math.max(3, Math.round(W / 85)), dist = new Uint8Array(W * H).fill(255); let front = [];
  for (let k = 0; k < W * H; k++) if (trou[k]) { dist[k] = 0; front.push(k); }
  const pts = [...front];
  for (let d = 1; d <= R; d++) {
    const suite = [];
    for (const k of front) { const i = k % W; for (const q of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < W * H && dist[q] === 255) { dist[q] = d; suite.push(q); pts.push(q); } }
    front = suite;
  }
  // Couleur moyenne de la peau par petits carreaux
  const carreau = k => Math.min(NY - 1, (k / W | 0) / T | 0) * NX + ((k % W) / T | 0);
  for (let k = 0; k < W * H; k++) if (dist[k] > R * .6) { const c = carreau(k); nb[c]++; for (let a = 0; a < 3; a++) moy[c * 3 + a] += px[k * 3 + a]; }
  for (let c = 0; c < N; c++) for (let a = 0; a < 3; a++) moy[c * 3 + a] /= nb[c] || 1;
  // Un carreau est sûr s'il ressemble à ses voisins, surtout à ceux qui sont plus haut sur le flanc
  const milieu = l => l.sort((a, b) => a - b)[l.length >> 1], ecart = (c, m) => Math.hypot(moy[c * 3] - m[0], moy[c * 3 + 1] - m[1], moy[c * 3 + 2] - m[2]);
  const sur = new Uint8Array(N);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const c = j * NX + i, v = []; if (nb[c] < T * T * .3) continue;
    const y0 = j > NY * .7 ? j - 6 : j - 2, y1 = j > NY * .7 ? j : j < NY * .2 ? j + 5 : j + 2;
    for (let y = Math.max(0, y0); y <= Math.min(NY - 1, y1); y++) for (let x = Math.max(0, i - 8); x <= Math.min(NX - 1, i + 8); x++) if (nb[y * NX + x] > T * T * .3) v.push(y * NX + x);
    const m = [0, 1, 2].map(a => milieu(v.map(q => moy[q * 3 + a]))), seuil = Math.max(26, Math.min(48, 2 * milieu(v.map(q => ecart(q, m)))));
    sur[c] = ecart(c, m) < seuil ? 1 : 0;
  }
  const surs = [...sur.keys()].filter(c => sur[c]);
  if (surs.length < 8) for (let c = 0; c < N; c++) if (nb[c] && !sur[c]) { sur[c] = 1; surs.push(c); }
  if (!surs.length) return;
  // Couleur attendue partout : les carreaux sûrs les plus proches comptent le plus
  const peau = new Float32Array(N * 3);
  for (let c = 0; c < N; c++) {
    let t = 0; const i = c % NX, j = c / NX | 0;
    for (const q of surs) { const dx = (q % NX) - i, dy = (q / NX | 0) - j, p = 1 / (.3 + dx * dx + dy * dy * 1.6) ** 1.7; t += p; for (let a = 0; a < 3; a++) peau[c * 3 + a] += moy[q * 3 + a] * p; }
    for (let a = 0; a < 3; a++) peau[c * 3 + a] /= t;
  }
  const lire2 = (tab, k, a) => {             // valeur lissée entre les carreaux
    const x = borne((k % W + .5) / T - .5, 0, NX - 1.001), y = borne(((k / W | 0) + .5) / T - .5, 0, NY - 1.001), i = x | 0, j = y | 0, u = x - i, v = y - j, q = j * NX + i;
    return (tab[q * 3 + a] * (1 - u) + tab[q * 3 + 3 + a] * u) * (1 - v) + (tab[(q + NX) * 3 + a] * (1 - u) + tab[(q + NX) * 3 + 3 + a] * u) * v;
  };
  // Grain des écailles : pour chaque zone, le décalage le plus court qui ne tombe que sur de la peau sûre
  const zone = new Uint8Array(W * H), source = px.slice(), dansZone = new Set(pts);
  const bon = k => dist[k] === 255 && sur[carreau(k)];
  for (const k0 of pts) {
    if (zone[k0]) continue;
    const pile = [k0], Z = []; zone[k0] = 1;
    while (pile.length) { const k = pile.pop(), i = k % W; Z.push(k); for (const q of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < W * H && !zone[q] && dansZone.has(q)) { zone[q] = 1; pile.push(q); } }
    const pas = Math.max(1, Z.length / 160 | 0); let mieux = null;
    for (let dy = 0; dy >= -H * .5; dy -= T) for (let dx = -W * .5; dx <= W * .5; dx += T / 2) {
      const gx = Math.round(dx), gy = Math.round(dy); let rate = 0, n = 0;
      for (let a = 0; a < Z.length; a += pas) { n++; const x = Z[a] % W + gx, y = (Z[a] / W | 0) + gy; if (x < 0 || x >= W || y < 0 || !bon(y * W + x)) rate++; }
      const v = rate / n * 6 + Math.hypot(dx, dy * 1.5) / W; if (!mieux || v < mieux.v) mieux = { v, gx, gy };
    }
    for (const k of Z) {
      const x = k % W + mieux.gx, y = (k / W | 0) + mieux.gy, q = y * W + x, ok = x >= 0 && x < W && y >= 0 && bon(q), f = 1 - dist[k] / (R + 1);
      for (let a = 0; a < 3; a++) {
        const grain = ok ? borne(source[q * 3 + a] - lire2(moy, q, a), -32, 32) : 0;
        px[k * 3 + a] = source[k * 3 + a] * (1 - f) + borne(lire2(peau, k, a) + grain, 0, 255) * f;
      }
    }
  }
}
