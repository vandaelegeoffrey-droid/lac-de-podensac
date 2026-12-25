// ================================================================
// Bancs d'ablettes, de gardons et de brèmes de la visite sous l'eau (demandes de
// Geoffrey). Poissons volontairement légers, environ 450 triangles
// chacun, dessinés en une fois par espèce et seulement à portée de vue.
// Leur place dans le lac est imaginée, comme celle des autres poissons.
// ================================================================
import { InstancedMesh, InstancedBufferAttribute, Matrix4, Quaternion, Euler, Vector3 } from './three-r188.min.js?v=20261224e';
import { maille, hasard } from './decor-3d.js?v=20261225m';

// Profil : [x, dos, ventre, demi-largeur], tête en x = 0,5, longueur totale 1. Tailles grossies, comme les autres poissons.
// `banc` : demi-dimensions du groupe en m ; `rayon` : promenade autour du point de départ ; `surface` : nage sous la surface, sinon près du fond, ou plus haut : `haut` = part de la profondeur au-dessus du fond.
export const BANCS = {
  ablette: { nom: 'Ablette', robe: 0, taille: [.24, .34], bancs: 7, nombre: [38, 24], banc: [2.7, .6, 1.3], rayon: 13, vit: 1.25, surface: true, oeil: [.435, .012, .017],
    coupe: [[.5, .006, -.004, .004], [.465, .026, -.03, .018], [.38, .046, -.054, .029], [.25, .062, -.076, .035], [.08, .07, -.088, .035], [-.08, .062, -.076, .028], [-.2, .044, -.05, .018], [-.3, .026, -.028, .009], [-.34, .026, -.028, .005]],
    voiles: [[[-.33, .024], [-.42, .075], [-.5, .115], [-.455, .05], [-.415, 0], [-.455, -.055], [-.5, -.125], [-.42, -.08], [-.33, -.026]], [[-.02, .066], [-.055, .15], [-.085, .135], [-.115, .055]], [[-.07, -.076], [-.095, -.14], [-.15, -.105], [-.24, -.062], [-.24, -.04]], [[.1, -.084], [.05, -.13], [.03, -.082]]] },
  gardon: { nom: 'Gardon', robe: 2, taille: [.38, .56], bancs: 6, nombre: [20, 13], banc: [2.4, .75, 1.5], rayon: 12, vit: .95, surface: false, haut: .45, oeil: [.428, .014, .02],
    coupe: [[.5, .002, -.012, .006], [.465, .028, -.038, .022], [.39, .062, -.07, .038], [.28, .104, -.102, .049], [.14, .134, -.124, .052], [0, .13, -.122, .046], [-.12, .098, -.096, .034], [-.22, .062, -.062, .021], [-.3, .04, -.041, .011], [-.335, .04, -.041, .006]],
    voiles: [[[-.325, .038], [-.41, .09], [-.495, .14], [-.45, .055], [-.405, 0], [-.45, -.06], [-.5, -.15], [-.41, -.095], [-.325, -.039]], [[.05, .128], [.01, .245], [-.03, .232], [-.075, .112]], [[-.09, -.105], [-.125, -.185], [-.165, -.15], [-.215, -.062]], [[.07, -.122], [.0, -.19], [-.025, -.115]], [[.3, -.07], [.2, -.118], [.185, -.08]]] },
  breme: { nom: 'Brème', robe: 1, taille: [.68, .98], bancs: 5, nombre: [11, 8], banc: [2.7, .55, 1.5], rayon: 11, vit: .75, surface: false, oeil: [.425, .022, .017],
    coupe: [[.5, .004, -.022, .008], [.465, .034, -.05, .024], [.39, .078, -.09, .04], [.28, .148, -.138, .05], [.14, .198, -.172, .053], [0, .184, -.168, .045], [-.12, .13, -.126, .031], [-.22, .076, -.074, .018], [-.3, .046, -.046, .01], [-.335, .046, -.046, .006]],
    voiles: [[[-.325, .044], [-.4, .1], [-.485, .155], [-.44, .06], [-.395, -.005], [-.44, -.075], [-.5, -.185], [-.41, -.12], [-.325, -.044]], [[.02, .18], [-.045, .325], [-.075, .3], [-.105, .13]], [[-.04, -.155], [-.075, -.262], [-.13, -.2], [-.27, -.095], [-.28, -.045]], [[.13, -.17], [.06, -.245], [.04, -.165]], [[.3, -.1], [.2, -.165], [.18, -.12]]] },
};

