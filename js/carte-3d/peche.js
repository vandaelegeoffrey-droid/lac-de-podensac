// ================================================================
// La pêche vue par le poisson (demande de Geoffrey) : lignes tendues
// depuis les postes et montages carpistes posés au fond, pêcheurs en
// barque qui amorcent puis descendent leur ligne, bateau amorceur qui
// largue l'amorce et la ligne à carpe.
// Les scènes sont du décor : elles ne disent rien des postes occupés.
// Chaque scène se calcule d'après son horloge `t`, sans rien mémoriser :
// elle tourne en boucle et reprend au début quand le visiteur arrive.
// ================================================================
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, Euler, Vector3 } from './three-r188.min.js?v=20261224e';
import { maille, tube, hasard } from './decor-3d.js?v=20261225m';

export const PECHE = { montage: { nom: 'Montage carpiste' }, barque: { nom: 'Pêcheurs en barque' }, amorceur: { nom: 'Bateau amorceur' } };
const POSTES_CARPE = [1, 2, 3, 4, 5, 6], BARQUES = [1, 4, 6], AMORCEURS = [2, 3, 5];
const DUREE = { barque: 52, amorceur: 64 }, PORTEE = 62;      // secondes, mètres

const V = (x, y, z) => new Vector3(x, y, z);
const borne = (v, a, b) => Math.min(b, Math.max(a, v)), doux = (a, b, v) => { const q = borne((v - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };

// ── Formes. `donnee.x` : matière, voir TEINTES ──────────────────
const MAT = { coque: 1, alu: 2, peau: 3, kaki: 4, bleu: 5, pantalon: 6, casquette: 7, carbone: 8, seau: 9, noir: 10, blanc: 11, rouge: 12, vert: 13, plomb: 14, bouillette: 15, rose: 16, acier: 17, tresse: 18, colvert: 19, gris: 20, marron: 21, bec: 22, orange: 23, cane: 24, azur: 25, toile: 26, waders: 27, argent: 28 };
const TEINTES = [[1, 0, 1], [.20, .31, .22], [.66, .69, .70], [.80, .58, .44], [.33, .36, .20], [.15, .24, .40], [.17, .17, .16], [.55, .20, .12], [.07, .07, .08], [.88, .47, .12], [.06, .06, .065], [.80, .82, .80], [.95, .12, .08], [.15, .95, .30], [.30, .29, .22], [.48, .25, .11], [.96, .38, .52], [.62, .64, .66], [.33, .27, .15],
  [.04, .30, .17], [.66, .66, .62], [.34, .17, .10], [.80, .68, .16], [.93, .43, .08], [.47, .35, .22], [.03, .45, .68], [.25, .40, .32], [.36, .36, .27], [.85, .90, .90]];
/** Volume de révolution allongé : `profil` = [position le long de l'axe, rayon], aplati de `ez` sur le côté. */
function tour(m, code, a, b, profil, cotes = 10, ez = 1) {
  const T = b.clone().sub(a), L = T.length(); T.normalize(); const A = V(Math.abs(T.y) > .8 ? 1 : 0, Math.abs(T.y) > .8 ? 0 : 1, 0); A.addScaledVector(T, -A.dot(T)).normalize(); const B = V(0, 0, 0).crossVectors(T, A), k0 = m.nb;
  profil.forEach(([t, r], i) => { for (let c = 0; c <= cotes; c++) {
    const g = c / cotes * Math.PI * 2, x = Math.cos(g), y = Math.sin(g) * ez, n = A.clone().multiplyScalar(x).addScaledVector(B, y).normalize(), p = a.clone().addScaledVector(T, t * L).addScaledVector(A, x * r).addScaledVector(B, y * r);
    const u = profil[Math.max(0, i - 1)], w = profil[Math.min(profil.length - 1, i + 1)]; n.addScaledVector(T, (u[1] - w[1]) / Math.max(.001, (w[0] - u[0]) * L)).normalize();
    const k = m.point(p.x, p.y, p.z, n.x, n.y, n.z); if (i && c) m.face(k - cotes - 2, k - cotes - 1, k - 1, k - 1, k - cotes - 1, k);
  } });
  m.marquer(k0, code);
}
const ROND = [[0, .001], [.06, .5], [.2, .82], [.5, 1], [.8, .82], [.94, .5], [1, .001]];
const boule = (m, code, x, y, z, r, cotes = 10, ey = 1) => tour(m, code, V(x, y - r * ey, z), V(x, y + r * ey, z), ROND.map(([t, q]) => [t, q * r]), cotes);
const membre = (m, code, pts, r) => { const k = m.nb; tube(m, pts, r, 8); m.marquer(k, code); };
/** Coque : `large(t)` et `bas(t)` le long de t = -1 (arrière) à 1 (proue), `haut` = plat-bord. */
function coque(m, L, large, bas, haut, dehors, dedans, z0 = 0) {
  const N = 18, C = 10;
  for (const [ep, code] of [[0, dehors], [.035, dedans]]) { const k0 = m.nb; for (let i = 0; i <= N; i++) {
    const t = i / N * 2 - 1, l = Math.max(.004, large(t) - ep), b = bas(t) + ep, h = haut + .12 * Math.max(0, t) ** 3;
    for (let c = 0; c <= C; c++) {
      const u = c / C * 2 - 1, a = Math.abs(u), pz = Math.sign(u) * Math.min(1, a * 1.6) ** .9 * l, y = a < .55 ? b + (a / .55) ** 4 * .06 : b + .06 + (h - b - .06) * (a - .55) / .45, s = ep ? -1 : 1;
      const k = m.point(t * L / 2, y, z0 + pz, t > .5 ? s * .4 : 0, -s * (a < .5 ? 1 : .2), s * Math.sign(u) * (a < .5 ? .1 : 1)); if (i && c) m.face(k - C - 2, k - C - 1, k - 1, k - 1, k - C - 1, k);
    }
  } m.marquer(k0, code); }
  const k = m.nb, D = [];      // tableau arrière
  for (let c = 0; c <= C; c++) { const u = c / C * 2 - 1, a = Math.abs(u), l = large(-1); D.push(m.point(-L / 2, a < .55 ? bas(-1) + (a / .55) ** 4 * .06 : bas(-1) + .06 + (haut - bas(-1) - .06) * (a - .55) / .45, z0 + Math.sign(u) * Math.min(1, a * 1.6) ** .9 * l, -1, 0, 0)); }
  for (let c = 1; c < C; c++) m.face(D[0], D[c], D[c + 1]); m.marquer(k, dehors);
}
/** Pêcheur assis, tourné vers +z ; `bras` : lesquels dessiner (-1, 1). */
function pecheur(m, x, z, veste, bras, mains, assis = true) {
  tour(m, veste, V(x, .32, z), V(x, .98, z + .04), [[0, .17], [.3, .185], [.7, .2], [.92, .15], [1, .06]], 12, 1.25);
  tour(m, MAT.peau, V(x, .94, z + .04), V(x, 1.04, z + .05), [[0, .06], [1, .055]], 8);
  boule(m, MAT.peau, x, 1.14, z + .06, .115, 12, 1.12);
  tour(m, MAT.casquette, V(x, 1.17, z + .055), V(x, 1.3, z + .05), [[0, .122], [.4, .118], [.8, .08], [1, .002]], 12);
  tour(m, MAT.casquette, V(x, 1.175, z + .1), V(x, 1.165, z + .28), [[0, .1], [.6, .09], [1, .02]], 10, .16);
  if (assis) for (const s of [-1, 1]) membre(m, MAT.pantalon, [V(x + s * .1, .36, z), V(x + s * .13, .4, z + .3), V(x + s * .13, .22, z + .38), V(x + s * .13, .05, z + .36)], [.095, .085, .07, .06]);
  for (const s of bras) membre(m, veste, [V(x + s * .22, .9, z + .03), V(x + s * .27, .68, z + .12), V(mains[0] + s * .04, mains[1], mains[2])], [.07, .06, .045]);
}
const EPAULE = [.95, .92, -.02], BOUT_CANNE = V(-.55, 1.75, 3.1), LANCE = V(.95, .55, .9);
function scelleBarque() {
  const m = maille(), L = 4.3;
  coque(m, L, t => .74 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t), 2.8)), .7) * (t < 0 ? 1 - .1 * t * t : 1), t => -.24 + .3 * Math.max(0, t) ** 4, .38, MAT.coque, MAT.alu);
  for (const x of [-1.05, .7]) { const k = m.nb; tour(m, MAT.alu, V(x, .3, -.66), V(x, .3, .66), [[0, .13], [1, .13]], 4, .3); void k; }      // bancs
  for (const s of [-1, 1]) tour(m, MAT.alu, V(-1.7, -.19, s * .3), V(1.2, -.19, s * .28), [[0, .02], [1, .02]], 6);      // quilles de roulis
  // moteur électrique, relevé sur le tableau arrière
  tour(m, MAT.noir, V(-2.24, .7, -.2), V(-2.24, -.62, -.2), [[0, .035], [1, .035]], 8); boule(m, MAT.noir, -2.24, .74, -.2, .12, 10);
  tour(m, MAT.noir, V(-1.98, -.64, -.2), V(-2.5, -.64, -.2), [[0, .01], [.12, .07], [.8, .08], [1, .03]], 10);
  for (const s of [0, Math.PI]) tour(m, MAT.noir, V(-2.52, -.64, -.2), V(-2.54, -.64 + Math.cos(s + .5) * .2, -.2 + Math.sin(s + .5) * .2), [[0, .02], [.5, .055], [1, .02]], 6, .25);
  pecheur(m, -1.05, -.05, MAT.kaki, [-1, 1], [-1, .62, .42]); pecheur(m, .7, -.05, MAT.bleu, [-1], [.42, .5, .35]);
  // canne et moulinet, tendus par-dessus bord
  tour(m, MAT.carbone, V(-1.12, .5, .1), BOUT_CANNE, [[0, .022], [.25, .018], [1, .005]], 6); tour(m, MAT.noir, V(-1.02, .5, .34), V(-.98, .5, .5), [[0, .06], [1, .06]], 10);
  tour(m, MAT.seau, V(.1, -.02, .1), V(.1, .34, .1), [[0, .15], [1, .19]], 14);      // seau d'amorce
  return m.finir();
}
function brasLanceur() { const m = maille(); membre(m, MAT.bleu, [V(0, 0, 0), V(.03, -.27, .03), V(.02, -.5, .1)], [.07, .06, .045]); boule(m, MAT.peau, .02, -.55, .12, .06, 8); return m.finir(); }
/** Bateau amorceur radiocommandé : deux coques, bacs à amorce, feux et hélices. */
function scelleAmorceur() {
  const m = maille(), L = 1.15;
  for (const s of [-1, 1]) {
    coque(m, L, t => .125 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t), 2.4)), .7), t => -.13 + .13 * Math.max(0, t) ** 3, .09, MAT.noir, MAT.noir, s * .23);
    tour(m, MAT.acier, V(-.56, -.1, s * .23), V(-.68, -.1, s * .23), [[0, .012], [1, .012]], 6);
    for (let p = 0; p < 3; p++) { const g = p * 2.09; tour(m, MAT.seau, V(-.67, -.1, s * .23), V(-.68, -.1 + Math.cos(g) * .075, s * .23 + Math.sin(g) * .075), [[0, .012], [.6, .03], [1, .008]], 6, .3); }
    boule(m, s > 0 ? MAT.vert : MAT.rouge, .5, .02, s * .23, .03, 8); boule(m, MAT.blanc, -.585, .03, s * .23, .024, 8);
    tour(m, MAT.blanc, V(-.3, .1, s * .14), V(-.3, .32, s * .14), [[0, .12], [1, .15]], 4);      // bacs
  }
  tour(m, MAT.coque, V(-.5, .1, 0), V(.42, .1, 0), [[0, .02], [.02, .31], [.8, .3], [1, .06]], 12, .22 / .3);
  tour(m, MAT.noir, V(.12, .12, 0), V(.12, .55, 0), [[0, .012], [1, .006]], 6);
  return m.finir();
}
/** Montage : plomb à l'origine, ligne vers -x, bas de ligne et appât vers +x. `flotte` : appât décollé du fond. */
function montage(flotte) {
  const m = maille(), y = .075;
  tour(m, MAT.plomb, V(.16, y, 0), V(-.2, y, 0), [[0, .02], [.08, .062], [.35, .088], [.65, .06], [.95, .026], [1, .015]], 12, .8);
  tour(m, MAT.noir, V(-.18, y, 0), V(-.42, y * .6, 0), [[0, .028], [.5, .017], [1, .007]], 8);
  tour(m, MAT.acier, V(.15, y, 0), V(.23, y * .7, 0), [[0, .008], [.3, .016], [.5, .007], [.8, .014], [1, .006]], 6);
  const h = flotte ? .34 : .035, fil = [V(.22, y * .7, 0), V(.36, .02, .05), V(.52, .018, -.02), V(.64, flotte ? .12 : .02, .02), V(.74, h, 0)]; membre(m, MAT.tresse, fil, fil.map(() => .0075));
  if (flotte) boule(m, MAT.plomb, .56, .035, 0, .022, 8);      // plombée du bas de ligne
  membre(m, MAT.acier, [V(.73, h, 0), V(.8, h + .008, 0), V(.9, h + .004, 0), V(.945, h - .03 + (flotte ? 0 : .03), .02), V(.93, h + (flotte ? -.075 : .02), .06), V(.88, h + (flotte ? -.07 : .015), .07), V(.862, h + (flotte ? -.05 : .012), .066)], [.009, .009, .009, .009, .008, .005, .001]);
  const r = .062; if (flotte) { boule(m, MAT.rose, .84, h + .1, 0, r, 12); membre(m, MAT.tresse, [V(.78, h, 0), V(.82, h + .04, 0), V(.84, h + .16, 0)], [.004, .004, .004]); }
  else { boule(m, MAT.bouillette, .9, r, -.09, r, 12); boule(m, MAT.bouillette, 1.02, r, -.11, r, 12); membre(m, MAT.tresse, [V(.78, h, 0), V(.84, r, -.06), V(1.08, r, -.12)], [.004, .004, .004]); }
  return m.finir();
}
function bille() { const m = maille(); boule(m, MAT.bouillette, 0, 0, 0, 1, 8); return m.finir(); }

