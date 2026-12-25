// ================================================================
// La vie en surface, vue d'en dessous (demande de Geoffrey) : canards
// qui pagaient et basculent, martin-pêcheur qui plonge, barques et
// float tubes de la zone carnassier. Décor, sans lien avec les
// réservations. Formes et matières communes avec peche.js.
// Repère d'une forme : x vers l'avant, y = 0 à la surface.
// ================================================================
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Euler, Vector3 } from './three-r188.min.js?v=20261224e';
import { maille, hasard } from './decor-3d.js?v=20261225m';
import { V, MAT, TEINTES, borne, doux, tour, boule, membre, pecheur, scelleBarque, SOLIDE, FOND_SOLIDE, NUAGE_V, NUAGE_F } from './peche.js?v=20261225x';

export const SURFACE = { canard: { nom: 'Canard colvert' }, martin: { nom: 'Martin-pêcheur' }, floattube: { nom: 'Pêcheur en float tube' }, barque: { nom: 'Barque' } };
const CYCLE_MARTIN = 15;

/** Canard colvert de longueur 1, posé sur l'eau. */
function canard(male) {
  const m = maille(), corps = male ? MAT.gris : MAT.cane, tete = male ? MAT.colvert : MAT.cane;
  tour(m, corps, V(-.46, .1, 0), V(.36, .06, 0), [[0, .01], [.08, .05], [.22, .115], [.45, .165], [.7, .17], [.88, .12], [1, .03]], 16, 1.12);
  tour(m, male ? MAT.marron : MAT.cane, V(.1, .06, 0), V(.375, .07, 0), [[0, .12], [.05, .172], [.45, .165], [.8, .1], [1, .01]], 16, 1.12);      // poitrine
  for (const s of [-1, 1]) tour(m, male ? MAT.cane : MAT.marron, V(-.42, .15, s * .05), V(.16, .13, s * .13), [[0, .005], [.3, .05], [.7, .075], [1, .01]], 10, .5);      // ailes repliées
  tour(m, male ? MAT.noir : MAT.cane, V(-.4, .12, 0), V(-.56, .17, 0), [[0, .06], [.6, .045], [1, .004]], 8, 1.6);
  tour(m, tete, V(.27, .12, 0), V(.35, .37, 0), [[0, .085], [.35, .058], [.7, .055], [1, .06]], 12); if (male) tour(m, MAT.blanc, V(.302, .22, 0), V(.313, .25, 0), [[0, .064], [1, .063]], 12);
  boule(m, tete, .375, .39, 0, .08, 12); for (const s of [-1, 1]) boule(m, MAT.noir, .41, .41, s * .066, .013, 6);
  tour(m, MAT.bec, V(.43, .375, 0), V(.565, .35, 0), [[0, .036], [.5, .03], [.85, .034], [1, .008]], 10, 1.1);
  return m.finir();
}
/** Patte palmée, articulée en (0, 0, 0). */
function palme() {
  const m = maille(); membre(m, MAT.orange, [V(0, 0, 0), V(-.02, -.07, 0), V(0, -.14, 0)], [.016, .011, .01]);
  const k = m.nb, a = m.point(.005, -.135, 0, 0, 1, 0); for (const [x, z] of [[-.02, -.012], [-.075, -.055], [-.082, -.02], [-.092, 0], [-.082, .02], [-.075, .055], [-.02, .012]]) { const q = m.point(x, -.185, z, 0, 1, 0); if (q > a + 1) m.face(a, q - 1, q); }
  m.marquer(k, MAT.orange); return m.finir();
}
/** Martin-pêcheur de longueur 1, bec compris, ailes à part. */
function martin() {
  const m = maille();
  tour(m, MAT.azur, V(-.3, .02, 0), V(.2, .02, 0), [[0, .02], [.2, .075], [.55, .115], [.85, .1], [1, .05]], 14);
  tour(m, MAT.orange, V(-.24, -.025, 0), V(.2, -.03, 0), [[0, .01], [.25, .07], [.6, .1], [.9, .08], [1, .02]], 14);
  boule(m, MAT.azur, .23, .045, 0, .105, 14); for (const s of [-1, 1]) { boule(m, MAT.orange, .235, .015, s * .062, .048, 8); boule(m, MAT.blanc, .185, .015, s * .08, .032, 8); boule(m, MAT.noir, .285, .06, s * .078, .02, 8); }
  boule(m, MAT.blanc, .27, -.03, 0, .055, 10);
  tour(m, MAT.noir, V(.3, .035, 0), V(.62, .01, 0), [[0, .042], [.4, .026], [.8, .012], [1, .001]], 10);
  tour(m, MAT.azur, V(-.27, .03, 0), V(-.42, .04, 0), [[0, .045], [.7, .05], [1, .01]], 8, .35);
  return m.finir();
}
function aile() {      // vers +z ; l'autre côté est obtenu en miroir
  const m = maille(), k0 = m.nb, N = 8;
  for (let i = 0; i <= N; i++) { const t = i / N, z = .06 + t * .42, av = .09 - .16 * t * t, l = .2 * Math.pow(1 - t * .75, .8) * (1 - .25 * Math.sin(t * 3.1)); for (const [j, x] of [[0, av], [1, av - l * .5], [2, av - l]]) { const k = m.point(x, .05 + .02 * (j === 1), z, 0, 1, 0); if (i && j) m.face(k - 4, k - 1, k - 3, k - 3, k - 1, k); } }
  m.marquer(k0, MAT.azur); return m.finir();
}
function petitPoisson() { const m = maille(); tour(m, MAT.argent, V(0, 0, -.13), V(0, 0, .1), [[0, .001], [.25, .02], [.6, .034], [.85, .024], [1, .004]], 8, .5); tour(m, MAT.argent, V(0, 0, -.11), V(0, 0, -.19), [[0, .006], [1, .035]], 6, .15); return m.finir(); }
/** Float tube : boudin en U ouvert vers l'avant, dossier, pêcheur assis dans l'eau. */
function floatTube() {
  const m = maille(), k = m.nb, pts = [V(.85, .06, .5), V(.45, .07, .55), V(0, .07, .56), V(-.42, .07, .42), V(-.6, .08, 0), V(-.42, .07, -.42), V(0, .07, -.56), V(.45, .07, -.55), V(.85, .06, -.5)];
  const lisse = []; for (let i = 0; i < pts.length - 1; i++) for (let e = 0; e < 4; e++) { const t = e / 4, [a, b, c, d] = [-1, 0, 1, 2].map(q => pts[borne(i + q, 0, pts.length - 1)]), f = x => .5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t ** 3); lisse.push(V(f('x'), f('y'), f('z'))); } lisse.push(pts[8]);
  membre(m, MAT.toile, lisse, lisse.map((_, i) => .205 * Math.pow(Math.min(1, Math.min(i, lisse.length - 1 - i) / 3 + .03), .6))); void k;
  tour(m, MAT.noir, V(-.38, -.1, 0), V(.32, -.1, 0), [[0, .3], [1, .28]], 4, 1.2 / 1); tour(m, MAT.toile, V(-.42, .15, 0), V(-.55, .62, 0), [[0, .1], [.3, .15], [1, .08]], 10, 2.4);
  // le pêcheur est construit tourné vers +z : on le retourne vers +x
  const p = maille(); pecheur(p, 0, 0, MAT.kaki, [-1, 1], [.05, .52, .42], false); const g = p.finir(), P = g.attributes.position.array, N = g.attributes.normal.array, D = g.attributes.donnee.array, base = m.nb;
  for (let i = 0; i < P.length / 3; i++) { m.point(P[i * 3 + 2] - .12, P[i * 3 + 1] - .33, -P[i * 3], N[i * 3 + 2], N[i * 3 + 1], -N[i * 3], D[i * 2], 0); } m.face(...Array.from(g.index.array, i => i + base));
  for (const s of [-1, 1]) membre(m, MAT.waders, [V(-.1, .0, s * .12), V(.15, -.12, s * .15), V(.42, -.16, s * .17)], [.11, .1, .08]);
  tour(m, MAT.carbone, V(.15, .18, -.05), V(1.9, 1.05, -.1), [[0, .016], [.3, .012], [1, .003]], 6);
  return m.finir();
}
/** Jambe sous le genou, avec sa palme. */
function jambe() {
  const m = maille(); membre(m, MAT.waders, [V(0, 0, 0), V(.03, -.25, 0), V(.02, -.47, 0)], [.082, .075, .055]);
  tour(m, MAT.noir, V(-.05, -.5, 0), V(.2, -.54, 0), [[0, .05], [.5, .06], [1, .04]], 8, .9); tour(m, MAT.seau, V(.14, -.53, 0), V(.6, -.62, 0), [[0, .06], [.4, .085], [.9, .115], [1, .09]], 8, .12 / .1 * .9);
  return m.finir();
}

