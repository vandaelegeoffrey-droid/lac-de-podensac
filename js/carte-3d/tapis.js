// ================================================================
// Ce qui traîne au fond du lac : cailloux, feuilles mortes, branchettes
// et touffes d'algues (demande de Geoffrey : « avec parcimonie »).
// Tout est décor, réparti au hasard, toujours aux mêmes endroits.
// Seul ce qui entoure le visiteur est envoyé à la carte graphique ;
// au bord de ce cercle, les objets rapetissent au lieu de disparaître d'un coup.
// ================================================================
import { InstancedMesh, Matrix4, Quaternion, Vector3 } from './three-r188.min.js?v=20261224e';
import { maille, tube, hasard } from './decor-3d.js?v=20261225m';

const CASE = 12;      // côté des cases de rangement, en mètres

function caillou() {
  const m = maille(), LA = 7, LO = 11, al = hasard('caillou'), bosses = Array.from({ length: 7 }, () => new Vector3(al() - .5, al() - .5, al() - .5).normalize());
  const r = v => { let q = 1; bosses.forEach((b, i) => { const d = v.dot(b); if (d > .55) q -= (d - .55) * (.32 + i * .03); }); return q; };      // facettes usées
  const pt = (i, j) => { const a = i / LA * Math.PI, g = j / LO * Math.PI * 2, v = new Vector3(Math.sin(a) * Math.cos(g), Math.cos(a), Math.sin(a) * Math.sin(g)); return v.multiplyScalar(r(v) * .5); };
  for (let i = 0; i <= LA; i++) for (let j = 0; j <= LO; j++) {
    const p = pt(i, j), n = p.clone().normalize(), e = .12, h = pt(i - e, j), b = pt(i + e, j), c = pt(i, j - e), d = pt(i, j + e), t = d.sub(c).cross(b.sub(h)); if (t.length() > 1e-6) { t.normalize(); if (t.dot(n) < 0) t.negate(); n.copy(t); }
    const k = m.point(p.x, p.y, p.z, n.x, n.y, n.z); if (i && j) m.face(k - LO - 2, k - 1, k - LO - 1, k - LO - 1, k - 1, k);
  }
  return m.finir();
}
function feuille() {      // plaque recourbée ; le contour est découpé par la couleur
  const m = maille(), L = 5, l = 2;
  for (let i = 0; i <= L; i++) for (let j = 0; j <= l; j++) {
    const u = i / L - .5, v = (j / l - .5) * .64, y = .05 + .5 * u * u + .55 * v * v - .12 * u * v, k = m.point(u, y, v, -u, 1, -1.1 * v, u + .5, v);
    if (i && j) m.face(k - l - 2, k - l - 1, k - 1, k - 1, k - l - 1, k);
  }
  return m.finir();
}
function branchette() {
  const m = maille(), V = (x, y, z) => new Vector3(x, y, z);
  tube(m, [V(-.5, .015, 0), V(-.22, .035, .045), V(.08, .03, .01), V(.32, .05, -.05), V(.5, .035, -.04)], [.019, .017, .014, .009, .004], 5);
  tube(m, [V(-.18, .035, .04), V(-.02, .06, .14), V(.12, .05, .2)], [.011, .008, .003], 4);
  tube(m, [V(.1, .03, .005), V(.22, .075, -.11), V(.3, .1, -.2)], [.009, .006, .002], 4);
  tube(m, [V(.3, .05, -.045), V(.38, .07, .03), V(.44, .06, .08)], [.006, .004, .002], 4);
  return m.finir();
}
function algue() {
  const m = maille(), al = hasard('algue'), ET = 5;
  for (let b = 0; b < 9; b++) {
    const a = b * 2.4, r = .05 + .035 * b * .6, pen = .16 + al() * .3, h = .55 + al() * .45, g = al() * 3.14, lx = Math.cos(g) * .075, lz = Math.sin(g) * .075;
    for (let e = 0; e <= ET; e++) {
      const t = e / ET, x = Math.cos(a) * (r + pen * t * t), z = Math.sin(a) * (r + pen * t * t), k = m.nb;
      for (const s of [-1, 1]) m.point(x + lx * s, t * h, z + lz * s, Math.cos(a) * .5, .8, Math.sin(a) * .5, s, t);
      if (e) m.face(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  return m.finir();
}

const sommet = (rayon, balance) => `uniform float uT; attribute vec2 donnee; varying vec3 vP,vN,vL; varying vec2 vD; varying float vR;
  void main(){ vec3 o=instanceMatrix[3].xyz, p=position; vR=fract(o.x*3.7+o.z*1.3); p*=1.-smoothstep(${(rayon - 6).toFixed(1)},${rayon.toFixed(1)},distance(o.xz,cameraPosition.xz));
    vec4 w=instanceMatrix*vec4(p,1.); ${balance ? 'float y=donnee.y; w.x+=sin(uT*.8+o.x*.7+y*2.2)*y*y*.16; w.z+=cos(uT*.6+o.z*.6+y*2.)*y*y*.13;' : ''}
    vP=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); vL=position; vD=donnee; gl_Position=projectionMatrix*viewMatrix*w; }`;
// Chaque matière fixe `c` (couleur) et peut modifier `n` et `ombre`
const MATIERES = {
  caillou: `float b=bruit(vL.xz*7.+vL.y*5.+vR*40.), f=bruit(vL.xz*26.+vL.y*22.+vR*40.); c=vR<.4?vec3(.56,.54,.48):vR<.75?vec3(.47,.42,.33):vec3(.36,.38,.36); c*=.92+.36*b+.24*f;
    c=mix(c,vec3(.25,.31,.13),smoothstep(.45,.8,b)*smoothstep(.1,.8,n.y)*.6); ombre=smoothstep(-.42,.05,vL.y);`,
  feuille: `float t=vD.x, v=abs(vD.y), dome=sqrt(max(0.,sin(3.1416*clamp((t-.12)/.88,0.,1.)))); bool chene=vR<.55;
    float bord=chene?.30*dome*(.78+.22*cos(t*27.)):.13*dome; if(v>max(bord,.012*step(t,.16))) discard;
    c=vR<.2?vec3(.50,.33,.13):vR<.55?vec3(.33,.21,.11):vR<.8?vec3(.56,.45,.18):vec3(.20,.15,.10); c*=.78+.4*bruit(vD*vec2(13.,17.)+vR*30.);
    float nerf=min(v*1.2,abs(fract(t*6.-v*7.)-.5)*.09+.004); c*=1.-.35*smoothstep(.012,.003,nerf); c*=1.-.3*smoothstep(bord*.75,bord,v);`,
  branchette: `c=mix(vec3(.17,.125,.08),vec3(.31,.24,.15),bruit(vec2(vL.x*34.,(vL.y+vL.z)*90.)+vR*20.)); c=mix(c,vec3(.22,.27,.12),smoothstep(.55,.85,bruit(vL.xz*9.+vR*50.))*smoothstep(0.,.8,n.y)*.55); ombre=smoothstep(-.01,.04,vL.y);`,
  algue: `float t=vD.y, v=abs(vD.x), q=t*17.+vR*3., d=fract(q); if(v>mix(.16,1.,d*d)*(1.-t*.55)) discard;
    c=mix(vec3(.09,.13,.05),mix(vec3(.27,.36,.12),vec3(.36,.33,.13),vR),t); c*=.75+.45*d; n=normalize(vec3(n.x*.4,1.,n.z*.4)); ombre=.55+.45*t;`,
};
const couleur = (glsl, exag, matiere) => `uniform float uCamProf; varying vec3 vP,vN,vL; varying vec2 vD; varying float vR; ${glsl}
  void main(){ vec3 n=normalize(vN), c, v=vP-cameraPosition; float r=length(v), ombre=1.; if(!gl_FrontFacing&&n.y<0.) n=-n; { ${MATIERES[matiere]} }
    float d=-vP.y/${exag.toFixed(1)}; c*=(.36+.78*max(0.,dot(n,normalize(vec3(-.3,.9,-.25)))))*(.45+.55*ombre)*1.12;
    c*=exp(-d*vec3(.13,.05,.065)*.7); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`;

/** Renvoie { vues, animer(P) }. `LX`, `LZ` : dimensions du relief. */
export function creerTapis({ sol, mat, glsl, exag, LX, LZ, tactile }) {
  const al = hasard('tapis-du-fond'), rayon = tactile ? 24 : 32, NX = Math.ceil(LX / CASE), NZ = Math.ceil(LZ / CASE);
  const M = new Matrix4(), Q = new Quaternion(), R = new Quaternion(), H = new Vector3(0, 1, 0), N = new Vector3(), S = new Vector3(), O = new Vector3();
  const sortes = {
    caillou: { forme: caillou, max: 260 }, feuille: { forme: feuille, max: 420 }, branchette: { forme: branchette, max: 90 }, algue: { forme: algue, max: 260, balance: true },
  };
  for (const s in sortes) sortes[s].cases = Array.from({ length: NX * NZ }, () => []);
  // posé à plat sur la pente ; `droit` : pousse vers le haut malgré elle
  const poser = (sorte, x, z, sx, sy, sz, enfoui, droit) => {
    const d = -sol(x, z), i = Math.floor((x + LX / 2) / CASE), j = Math.floor((z + LZ / 2) / CASE); if (d < 1.1 || i < 0 || j < 0 || i >= NX || j >= NZ) return;
    const e = .4; N.set((sol(x - e, z) - sol(x + e, z)) * exag, 2 * e, (sol(x, z - e) - sol(x, z + e)) * exag).normalize(); if (droit) N.lerp(H, .8).normalize();
    Q.setFromUnitVectors(H, N).multiply(R.setFromAxisAngle(H, al() * 6.283)); M.compose(O.set(x, -d * exag + enfoui, z), Q, S.set(sx, sy, sz));
    sortes[sorte].cases[j * NX + i].push(Float32Array.from(M.elements));
  };
  // des petits groupes espacés, avec de vrais vides entre eux
  const semer = (surface, faire) => { for (let k = LX * LZ / surface; k > 0; k--) { const x = (al() - .5) * LX, z = (al() - .5) * LZ, d = -sol(x, z); if (d > 1.2) faire(x, z, d); } };
  const autour = (x, z, r, f) => { const g = al() * 6.283, q = Math.sqrt(al()) * r; f(x + Math.cos(g) * q, z + Math.sin(g) * q); };
  semer(120, (x, z, d) => { if (al() < (d - 3) / 6) return; const gros = .16 + al() * al() * .5; for (let n = 2 + al() * 6 | 0; n >= 0; n--) autour(x, z, 1.5, (a, b) => { const t = gros * (.35 + al() * .75); poser('caillou', a, b, t * (1 + al() * .5), t * (.55 + al() * .3), t, t * .1); }); });
  semer(85, (x, z) => { const r = .8 + al() * 1.8; for (let n = 2 + al() * 6 | 0; n >= 0; n--) autour(x, z, r, (a, b) => { const t = .2 + al() * .2; poser('feuille', a, b, t, t * (.5 + al() * .9), t, .012); }); });
  semer(105, (x, z) => { for (let n = al() < .3 ? 2 : 1; n > 0; n--) autour(x, z, .8, (a, b) => { const t = .7 + al() * 1.1; poser('branchette', a, b, t, t, t * (al() < .5 ? 1 : -1), 0); }); });
  semer(100, (x, z, d) => { if (d < 2.6 || al() < (d - 5.5) / 5) return; const haut = .55 + al() * .6; for (let n = 1 + al() * 5 | 0; n >= 0; n--) autour(x, z, 1.7, (a, b) => { const t = haut * (.6 + al() * .5); poser('algue', a, b, t * 1.1, t, t * 1.1, -.04, true); }); });

  for (const s in sortes) {
    const o = sortes[s]; o.vue = new InstancedMesh(o.forme(), mat({ side: 2, vertexShader: sommet(rayon, o.balance), fragmentShader: couleur(glsl, exag, s) }), o.max);
    o.vue.frustumCulled = false; o.vue.count = 0;
  }
  let cx = 1e9, cz = 1e9;
  return {
    vues: Object.values(sortes).map(o => o.vue), sortes,
    /** Recharge les alentours quand le visiteur s'est déplacé de deux mètres. */
    animer(P) {
      if (Math.hypot(P.x - cx, P.z - cz) < 2) return; cx = P.x; cz = P.z;
      const r = rayon + 5, borne = (v, max) => Math.min(max - 1, Math.max(0, Math.floor(v / CASE)));      // un peu plus large : la caméra suit la carpe à quelques mètres
      const i0 = borne(cx - r + LX / 2, NX), i1 = borne(cx + r + LX / 2, NX), j0 = borne(cz - r + LZ / 2, NZ), j1 = borne(cz + r + LZ / 2, NZ);
      for (const s in sortes) {
        const { cases, vue, max } = sortes[s], a = vue.instanceMatrix.array; let n = 0;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const e of cases[j * NX + i]) if (n < max && (e[12] - cx) ** 2 + (e[14] - cz) ** 2 < r * r) a.set(e, 16 * n++);
        vue.count = n; vue.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