// Ce qui dépasse de l'eau se voit à travers la surface : le point garde sa place à l'écran, mais sa profondeur est ramenée juste sous le plafond d'eau.
const DEHORS = `uniform float uT; vec3 dehors(vec3 w){ if(w.y<=-.01) return w; float h=w.y+.01; w.xz+=vec2(sin(uT*1.7+w.x*2.+w.z),cos(uT*1.4+w.z*2.2))*.035*min(1.,h);
  float y=-.075+.06*h/(h+1.2); return cameraPosition+(w-cameraPosition)*((y-cameraPosition.y)/(w.y-cameraPosition.y)); }`;
const SOLIDE = (extra = '') => ({ v: `attribute vec2 donnee; ${extra ? 'attribute vec3 ton;' : ''} varying vec3 vP,vN,vC; varying float vM,vH,vL; ${DEHORS} uniform vec3 uTeintes[${TEINTES.length}];
  void main(){ mat4 mo=modelMatrix*instanceMatrix; vec4 w=mo*vec4(position,1.); vH=w.y; vN=normalize(mat3(mo)*normal); vM=donnee.x; vL=position.x*7.+position.y*11.+position.z*9.; vC=${extra || 'uTeintes[int(donnee.x+.5)]'}; vP=dehors(w.xyz); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }` });