/** Renvoie { vues, betes, animer(dt, P), devant(espece) }. */
export function creerSurface({ sol, mat, glsl, exag, postes, circuit, tactile }) {
  const al = hasard('vie-en-surface'), O = V(0, 0, 0), M = new Matrix4(), B = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YZX'), S = V(1, 1, 1);
  const pts = Array.from({ length: 300 }, (_, i) => { circuit.getPointAt(i / 300, O); const p = { x: O.x, z: O.z }; let d = 1e9; postes.forEach(q => { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; p.poste = q.id; } }); return p; });
  const libre = (x, z, r) => { for (let a = 0; a < 6.28; a += .5) if (sol(x + Math.cos(a) * r, z + Math.sin(a) * r) > -1.7) return false; return true; };
  const betes = [], tourner = (a, b) => { const d = (b - a) % 6.2832; return d > Math.PI ? d - 6.2832 : d < -Math.PI ? d + 6.2832 : d; };
  const nouveau = o => { const b = { E: SURFACE[o.espece], taille: 1, y: -.3, d: 1e9, ne: false, t: al() * 60, cap: al() * 6.28, ...o }; betes.push(b); return b; };
  // canards : cinq petites bandes le long de la visite
  for (let g = 0; g < 5; g++) { const c = pts[((g + .35) / 5 * 300 + 9) % 300 | 0], n = 3 + (g % 3); for (let i = 0; i < n; i++) { const a = al() * 6.28, r = 1 + al() * 2.5, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; nouveau({ espece: 'canard', male: i % 2 === 0, x: sol(x, z) < -1 ? x : c.x, z: sol(x, z) < -1 ? z : c.z, lx: c.x, lz: c.z, k: .82 + al() * .14, etat: 'nage', reste: 2 + al() * 12, pique: 0, vit: .4, vire: 0, phase: al() * 6 }); } }
  // martins-pêcheurs : quelques coins de plongée
  for (let g = 0; g < 6; g++) { const c = pts[((g + .7) / 6 * 300) % 300 | 0]; if (sol(c.x, c.z) < -1.8) nouveau({ espece: 'martin', x: c.x, z: c.z, sx: c.x, sz: c.z, t: al() * CYCLE_MARTIN, taille: .5 }); }
  // zone carnassier : barques qui se déplacent au moteur électrique et float tubes
  const ouest = pts.filter(p => p.poste >= 7), pris = [];
  const ronde = (espece, r, n) => { for (let e = 0, faits = 0; e < 200 && faits < n; e++) { const c = ouest[(al() * ouest.length) | 0]; if (!c) return; const a = al() * 6.28, x = c.x + Math.cos(a) * r * .8, z = c.z + Math.sin(a) * r * .8; if (!libre(x, z, r + 2.5) || pris.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + 4)) continue; pris.push({ x, z, r }); faits++; nouveau({ espece, cx: x, cz: z, r, x, z, sens: al() < .5 ? 1 : -1 }); } };
  ronde('barque', 9, 2); ronde('floattube', 5, 4);

  const teintes = { value: TEINTES.map(c => V(...c)) }, matiere = mat({ side: 2, uniforms: { uTeintes: teintes }, vertexShader: SOLIDE().v, fragmentShader: FOND_SOLIDE(glsl, exag) });
  const nb = (e, f = () => true) => Math.max(1, betes.filter(b => b.espece === e && f(b)).length), lot = (g, n, mt = matiere) => { const m = new InstancedMesh(g, mt, n); m.frustumCulled = false; m.count = 0; return m; };
  const v = {
    male: lot(canard(true), nb('canard', b => b.male)), cane: lot(canard(false), nb('canard', b => !b.male)), palme: lot(palme(), nb('canard') * 2), martin: lot(martin(), nb('martin')), aile: lot(aile(), nb('martin') * 2), proie: lot(petitPoisson(), nb('martin')),
    barque: lot(scelleBarque(), nb('barque')), tube: lot(floatTube(), nb('floattube')), jambe: lot(jambe(), nb('floattube') * 2),
  };
  const NN = tactile ? 90 : 150, gn = new BufferGeometry(); gn.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); gn.setIndex([0, 1, 2, 0, 2, 3]); gn.setAttribute('etat', new InstancedBufferAttribute(new Float32Array(NN * 2), 2));
  v.bulles = lot(gn, NN, mat({ transparent: true, depthWrite: false, vertexShader: NUAGE_V, fragmentShader: NUAGE_F(glsl) })); v.bulles.renderOrder = 3;
  const bulle = (x, y, z, r, a) => { const i = v.bulles.count; if (i >= NN || a < .02) return; v.bulles.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z)); const e = v.bulles.geometry.attributes.etat.array; e[i * 2] = a; e[i * 2 + 1] = 1; v.bulles.count++; };
  const placer = (x, y, z, cap, tang = 0, roulis = 0, k = 1) => { E.set(roulis, -cap, tang); return B.compose(O.set(x, y, z), Q.setFromEuler(E), S.set(k, k, k)); };
  const mettre = (m, x) => m.setMatrixAt(m.count++, x);
  const R = new Matrix4(), articuler = (m, x, y, z, angle, miroir) => { M.makeRotationZ(angle).setPosition(x, y, z); if (miroir) M.multiply(R.makeScale(1, 1, -1)); mettre(m, M.premultiply(B)); };

  function nagerCanard(b, dt, P) {
    b.reste -= dt; const peur = b.d < 2.6 && P.y > -2.2;
    if (b.reste < 0) { b.etat = b.etat === 'nage' && al() < .55 ? 'bascule' : 'nage'; b.reste = b.etat === 'nage' ? 6 + al() * 12 : 3.5 + al() * 3; } if (peur) b.etat = 'nage';
    b.pique += ((b.etat === 'bascule' ? 1 : 0) - b.pique) * Math.min(1, dt * 2.6);
    b.vit += ((peur ? 1.7 : b.etat === 'bascule' ? .05 : .42) - b.vit) * Math.min(1, dt * 2); b.vire = (b.vire + (Math.random() - .5) * dt * 1.6) * (1 - dt * .5); b.cap += b.vire * dt;
    if (peur) b.cap += borne(tourner(b.cap, Math.atan2(b.z - P.z, b.x - P.x)), -1, 1) * dt * 3; else if (Math.hypot(b.x - b.lx, b.z - b.lz) > 6) b.cap += borne(tourner(b.cap, Math.atan2(b.lz - b.z, b.lx - b.x)), -1, 1) * dt * .9;
    betes.forEach(o => { if (o !== b && o.espece === 'canard' && Math.abs(o.x - b.x) < 1 && Math.abs(o.z - b.z) < 1) { const d = Math.hypot(b.x - o.x, b.z - o.z) || .1; if (d < 1) { b.x += (b.x - o.x) / d * dt * .4; b.z += (b.z - o.z) / d * dt * .4; } } });
    const nx = b.x + Math.cos(b.cap) * b.vit * dt, nz = b.z + Math.sin(b.cap) * b.vit * dt; if (sol(nx, nz) < -.8) { b.x = nx; b.z = nz; } else b.cap += dt * 2;
    b.phase += dt * (b.pique > .5 ? 9 : 3 + b.vit * 6);
    placer(b.x, Math.sin(b.t * 1.7 + b.phase * .05) * .012 - b.pique * .03, b.z, b.cap, -1.32 * b.pique, Math.sin(b.t * 2) * .03, b.k); mettre(b.male ? v.male : v.cane, B);
    for (const s of [0, 1]) articuler(v.palme, -.06, -.07, (s ? 1 : -1) * .075, Math.sin(b.phase + s * Math.PI) * (.6 - .2 * b.pique) - .15);
    b.y = -.95;
    if (b.pique > .6) for (let e = 0; e < 3; e++) { const q = (b.t * .7 + e / 3) % 1; bulle(b.x + Math.cos(b.cap) * .1 + Math.sin(e * 5 + b.t) * .05, -.5 + q * .45, b.z + Math.sin(b.cap) * .1, .016 + .01 * e, .8 * (1 - q)); }
  }
  /** Vol, piqué, capture et remontée, d'après l'horloge de la scène. */
  function plonger(b) {
    const t = b.t % CYCLE_MARTIN, c = Math.cos(b.cap), s = Math.sin(b.cap), prof = Math.max(sol(b.sx, b.sz) * exag + .5, -2.1); b.ne = t < 6.2; if (!b.ne) return;
    // [instant, distance le long du cap, hauteur]
    const K = [[0, -5.5, 3.4], [1.1, -1.8, 3.1], [1.6, -1.5, 3], [2.05, -.35, 0], [2.5, .45, prof], [2.8, .75, prof + .1], [3.7, 1.3, -.05], [4.2, 1.9, .9], [6.2, 8, 4]];
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const u = borne((t - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1), d = K[i][1] + (K[i + 1][1] - K[i][1]) * u, y = K[i][2] + (K[i + 1][2] - K[i][2]) * (i === 4 ? 0 : u) + (i === 4 ? .1 * u * u : 0);
    const vise = [0, .1, -.5, -1.15, -1.15, .3, 1, .7, .35][i], suite = [0, .1, -.5, -1.15, -1.15, .3, 1, .7, .35][Math.min(8, i + 1)], tang = vise + (suite - vise) * u * u, plie = doux(1.6, 1.9, t) * (1 - doux(2.55, 2.85, t));
    b.x = b.sx + c * d; b.z = b.sz + s * d; b.y = y - .3; const k = .78;
    placer(b.x, y, b.z, b.cap, tang, 0, k); mettre(v.martin, B); const bat = Math.sin(t * (t < 2 || t > 4 ? 42 : 15)) * .8;
    for (const g of [1, -1]) { M.makeRotationX(-g * (bat * (1 - plie) + plie * .15)); R.makeRotationY(g * plie * 1.25); M.multiply(R); if (g < 0) M.multiply(R.makeScale(1, 1, -1)); mettre(v.aile, M.premultiply(B)); }
    if (t > 2.5) { M.makeTranslation(.55, .0, 0); mettre(v.proie, M.premultiply(B)); }      // une ablette en travers du bec
    // gerbe à l'entrée et chapelet de bulles argentées
    if (t > 2.05 && t < 5) for (let e = 0; e < 34; e++) { const f = e / 34, ne = 2.05 + f * 1.5, q = t - ne; if (q < 0 || q > 1.5) continue; const w = borne((ne - 2.05) / .45, 0, 1), px = -.35 + .8 * w + .6 * Math.max(0, ne - 2.5), py = prof * w + Math.max(0, ne - 2.5) * -prof / 1.2 * .9; bulle(b.sx + c * px + Math.sin(e * 7.3) * .14 * (.3 + q), Math.min(-.03, py + q * .8), b.sz + s * px + Math.cos(e * 4.7) * .14 * (.3 + q), .018 + .03 * ((e * 37 % 10) / 10), .95 * (1 - q / 1.5)); }
  }
  function tournerEnRond(b, dt) {
    const tube = b.espece === 'floattube', vit = tube ? .32 : .85, a = b.t * vit / b.r * b.sens; b.x = b.cx + Math.cos(a) * b.r; b.z = b.cz + Math.sin(a) * b.r; const route = a + b.sens * Math.PI / 2, y = Math.sin(b.t * 1.2) * .02;
    if (tube) {      // il recule en palmant, une jambe après l'autre
      placer(b.x, y, b.z, route + Math.PI, 0, Math.sin(b.t * .9) * .03, 1.05); mettre(v.tube, B); for (const s of [-1, 1]) articuler(v.jambe, .42, -.17, s * .17, .35 + Math.sin(b.t * 2.1 + (s > 0 ? Math.PI : 0)) * .5); b.y = -1.35;
    } else {
      placer(b.x, y, b.z, route, .008 * Math.sin(b.t), .02 * Math.sin(b.t * .8)); mettre(v.barque, B); b.y = -1.4; const c = Math.cos(route), s = Math.sin(route);
      for (let e = 0; e < 10; e++) { const q = (b.t * .8 + e / 10) % 1, r = 2.6 + q * 2.4; bulle(b.x - c * r + s * .2 + Math.sin(e * 9 + b.t) * .12, -.62 + q * .5, b.z - s * r - c * .2 + Math.cos(e * 7 + b.t) * .12, .025 + .02 * (e % 3), .6 * (1 - q)); }
    }
  }
  const PORTEE = { canard: 32, martin: 34, floattube: 40, barque: 46 };
  return {
    vues: Object.values(v), betes,
    animer(dt, P) {
      for (const k in v) v[k].count = 0;
      betes.forEach(b => {
        const ax = b.espece === 'martin' ? b.sx : b.x, az = b.espece === 'martin' ? b.sz : b.z; b.d = Math.hypot(ax - P.x, az - P.z); const pres = b.d < PORTEE[b.espece];
        if (b.espece === 'martin' && pres && !b.pres) b.t = CYCLE_MARTIN - 1.5; b.pres = b.ne = pres; if (!pres) return; b.t += dt;
        if (b.espece === 'canard') nagerCanard(b, dt, P); else if (b.espece === 'martin') plonger(b); else tournerEnRond(b, dt);
      });
      for (const k in v) v[k].instanceMatrix.needsUpdate = true; v.bulles.geometry.attributes.etat.needsUpdate = true;
    },
    /** Où se placer pour bien voir ; le martin-pêcheur plonge peu après l'arrivée. */
    devant(espece) {
      const liste = betes.filter(q => q.espece === espece), b = liste.sort((p, q) => sol(p.x, p.z) - sol(q.x, q.z))[0]; if (!b) return null;
      const X = b.sx ?? b.x, Z = b.sz ?? b.z, D = { canard: 2.4, martin: 2.2, floattube: 4.6, barque: 7.5 }[espece]; if (espece === 'martin') { b.t = CYCLE_MARTIN - 1.2; b.pres = true; } if (espece === 'canard') { b.etat = 'nage'; b.reste = 3; }
      const vers = espece === 'martin' ? b.cap + 1.5 : 0; let best = null; for (let a = 0; a < 6.28 && !best; a += .3) { const x = X + Math.cos(vers + a) * D, z = Z + Math.sin(vers + a) * D; if (sol(x, z) < -1.7) best = { x, z, cap: vers + a + Math.PI + .2 }; }
      return { ...(best || { x: X, z: Z, cap: 0 }), y: Math.max({ barque: -2.4, canard: -1.3 }[espece] || -1.9, sol((best || b).x, (best || b).z) * exag + .7) };
    },
  };
}
