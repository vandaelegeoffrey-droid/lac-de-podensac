// ================================================================
// Le petit personnage du jeu de pêche (peche.js) : fillette rousse de dessin
// animé, robe à fleurs et sandales, et les poissons qu'elle attrape.
// Tout est dessiné ici, sans aucune photo. 1 unité = 1 mètre, elle regarde vers +x.
// ================================================================
import { BufferGeometry, BufferAttribute, CanvasTexture, Mesh, Vector3 } from './three-r188.min.js?v=20261225';
import { hasard, teinte } from './formes.js?v=20261226a';

const { sin, cos, PI, hypot, exp, min, max, abs, sqrt } = Math;
const borne = (v, a, b) => min(b, max(a, v)), pente = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mele = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), fonce = (c, k) => c.map(v => v * k);

const DE_COTE = P => [P[0], 0, P[2]], VERS_LE_HAUT = () => [0, 1, 0], AUTOUR_DE_X = P => [0, P[1], P[2]];      // de quel côté regarde une surface

/** Assemble des surfaces lisses : chaque surface est une fonction (u, v) de 0 à 1 qui donne un point. */
function pate() {
  const p = [], n = [], c = [], t = [], ix = [];
  const m = {
    surface(nu, nv, f, col, dehors, uv) {
      const k = p.length / 3, e = 1e-3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, P = f(u, v), v0 = max(0, v - e), v1 = min(1, v + e), a = f(u + e, borne(v, .004, .996)), b = f(u - e, borne(v, .004, .996)), d = f(u, v1), g = f(u, v0);
        const A = a.map((q, h) => q - b[h]), B = d.map((q, h) => q - g[h]); let N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
        const l = hypot(...N) || 1, D = typeof dehors === 'function' ? dehors(P) : dehors ? P.map((q, h) => q - dehors[h]) : N, s = N[0] * D[0] + N[1] * D[1] + N[2] * D[2] < 0 ? -1 : 1; N = N.map(q => q / l * s);
        p.push(...P); n.push(...N); c.push(...(typeof col === 'function' ? col(u, v, P) : col)); t.push(...(uv ? uv(u, v) : [0, 0]));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = k + j * (nu + 1) + i; ix.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); }
      return m;
    },
    boule(x, y, z, a, b, e, col, nu = 16, nv = 10) { return m.surface(nu, nv, (u, v) => [x + a * sin(v * PI) * cos(u * 2 * PI), y - b * cos(v * PI), z + e * sin(v * PI) * sin(u * 2 * PI)], col, [x, y, z]); },
    /** Tube souple passant par des points [x, y, z, rayon]. */
    tube(pts, col, cotes = 8, pas = 14) {
      const q = v => courbe(pts, v), U = [], n0 = [0, 0, 1];
      for (let j = 0; j <= pas; j++) { const a = q(max(0, j / pas - .01)), b = q(min(1, j / pas + .01)), d = [0, 1, 2].map(i => b[i] - a[i]), l = hypot(...d) || 1, D = d.map(v => v / l), r = abs(D[2]) > .9 ? [1, 0, 0] : n0; let w = [D[1] * r[2] - D[2] * r[1], D[2] * r[0] - D[0] * r[2], D[0] * r[1] - D[1] * r[0]]; const lw = hypot(...w); w = w.map(v => v / lw); U.push([w, [D[1] * w[2] - D[2] * w[1], D[2] * w[0] - D[0] * w[2], D[0] * w[1] - D[1] * w[0]]]); }
      const k = p.length / 3;
      for (let j = 0; j <= pas; j++) { const P = q(j / pas), [a, b] = U[j]; for (let i = 0; i <= cotes; i++) { const o = i / cotes * 2 * PI, N = a.map((v, h) => v * cos(o) + b[h] * sin(o)); p.push(P[0] + N[0] * P[3], P[1] + N[1] * P[3], P[2] + N[2] * P[3]); n.push(...N); c.push(...(typeof col === 'function' ? col(i / cotes, j / pas) : col)); t.push(0, 0); } }
      for (let j = 0; j < pas; j++) for (let i = 0; i < cotes; i++) { const a = k + j * (cotes + 1) + i; ix.push(a, a + cotes + 1, a + 1, a + 1, a + cotes + 1, a + cotes + 2); }
      return m;
    },
    /** Éventail plat ou presque : un centre et son contour, avec une couleur au centre et une au bord. */
    eventail(centre, bord, nor, col, colBord = col) { const k = p.length / 3; [centre, ...bord].forEach((P, i) => { p.push(...P); n.push(...(typeof nor === 'function' ? nor(P) : nor)); c.push(...(i ? colBord : col)); t.push(0, 0); }); for (let i = 1; i <= bord.length; i++) ix.push(k, k + i, k + (i % bord.length) + 1); return m; },
    finir() { const g = new BufferGeometry(); for (const [nom, a, k] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['uv', t, 2]]) g.setAttribute(nom, new BufferAttribute(new Float32Array(a), k)); g.setIndex(ix); return g; },
  };
  return m;
}
/** Courbe douce (Catmull-Rom) à travers des listes de nombres. */
function courbe(P, t) {
  const n = P.length - 1, i = min(n - 1, max(0, Math.floor(t * n))), f = t * n - i, q = k => P[borne(k, 0, n)], [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
  return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
}

/** Matière douce de dessin animé, avec ou sans tissu. */
export const matiere = (mat, GLSL, tissu) => mat({
  uniforms: { uTissu: { value: tissu || null }, uAvec: { value: tissu ? 1 : 0 } },
  vertexShader: 'attribute vec3 color; varying vec3 vP,vN,vC; varying vec2 vU; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; vC=color; vU=uv; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `${GLSL} uniform sampler2D uTissu; uniform float uAvec; varying vec3 vP,vN,vC; varying vec2 vU; void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP); vec3 c=vC; if(uAvec>.5) c*=texture2D(uTissu,vU).rgb;
    float l=.76+.31*smoothstep(-.55,.95,dot(n,uSoleil))+.07*n.y, bord=pow(1.-max(0.,dot(n,v)),3.); c=c*mix(vec3(1.02,.96,.98),vec3(1.04,1.,.95),smoothstep(.7,1.05,l))*l+vec3(.10,.11,.09)*bord; gl_FragColor=vec4(voile(c,vP),1.); }`,
});

const PEAU = teinte('#f6cdb2'), ROSE = teinte('#ee9c8c'), ROUX = teinte('#d9772f'), ROUX2 = teinte('#b9581d'), CUIR = teinte('#a75c31'), SEMELLE = teinte('#c9a27a'), BLANC = teinte('#fffdf8'), BLEU = teinte('#a9c8ee');

/** Tissu blanc semé de petites fleurs bleues et jaunes. */
function tissuFleuri() {
  const T = 512, c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'), al = hasard(14); g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, T, T);
  const fleur = (x, y, r, col, coeur) => { for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) { const X = x + dx, Y = y + dy; if (X < -40 || Y < -40 || X > T + 40 || Y > T + 40) continue; g.fillStyle = '#7fa07a'; for (const a of [.6, 2.5, 4.4]) { g.beginPath(); g.ellipse(X + cos(a) * r * 1.35, Y + sin(a) * r * 1.35, r * .6, r * .26, a, 0, 7); g.fill(); } g.fillStyle = col; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(X + cos(i * 1.257) * r * .55, Y + sin(i * 1.257) * r * .55, r * .5, 0, 7); g.fill(); } g.fillStyle = coeur; g.beginPath(); g.arc(X, Y, r * .32, 0, 7); g.fill(); } };
  const N = 7; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const b = (i + j) % 2, x = (i + .5 + (al() - .5) * .4) * T / N, y = (j + .5 + (al() - .5) * .4) * T / N; fleur(x, y, b ? 25 : 18, b ? (al() < .5 ? '#3f69b5' : '#6d95d6') : '#eeb03a', b ? '#f7d56b' : '#a8602a'); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = 1000; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ── Tête : une forme de base, sur laquelle tout se dessine ───────
const C = .165;      // hauteur du centre de la tête au-dessus du cou
const joue = (x, y, z) => exp(-((x - .62) ** 2 + (y + .36) ** 2 + (abs(z) - .62) ** 2) / .22);
/** Point de la tête dans la direction (lacet, hauteur), à la distance `plus` de la peau. */
function crane(a, h, plus = 0) {
  const x = cos(a) * cos(h), y = sin(h), z = sin(a) * cos(h), r = 1 + .07 * joue(x, y, z) - .05 * pente(-.55, -1, y);
  return [(.152 * r + plus) * x, C + ((y > 0 ? .166 : .150) * r + plus) * y, (.158 * r + plus) * z];
}
const normaleTete = P => { const v = [P[0] / .152, (P[1] - C) / .16, P[2] / .158], l = hypot(...v); return v.map(q => q / l); };

function tete() {
  const m = pate(), O = [0, C, 0];
  m.surface(40, 28, (u, v) => crane(u * 2 * PI, (v - .5) * PI), PEAU, O);
  const trace = (a, h, forme, haut, col, bord) => m.eventail(crane(a, h, haut), forme.map(([x, y]) => crane(a + x, h + y, haut)), normaleTete, col, bord), rond = (rx, ry, n = 22, d = 0) => Array.from({ length: n }, (_, i) => [cos(i / n * 2 * PI) * rx, sin(i / n * 2 * PI) * ry + d]);
  for (const s of [-1, 1]) {
    m.boule(-.004, C - .012, s * .164, .024, .035, .018, PEAU, 14, 10); m.boule(.002, C - .012, s * .178, .012, .020, .006, mele(PEAU, ROSE, .35), 10, 8); m.boule(.008, C - .046, s * .178, .0055, .0055, .0055, BLANC, 8, 6);      // oreilles et petites perles
    trace(s * .60, -.30, rond(.21, .15), .0012, ROSE, PEAU);      // joues roses
    const A = s * .36, H = -.03; trace(A, H, rond(.142, .172), .0016, teinte('#6b3d25')); trace(A, H - .012, rond(.132, .152), .0024, BLANC);
    trace(A - s * .008, H - .012, rond(.098, .124), .0034, teinte('#8fb3c4'), teinte('#4d7488')); trace(A - s * .008, H - .012, rond(.054, .068), .0044, teinte('#1d2830'));
    trace(A - s * .008 + .04, H + .042, rond(.031, .036, 14), .0054, BLANC); trace(A - s * .008 - .035, H - .066, rond(.016, .018, 10), .0054, BLANC);
    for (let i = 0; i < 3; i++) { const a = A + s * (.10 + i * .028), h = H + .125 - i * .035, P = crane(a, h, .002), Q = crane(a + s * .055, h + .042, .010); m.tube([[...P, .0026], [...Q, .0008]], teinte('#6b3d25'), 5, 2); }      // cils
    m.tube([-1, -.3, .4, 1].map(t => { const P = crane(A + s * t * .125, .235 - t * t * .035, .0012); return [...P, .0052 - abs(t) * .0022]; }), ROUX2, 6, 10);      // sourcils
  }
  m.boule(.158, C - .037, 0, .013, .012, .015, mele(PEAU, ROSE, .22), 14, 10);      // nez
  // grand sourire : bouche ouverte, dents du haut, langue
  const S = 18, sourire = (l, haut, bas) => [...Array.from({ length: S + 1 }, (_, i) => { const t = i / S * 2 - 1; return [t * l, haut * t * t]; }), ...Array.from({ length: S - 1 }, (_, i) => { const t = 1 - (i + 1) / S * 2; return [t * l, haut * t * t - bas * (1 - t * t)]; })];
  const B = -.375; trace(0, B - .02, sourire(.225, .075, .150).map(([x, y]) => [x, y + .02]), .0020, teinte('#8f3532')); trace(0, B - .02, sourire(.185, .058, .052).map(([x, y]) => [x, y + .016]), .0032, BLANC);
  trace(0, B - .085, rond(.085, .036, 14), .0030, teinte('#e58478'));
  m.tube([-1, -.5, 0, .5, 1].map(t => [...crane(t * .235, B + .078 * t * t, .0012), .0030]), teinte('#c9695c'), 5, 14);

  // cheveux tirés vers la couette : une calotte qui disparaît sous la peau au bord du visage
  const haut = [-.42, .84, -.34], lh = hypot(...haut), H = haut.map(v => v / lh), fr = pate();
  const visage = (a, h) => { const y = a > PI ? a - 2 * PI : a, s = sqrt((y / 1.36) ** 2 + ((h + .28) / .99) ** 2 * (h > -.28 ? 1 : .2)); return s; };
  fr.surface(96, 48, (u, v) => { const a = u * 2 * PI, h = (v - .5) * PI, k = pente(.93, 1.02, visage(a, h)) * (.42 + .58 * pente(1, 1.6, visage(a, h))) * pente(-.86, -.70, h) * (.45 + .55 * pente(-.86, -.1, h)) * (1 - .55 * exp(-((abs(a > PI ? a - 2 * PI : a) - 1.6) ** 2 + (h + .08) ** 2) / .05)); const w = .5 + .5 * sin(angleAutour(a, h, H) * 44); return crane(a, h, -.004 + k * (.0205 + .0026 * w)); },
    (u, v) => { const q = angleAutour(u * 2 * PI, (v - .5) * PI, H); return mele(ROUX2, ROUX, .52 + .30 * sin(q * 44) + .22 * sin(q * 17 + 1)); }, O);
  for (const s of [-1, 1]) fr.tube([[...crane(s * 1.12, .42, .004), .004], [...crane(s * 1.24, .1, .010), .005], [...crane(s * 1.20, -.25, .012), .0035], [...crane(s * 1.10, -.45, .018), .001]], ROUX, 6, 14);      // mèches folles
  // chouchou bleu à petits carreaux
  const base = crane(Math.atan2(H[2], H[0]), Math.asin(H[1]), .022), [e1, e2] = repere(H);
  fr.surface(48, 12, (u, v) => { const a = u * 2 * PI, b = v * 2 * PI, r = .037 + .019 * cos(b) * (1 + .16 * sin(a * 9)), y = .019 * sin(b) + .006 * sin(a * 9); return base.map((q, i) => q + (e1[i] * cos(a) + e2[i] * sin(a)) * r + H[i] * y); }, (u, v) => (((u * 24 | 0) + (v * 6 | 0)) % 2 ? teinte('#8fb6ea') : teinte('#dfeafa')));
  return { peau: m.finir(), cheveux: fr.finir(), base, axe: H };
}
const repere = H => { const a = [H[1], -H[0], 0], l = hypot(...a), e1 = a.map(v => v / l); return [e1, [H[1] * e1[2] - H[2] * e1[1], H[2] * e1[0] - H[0] * e1[2], H[0] * e1[1] - H[1] * e1[0]]]; };
function angleAutour(a, h, H) { const d = [cos(a) * cos(h), sin(h), sin(a) * cos(h)], [e1, e2] = repere(H), s = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return Math.atan2(s(d, e1), s(d, e2)); }

function couette() {      // origine : le chouchou
  const m = pate(), al = hasard(8);
  for (let i = 0; i < 22; i++) { const a = i * 2.4, e = sqrt(i / 22), y = cos(a) * e, z = sin(a) * e, l = .85 + al() * .3; m.tube([[0, 0, 0, .012], [-.022 + y * .030, .052 * l, z * .032, .017], [-.072 + y * .040, .058 * l + y * .01, z * .048, .017], [-.112 + y * .040, .002 + y * .012, z * .052, .013], [-.122 + y * .044 - al() * .02, -.066 * l, z * .050 + (al() - .5) * .02, .0015]], mele(ROUX2, ROUX, .35 + al() * .85), 7, 12); }
  return m.finir();
}

/** Robe : jupe qui s'évase, buste, grand col froncé. Origine au bassin. */
function robe() {
  const m = pate(), P = [[-.085, .165, .180], [-.02, .140, .152], [.05, .108, .118], [.105, .086, .096], [.17, .086, .101], [.23, .080, .102], [.268, .058, .078], [.285, .036, .040]];
  m.surface(72, 30, (u, v) => { const [y, a, b] = courbe(P, v), o = u * 2 * PI, k = 1 + (1 - pente(0, .42, v)) * (.055 * sin(o * 9) + .02 * sin(o * 5 + 1)); return [a * k * cos(o), y + (1 - pente(0, .1, v)) * .006 * sin(o * 18), b * k * sin(o)]; }, BLANC, DE_COTE, (u, v) => [u * 3, v * 1.35]);
  m.surface(72, 10, (u, v) => { const o = u * 2 * PI, f = v * v; const r = .036 + .082 * v; return [(r + .006 * f * sin(o * 14)) * cos(o) * .92, .292 - .012 * v - .046 * f + .006 * f * cos(o * 14), (r + .006 * f * sin(o * 14)) * sin(o)]; }, (u, v) => (v > .9 ? teinte('#dfe7f2') : BLANC), VERS_LE_HAUT, (u, v) => [u * 3, .2 + v * .32]);
  return m.finir();
}
const boutons = () => { const m = pate(); for (let i = 0; i < 3; i++) m.boule([.0885, .0875, .087][i], .205 - i * .034, 0, .005, .0075, .0075, teinte('#d9b778'), 10, 8); m.tube([[0, .26, 0, .034], [0, .34, 0, .032]], PEAU, 12, 2); return m.finir(); };

const BRAS = [.125, .120], JAMBE = [.175, .175];
const membre = (l, a, b, plus) => { const m = pate(); m.tube([[0, 0, 0, a], [0, l * .5, 0, (a + b) / 2 * 1.04], [0, l, 0, b]], PEAU, 12, 6); m.boule(0, 0, 0, a, a, a, PEAU, 12, 8); m.boule(0, l, 0, b, b, b, PEAU, 12, 8); if (plus) plus(m); return m.finir(); };
const main = m => { const y = BRAS[1]; m.boule(0, y + .018, 0, .023, .028, .020, PEAU, 12, 8); m.tube([[.012, y + .004, 0, .0085], [.026, y + .022, 0, .0065]], PEAU, 6, 3); };
const manche = () => { const m = pate(); m.surface(28, 14, (u, v) => { const o = u * 2 * PI, r = (.018 + .040 * sin(PI * (.12 + v * .74))) * (1 + .05 * sin(o * 9) * v), y = -.026 + v * .092; return [r * cos(o), y, r * sin(o)]; }, BLANC, DE_COTE, (u, v) => [u * 1.1, v * .4]); m.surface(28, 3, (u, v) => { const o = u * 2 * PI, r = .040 + .012 * v + .004 * v * sin(o * 10); return [r * cos(o), .060 + v * .012, r * sin(o)]; }, teinte('#e3eaf4'), DE_COTE, (u, v) => [u, v * .05]); return m.finir(); };
function pied() {      // origine à la cheville, pointe vers +x
  const m = pate(); m.boule(.028, -.030, 0, .058, .024, .030, PEAU, 16, 10); m.boule(-.004, -.012, 0, .026, .032, .025, PEAU, 12, 8);
  m.surface(28, 6, (u, v) => { const o = u * 2 * PI, x = cos(o), z = sin(o), r = v < .2 ? v * 5 : v > .8 ? (1 - v) * 5 : 1; return [.028 + x * .068 * r, -.060 + borne((v - .2) / .6, 0, 1) * .016, z * (.034 + .006 * x) * r]; }, SEMELLE, [.028, -.052, 0]);
  const bride = (x, h, l, e) => m.tube(Array.from({ length: 7 }, (_, i) => { const a = i / 6 * PI; return [x + (e || 0) * cos(a), -.046 + sin(a) * h, cos(a) * l, .0072]; }), CUIR, 6, 12);
  bride(.056, .034, .034, .014); bride(.050, .037, .034, -.014); bride(.004, .056, .029); m.tube([[-.030, -.048, .020, .007], [-.034, -.010, 0, .007], [-.030, -.048, -.020, .007]], CUIR, 6, 8);
  return m.finir();
}

const Y = new Vector3(0, 1, 0), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3();
/** Plie un membre à deux os de A vers B ; le coude part du côté `vers`. */
function plier(haut, bas, A, B, [l1, l2], vers) {
  v1.subVectors(B, A); const d = min(v1.length(), (l1 + l2) * .999); v1.normalize(); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = sqrt(max(0, l1 * l1 - a * a));
  v2.copy(vers).addScaledVector(v1, -vers.dot(v1)).normalize(); v3.copy(A).addScaledVector(v1, a).addScaledVector(v2, h);
  haut.position.copy(A); haut.quaternion.setFromUnitVectors(Y, v2.subVectors(v3, A).normalize()); bas.position.copy(v3); v2.copy(A).addScaledVector(v1, d); bas.quaternion.setFromUnitVectors(Y, v2.sub(v3).normalize());
}

/** Le personnage. `poser(etat)` règle la pose ; `racine` est à mettre dans la scène, pieds en y = 0. */
export function creerPersonnage(mat, GLSL) {
  const uni = matiere(mat, GLSL), fleuri = matiere(mat, GLSL, tissuFleuri()), T = tete(), vide = new BufferGeometry();
  vide.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const piece = (g, parent, m = uni) => { const o = new Mesh(g, m); o.frustumCulled = false; if (parent) parent.add(o); return o; };
  const racine = piece(vide), corps = piece(vide, racine), R = piece(robe(), corps, fleuri); piece(boutons(), corps);
  const cou = piece(vide, corps); cou.position.set(.004, .300, 0); piece(T.peau, cou); piece(T.cheveux, cou);
  const queue = piece(couette(), cou); queue.position.set(...T.base);
  const paupieres = piece((() => { const m = pate(); for (const s of [-1, 1]) { const A = s * .36, H = -.03, P = Array.from({ length: 22 }, (_, i) => crane(A + cos(i / 22 * 2 * PI) * .148, H + sin(i / 22 * 2 * PI) * .178, .0072)); m.eventail(crane(A, H, .0072), P, normaleTete, PEAU); m.tube([-1, -.5, 0, .5, 1].map(t => [...crane(A + t * .135, H - .05 + t * t * .05, .0076), .0032]), teinte('#6b3d25'), 5, 10); } return m.finir(); })(), cou);
  const gHaut = membre(BRAS[0], .026, .021), gBas = membre(BRAS[1], .021, .0165, main), gM = manche(), cuisse = membre(JAMBE[0], .038, .029), tibia = membre(JAMBE[1], .029, .0205), gPied = pied();
  const bras = [-1, 1].map(s => { const h = piece(gHaut, corps); piece(gM, h, fleuri); return { h, b: piece(gBas, corps), A: new Vector3(0, .247, s * .092) }; });
  const jambes = [-1, 1].map(() => ({ h: piece(cuisse, racine), b: piece(tibia, racine), p: piece(gPied, racine) }));
  const BASSIN = .405, A = new Vector3(), B = new Vector3(), avant = new Vector3(1, .1, 0), coude = [new Vector3(-.4, -.75, -.7), new Vector3(-.4, -.75, .7)];
  let t = 0, cligne = 2;
  return {
    racine, corps, taille: 1.08,
    /** marche : phase du pas ou null ; saut : hauteur ; mains : deux points dans le repère du corps ; tete : [lacet, hauteur] ; penche : buste. */
    poser({ marche = null, saut = 0, mains, regard = [0, 0], penche = 0, balance = 0 }, dt) {
      t += dt; cligne -= dt; if (cligne < -.13) cligne = 1.8 + Math.random() * 3.2; paupieres.visible = cligne < 0;
      const pas = marche === null ? 0 : 1, souffle = sin(t * 2.1) * .0025; corps.position.set(0, BASSIN + saut + souffle + pas * abs(sin(marche || 0)) * .018, 0); corps.rotation.set(balance, 0, -penche);
      cou.rotation.set(balance * .5 + sin(t * .9) * .02, regard[0], regard[1] + penche * .6);
      queue.rotation.set(sin(t * 1.7) * .06 - balance * 1.5, 0, sin(t * 2.3) * .05 + pas * sin((marche || 0) * 2) * .22 + saut * 2.2);
      R.rotation.set(0, sin(t * 1.3) * .03 + pas * sin(marche || 0) * .10, 0);
      jambes.forEach((j, i) => {
        const s = i ? 1 : -1, f = (marche || 0) + (i ? PI : 0), x = pas * sin(f) * .115, y = .062 + pas * max(0, cos(f)) * .055 + saut * .9; A.set(0, BASSIN + saut - .035, s * .050); B.set(x + (pas ? 0 : .012 * s), y, s * (.054 + (pas ? 0 : .012)));
        plier(j.h, j.b, A, B, JAMBE, avant); j.p.position.copy(B); j.p.rotation.set(0, pas ? 0 : -s * .22, pas * -max(0, -sin(f + .6)) * .5 - saut * 2);
      });
      bras.forEach((b, i) => plier(b.h, b.b, b.A, mains[i], BRAS, coude[i]));
    },
  };
}

// ── Poissons du jeu ──────────────────────────────────────────────
// long : longueur dans le jeu ; haut, large : épaisseurs ; dos, flanc, ventre, nageoire ; motif(u, v) éclaircit ou fonce
const bandes = (n, f) => u => (sin(u * n * 2 * PI) > .35 && u > .22 && u < .92 ? f : 1), points = f => (u, v) => (sin(u * 46) * sin(v * 62 + sin(u * 23) * 2) > .45 ? f : 1);
const ALLURES = {
  commune: [.46, .155, .085, '#5d5226', '#b8913f', '#ead9a2', '#a9642e', (u, v) => 1 + .14 * sin(u * 70) * sin(v * 44)], miroir: [.46, .170, .090, '#5a4a2a', '#ab8748', '#ecd9aa', '#a8703a', (u, v) => (abs(v - .25) < .06 && sin(u * 40) > .2 ? 1.4 : 1)], lineaire: [.46, .150, .085, '#5c4d27', '#b08c42', '#ead7a0', '#a9682f', (u, v) => (abs(v) < .06 ? (sin(u * 60) > -.3 ? 1.4 : .9) : 1)],
  koi: [.42, .140, .080, '#ee6a1c', '#f58426', '#fbc583', '#f79443', () => 1], brochet: [.56, .088, .062, '#4e5a2c', '#7f8c45', '#ebe4bd', '#b9773a', points(1.45)], sandre: [.50, .096, .064, '#59604a', '#8f9779', '#eeebdc', '#8e9079', bandes(8, .74)], perche: [.32, .125, .062, '#46562c', '#9aa24d', '#f0e7c0', '#dd5a2c', bandes(6, .45)],
  bass: [.38, .130, .070, '#3f5229', '#839149', '#f0ecd2', '#6d7644', (u, v) => (abs(v + .02) < .13 + .05 * sin(u * 50) ? .55 : 1)], silure: [.66, .098, .088, '#34342b', '#5d5a42', '#cfc7a7', '#4a4736', points(.68)], baeri: [.62, .082, .070, '#5c564d', '#8b8477', '#e9e3d4', '#7c7469', (u, v) => (abs(v) < .05 && sin(u * 80) > 0 ? 1.5 : 1)], noir: [.62, .084, .072, '#23262b', '#3e434a', '#a8abab', '#30343a', (u, v) => (abs(v) < .05 && sin(u * 80) > 0 ? 1.6 : 1)],
};
/** Poisson de l'espèce, tête vers +x, centré. */
export function creerPoisson(espece, matP) {
  const [L, h, e, dos, flanc, ventre, nag, motif] = ALLURES[espece] || ALLURES.commune, D = teinte(dos), F = teinte(flanc), V = teinte(ventre), N = teinte(nag), m = pate(), fin = /brochet|silure|baeri|noir/.test(espece), esturgeon = /baeri|noir/.test(espece);
  // profil : u = 0 au museau, 1 à la queue
  const prof = u => (esturgeon ? min(1, .12 + 2.2 * u) : fin ? min(1, .22 + 3.2 * u) : sin(PI * min(.5, .06 + u * 1.15)) ** .8) * (1 - .80 * pente(.48, 1, u)), X = u => L * (.5 - .84 * u);
  const P = (u, v) => { const o = v * 2 * PI, r = prof(u) * pente(-.005, .03, u); return [X(u), r * h / 2 * sin(o) * (sin(o) > 0 ? 1.08 : .92), r * e / 2 * cos(o)]; };
  const couleur = (u, v) => { const y = sin(v * 2 * PI), c = y > 0 ? mele(F, D, pente(.15, .85, y)) : mele(F, V, pente(.05, .75, -y)); return fonce(c, y > -.55 ? motif(u, y * .5) : 1); };
  m.surface(24, 44, (v, u) => P(u, v), (v, u) => couleur(u, v), AUTOUR_DE_X);
  const voileP = (pts, z = 0, inc = 0) => { for (const s of [-1, 1]) m.eventail([pts.reduce((a, q) => a + q[0] / pts.length, 0), pts.reduce((a, q) => a + q[1] / pts.length, 0), z + inc * .5], pts.map(([x, y], i) => [x, y, z + inc * (i / pts.length)]), [0, 0, s], N, fonce(N, .8)); };
  const q = X(1), b = prof(1) * h / 2, H = max(h * .52, L * .10);
  voileP(espece === 'silure' ? [[q + .02, b], [q - .05 * L, H * .5], [q - .15 * L, H * .3], [q - .17 * L, 0], [q - .15 * L, -H * .3], [q - .05 * L, -H * .5], [q + .02, -b]] : [[q + .02, b], [q - .08 * L, H * .72], [q - .19 * L, H * (esturgeon ? 1.35 : 1.05)], [q - .16 * L, H * .5], [q - .10 * L, 0], [q - .16 * L, -H * .5], [q - (esturgeon ? .12 : .19) * L, -H * (esturgeon ? .5 : 1.05)], [q - .08 * L, -H * .66], [q + .02, -b]]);
  const dorsale = (a, z, k) => { const n = 8, bas = Array.from({ length: n + 1 }, (_, i) => a + (z - a) * i / n); voileP([...bas.map(u => [X(u), prof(u) * h * .52]), ...bas.reverse().map((u, i) => [X(u) - .02 * L, prof(u) * h * .52 + h * k * sin(PI * min(1, .18 + (n - i) * -0 + i / n * .72))])]); };
  if (/sandre|perche|bass/.test(espece)) { dorsale(.28, .54, .42); dorsale(.58, .80, .34); } else if (espece === 'silure') dorsale(.28, .34, .35); else if (fin) dorsale(.74, .88, .55); else dorsale(.36, .76, .24);
  voileP([[X(.72), -prof(.72) * h * .4], [X(.80), -prof(.72) * h * .5 - h * .26], [X(.86), -prof(.86) * h * .4]]); voileP([[X(.46), -h * .40], [X(.56), -h * .72], [X(.55), -h * .36]], e * .2, e * .2); voileP([[X(.46), -h * .40], [X(.56), -h * .72], [X(.55), -h * .36]], -e * .2, -e * .2);
  for (const s of [-1, 1]) {
    voileP([[X(.24), -h * .16], [X(.36), -h * .46], [X(.37), -h * .20]], s * prof(.25) * e * .46, s * e * .35);
    const U = esturgeon ? .13 : .10, y = prof(U) * h * .17, z = s * prof(U) * e * .43, r = max(.0085, h * .062); m.boule(X(U), y, z, r, r, r * .7, BLANC, 12, 8); m.boule(X(U) + r * .12, y, z + s * r * .38, r * .62, r * .62, r * .5, teinte('#1c1c1c'), 10, 8);
    if (/commune|miroir|lineaire|koi|silure|baeri|noir/.test(espece)) { const g = espece === 'silure' ? .20 : .05; m.tube([[X(.03), -h * .10, s * e * .14, .003], [X(.03) + g * L * .5, -h * .30, s * (e * .3 + g * .12), .0024], [X(.03) + g * L * .8, -h * .46 - g * .1, s * (e * .3 + g * .3), .0008]], fonce(D, 1.1), 5, 8); }
  }
  const o = new Mesh(m.finir(), matP); o.frustumCulled = false; o.userData.long = L; return o;
}
/** Bouchon : antenne rouge, corps blanc et rouge. Origine à la ligne de flottaison. */
export function creerBouchon(matP) { const m = pate(), R = teinte('#e8402a'); m.tube([[0, .05, 0, .009], [0, .24, 0, .009]], (u, v) => (v > .45 ? teinte('#ff5a1f') : teinte('#ffe04a')), 8, 10); m.boule(0, .24, 0, .014, .014, .014, teinte('#ff5a1f'), 10, 8); m.surface(18, 16, (u, v) => { const r = .046 * sin(PI * v) ** .8; return [r * cos(u * 2 * PI), -.10 + v * .17, r * sin(u * 2 * PI)]; }, (u, v) => (v > .56 ? R : BLANC), [0, -.02, 0]); m.tube([[0, -.2, 0, .005], [0, -.09, 0, .006]], teinte('#333333'), 6, 2); const o = new Mesh(m.finir(), matP); o.frustumCulled = false; return o; }

/** Tube dont on peut changer les points à chaque image : la canne et le fil. */
export function tubeSouple(n, cotes, couleur, matP) {
  const g = new BufferGeometry(), k = (n + 1) * (cotes + 1), p = new Float32Array(k * 3), no = new Float32Array(k * 3), c = new Float32Array(k * 3), ix = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= cotes; i++) c.set(couleur(j / n), (j * (cotes + 1) + i) * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < cotes; i++) { const a = j * (cotes + 1) + i; ix.push(a, a + cotes + 1, a + 1, a + 1, a + cotes + 1, a + cotes + 2); }
  for (const [nom, a, t] of [['position', p, 3], ['normal', no, 3], ['color', c, 3], ['uv', new Float32Array(k * 2), 2]]) g.setAttribute(nom, new BufferAttribute(a, t)); g.setIndex(ix);
  const o = new Mesh(g, matP); o.frustumCulled = false;
  o.userData.suivre = (pts, rayon) => {
    for (let j = 0; j <= n; j++) {
      const a = pts[max(0, j - 1)], b = pts[min(n, j + 1)], d = v1.subVectors(b, a).normalize(), u = v2.set(d.z, 0, -d.x); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize(); const w = v3.crossVectors(d, u), r = rayon(j / n);
      for (let i = 0; i <= cotes; i++) { const t = i / cotes * 2 * PI, q = (j * (cotes + 1) + i) * 3; for (const [h, ax] of ['x', 'y', 'z'].entries()) { const N = u[ax] * cos(t) + w[ax] * sin(t); no[q + h] = N; p[q + h] = pts[j][ax] + N * r; } }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  return o;
}