const FOND_SOLIDE = (glsl, exag) => `uniform float uT,uCamProf; varying vec3 vP,vN,vC; varying float vM,vH,vL; ${glsl}
  void main(){ vec3 n=normalize(vN), v=vP-cameraPosition, c=vC; float r=length(v); if(dot(n,v)>0.){ if(vM>1.5&&vM<2.5||vH>0.&&vM<1.5) discard; n=-n; } c*=.86+.28*bruit(vec2(vL,vL*.37)*1.7);
    float feu=step(11.5,vM)*step(vM,13.5); float l=.5+.5*max(0.,n.y*.7+.3)+.12*max(0.,-n.y)+(vM>1.5&&vM<2.5||vM>16.5&&vM<17.5?.35:.12)*pow(max(0.,dot(reflect(v/r,n),normalize(vec3(.2,.9,.2)))),12.); c*=mix(l,1.5,feu);
    if(vH<0.) c*=exp(vP.y/${exag.toFixed(1)}*vec3(.13,.05,.065)*.6);
    else { float rid=bruit(vP.xz*2.2+uT*.6)*.5+bruit(vP.xz*5.-uT*.8)*.5; c=mix(c*1.15,vec3(.62,.82,.74),.1+.24*rid+.25*smoothstep(.4,.1,v.y/r)); }
    gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`;