function poisson({ coupe, voiles }) {
  const m = maille(), N = 12, n = coupe.length - 1, L = n * 2;
  const lisse = t => { const i = Math.min(n - 1, t * n | 0), f = t * n - i, [a, b, c, d] = [-1, 0, 1, 2].map(k => coupe[Math.min(n, Math.max(0, i + k))]); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); };
  for (let i = 0; i <= L; i++) for (let j = 0; j <= N; j++) {
    const [x, h, b, l] = lisse(i / L), g = j / N * Math.PI * 2, s = Math.sin(g), c = Math.cos(g), H = s > 0 ? h : -b, ny = s / Math.max(H, .002), nz = c / Math.max(l, .002), r = Math.hypot(ny, nz);
    const k = m.point(x, s * H, c * l, 0, ny / r, nz / r, 0, s); if (i && j) m.face(k - N - 2, k - N - 1, k - 1, k - 1, k - N - 1, k);
  }
  voiles.forEach((p, v) => {      // nageoires plates, en éventail depuis leur base
    const base = [(p[0][0] + p[p.length - 1][0]) / 2, (p[0][1] + p[p.length - 1][1]) / 2], loin = Math.max(...p.map(q => Math.hypot(q[0] - base[0], q[1] - base[1]))), cote = v > 3 ? [-1, 1] : [0];
    for (const c of cote) { const o = m.point(base[0], base[1], c * .04, 0, 0, 1, 1 + v, 0); p.forEach((q, i) => { const d = Math.hypot(q[0] - base[0], q[1] - base[1]) / loin, k = m.point(q[0], q[1], c * (.04 + d * .05), 0, 0, 1, 1 + v, d); if (i) m.face(o, k - 1, k); }); }
  });
  return m.finir();
}

const SOMMET = `attribute vec2 donnee, nage; varying vec3 vP,vN,vL; varying vec2 vD; varying float vG;
  void main(){ vec3 p=position; float q=.5-p.x; p.z+=sin(nage.x-q*4.8)*q*q*.2; if(donnee.x>.5&&donnee.x<1.5) p.z+=sin(nage.x-q*4.8-1.)*donnee.y*donnee.y*.035;
    mat4 mo=modelMatrix*instanceMatrix; vec4 w=mo*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(mo)*normal); vL=position; vD=donnee; vG=nage.y; gl_Position=projectionMatrix*viewMatrix*w; }`;
// dos, flanc, ventre, nageoire du dos et queue, nageoires du ventre, iris
const ROBES = [
  { dos: [.20, .34, .30], flanc: [.80, .86, .86], ventre: [.93, .95, .93], haut: [.55, .60, .55], bas: [.55, .60, .55], iris: [.88, .84, .62], seuil: [.3, .62], mailles: 46, ouie: 14, eclat: .9 },
  { dos: [.26, .23, .14], flanc: [.68, .60, .42], ventre: [.86, .82, .70], haut: [.23, .20, .17], bas: [.23, .20, .17], iris: [.88, .84, .62], seuil: [.35, .95], mailles: 30, ouie: 2.6, eclat: .5 },
  { dos: [.17, .25, .24], flanc: [.74, .78, .76], ventre: [.92, .92, .88], haut: [.46, .30, .20], bas: [.80, .27, .10], iris: [.84, .22, .06], seuil: [.25, .85], mailles: 32, ouie: 5, eclat: .7 },
];
const v3 = c => `vec3(${c.map(q => q.toFixed(3))})`, nb = q => q.toFixed(4);
const couleur = (glsl, exag, [ox, oy, or], R) => `uniform float uCamProf; varying vec3 vP,vN,vL; varying vec2 vD; varying float vG; ${glsl}
  void main(){ vec3 n=normalize(vN), v=vP-cameraPosition, c; float r=length(v), h=vD.y, eclat=0.;
    if(vD.x<.5){
      vec3 dos=${v3(R.dos)}, flanc=${v3(R.flanc)}, ventre=${v3(R.ventre)};
      c=mix(flanc,dos,smoothstep(${nb(R.seuil[0])},${nb(R.seuil[1])},h)); c=mix(c,ventre,smoothstep(-.35,-.8,h)); c*=.9+.2*vG;
      vec2 e=vL.xy*${nb(R.mailles)}; e.x+=.5*mod(floor(e.y),2.); vec2 g=fract(e)-.5; float pres=smoothstep(7.,2.,r); c*=1.-.2*pres*smoothstep(.25,.6,length(g+vec2(.12,0.)))*step(vL.x,.3);      // écailles, de près seulement
      float ouie=vL.x-.325+vL.y*vL.y*${nb(R.ouie)}; c*=1.-.3*smoothstep(.01,.0,abs(ouie))*step(abs(h),.8);
      float o=length(vL.xy-vec2(${ox},${oy}))/${or}; c=mix(c,${v3(R.iris)},smoothstep(1.05,.95,o)); c=mix(c,vec3(.02),smoothstep(.6,.5,o));
      eclat=${nb(R.eclat)}; }
    else { c=vD.x>2.5?${v3(R.bas)}:${v3(R.haut)}; c*=.8+.3*vD.y; n=vec3(0.,1.,0.)*.4; }
    float l=.58+.5*max(0.,n.y*.7+.3); c*=l; c+=vec3(.9,1.,.95)*eclat*pow(max(0.,dot(reflect(normalize(v),n),normalize(vec3(.15,.75,.3)))),7.)*.55;      // reflet argenté quand le banc vire
    c*=exp(vP.y/${exag.toFixed(1)}*vec3(.05,.014,.024)); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`;

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const tourner = (a, b) => { const d = (b - a) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };

/** Renvoie { vues, betes, animer(dt, P, gene) } ; `betes` : un repère par banc, son poisson le plus proche du visiteur. */
export function creerBancs({ sol, mat, glsl, exag, lieux, circuit, visi, tactile }) {
  const al = hasard('bancs-du-lac'), betes = [], vues = {}, V = new Vector3();
  const points = Array.from({ length: 240 }, (_, i) => { circuit.getPointAt(i / 240, V); return { x: V.x, z: V.z }; });
  for (const espece in BANCS) {
    const E = BANCS[espece], n = E.nombre[tactile ? 1 : 0];
    // près de la visite guidée, pour qu'on les croise ; les brèmes sur les fonds les plus proches
    const departs = Array.from({ length: E.bancs }, (_, i) => {
      const c = points[((i + (E.surface ? .55 : E.haut ? .8 : .1)) / E.bancs * 240 | 0) % 240]; if (E.surface || E.haut) return c;
      return lieux.filter(l => l.type !== 'bordure' && l.d > 3.4).map(l => [Math.hypot(l.x - c.x, l.z - c.z), l]).sort((a, b) => a[0] - b[0])[0]?.[1] || c;
    });
    departs.forEach(c => betes.push({ espece, E, taille: E.taille[1], lx: c.x, lz: c.z, cx: c.x, cz: c.z, cy: 0, cap: al() * 6.28, vire: 0, t: al() * 50, x: c.x, y: sol(c.x, c.z) * exag * (E.surface ? .3 : E.haut ? 1 - E.haut : .85), z: c.z, d: 1e9, ne: false,
      poissons: Array.from({ length: n }, (_, i) => {
        const g = i * 2.39996, r = Math.sqrt((i + .5) / n), h = al() * 2 - 1;      // places réparties, sans deux poissons l'un sur l'autre
        return { a: Math.cos(g) * r * E.banc[0], b: Math.sin(g) * r * E.banc[2], h: h * E.banc[1], taille: E.taille[0] + (E.taille[1] - E.taille[0]) * al(), ph: al() * 9, ton: al(), x: 0, y: 0, z: 0, cap: 0, tang: 0 };
      }) }));
    const total = n * E.bancs, g = poisson(E); g.setAttribute('nage', new InstancedBufferAttribute(new Float32Array(total * 2), 2));
    const m = new InstancedMesh(g, mat({ side: 2, uniforms: {}, vertexShader: SOMMET, fragmentShader: couleur(glsl, exag, E.oeil.map(nb), ROBES[E.robe]) }), total);
    m.frustumCulled = false; m.count = 0; vues[espece] = m;
  }
  const M = new Matrix4(), Q = new Quaternion(), A = new Euler(0, 0, 0, 'YZX'), S = new Vector3(), O = new Vector3();
  return {
    vues: Object.values(vues), betes,
    animer(dt, P, gene) {
      for (const e in vues) vues[e].count = 0;
      betes.forEach(b => {
        const E = b.E, loin = Math.hypot(b.cx - P.x, b.cz - P.z), neuf = !b.ne;
        b.ne = loin < visi + 4; if (!b.ne) { b.d = loin; return; }
        // le banc se promène d'un bloc
        b.t += dt; b.vire = (b.vire + (Math.random() - .5) * dt * 1.3) * (1 - dt * .4); b.cap += b.vire * dt;
        if (Math.hypot(b.cx - b.lx, b.cz - b.lz) > E.rayon) b.cap += tourner(b.cap, Math.atan2(b.lz - b.cz, b.lx - b.cx)) * dt * .7;
        const c = Math.cos(b.cap), s = Math.sin(b.cap), v = E.vit * (.8 + .3 * Math.sin(b.t * .4));
        if (sol(b.cx + c * 5, b.cz + s * 5) > -2.2) b.cap += dt * 1.3;
        const nx = b.cx + c * v * dt, nz = b.cz + s * v * dt; if (sol(nx, nz) < -1.6) { b.cx = nx; b.cz = nz; }
        const fond = sol(b.cx, b.cz) * exag, but = E.surface ? Math.max(fond * .6, -1.5 - .8 * Math.sin(b.t * .17)) : fond + (E.haut ? Math.max(1.5, -fond * E.haut) : 1.5) + .4 * Math.sin(b.t * .23); b.cy = neuf ? but : b.cy + (but - b.cy) * Math.min(1, dt * .6);
        const m = vues[b.espece], a = m.geometry.attributes.nage.array; let pres = 1e9;
        b.poissons.forEach(p => {
          if (p.mange) { if (!neuf) return; p.mange = p.vise = false; }      // avalé par le visiteur : il revient quand le banc a été perdu de vue
          const u = p.a + Math.sin(b.t * .5 + p.ph) * .3, w = p.b + Math.sin(b.t * .63 + p.ph * 2.) * .25;
          let tx = b.cx + c * u - s * w, tz = b.cz + s * u + c * w, ty = b.cy + p.h + Math.sin(b.t * .8 + p.ph * 3) * .12, vite = 1.5;
          const ex = p.x - P.x, ez = p.z - P.z, ey = p.y - P.y, d = Math.hypot(ex, ez, ey);
          if (!neuf && d < 3.2 && !p.vise) { const f = (3.2 - d) * 1.5 / (d || 1); tx += ex * f; tz += ez * f; ty += ey * f * .5; vite = 3.2; }      // le banc s'ouvre au passage de la carpe
          const k = neuf ? 1 : Math.min(1, dt * vite), ax = p.x, ay = p.y, az = p.z;
          p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; p.y += (ty - p.y) * k; p.y = Math.max(sol(p.x, p.z) * exag + p.taille * .25, Math.min(p.y, -.25));
          const dx = p.x - ax, dz = p.z - az, av = Math.hypot(dx, dz) / Math.max(dt, .001);
          if (neuf) p.cap = b.cap; else { if (av > .15) p.cap += tourner(p.cap, Math.atan2(dz, dx)) * Math.min(1, dt * 5); p.tang += (borne((p.y - ay) / Math.max(dt, .001) / Math.max(.6, av), -.45, .45) - p.tang) * Math.min(1, dt * 3); }
          p.ph2 = (p.ph2 || p.ph) + dt * (3 + Math.min(4, neuf ? 0 : av) * 3.4) * (E.surface ? 1.5 : .8);
          const l = Math.hypot(p.x - P.x, p.z - P.z); if (l < pres) { pres = l; b.x = p.x; b.y = p.y; b.z = p.z; }
          if (l > visi || (gene && gene(p.x, p.z))) return;
          const i = m.count++; A.set(0, -p.cap, p.tang); m.setMatrixAt(i, M.compose(O.set(p.x, p.y, p.z), Q.setFromEuler(A), S.setScalar(p.taille))); a[i * 2] = p.ph2; a[i * 2 + 1] = p.ton;
        });
        b.d = pres;
      });
      for (const e in vues) vues[e].instanceMatrix.needsUpdate = vues[e].geometry.attributes.nage.needsUpdate = true;
    },
  };
}