const FIL_V = `attribute vec3 suite; attribute vec2 cote; varying vec3 vP; varying float vS; ${DEHORS}
  void main(){ vec3 w=dehors(position), q=dehors(position+suite), v=w-cameraPosition; float r=length(v); vec3 s=normalize(cross(q-w,v)+vec3(1e-6)); vS=cote.y; w+=s*cote.x*max(cote.y>.5?.016:.006,r*.00085); vP=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FIL_F = glsl => `uniform float uCamProf; varying vec3 vP; varying float vS; ${glsl}
  void main(){ vec3 v=vP-cameraPosition; float r=length(v), b=brume(r); vec3 c=mix(vec3(.80,.86,.66),vec3(.20,.17,.10),smoothstep(.3,.7,vS)); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),b),(.72+.28*vS)*(1.-b*.9)); }`;
const NUAGE_V = `attribute vec2 etat; varying vec2 vU,vE; varying vec3 vP; void main(){ vec3 o=instanceMatrix[3].xyz; float s=length(instanceMatrix[0].xyz); vU=position.xy; vE=etat;
    vP=o+(vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x)*position.x+vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y)*position.y)*s; vP.y=min(vP.y,-.02); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const NUAGE_F = glsl => `uniform float uCamProf; varying vec2 vU,vE; varying vec3 vP; ${glsl}
  void main(){ float d=length(vU); if(d>1.) discard; vec3 v=vP-cameraPosition; float r=length(v), a; vec3 c;
    if(vE.y>.5&&vE.y<1.5){ a=smoothstep(1.,.75,d)*(.25+.75*smoothstep(.45,.95,d))+.6*smoothstep(.35,.1,length(vU-vec2(-.35,.4))); c=vec3(.86,.97,.93); }
    else { a=pow(1.-d,1.4)*(.55+.9*bruit(vU*2.3+vP.xz*1.3)); c=vE.y<.5?vec3(.46,.42,.28):vec3(.58,.52,.36); }
    float b=brume(r); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),b),clamp(a*vE.x,0.,1.)*(1.-b)); }`;

const N_FIL = 30;
/** Ensemble de fils ; `tracer(i, point, tresse)` replace le fil i, `point(s)` pour s = 0 (plomb) à 1 (canne). */
function fils(nb, matiere) {
  const g = new BufferGeometry(), n = nb * (N_FIL + 1) * 2, p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 2), ix = [], O = new Vector3();
  for (let f = 0; f < nb; f++) for (let i = 1; i <= N_FIL; i++) { const k = (f * (N_FIL + 1) + i) * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('suite', new BufferAttribute(q, 3)); g.setAttribute('cote', new BufferAttribute(c, 2)); g.setIndex(ix);
  const vue = new Mesh(g, matiere); vue.frustumCulled = false; vue.renderOrder = 2;
  return {
    vue,
    tracer(f, point, tresse = 0) {
      const base = f * (N_FIL + 1) * 2;
      for (let i = 0; i <= N_FIL; i++) { const s = (i / N_FIL) ** 1.6; point(s, O); for (const e of [0, 1]) { const k = base + i * 2 + e; p[k * 3] = O.x; p[k * 3 + 1] = O.y; p[k * 3 + 2] = O.z; c[k * 2] = e ? 1 : -1; c[k * 2 + 1] = s < tresse ? 1 : 0; } }
      for (let i = 0; i <= N_FIL; i++) { const a = base + Math.min(i, N_FIL - 1) * 2, b = a + 2; for (const e of [0, 1]) for (let d = 0; d < 3; d++) q[(base + i * 2 + e) * 3 + d] = (p[b * 3 + d] - p[a * 3 + d]) * .5; }
      for (const a of ['position', 'suite', 'cote']) g.attributes[a].needsUpdate = true;
    },
    cacher(f) { p.fill(0, f * (N_FIL + 1) * 6, (f + 1) * (N_FIL + 1) * 6); q.fill(0, f * (N_FIL + 1) * 6, (f + 1) * (N_FIL + 1) * 6); g.attributes.position.needsUpdate = g.attributes.suite.needsUpdate = true; },
  };
}

/** Renvoie { vues, betes, animer(dt, P, gene), devant(espece) }. */
export function creerPeche({ sol, mat, glsl, exag, postes, circuit, tactile }) {
  const al = hasard('scenes-de-peche'), h = (x, z) => sol(x, z) * exag, O = V(0, 0, 0), M = new Matrix4(), B = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YZX'), S = V(1, 1, 1);
  const pts = Array.from({ length: 300 }, (_, i) => { circuit.getPointAt(i / 300, O); return { x: O.x, z: O.z }; });
  const scenes = [], reposes = [];      // reposes : montages posés en permanence
  const long = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  for (const id of POSTES_CARPE) {
    const p = postes.find(q => q.id === id); if (!p) continue;
    // devant le poste, là où passe la visite guidée
    const c = pts.filter(q => long(q, p) > 14 && sol(q.x, q.z) < -2.4).sort((a, b) => long(a, p) - long(b, p))[0]; if (!c) continue;
    const dir = Math.atan2(c.z - p.z, c.x - p.x), D = borne(long(c, p), 20, 48), berge = { x: p.x, z: p.z }, canne = i => V(p.x + Math.cos(dir) * 1.5 - Math.sin(dir) * i * .8, 1.5, p.z + Math.sin(dir) * 1.5 + Math.cos(dir) * i * .8);
    const lieu = (angle, d) => { for (; d > 8; d -= 2) { const x = p.x + Math.cos(dir + angle) * d, z = p.z + Math.sin(dir + angle) * d; if (sol(x, z) < -1.9) return { x, z }; } return null; };
    const barque = BARQUES.includes(id), amorceur = AMORCEURS.includes(id);
    for (const [i, a, d] of amorceur ? [[-1, -.42, D * .85], [1, .4, D * 1.05]] : [[-1, -.5, D * .7], [0, .5, D * 1.05], [1, .72, D * .75]]) { const l = lieu(a, d); if (l) reposes.push({ ...l, canne: canne(i), cap: Math.atan2(l.z - p.z, l.x - p.x) + (al() - .5) * .3, flotte: al() < .45, ph: al() * 9 }); }
    if (barque) { const l = lieu(-.05, Math.max(14, D - 4)); if (l) scenes.push({ type: 'barque', ...l, cap: dir - Math.PI / 2, t: al() * 40 }); }
    if (amorceur) { const l = lieu(0, D - 1.5); if (l) { let d0 = 2; while (d0 < 14 && sol(p.x + Math.cos(dir) * d0, p.z + Math.sin(dir) * d0) > -.35) d0 += .5; scenes.push({ type: 'amorceur', ...l, cap: dir, d0, D: long(l, p), berge, canne: canne(0), t: al() * 40 }); } }
  }
  const nS = scenes.length, tirage = Array.from({ length: 90 }, () => [al(), al(), al(), al()]);
  const teintes = { value: TEINTES.map(c => V(...c)) }, solide = SOLIDE(), corps = FOND_SOLIDE(glsl, exag), matiere = mat({ side: 2, uniforms: { uTeintes: teintes }, vertexShader: solide.v, fragmentShader: corps });
  const lot = (g, n, mt = matiere) => { const m = new InstancedMesh(g, mt, Math.max(1, n)); m.frustumCulled = false; m.count = 0; return m; };
  const filM = mat({ side: 2, transparent: true, depthWrite: false, vertexShader: FIL_V, fragmentShader: FIL_F(glsl) });
  const v = {
    barque: lot(scelleBarque(), nS), bras: lot(brasLanceur(), nS), amorceur: lot(scelleAmorceur(), nS), pose: lot(montage(false), reposes.length + nS), flotte: lot(montage(true), reposes.length + nS),
  };
  const NB = tactile ? 260 : 420, gb = bille(); gb.setAttribute('ton', new InstancedBufferAttribute(new Float32Array(NB * 3), 3)); v.billes = lot(gb, NB, mat({ vertexShader: SOLIDE('ton').v, fragmentShader: corps }));
  const NN = tactile ? 110 : 200, gn = new BufferGeometry(); gn.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); gn.setIndex([0, 1, 2, 0, 2, 3]); gn.setAttribute('etat', new InstancedBufferAttribute(new Float32Array(NN * 2), 2));
  v.nuages = lot(gn, NN, mat({ transparent: true, depthWrite: false, vertexShader: NUAGE_V, fragmentShader: NUAGE_F(glsl) })); v.nuages.renderOrder = 3;
  const fixes = fils(Math.max(1, reposes.length), filM), mobiles = fils(Math.max(1, nS), filM);
  /** Ligne tendue du plomb à la canne : elle suit le fond, puis monte vers la berge. */
  const tendue = (l, canne) => (s, o) => { o.set(l.x + (canne.x - l.x) * s, 0, l.z + (canne.z - l.z) * s); const y0 = l.y + .06; o.y = Math.max(y0 + (canne.y - y0) * s ** 1.25, s < .97 ? h(o.x, o.z) + .05 : -9); };
  reposes.forEach((r, i) => { r.y = h(r.x, r.z); const c = Math.cos(r.cap) * .4, s = Math.sin(r.cap) * .4; r.tang = Math.atan2(h(r.x + c, r.z + s) - h(r.x - c, r.z - s), .8); fixes.tracer(i, tendue({ ...r, x: r.x - c * .9, z: r.z - s * .9 }, r.canne), .035); });

  const poser = (m, x, y, z, cap, tang = 0, roulis = 0, k = 1) => { if (m.count >= m.instanceMatrix.count) return; E.set(roulis, -cap, tang); m.setMatrixAt(m.count++, M.compose(O.set(x, y, z), Q.setFromEuler(E), S.set(k, k, k))); };
  const COULEURS = [[.48, .25, .11], [.58, .36, .16], [.70, .20, .10], [.78, .62, .28]];
  // bouillettes : `cle` identifie chacune d'elles, pour que le visiteur puisse les manger
  const auSol = Array.from({ length: NB }, () => ({ x: 0, y: 0, z: 0, cle: 0 })), mangees = new Set(); let nSol = 0;
  const oublier = scene => mangees.forEach(c => { if (Math.floor(c / 100) === scene) mangees.delete(c); });
  const billeEn = (x, y, z, r, c, cle) => { const i = v.billes.count; if (i >= NB || r <= 0 || mangees.has(cle)) return; if (cle !== undefined && r > .015 && y < -.3) { const b = auSol[nSol++]; b.x = x; b.y = y; b.z = z; b.cle = cle; } v.billes.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z)); v.billes.geometry.attributes.ton.array.set(COULEURS[c], i * 3); v.billes.count++; };
  const nuage = (x, y, z, r, a, sorte) => { const i = v.nuages.count; if (i >= NN || a < .01) return; v.nuages.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z)); const e = v.nuages.geometry.attributes.etat.array; e[i * 2] = a; e[i * 2 + 1] = sorte; v.nuages.count++; };
  const VASE = 0, BULLE = 1, FARINE = 2;
  const vase = (x, y, z, q, k = 1) => { if (q > 0 && q < 5) for (let i = 0; i < 5; i++) { const g = i * 1.26 + x, d = k * .55 * (1 - Math.exp(-q * 1.6)); nuage(x + Math.cos(g) * d, y + .1 + d * .5, z + Math.sin(g) * d, k * (.18 + .32 * (1 - Math.exp(-q))), .5 * doux(0, .15, q) * (1 - doux(1, 5, q)), VASE); } };
  const plouf = (x, z, q, k, g0) => { if (q > 0 && q < 1.6) for (let i = 0; i < 4; i++) { const g = g0 + i * 1.7; nuage(x + Math.cos(g) * k * (.1 + q * .12), -.1 - k * (.2 + i * .16) * Math.sin(Math.min(1.57, q * 2.2)) + q * .1, z + Math.sin(g) * k * (.1 + q * .12), k * (.05 + .02 * (i % 3)), .85 * (1 - doux(.7, 1.6, q)), BULLE); } };
  /** Chute d'une bille depuis la surface : `q` secondes après l'entrée dans l'eau. */
  const couler = (x, z, q, vit, r, c, fin, T0, cle) => { const f = h(x, z) + r, y = Math.max(f, -q * vit); billeEn(x + Math.sin(q * 3 + r * 90) * .05 * (y > f ? 1 : 0), y, z, r * (1 - doux(fin, fin + 3, T0)), c, cle); };

  function scene_barque(b, i) {
    const t = b.t, T = DUREE.barque, cap = b.cap + Math.sin(t * .23) * .03, y = Math.sin(t * 1.1) * .025, c = Math.cos(cap), s = Math.sin(cap), monde = (p, o) => o.set(b.x + p.x * c - p.z * s, y + p.y, b.z + p.x * s + p.z * c);
    E.set(Math.sin(t * .9) * .025, -cap, Math.sin(t * .7) * .012); B.compose(O.set(b.x, y, b.z), Q.setFromEuler(E), S.set(1, 1, 1)); v.barque.setMatrixAt(v.barque.count++, B);
    // 1. l'amorçage, à la volée
    const LANCERS = 9, PAS = 1.5, n = (t - 1) / PAS, k = Math.floor(n), u = n - k, lance = k >= 0 && k < LANCERS, angle = lance ? -.75 + 2.5 * doux(.18, .42, u) * (1 - doux(.55, .95, u)) : -.25;
    v.bras.setMatrixAt(v.bras.count++, M.makeRotationX(-angle).setPosition(...EPAULE).premultiply(B));
    const A = V(0, 0, 0), L = V(0, 0, 0); monde(LANCE, A);
    for (let j = 0; j < LANCERS; j++) {
      const q = t - 1 - j * PAS - .34 * PAS; if (q < 0) break;
      for (let e = 0; e < 7; e++) {
        const [a1, a2, a3, a4] = tirage[(j * 7 + e) % 90]; monde({ x: .5 + (a1 - .5) * 2.8, y: 0, z: 3.4 + (a2 - .35) * 2 }, L);
        const vol = .65 + a3 * .2, r = .05 + a4 * .022;
        if (q < vol) { const w = q / vol; billeEn(A.x + (L.x - A.x) * w, A.y * (1 - w) + 2.6 * w * (1 - w), A.z + (L.z - A.z) * w, r, e % 4); }
        else { couler(L.x, L.z, q - vol, 1.35 + a3 * .6, r, e % 4, T - 7 + a1 * 3, t, i * 100 + j * 7 + e); if (e % 2 === 0) plouf(L.x, L.z, q - vol, .8, a1 * 6); }
      }
      const q2 = q - .8, y2 = -q2 * .7; monde({ x: .5, y: 0, z: 3.5 }, L); if (q2 > 0 && q2 < 7 && y2 > h(L.x, L.z)) nuage(L.x, y2, L.z, .5 + q2 * .16, .3 * doux(0, .8, q2) * (1 - doux(3, 7, q2)), FARINE);      // la farine qui descend en nuage
    }
    // 2. la ligne descend à l'aplomb de la canne, se pose, puis remonte avant de recommencer
    const pointe = monde(BOUT_CANNE, V(0, 0, 0)), f = h(pointe.x, pointe.z), t0 = 16.5, vit = 2.3, pose = t0 + (.4 - f) / vit, remonte = T - 4 - (-f) / 4;
    const yp = t < t0 ? .4 : t < remonte ? Math.max(f + .02, .4 - (t - t0) * vit) : Math.min(.4, f + (t - remonte) * 4), auFond = yp <= f + .03, px = pointe.x + Math.sin(t * .8) * .05 * (auFond ? 0 : 1);
    poser(v.pose, px, yp, pointe.z, cap + 1.57, auFond ? 0 : 1.35 * doux(0, 1, yp - f) * (t > remonte ? -1 : 1), 0); vase(px, f, pointe.z, t - pose); plouf(px, pointe.z, t - t0 - .2, 1.6, 1);
    mobiles.tracer(i, (q, o) => { const mou = Math.sin(q * Math.PI) * (auFond ? .25 : .08); o.set(px + (pointe.x - px) * q + Math.sin(t * .6 + q * 3) * mou, yp + .12 + (pointe.y - yp - .12) * q, pointe.z + Math.cos(t * .5 + q * 2) * mou); }, .04);
    return { x: b.x, y: -1.5, z: b.z };
  }
  function scene_amorceur(b, i) {
    const t = b.t, T = DUREE.amorceur, VB = 2.6, trajet = (b.D - b.d0) / VB, larg = trajet + 2.6, c = Math.cos(b.cap), s = Math.sin(b.cap);
    // aller, arrêt, demi-tour, retour, attente au bord
    const parti = borne(t / trajet, 0, 1), retour = borne((t - larg - 4) / trajet, 0, 1), fil = q => q * q * (3 - 2 * q) * .35 + q * .65, d = b.d0 + (b.D - b.d0) * (fil(parti) - fil(retour)), tourne = doux(larg + 2, larg + 4.2, t) * (1 - doux(T - 3, T - 1, t));
    const x = b.berge.x + c * d, z = b.berge.z + s * d, cap = b.cap + Math.PI * tourne, y = Math.sin(t * 2.3) * .015, avance = (parti > 0 && parti < 1) || (retour > 0 && retour < 1);
    E.set(0, -cap, avance ? .05 : 0); M.compose(O.set(x, y, z), Q.setFromEuler(E), S.set(1.15, 1.15, 1.15)); v.amorceur.setMatrixAt(v.amorceur.count++, M);
    if (avance) for (let e = 0; e < 12; e++) { const q = (t * 1.1 + e / 12) % 1, r = q * 2.6 + .75; nuage(x - Math.cos(cap) * r + Math.sin(e * 9 + t) * .1 * (1 + q), -.1 - .16 * Math.sin(q * 3), z - Math.sin(cap) * r + Math.cos(e * 7 + t) * .22 * (.6 + q), .035 + .05 * q, .8 * (1 - q), BULLE); }      // sillage des hélices
    // les trappes s'ouvrent : bouillettes, farine et montage tombent ensemble
    const q = t - larg;
    if (q > 0) {
      for (let e = 0; e < (tactile ? 34 : 54); e++) { const [a1, a2, a3, a4] = tirage[e], g = a1 * 6.28, r = Math.sqrt(a2) * (.25 + .5 * borne(q * .4, 0, 1)); couler(b.x + Math.cos(g) * r - c * .3, b.z + Math.sin(g) * r - s * .3, q - a3 * 1.4, a3 * 1.4 > q ? 0 : 1.3 + a4 * .7, a3 * 1.4 > q ? 0 : .036 + a4 * .034, e % 4, T - 8 + a2 * 3, t, i * 100 + e); }
      for (let e = 0; e < 6; e++) { const w = q - e * .35, yy = -w * (.75 + e * .05); if (w > 0 && w < 9 && yy > h(b.x, b.z) - .2) nuage(b.x - c * .3 + Math.sin(e * 3) * .3, yy, b.z - s * .3 + Math.cos(e * 5) * .3, .35 + w * .17, .28 * doux(0, .5, w) * (1 - doux(4, 9, w)), FARINE); }
      plouf(b.x, b.z, q - .1, 1.8, 0); plouf(b.x - c * .4, b.z - s * .4, q - .6, 1.5, 2);
    }
    // le montage voyage dans le bac, tombe, puis est ramené à la berge en fin de boucle
    const f = h(b.x, b.z), vit = 2, pose = larg + .5 - f / vit, ramene = T - 9, w = Math.max(0, t - ramene), rx = b.x - c * w * w * .9, rz = b.z - s * w * w * .9;
    const yp = t < ramene ? Math.max(f + .02, -(q - .5) * vit) : Math.min(-.3, Math.max(h(rx, rz) + .3, f + w * 1.1)), tombe = q > .5, sorti = long({ x: rx, z: rz }, b.berge) < b.d0 + 1 || w > 8;
    if (tombe && !sorti) { const auFond = t > pose && !w; poser(v.flotte, rx, yp, rz, b.cap, auFond ? 0 : w ? -.1 : 1.35 * doux(0, 1, yp - f)); vase(b.x, f, b.z, t - pose, 1.2); }
    if (sorti) mobiles.cacher(i);
    else {
      const l = tombe ? { x: rx - c * .35, y: yp, z: rz - s * .35 } : { x: x - Math.cos(cap) * .5, y: .1, z: z - Math.sin(cap) * .5 }, coule = tombe ? doux(0, 9, q - .5) : 0, dr = tendue(l, b.canne);
      mobiles.tracer(i, (e, o) => { dr(e, o); const surf = l.y + (-.04 - l.y) * doux(0, .12, e); if (o.y < 0) o.y += (Math.max(o.y, surf) - o.y) * (1 - coule); }, tombe ? .035 : 0);      // d'abord posée sur l'eau, la ligne coule ensuite
    }
    return { x, y: -1.1, z };
  }

  const betes = [...scenes.map(b => ({ espece: b.type, E: PECHE[b.type], taille: 1, x: b.x, y: -.4, z: b.z, d: 1e9, ne: false, scene: b })), ...reposes.map(r => ({ espece: 'montage', E: PECHE.montage, taille: .6, x: r.x, y: r.y, z: r.z, d: 1e9, ne: false }))];
  const DEBUT = { barque: 0, amorceur: 3 };
  return {
    vues: [...Object.values(v), fixes.vue, mobiles.vue], betes, scenes,
    animer(dt, P, gene) {
      for (const k in v) v[k].count = 0; nSol = 0;
      scenes.forEach((b, i) => {
        const d = Math.min(Math.hypot(b.x - P.x, b.z - P.z), betes[i].d + 5), pres = d < PORTEE, B1 = betes[i];
        if (pres && !b.pres) b.t = DEBUT[b.type]; if (!pres && b.pres) { mobiles.cacher(i); oublier(i); } b.pres = pres; B1.ne = pres;
        if (!pres) { B1.d = Math.hypot(b.x - P.x, b.z - P.z); return; }
        b.t += dt; if (b.t >= DUREE[b.type]) { b.t %= DUREE[b.type]; oublier(i); } Object.assign(B1, (b.type === 'barque' ? scene_barque : scene_amorceur)(b, i)); B1.d = Math.hypot(B1.x - P.x, B1.z - P.z);
      });
      reposes.forEach((r, i) => {
        const b = betes[nS + i]; b.d = Math.hypot(r.x - P.x, r.z - P.z); b.ne = b.d < 30 && !(gene && gene(r.x, r.z)); if (!b.ne) { if (b.d > 40) oublier(nS + i); return; }
        poser(r.flotte ? v.flotte : v.pose, r.x, r.y, r.z, r.cap, r.tang);
        for (let e = 0; e < 11; e++) { const [a1, a2, a3, a4] = tirage[(e + i * 7) % 90], g = a1 * 6.28, d = .5 + a2 * 1.3, x = r.x + Math.cos(g) * d, z = r.z + Math.sin(g) * d, q = .045 + a4 * .02; billeEn(x, h(x, z) + q * .8, z, q, a3 * 4 | 0, (nS + i) * 100 + e); }
      });
      for (const k in v) v[k].instanceMatrix.needsUpdate = true;
      v.billes.geometry.attributes.ton.needsUpdate = v.nuages.geometry.attributes.etat.needsUpdate = true;
    },
    /** Bouillettes visibles sous l'eau, qui coulent ou sont posées. */
    auSol: () => auSol.slice(0, nSol).map(b => ({ ...b })),
    /** Met à jour la position d'une bouillette visée ; faux si elle a disparu. */
    existe(b) { for (let i = 0; i < nSol; i++) if (auSol[i].cle === b.cle) { b.x = auSol[i].x; b.y = auSol[i].y; b.z = auSol[i].z; return true; } return false; },
    /** Aspire la bouillette `b` et ses voisines ; renvoie leur nombre. */
    aspirer(b, rayon) { let n = 0; for (let i = 0; i < nSol; i++) { const q = auSol[i]; if (q.cle === b.cle || Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < rayon) { mangees.add(q.cle); n++; } } return n; },
    /** Où se placer pour bien voir une scène ; elle reprend au début. */
    devant(espece) {
      const b = betes.filter(q => q.espece === espece).sort((p, q) => sol(p.x, p.z) - sol(q.x, q.z))[0]; if (!b) return null;      // là où l'eau est profonde, sans herbiers devant
      const n = b.scene, vers = n ? (n.type === 'barque' ? n.cap + Math.PI / 2 : n.cap + 1.2) : 1, R = n ? (n.type === 'barque' ? 8 : 5) : 3; if (n) { n.pres = true; n.t = n.type === 'barque' ? 0 : Math.max(0, (n.D - n.d0) / 2.6 - 6); b.d = 0; }
      const cx = n ? n.x : b.x, cz = n ? n.z : b.z; let best = null;
      for (let a = 0; a < 3.2; a += .2) for (const s of [1, -1]) { const g = vers + a * s, x = cx + Math.cos(g) * R, z = cz + Math.sin(g) * R; if (!best && sol(x, z) < -2.2) best = { x, z, cap: g + Math.PI + (n ? .12 : .3) }; }
      if (!best) best = { x: cx, z: cz, cap: 0 };
      return { ...best, y: n ? Math.max(-3, h(best.x, best.z) + 1.2) : h(b.x, b.z) + 1 };
    },
  };
}

// Repris par la vie en surface (surface.js)
export { V, MAT, TEINTES, borne, doux, tour, boule, membre, pecheur, scelleBarque, SOLIDE, FOND_SOLIDE, NUAGE_V, NUAGE_F };
