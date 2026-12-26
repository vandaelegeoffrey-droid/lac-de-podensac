// ================================================================
// Maquette 3D du lac (maquette.html) : le site vu du ciel, puis depuis
// la berge de chaque poste. Terrain, arbres et bâtiments viennent des
// relevés publics de l'IGN (outils/maquette.py) ; accueil et décor des
// postes des photos de Geoffrey (lieu.js) ; postes, emplacements
// et zones de js/postes.js et js/zones.js ; pontons du décor de l'admin.
// Repère : x = est, z = sud, y = altitude, en mètres, centre du lac en 0.
// ================================================================
import {
  WebGLRenderer, WebGLRenderTarget, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute,
  PlaneGeometry, SphereGeometry, ShaderMaterial, Mesh, Matrix4, Vector2, Vector3, TextureLoader, CanvasTexture, DoubleSide, DynamicDrawUsage, OrbitControls,
} from './three-r188.min.js?v=20261225';
import { maille, hasard, textureFeuillage, arbreFeuillu, arbreLointain, touffe, village, OBJETS } from './formes.js?v=20261226a';
import { LIEU, ACCUEIL, DECOR_POSTES, CHEMIN, ACCES, RAMPE, CHEMIN_9_10, ENTREE, TABLIER, enAccueil } from './lieu.js?v=20261226a';

const V = '20261225i';
const $ = id => document.getElementById(id);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const doux = t => t * t * (3 - 2 * t);
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, tactile = matchMedia('(pointer: coarse)').matches;
const LAT0 = 44.6528, LNG0 = -0.3470, KX = 79190.68, KY = 111132, AXE = [0.923729, 0.383048];      // même origine que js/carte-3d/fonds.json
const gps = (lat, lng) => ({ x: (lng - LNG0) * KX, z: -(lat - LAT0) * KY });
const PHOTO_DU_LIEU = { 5: -1, 6: 1 };      // les premières photos des postes 5 et 6 montrent des carpes, pas le poste
const OEIL = 1.7, TELEPHONE = '06 72 51 47 14';

const GLSL = `
  uniform float uT,uMiroir,uLac; uniform vec3 uSoleil;
  float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float bruit(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return bruit(p)*.5+bruit(p*2.1+7.)*.28+bruit(p*4.3+3.)*.15+bruit(p*8.7)*.07; }
  const vec3 HORIZON=vec3(.79,.865,.88);
  vec3 voile(vec3 c, vec3 P){ float d=distance(P,cameraPosition), a=1.-exp(-pow(d/4200.,1.5)), bord=smoothstep(790.,985.,length(P.xz)); return mix(c,HORIZON,max(a,bord)); }`;

demarrer().catch(err => {
  console.error(err);
  const p = $('attente').firstElementChild, a = document.createElement('a');
  p.textContent = 'La maquette 3D ne peut pas s\'afficher sur cet appareil. ';
  a.href = 'carte.html#interactive'; a.textContent = 'Voir la carte du lac'; p.append(a);
});

async function demarrer() {
  const toile = $('scene');
  const rendu = new WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
  const lire = async nom => { const r = await fetch(new URL(`${nom}?v=${V}`, import.meta.url)); if (!r.ok) throw new Error(`${nom} : HTTP ${r.status}`); return r.json(); };
  const image = nom => new Promise((ok, non) => new TextureLoader().load(new URL(`${nom}?v=${V}`, import.meta.url).href, t => { t.flipY = false; t.anisotropy = Math.min(8, rendu.capabilities.getMaxAnisotropy()); ok(t); }, undefined, () => non(new Error(nom))));
  const [T, A, B, sol0, solLac] = await Promise.all([lire('terrain.json'), lire('arbres.json'), lire('batiments.json'), image('sol.webp'), image('sol-lac.webp')]);

  let pixels = Math.min(devicePixelRatio || 1, tactile ? 1.5 : 1.75);
  rendu.setPixelRatio(pixels);
  const scene = new Scene(), cam = new PerspectiveCamera(42, 1, .3, 6000), miroir = new PerspectiveCamera();
  const [px0, pz0, px1, pz1] = T.pres;
  const U = {
    uT: { value: 0 }, uMiroir: { value: 0 }, uLac: { value: T.lac }, uSoleil: { value: new Vector3(-.5, .68, .53).normalize() },
    uSol: { value: sol0 }, uPres: { value: solLac }, uBoite: { value: [px0, pz0, px1, pz1] }, uDemi: { value: T.demi },
  };
  const masque = document.createElement('canvas'); masque.width = (px1 - px0) * 2; masque.height = (pz1 - pz0) * 2;
  const texMasque = new CanvasTexture(masque); texMasque.flipY = false; U.uMasque = { value: texMasque };      // rouge : terre sableuse, vert : gravier, bleu : photo aérienne à cacher
  const mat = o => new ShaderMaterial({ side: DoubleSide, ...o, uniforms: { ...U, ...(o.uniforms || {}) } });
  const ajouter = (g, m, ordre = 0) => { const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = ordre; scene.add(o); return o; };

  // ── Terrain ──────────────────────────────────────────────────
  const nx = T.x.length, nz = T.z.length, H = new Float32Array(nx * nz), porteEau = new Uint8Array(nx * nz);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0, v = 0; i < nx; i++, k++) { v += T.h[k]; H[k] = v / 20; }
  { let e = 0, d = 0; for (const k of T.eau) { if (e) porteEau.fill(1, d, k); e = 1 - e; d = k; } if (e) porteEau.fill(1, d); }
  const rang = axe => { const r = new Uint16Array(2 * T.demi + 1); for (let i = 0, m = 0; m < r.length; m++) { while (i < axe.length - 2 && axe[i + 1] <= m - T.demi) i++; r[m] = i; } return r; }, rx = rang(T.x), rz = rang(T.z);
  /** Altitude du sol (ou du fond) en mètres. */
  function sol(x, z) {
    x = borne(x, -T.demi, T.demi - .01); z = borne(z, -T.demi, T.demi - .01);
    let i = rx[Math.floor(x) + T.demi], j = rz[Math.floor(z) + T.demi]; if (T.x[i + 1] <= x) i++; if (T.z[j + 1] <= z) j++; const a = (x - T.x[i]) / (T.x[i + 1] - T.x[i]), b = (z - T.z[j]) / (T.z[j + 1] - T.z[j]), k = j * nx + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + nx] * (1 - a) + H[k + nx + 1] * a) * b;
  }
  const surLac = (x, z) => x > px0 && x < px1 && z > pz0 && z < pz1 && porteEau[rz[Math.floor(z) + T.demi] * nx + rx[Math.floor(x) + T.demi]] && sol(x, z) < T.lac;
  {
    const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      const a = Math.max(0, i - 1), b = Math.min(nx - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(nz - 1, j + 1);
      const dx = (H[j * nx + b] - H[j * nx + a]) / (T.x[b] - T.x[a]), dz = (H[d * nx + i] - H[c * nx + i]) / (T.z[d] - T.z[c]), l = Math.hypot(dx, 1, dz);
      pos.set([T.x[i], H[k], T.z[j]], k * 3); nor.set([-dx / l, 1 / l, -dz / l], k * 3);
    }
    for (let j = 0, q = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], q); q += 6; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setIndex(new BufferAttribute(idx, 1));
    ajouter(g, mat({
      vertexShader: 'varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `${GLSL} uniform sampler2D uSol,uPres,uMasque; uniform vec4 uBoite; uniform float uDemi; varying vec3 vP,vN;
        void main(){ if(uMiroir>.5&&vP.y<uLac-.1) discard;
          vec3 c=texture2D(uSol,(vP.xz+uDemi)/(2.*uDemi)).rgb; vec2 q=(vP.xz-uBoite.xy)/(uBoite.zw-uBoite.xy), m=smoothstep(vec2(0.),vec2(.05),q)*smoothstep(vec2(1.),vec2(.95),q); float pres=m.x*m.y;
          if(pres>0.) c=mix(c,texture2D(uPres,q).rgb,pres);
          float d=distance(vP,cameraPosition), l=dot(c,vec3(.3,.59,.11)), ombre=smoothstep(.40,.20,l)*pres;
          // la photo ne montre que le dessus des arbres : dessous, on dessine l'herbe et la terre des berges
          float g=fbm(vP.xz*.16), f=bruit(vP.xz*3.1); vec3 herbe=mix(vec3(.39,.48,.23),vec3(.50,.45,.31),smoothstep(.46,.70,g+f*.12));
          vec3 ms=pres>0.?texture2D(uMasque,q).rgb*pres:vec3(0.); float t=(bruit(vP.xz*1.3)*.6+bruit(vP.xz*4.7)*.4-.5)*.75;
          c=mix(c*1.12,herbe*(.78+.30*g),max(ombre*.85,ms.b));
          float sable=smoothstep(.32,.68,ms.r+t*smoothstep(0.,.2,ms.r)), gravier=smoothstep(.35,.6,ms.g+t*.4*smoothstep(0.,.2,ms.g));
          c=mix(c,mix(vec3(.60,.50,.37),vec3(.69,.60,.46),f),sable*.88); c=mix(c,vec3(.54,.545,.54)*(.86+.2*f),gravier*.95);
          float taches=smoothstep(.40,.62,fbm(vP.xz*.55+3.))*max(max(ombre,sable),ms.b)*(1.-smoothstep(40.,160.,d)); c*=1.-.42*taches;      // soleil à travers les feuilles
          float fin=1.-smoothstep(8.,60.,d); if(fin>0.) c*=mix(1.,.74+.30*bruit(vP.xz*11.)+.26*bruit(vP.xz*29.),fin*.8);
          c=mix(c,vec3(.50,.44,.33)*(.8+.3*f),smoothstep(.5,.1,vP.y-uLac)*pres*.75);        // liseré de sable humide au bord de l'eau
          c*=.62+.5*max(0.,dot(normalize(vN),uSoleil));
          gl_FragColor=vec4(voile(c,vP),1.); }`,
    }));
  }

  // ── Eau : le lac (reflets) et la Garonne ─────────────────────
  const cible = new WebGLRenderTarget(4, 4, { depthBuffer: true });
  const calqueZones = document.createElement('canvas'); calqueZones.width = (px1 - px0) * 2; calqueZones.height = (pz1 - pz0) * 2;
  const texZones = new CanvasTexture(calqueZones); texZones.flipY = false;
  const vide = document.createElement('canvas'); vide.width = vide.height = 2;
  const uEau = { uReflet: { value: cible.texture }, uEcran: { value: new Vector2(1, 1) }, uZones: { value: texZones }, uProfs: { value: new CanvasTexture(vide) }, uProf: { value: 0 }, uCadre: { value: [0, 0, 1, 1] }, uAxe: { value: new Vector2(...AXE) } };
  {
    const p = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; if (porteEau[k] | porteEau[k + 1] | porteEau[k + nx] | porteEau[k + nx + 1]) { const a = T.x[i], b = T.x[i + 1], c = T.z[j], d = T.z[j + 1], y = T.lac; p.push(a, y, c, a, y, d, b, y, c, b, y, c, a, y, d, b, y, d); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    const lac = ajouter(g, mat({
      uniforms: uEau, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `${GLSL} uniform sampler2D uReflet,uZones,uProfs; uniform vec2 uEcran,uAxe; uniform vec4 uBoite,uCadre; uniform float uProf; varying vec3 vP;
        float onde(vec2 p){ return bruit(p*vec2(.9,1.3)+uT*vec2(.35,.22))*.6+bruit(p*2.7-uT*vec2(.3,.5))*.3+bruit(p*.13+uT*.05)*.9; }
        void main(){ vec3 v=cameraPosition-vP; float r=length(v); v/=r; vec2 p=vP.xz; float e=.35, o=onde(p); vec2 n=vec2(onde(p+vec2(e,0.))-o,onde(p+vec2(0.,e))-o)/e;
          float loin=1./(1.+r*.012); n*=mix(.12,1.,1./(1.+r*.02)); vec2 uv=gl_FragCoord.xy/uEcran+vec2(n.x,n.y)*vec2(.018,.05)*mix(.25,1.,loin);
          vec3 ciel=texture2D(uReflet,clamp(uv,.002,.998)).rgb;
          float f=.07+.86*pow(1.-clamp(v.y+(n.x+n.y)*.05*loin,0.,1.),3.2);
          vec3 fond=mix(vec3(.14,.26,.18),vec3(.21,.37,.26),bruit(p*.02+3.)); fond*=.92+.16*o*.6;
          if(uProf>0.){ vec2 q=(vec2(dot(p,uAxe),dot(p,vec2(-uAxe.y,uAxe.x)))-uCadre.xy)/uCadre.zw; vec4 t=texture2D(uProfs,q); fond=mix(fond,t.rgb,uProf*t.a); f*=mix(1.,.38,uProf); }
          vec3 c=mix(fond,ciel,f);
          vec3 N=normalize(vec3(-n.x*.5,1.,-n.y*.5)); c+=vec3(1.,.95,.8)*pow(max(0.,dot(N,normalize(v+uSoleil))),420.)*.6*loin;
          vec4 z=texture2D(uZones,(p-uBoite.xy)/(uBoite.zw-uBoite.xy)); c=mix(c,z.rgb,z.a);
          gl_FragColor=vec4(voile(c,vP),1.); }`,
    }));
    lac.userData.lac = true;
    ajouter(new PlaneGeometry(2 * T.demi, 2 * T.demi).rotateX(-Math.PI / 2).translate(0, T.garonne, 0), mat({
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `${GLSL} varying vec3 vP; void main(){ if(uMiroir>.5) discard; vec3 v=normalize(cameraPosition-vP); float o=fbm(vP.xz*vec2(.05,.08)+uT*.05); float f=.1+.75*pow(1.-max(0.,v.y),3.);
        gl_FragColor=vec4(voile(mix(vec3(.47,.43,.34)*(.9+.2*o),HORIZON*.97,f+o*.06),vP),1.); }`,
    }));
    var maillageLac = lac;
  }

  // ── Ciel ─────────────────────────────────────────────────────
  const ciel = ajouter(new SphereGeometry(4000, 32, 20), mat({
    depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `${GLSL} varying vec3 vD; void main(){ vec3 d=normalize(vD); float h=max(0.,d.y); vec3 c=mix(HORIZON,vec3(.36,.60,.80),pow(smoothstep(0.,.75,h),.62));
      if(d.y>.015){ vec2 p=d.xz/(d.y+.16)*1.5+uT*.004; float n=fbm(p*1.3+fbm(p*2.6)*.6); c=mix(c,vec3(.98,.985,.98),smoothstep(.48,.78,n)*smoothstep(.015,.22,d.y)*.85); }
      float s=max(0.,dot(d,uSoleil)); c+=vec3(1.,.93,.75)*(pow(s,900.)*1.2+pow(s,14.)*.13); gl_FragColor=vec4(c,1.); }`,
  }), -10);
  void ciel;

  // ── Village et objets ────────────────────────────────────────
  const SOMMET = 'attribute vec3 color; varying vec3 vP,vN,vC; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; vC=color; gl_Position=projectionMatrix*viewMatrix*p; }';
  ajouter(village(B), mat({
    vertexShader: SOMMET,
    fragmentShader: `${GLSL} uniform sampler2D uSol; uniform float uDemi; varying vec3 vP,vN,vC; void main(){ vec3 n=normalize(vN); float l=.55+.5*max(0.,dot(n,uSoleil)); vec3 c;
      if(vC.r>.5) c=mix(texture2D(uSol,(vP.xz+uDemi)/(2.*uDemi)).rgb,vec3(.66,.45,.34),.25)*1.1; else c=mix(vec3(.84,.78,.66),vec3(.74,.68,.58),fract(vC.g*7.3))*(.93+.07*bruit(vP.xz*.6));
      gl_FragColor=vec4(voile(c*l*1.05,vP),1.); }`,
  }));
  const matObjet = mat({ vertexShader: SOMMET, fragmentShader: `${GLSL} varying vec3 vP,vN,vC; void main(){ if(uMiroir>.5&&vP.y<uLac) discard; vec3 n=normalize(vN); gl_FragColor=vec4(voile(vC*(.90+.2*bruit(vP.xz*3.1+vP.y*5.))*(.52+.55*max(0.,dot(n,uSoleil))+.12*n.y),vP),1.); }` });
  const formes = new Map(), forme = (nom, ...o) => { const c = nom + o.join(); if (!formes.has(c)) formes.set(c, (OBJETS[nom] || LIEU[nom])(...o)); return formes.get(c); };
  /** Pose un objet ; cap = angle au sol, 0 vers l'est, sens horaire. */
  const poser = (g, x, y, z, cap, k = 1) => { const o = new Mesh(g, matObjet); o.position.set(x, y, z); o.rotation.y = -cap; o.scale.setScalar(k); scene.add(o); return o; };

  // ── Postes ───────────────────────────────────────────────────
  const postes = POSTES.map(p => {
    const c = gps(p.lat, p.lng), zone = ZONES_COORDS[p.id] && ZONES_COORDS[p.id].map(q => gps(...q));
    let vise = { x: c.x + AXE[1] * 100, z: c.z - AXE[0] * 100 };      // en face, à travers le lac
    if (p.id >= 8) vise = { x: c.x + 100, z: c.z - 38 };
    if (zone) { const m = zone.reduce((s, q) => ({ x: s.x + q.x / zone.length, z: s.z + q.z / zone.length }), { x: 0, z: 0 }); vise = { x: m.x, z: m.z }; }
    const cap = Math.atan2(vise.z - c.z, vise.x - c.x), dx = Math.cos(cap), dz = Math.sin(cap);
    let s = 30; while (s > -30 && sol(c.x + dx * s, c.z + dz * s) < T.lac + .3) s -= .25;      // le bord de l'eau, dans l'axe du poste
    const en = r => ({ x: c.x + dx * (s + r), z: c.z + dz * (s + r) }), bord = en(0), o = { ...p, cap, dx, dz, bord, zone, larg: en(45) };
    if (p.id === 7) {
      const d = en(1.6), y = Math.max(T.lac + .7, sol(...Object.values(en(-1)))); poser(forme('pontonBois'), d.x, y, d.z, cap); o.ponton = { f: 3.7, y }; const e = en(.3); o.oeil = new Vector3(e.x, y + OEIL, e.z);
    } else {
      const g = en(-1.6), e = en(-9), y = sol(g.x, g.z);
      if (p.id !== 8) o.cannes = poser(forme('cannes'), g.x, y - .03, g.z, cap);
      const l = p.id === 8 ? 0 : -.7; o.oeil = new Vector3(e.x - dz * l, 0, e.z + dx * l); if (p.id === 8) o.oeil.set(g.x, 0, g.z); o.oeil.y = Math.max(sol(o.oeil.x, o.oeil.z), y) + OEIL + .15;
    }
    return o;
  });
  /** Point à f mètres du bord de l'eau et c mètres sur la droite d'un poste. */
  const local = (p, f, c) => ({ x: p.bord.x + p.dx * f - p.dz * c, z: p.bord.z + p.dz * f + p.dx * c });
  const parId = new Map(postes.map(p => [p.id, p]));
  // L'accueil se visite comme un poste
  { const b = enAccueil(11, 14.5), o = ACCUEIL.oeil, v = ACCUEIL.regard, cap = Math.atan2(v.z - o.z, v.x - o.x); parId.set('accueil', { id: 'accueil', nom: "L'accueil", accueil: true, cap, dx: Math.cos(cap), dz: Math.sin(cap), bord: b, oeil: new Vector3(o.x, sol(o.x, o.z) + OEIL + .1, o.z) }); }

  { const w = ACCUEIL.therycook, q = enAccueil(...w.vue), v = enAccueil(w.u + .45, w.n), cap = Math.atan2(v.z - q.z, v.x - q.x); parId.set('therycook', { ...parId.get('accueil'), id: 'therycook', nom: 'Therycook', cap, oeil: new Vector3(q.x, sol(v.x, v.z) + OEIL - .2, q.z) }); }

  // Les chemins, en courbe douce : un point tous les deux mètres environ
  const courbe = (P, boucle) => {
    const n = P.length, q = i => boucle ? P[(i + n) % n] : P[borne(i, 0, n - 1)], pts = [];
    for (let i = 0; i < (boucle ? n : n - 1); i++) { const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2), pas = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2); for (let j = 0; j < pas; j++) { const t = j / pas; pts.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } }
    pts.push(boucle ? pts[0] : P[n - 1]);
    const travers = pts.map((_, i) => { const a = i ? pts[i - 1] : pts[boucle ? pts.length - 2 : 0], b = i < pts.length - 1 ? pts[i + 1] : pts[boucle ? 1 : i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    return { pts, decale: d => pts.map(([x, z], i) => [x + travers[i][0] * d, z + travers[i][1] * d]) };
  };
  const tour = courbe(CHEMIN, true), acces = courbe(ACCES), rampe = courbe(RAMPE), versPostes = courbe(CHEMIN_9_10), chemins = [tour, acces, rampe, versPostes], pistes = chemins.flatMap(c => c.pts);
  const auChemin = (x, z) => { let d = 1e9; for (const [a, b] of pistes) { const e = (a - x) ** 2 + (b - z) ** 2; if (e < d) d = e; } return Math.sqrt(d); };

  // ── Arbres : trois niveaux de détail selon la distance ───────
  const al = hasard(5);
  // D'après les photos : ce qui est dégagé aujourd'hui (postes, accueil, cale), même si le laser y voyait un arbre
  const vides = [[...Object.values(enAccueil(3, -1)), 9], [...Object.values(enAccueil(18, -1)), 5.5], [...Object.values(enAccueil(11, 9)), 3.6], [...Object.values(enAccueil(-9, -6)), 6], [ACCUEIL.sanitaires.x, ACCUEIL.sanitaires.z, 5.2], [-367, -50, 9], [-376, -50, 6], [-388, -45, 5], ...ACCUEIL.saules.map(q => [q[0], q[1], 6]), [-410, -101, 9], [-397, -103, 4.5], [-390, -104.5, 4], [-406, 1, 4], [-408, -9, 6], [-397, 111.5, 3], [-405, 111, 3]];
  for (const p of postes) { const d = DECOR_POSTES[p.id] || {}; if (d.zoneLibre) { const [f, c, ray] = d.zoneLibre, q = local(p, f, c); vides.push([q.x, q.z, ray + .5]); } if (d.escalier) for (const f of [-2, -5, -8]) { const q = local(p, f, d.escalier); vides.push([q.x, q.z, 2.2]); } }
  {
    const garde = A.x.map((x, i) => { const z = A.z[i]; return auChemin(x, z) > 2.3 && !vides.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) && !postes.some(p => { const d = DECOR_POSTES[p.id]; if (!d) return false; const f = (x - p.bord.x) * p.dx + (z - p.bord.z) * p.dz, c = -(x - p.bord.x) * p.dz + (z - p.bord.z) * p.dx; return f > -14 && f < 9 && Math.abs(c) < d.large; }); });
    for (const k of Object.keys(A)) A[k] = A[k].filter((_, i) => garde[i]);
  }
  {   // le laser ne voit que les cimes : quelques buissons sous les arbres des berges, jamais sur un poste ni un emplacement
    const libres = [...POSTES, ...AMENITIES].map(p => [gps(p.lat, p.lng), 15]).concat([...Object.values(EMPLACEMENTS.campingcar), ...Object.values(EMPLACEMENTS.tente)].map(q => [gps(...q), 9]), vides.map(([x, z, r]) => [{ x, z }, r + 2]));
    for (let i = 0, n = A.x.length; i < n; i++) {
      if (A.x[i] < px0 || A.x[i] > px1 || A.z[i] < pz0 || A.z[i] > pz1 || A.h[i] < 7) continue;
      const rive = A.y[i] < T.lac + 4.5; for (let e = 0; e < (rive ? 4 : 1); e++) {
        const a = al() * 6.28, d = 2 + al() * 5, x = A.x[i] + Math.cos(a) * d, z = A.z[i] + Math.sin(a) * d, y = sol(x, z);
        if (al() < .3 || y < T.lac + .1 || auChemin(x, z) < 3.4 || libres.some(([c, m]) => Math.hypot(c.x - x, c.z - z) < m)) continue;
        const h = 1.4 + al() * al() * 4.5 + (rive ? 1 : 0); A.x.push(x); A.z.push(z); A.y.push(y - .2); A.h.push(h); A.r.push(1.1 + h * .42); A.c.push(A.c[i]);
      }
    }
  }
  const nLibre = A.x.length, planter = (x, z, h, r, c) => { A.x.push(x); A.z.push(z); A.y.push(sol(x, z)); A.h.push(h); A.r.push(r); A.c.push(c); };
  for (const p of postes) { const d = DECOR_POSTES[p.id]; if (!d) continue;
    for (const [f, c, h] of d.buissons) { const q = local(p, f, c); for (let i = 0; i < 4; i++) { const e = i ? h * .42 : 0, k = i ? .5 + al() * .3 : 1, a = i * 2.1 + c; planter(q.x + Math.cos(a) * e, q.z + Math.sin(a) * e, h * k, h * k * .6, '4e5846'); } }
    for (const [nom, f, c, , r, h] of d.objets) if (nom === 'tronc' && h > 8) { const q = local(p, f, c); planter(q.x, q.z, h * 1.75 + r * 8, 2.1 + r * 5, '535d48'); }      // le houppier au-dessus de chaque gros tronc
  }
  planter(ACCUEIL.arbre.x, ACCUEIL.arbre.z, 22, 5.6, '535d48');
  const nA = A.x.length, arbres = new Float32Array(nA * 11);
  for (let i = 0; i < nA; i++) {
    const h = A.h[i], c = [0, 2, 4].map(k => parseInt(A.c[i].slice(k, k + 2), 16) / 255), l = c[0] * .3 + c[1] * .59 + c[2] * .11 || .1, v = .42 + al() * .16, gris = .62;
    // la photo est sombre : on garde la nuance de chaque arbre, pas son ombre
    const t = c.map((q, k) => (q / l * (1 - gris) + [.90, 1.10, .54][k] * gris) * v);
    const g = i < nLibre ? 1 : 0, x = A.x[i] + (al() - .5) * g, z = A.z[i] + (al() - .5) * g;
    arbres.set([x, Math.min(A.y[i], sol(x, z)) - .2, z, al() * 6.28, Math.min(A.r[i], h * (h > 10 ? .31 : .55)), h, h < 6 ? -.05 : i >= nLibre ? .4 : borne(.06 + al() * .15, 0, 4 / h + .08), al(), ...t], i * 11);
  }
  const feuilles = { value: textureFeuillage() }, uGene = { value: 0 };
  const matArbre = mat({
    uniforms: { uFeuilles: feuilles, uGene },
    vertexShader: `uniform float uT,uGene; attribute vec2 aUv; attribute float genre; attribute vec3 ecart; attribute vec4 iPos,iDim; attribute vec3 iCol; varying vec2 vU; varying float vG,vY,vA; varying vec3 vN,vP,vC;
      void main(){ float s=sin(iPos.w),c=cos(iPos.w); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); float y=position.y; if(genre>1.5) y=mix(iDim.z,1.,(y-.1)/.9); else if(genre>.5) y=mix(iDim.z,.97,(y-.255)/.69);
        float an=atan(position.z,position.x), sd=iDim.w*40., bo=genre<.5?1.:1.+.20*sin(an*2.+sd)+.13*sin(an*3.-sd*1.7+y*6.)+.12*sin(y*13.+sd*2.3); if(genre>.5) y+=.05*sin(an*3.+sd*1.3)*(1.-y*.5);
        vec3 p=iPos.xyz+R*vec3(position.x*iDim.x*bo,y*iDim.y,position.z*iDim.x*bo), e=R*ecart*iDim.x; vY=clamp((y-iDim.z)/(1.-iDim.z),0.,1.);
        if(genre>.5&&genre<1.5){ if(distance(p,cameraPosition)<uGene) e*=0.; e+=vec3(sin(uT*1.1+p.x*.3+p.y*.4),.4*sin(uT*1.7+p.z*.5),cos(uT*.9+p.z*.3))*.05*vY; }
        vP=p+e; vU=aUv; vG=genre; vN=R*normal; vC=iCol; vA=fract(iDim.w*7.+dot(position,vec3(3.1,5.7,2.3))); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `${GLSL} uniform sampler2D uFeuilles; varying vec2 vU; varying float vG,vY,vA; varying vec3 vN,vP,vC;
      void main(){ if(uMiroir>.5&&vP.y<uLac) discard; vec3 c; float l=.5+.5*dot(normalize(vN),uSoleil);
        if(vG<.5){ c=vec3(.46,.41,.35)*(.55+.5*l)*(.7+.6*bruit(vec2(vU.x*4.,vU.y*60.))); }
        else if(vG<1.5){ vec4 t=texture2D(uFeuilles,vU*.5+.5); if(t.a<.4||abs(dot(normalize(cross(dFdx(vP),dFdy(vP))),normalize(cameraPosition-vP)))<.2) discard;      // ni les bouquets vus par la tranche
           c=vC*(.66+.62*l)*(.62+.5*vY)*(.62+.6*t.r)*(.84+.32*vA); }
        else { vec2 q=vP.xz*.9+vec2(vP.y*.8,-vP.y*.9); float n=bruit(q*.8)*.6+bruit(q*2.1)*.4; c=vC*(.60+.66*l)*(.52+.56*vY)*(.60+.75*n); }
        gl_FragColor=vec4(voile(c,vP),1.); }`,
  });
  const instancier = (forme, n, champs) => {
    const g = new InstancedBufferGeometry();
    forme.attributs.forEach(([t, k], nom) => g.setAttribute(nom === 'uv' ? 'aUv' : nom, new BufferAttribute(new Float32Array(t), k)));
    g.setIndex(forme.index); for (const [nom, k] of champs) { const a = new InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(DynamicDrawUsage); g.setAttribute(nom, a); }
    g.instanceCount = 0; return g;
  };
  const CHAMPS = [['iPos', 4], ['iDim', 4], ['iCol', 3]], PORTEE = tactile ? [55, 250] : [80, 300];
  const niveaux = [arbreFeuillu(tactile ? 230 : 330, tactile ? .25 : .215, 8), arbreFeuillu(60, .42, 0), arbreLointain()].map((f, i) => ajouter(instancier(f, i < 2 ? 900 : nA, CHAMPS), matArbre).geometry);
  const trie = new Vector3(1e9, 0, 0); let trieBerge = null;
  // Depuis la berge, jamais un tronc dans les yeux ni juste devant les cannes
  const degage = (x, z) => { const d = Math.hypot(x, z), f = x * choisi.dx + z * choisi.dz; return d > 2.8 && !(f > 0 && d < 11 && f / d > .82); };
  function trierArbres(force) {
    const P = cam.position; if (!force && trieBerge === berge && trie.distanceTo(P) < (berge ? .5 : 12)) return;
    trie.copy(P); trieBerge = berge; const n = [0, 0, 0];
    for (let i = 0, k = 0; i < nA; i++, k += 11) {
      const d = Math.hypot(arbres[k] - P.x, (arbres[k + 1] + arbres[k + 5] * .5 - P.y), arbres[k + 2] - P.z);
      if (berge && i < nLibre && !degage(arbres[k] - P.x, arbres[k + 2] - P.z)) continue;
      let q = d < PORTEE[0] ? 0 : d < PORTEE[1] ? 1 : 2; if (q < 2 && n[q] >= 900) q = 2;
      const g = niveaux[q].attributes, j = n[q]++; g.iPos.array.set(arbres.subarray(k, k + 4), j * 4); g.iDim.array.set(arbres.subarray(k + 4, k + 8), j * 4); g.iCol.array.set(arbres.subarray(k + 8, k + 11), j * 3);
    }
    niveaux.forEach((g, q) => { g.instanceCount = n[q]; for (const [c, k] of CHAMPS) { const a = g.attributes[c]; a.clearUpdateRanges(); a.addUpdateRange(0, n[q] * k); a.needsUpdate = true; } });
  }

  // ── Ce que montrent les photos : postes, chemins, accueil ────
  const auSol = (nom, x, z, cap, ...o) => poser(forme(nom, ...o), x, sol(x, z), z, cap);
  const matPlaque = t => mat({ uniforms: { uPlaque: { value: t } }, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', fragmentShader: `${GLSL} uniform sampler2D uPlaque; varying vec2 vU; varying vec3 vP; void main(){ gl_FragColor=vec4(voile(texture2D(uPlaque,vU).rgb*.92,vP),1.); }` });
  const panneau = (texte, x, y, z, vers) => {      // plaque vert d'eau clouée sur un arbre
    const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#5f9c8f'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#eef3ec'; g.textAlign = 'center'; g.font = '600 50px Inter, sans-serif'; g.fillText(texte, 128, 138); g.lineWidth = 5; g.strokeStyle = '#eef3ec'; g.beginPath(); g.ellipse(128, 58, 34, 15, 0, 0, 6.3); g.moveTo(160, 58); g.lineTo(184, 44); g.lineTo(184, 72); g.closePath(); g.stroke();
    const o = new Mesh(new PlaneGeometry(.52, .39), matPlaque(new CanvasTexture(c)));
    o.position.set(x, y, z); o.lookAt(vers.x, y, vers.z); scene.add(o);
  };
  for (const p of postes) {
    const d = DECOR_POSTES[p.id]; if (!d) continue; const pose = (nom, [f, c], cap, ...o) => { const q = local(p, f, c); return auSol(nom, q.x, q.z, p.cap + cap, ...o); };
    for (const [nom, f, c, cap, ...o] of d.objets) pose(nom, [f, c], cap, ...o);
    d.potamot.forEach((t, i) => { const q = local(p, ...t); poser(forme('potamot', 9, 4, tactile ? 260 : 520, i + 3), q.x, T.lac + .025, q.z, p.cap + 1.57); });
    if (d.escalier) {      // des marches de 30 cm qui épousent le talus, du bord du ponton jusqu'en haut
      const c = d.escalier, y = f => { const a = local(p, f, c - .6), b = local(p, f, c + .6); return Math.max(sol(a.x, a.z), sol(b.x, b.z)); }, bas = p.oeil.y - OEIL, marches = [];
      for (let f = -1.2, h = bas; f > -12; f -= .3) { const v = Math.max(y(f), y(f - .15), y(f - .3)) + .08; if (v < h + .06) break; h = v; marches.push([-1.2 - f, -.9 - f, h]); }
      const q = local(p, -1.2, c); poser(forme('escalier', marches), q.x, 0, q.z, p.cap + Math.PI);
    }
    if (d.biwy) pose('biwy', d.biwy, Math.sign(-d.biwy[1]) * .5);
    if (d.panneau) { const tronc = d.objets.filter(o => o[0] === 'tronc' || o[0] === 'saule').sort((a, b) => Math.hypot(a[1] - d.panneau[0], a[2] - d.panneau[1]) - Math.hypot(b[1] - d.panneau[0], b[2] - d.panneau[1]))[0], ray = tronc[0] === 'saule' ? .34 : tronc[4] * 1.45, q = local(p, tronc[1], tronc[2]), a = Math.atan2(p.oeil.z - q.z, p.oeil.x - q.x); panneau(`POSTE ${p.id}`, q.x + Math.cos(a) * (ray + .03), Math.max(sol(q.x, q.z) + 1.75, p.oeil.y - .7), q.z + Math.sin(a) * (ray + .03), p.oeil); }
  }
  {
    const { cap, lac, passerelle: w } = ACCUEIL, en = (u, n) => { const q = enAccueil(u, n); return [q.x, q.z]; }, h0 = sol(...en(0, 0));
    for (const [nom, u, n, a, ...o] of ACCUEIL.objets) auSol(nom, ...en(u, n), cap + a, ...o);
    for (const [pays, u] of ACCUEIL.drapeaux) { const [x, z] = en(u, -2.1), o = poser(forme('drapeau', pays), x, h0 + 1.75, z, cap + Math.PI * .5 - .5); o.rotation.z = -.16; }
    {   // Therycook, son nom sur le tablier
      const w = ACCUEIL.therycook, o = auSol('therycook', ...en(w.u, w.n), cap + Math.PI / 2 + .24), c = document.createElement('canvas'), { nom, sections } = TABLIER; c.width = 512; c.height = 160;
      const g = c.getContext('2d'); g.fillStyle = '#34363b'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#f4ead2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 700 104px Fraunces, Georgia, serif'; g.fillText('Therycook', 256, 84, 490);
      const f = new PlaneGeometry(1, 1, 16, 1), q = f.attributes.position, taille = y => { const i = y < sections[1][0] ? 0 : 1, [a, b] = [sections[i], sections[i + 1]], t = (y - a[0]) / (b[0] - a[0]); return [1, 2].map(k => a[k] + (b[k] - a[k]) * t + .004); };
      for (let i = 0; i < q.count; i++) { const y = nom.bas + (q.getY(i) + .5) * (nom.haut - nom.bas), a = -q.getX(i) * 2 * nom.angle, [rx, rz] = taille(y); q.setXYZ(i, rx * Math.cos(a), y, rz * Math.sin(a)); }
      const t = new CanvasTexture(c); t.anisotropy = 8; o.add(new Mesh(f, matPlaque(t)));
      const e = document.createElement('canvas'), h = e.getContext('2d'); e.width = e.height = 128; h.fillStyle = '#26272b'; h.fillRect(0, 0, 128, 128); h.strokeStyle = h.fillStyle = '#d8453a'; h.lineWidth = 7; h.lineJoin = 'round'; h.textAlign = 'center';      // écusson Route 66
      h.beginPath(); h.moveTo(18, 12); h.quadraticCurveTo(64, 26, 110, 12); h.quadraticCurveTo(100, 40, 114, 66); h.quadraticCurveTo(112, 104, 64, 120); h.quadraticCurveTo(16, 104, 14, 66); h.quadraticCurveTo(28, 40, 18, 12); h.stroke(); h.font = '700 20px Inter, sans-serif'; h.fillText('ROUTE', 64, 44); h.font = '800 52px Inter, sans-serif'; h.fillText('66', 64, 92);
      const b = new Mesh(new PlaneGeometry(.085, .085), matPlaque(new CanvasTexture(e))); b.position.set(.134, 1.3, .095); b.rotation.y = Math.PI / 2 - .3; o.add(b);
    }
    auSol('sanitaires', ACCUEIL.sanitaires.x, ACCUEIL.sanitaires.z, ACCUEIL.sanitaires.cap); auSol('tronc', ACCUEIL.arbre.x, ACCUEIL.arbre.z, 0, .62, 9, .03, .5);
    for (const [x, z, h, g] of ACCUEIL.saules) auSol('saule', x, z, g, h, g);
    const [px, pz] = en(w.u, w.n), hp = sol(px, pz); poser(forme('passerelle', w.longueur, hp - T.lac - .42), px, hp, pz, lac);
    poser(forme('portique'), en(20.5, 15.7)[0], T.lac + .39, en(20.5, 15.7)[1], cap); poser(forme('eolienne'), en(12.7, 25)[0], T.lac + .39, en(12.7, 25)[1], 0);
    for (const [u, n, a] of [[10.3, 18.2, .06], [8.4, 18, -.08], [10.4, 23, .03]]) { const [x, z] = en(u, n); poser(forme('barque', '#2f7a6c'), x, T.lac + .02, z, lac + Math.PI + a); }
    // garde-corps en rondins au bord de la terrasse, ouvert devant la passerelle
    const m = maille(), brin = hasard(31), R = [.66, .56, .43];
    for (const [a, b] of [[-15, w.u - .75], [w.u + .75, 25]]) { const n = Math.round((b - a) / 2.3); let avant = null; for (let i = 0; i <= n; i++) { const [x, z] = en(a + (b - a) * i / n, 3.3 + brin() * .15), y = sol(x, z), pt = [x, y, z]; m.tige([x, y - .3, z], [x, y + 1.05, z], .06, .05, R, 6); if (avant) for (const e of [.5, 1]) m.tige([avant[0], avant[1] + e + (brin() - .5) * .1, avant[2]], [x, y + e + (brin() - .5) * .1, z], .045, .035, R.map(v => v * (.9 + brin() * .15)), 5); avant = pt; } }
    ajouter(m.finir(), matObjet);
  }
  {   // terre des postes et des chemins, gravier de l'accueil
    const g = masque.getContext('2d'), X = x => (x - px0) * 2, Z = z => (z - pz0) * 2; g.fillStyle = '#000'; g.fillRect(0, 0, masque.width, masque.height); g.globalCompositeOperation = 'lighter';
    const tache = (x, z, r, c, force = 1) => { const d = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * 2); d.addColorStop(0, `rgba(${c},${force})`); d.addColorStop(.6, `rgba(${c},${force * .8})`); d.addColorStop(1, `rgba(${c},0)`); g.fillStyle = d; g.fillRect(X(x - r), Z(z - r), r * 4, r * 4); };
    const trait = (pts, l, c) => { g.beginPath(); pts.forEach(([x, z]) => g.lineTo(X(x), Z(z))); g.lineWidth = l * 2; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(); };
    const R = '255,0,0', V = '0,255,0', B = '0,0,255';
    for (const p of postes) { const d = DECOR_POSTES[p.id]; if (!d) continue; if (d.zoneLibre) { const [f, c, r] = d.zoneLibre, q = local(p, f, c); tache(q.x, q.z, r * 1.35, B); tache(q.x, q.z, r * 1.15, R, .5); continue; } for (const [f, r] of [[-3, 1], [-8, 1.15], [-12.5, 1.1]]) { const q = local(p, f, 0); tache(q.x, q.z, d.large * r * 1.25, R, .62); tache(q.x, q.z, d.large * r * 1.5, B, .9); } if (d.plage) for (const c of [-7, 0, 7]) { const q = local(p, -1.5, c); tache(q.x, q.z, 6, R, .8); } }
    for (const [x, z, r] of [[-367, -50, 13], [-352, -40, 11], [-376, -54, 11], [-390, -50, 11], [-355, -56, 10], [-370, -66, 9]]) tache(x, z, r * 1.3, B);
    trait(ACCUEIL.chemin, 2.9, 'rgb(0,235,0)'); const boite = (u0, n0, u1, n1) => { g.beginPath(); for (const [u, n] of [[u0, n0], [u1, n0], [u1, n1], [u0, n1]]) { const q = enAccueil(u, n); g.lineTo(X(q.x), Z(q.z)); } g.closePath(); g.fillStyle = `rgb(${V})`; g.fill(); }; boite(-6, -2.1, 13.5, 3.2); boite(5.6, -3.4, 14, -2);
    for (const [x, z, r] of [[-374, -60, 6], [-384, -46, 7], [-357, -46, 7]]) tache(x, z, r, R, .5);
    // la cale : la clairière
    tache(-410, -99, 11, R, .8); tache(-411, -103, 13, B);
    // parking et rampe en gravier, chemins de terre à deux ornières avec leur bande d'herbe, et un accès à chaque poste
    g.beginPath(); ENTREE.parking.forEach(([x, z]) => g.lineTo(X(x), Z(z))); g.closePath(); g.fillStyle = `rgb(${V})`; g.fill();
    const ornieres = (c, l, terre, herbe) => { trait(c.pts, l, `rgb(0,0,${herbe})`); for (const d of [-.85, .85]) trait(c.decale(d), .95, terre); };
    ornieres(tour, 6, 'rgb(210,0,0)', 170); ornieres(versPostes, 5, 'rgb(190,0,0)', 150); ornieres(acces, 4.5, 'rgb(90,190,0)', 150); trait(rampe.pts, 4.2, 'rgb(60,200,120)');
    for (const p of postes) { const q = local(p, -7, 0), [x, z] = pistes.reduce((a, b) => Math.hypot(b[0] - q.x, b[1] - q.z) < Math.hypot(a[0] - q.x, a[1] - q.z) ? b : a); if (p.id !== 8) { trait([[q.x, q.z], [x, z]], 3.4, 'rgb(0,0,120)'); trait([[q.x, q.z], [x, z]], 1.8, 'rgb(130,0,0)'); } }
    texMasque.needsUpdate = true;
  }
  for (const [nom, x, z, cap, ...o] of ENTREE.objets) auSol(nom, x, z, cap, ...o);
  {   // vu du ciel, les chemins se devinent sous les arbres : un trait clair les souligne et s'efface quand on s'approche
    const p = [], ix = []; for (const c of chemins) { const a = c.decale(-1.9), b = c.decale(1.9); a.forEach(([x, z], i) => { const k = p.length / 3, y = sol(...c.pts[i]) + .6; p.push(x, y, z, b[i][0], y, b[i][1]); if (i < a.length - 1) ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix);
    ajouter(g, mat({ transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `${GLSL} varying vec3 vP; void main(){ float a=.8*smoothstep(130.,330.,distance(vP,cameraPosition))*smoothstep(25.,80.,cameraPosition.y-uLac); if(uMiroir>.5||a<.01) discard; gl_FragColor=vec4(.96,.87,.66,a); }` }), 6);
  }

  // Herbe et joncs au bord de l'eau, devant chaque poste
  {
    const l = [];
    for (const p of postes) for (let i = 0; i < (tactile ? 700 : 1700); i++) {
      const a = al() * 6.28, r = 2 + al() * 24, x = p.oeil.x + Math.cos(a) * r, z = p.oeil.z + Math.sin(a) * r, y = sol(x, z), eau = y - T.lac;
      const face = (x - p.oeil.x) * p.dx + (z - p.oeil.z) * p.dz, cote = Math.abs(-(x - p.oeil.x) * p.dz + (z - p.oeil.z) * p.dx); if (eau < -.25 || (r > 6 && auChemin(x, z) < 1.5) || (cote < 3.2 && face > -3) || (p.id === 7 && r < 7)) continue;
      const jonc = eau < .7 && al() < .75; l.push([x, y - .03, z, al() * 6.28, jonc ? .8 + al() * .7 : .16 + al() * .26, jonc ? 1 : al() * .6]);
    }
    for (const p of postes) for (const t of (DECOR_POSTES[p.id] || {}).joncs || []) for (let i = 0; i < 46; i++) { const a = al() * 6.28, d = Math.sqrt(al()) * 1.3, q = local(p, t[0] + Math.cos(a) * d * .7, t[1] + Math.sin(a) * d), y = sol(q.x, q.z); if (y > T.lac - .5) l.push([q.x, y - .03, q.z, al() * 6.28, .8 + al() * .6, 1]); }      // iris et joncs vus sur les photos
    const g = instancier(touffe(), l.length, [['iPos', 4], ['iDim', 2]]); l.forEach((t, i) => { g.attributes.iPos.array.set(t.slice(0, 4), i * 4); g.attributes.iDim.array.set(t.slice(4), i * 2); }); g.instanceCount = l.length;
    ajouter(g, mat({
      vertexShader: `uniform float uT; attribute vec2 aUv,iDim; attribute vec4 iPos; varying vec3 vP; varying float vY,vJ; void main(){ float s=sin(iPos.w),c=cos(iPos.w); vec3 p=position; p.xz=mat2(c,-s,s,c)*p.xz; float loin=distance(iPos.xyz,cameraPosition);
        p*=vec3(mix(1.,.6,iDim.y),1.,mix(1.,.6,iDim.y))*iDim.x*step(loin,140.); p.x+=sin(uT*1.4+iPos.x)*.05*aUv.y*iDim.x; vP=iPos.xyz+p; vY=aUv.y; vJ=iDim.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `${GLSL} varying vec3 vP; varying float vY,vJ; void main(){ if(uMiroir>.5&&vP.y<uLac) discard; vec3 c=mix(vec3(.36,.43,.17),vec3(.33,.47,.20),vJ)*(.5+.75*vY)*(.85+.3*bruit(vP.xz*.7)); gl_FragColor=vec4(voile(c,vP),1.); }`,
    }));
  }

  // ── Emplacements, accueil, décor de l'admin ──────────────────
  const reperes = [], versLac = (x, z) => Math.atan2(z * .15 - z, x * .6 + 40 - x);
  const camping = [];
  for (const [type, lettre, f] of [['campingcar', 'C', 'campingcar'], ['tente', 'T', 'tente']]) for (const [n, q] of Object.entries(EMPLACEMENTS[type])) {
    const c = gps(...q); camping.push(poser(forme(f), c.x, sol(c.x, c.z), c.z, versLac(c.x, c.z) + (f === 'tente' ? 0 : 1.35)));
    reperes.push({ texte: lettre + n, x: c.x, y: sol(c.x, c.z) + 4, z: c.z, camping: true });
  }
  for (const a of AMENITIES) {
    const c = gps(a.lat, a.lng), y = sol(c.x, c.z);
    if (a.id === 'picnic2') poser(forme('table'), c.x, y, c.z, .5); if (a.id === 'wc') { c.x = ACCUEIL.sanitaires.x; c.z = ACCUEIL.sanitaires.z; }
    reperes.push({ texte: { parking: 'P', wc: 'WC', barques: 'Barques', rampe: 'Mise à l\'eau' }[a.id] || 'Pique-nique', x: c.x, y: Math.max(y, T.lac) + 4, z: c.z, camping: true });
  }
  camping.forEach(o => { o.visible = false; });
  // Ce que Geoffrey a placé lui-même dans l'admin (« 🌿 Décor ») et qui se voit hors de l'eau
  (async () => {
    const [{ lireDecor }, { lirePublic }] = await Promise.all([import('../carte-3d/decor.js?v=20261225m'), import('../carte-3d/clients.js?v=20261226s')]);
    for (const e of lireDecor((await lirePublic('decor')).liste)) {
      const c = gps(e.a, e.o), cap = e.r * Math.PI / 180;
      if (e.t === 'ponton') poser(forme('pontonFlottant', e.k), c.x, T.lac, c.z, cap).userData.ponton = { L: e.k, cap };
      if (e.t === 'potamot') poser(forme('potamot'), c.x, T.lac + .025, c.z, cap);
      if (e.t === 'emerge') poser(forme('arbreMort'), c.x, sol(c.x, c.z), c.z, cap, e.k);
    }
    // la petite passerelle de bois qui mène au ponton du poste 10
    const p10 = parId.get(10), pont = scene.children.find(o => o.userData.ponton && Math.hypot(o.position.x - p10.bord.x, o.position.z - p10.bord.z) < 22);
    if (pont) { const { L, cap } = pont.userData.ponton, s = [1, -1].sort((a, b) => sol(pont.position.x + Math.cos(cap) * a * L * .7, pont.position.z + Math.sin(cap) * a * L * .7) < sol(pont.position.x + Math.cos(cap) * b * L * .7, pont.position.z + Math.sin(cap) * b * L * .7) ? 1 : -1)[0], d = s * (L / 2 + 1.3); poser(forme('planche', 3.4), pont.position.x + Math.cos(cap) * d, T.lac + .42, pont.position.z + Math.sin(cap) * d, cap + (s > 0 ? Math.PI : 0)).rotation.z = -.1; }
    miroirPerime = true;
  })().catch(e => console.warn('Décor du lac indisponible', e));

  // ── Zones de pêche sur l'eau ─────────────────────────────────
  function dessinerZones(choisi) {
    const g = calqueZones.getContext('2d'); g.clearRect(0, 0, calqueZones.width, calqueZones.height);
    const chemin = z => { g.beginPath(); z.forEach(q => g.lineTo((q.x - px0) * 2, (q.z - pz0) * 2)); g.closePath(); };
    g.lineJoin = 'round';
    for (const p of postes) if (p.zone && p !== choisi && !(choisi && berge)) { chemin(p.zone); g.strokeStyle = 'rgba(246,240,228,.38)'; g.lineWidth = 2; g.stroke(); }
    if (choisi && choisi.zone && !berge) { chemin(choisi.zone); g.fillStyle = 'rgba(242,165,65,.20)'; g.fill(); g.strokeStyle = 'rgba(255,190,96,.95)'; g.lineWidth = 3; g.stroke(); }
    texZones.needsUpdate = true;
  }

  // ── Profondeurs (chargées au premier besoin) ─────────────────
  let relief = null;
  const chargerProfondeurs = () => (relief ||= import('../carte-3d/relief.js?v=20261224f').then(async m => {
    const r = await m.chargerRelief(), P = .75, c = document.createElement('canvas'); c.width = Math.round(r.LX / P); c.height = Math.round(r.LZ / P);
    const g = c.getContext('2d'), im = g.createImageData(c.width, c.height), pr = new Float32Array(c.width * c.height);
    for (let j = 0, k = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, k++) pr[k] = -r.sol(i * P - r.LX / 2, j * P - r.LZ / 2);
    for (let j = 0, k = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, k++) {
      const d = Math.max(0, pr[k]), n = Math.floor(d), ligne = n > 0 && ((i && Math.floor(pr[k - 1]) !== n) || (j && Math.floor(pr[k - c.width]) !== n)), t = m.couleurProf(d), a = ligne ? .55 : 1;
      im.data.set([t[0] * 255 * a, t[1] * 255 * a, t[2] * 255 * a, 255], k * 4);
    }
    g.putImageData(im, 0, 0); const t = new CanvasTexture(c); t.flipY = false; t.anisotropy = 8;
    uEau.uProfs.value = t; uEau.uCadre.value = [r.meta.u0, r.meta.v0, r.LX, r.LZ];
    return { a: (x, z) => -r.sol(x * AXE[0] + z * AXE[1] - r.meta.u0 - r.LX / 2, -x * AXE[1] + z * AXE[0] - r.meta.v0 - r.LZ / 2) };
  }).catch(e => { relief = null; throw e; }));

  // ── Caméra ───────────────────────────────────────────────────
  const orbite = new OrbitControls(cam, toile);
  Object.assign(orbite, { enableDamping: true, dampingFactor: .08, minDistance: 40, maxDistance: 1150, maxPolarAngle: 1.45, minPolarAngle: .1, rotateSpeed: .55, zoomSpeed: .9, screenSpacePanning: false });
  let berge = false, choisi = null, jeu = null, enJeu = false, vol = null, miroirPerime = true, sonde = null, lacet = 0, tangage = 0, zoom = 1;
  const regard = new Vector3();
  const ouverture = () => (enJeu ? (cam.aspect < .8 ? 54 : 48) / zoom : berge ? 58 / zoom : cam.aspect < .8 ? 52 : 42);
  const ensemble = () => (cam.aspect < .8 ? { de: new Vector3(-830, 680, -315), vers: new Vector3(-85, 0, -25) } : { de: new Vector3(-262, 335, 640), vers: new Vector3(-12, 0, 40) });
  const duCiel = p => { if (p.accueil) { const { x, z } = ACCUEIL.centre, k = cam.aspect < .8 ? 1.4 : 1; return { de: new Vector3(x - 24 * k, 58 * k, z + 44 * k), vers: new Vector3(x, 3, z) }; } const r = cam.aspect < .8 ? 1.35 : 1, e = p.zone ? 48 : 40; return { de: new Vector3(p.bord.x - p.dx * 78 * r, 118 * r, p.bord.z - p.dz * 78 * r), vers: new Vector3(p.bord.x + p.dx * e, 0, p.bord.z + p.dz * e) }; };
  const viserDepuis = p => { lacet = p.cap; tangage = p.accueil ? -.03 : -.15; zoom = 1; };
  const direction = () => new Vector3(Math.cos(lacet) * Math.cos(tangage), Math.sin(tangage), Math.sin(lacet) * Math.cos(tangage));

  function voler(de, vers, fin) {
    const d0 = cam.position.clone(), r0 = regard.clone(), D = d0.distanceTo(de), duree = calme ? 0 : borne(.7 + D / 420, .9, 2.4), f0 = cam.fov;
    vol = { t: 0, duree, pas(k) { cam.position.lerpVectors(d0, de, k); cam.position.y += Math.sin(k * Math.PI) * Math.min(60, D * .06); regard.lerpVectors(r0, vers, k); cam.fov = f0 + (ouverture() - f0) * k; cam.updateProjectionMatrix(); }, fin };
    orbite.enabled = false;
  }
  const poserOrbite = () => { orbite.target.copy(regard); orbite.enabled = true; orbite.update(); };

  // ── Interface ────────────────────────────────────────────────
  const dire = (t, duree = 7000) => { const a = $('astuce'); a.textContent = t; a.classList.remove('fini'); clearTimeout(dire.m); dire.m = setTimeout(() => a.classList.add('fini'), duree); };
  const boutons = new Map(), etiquettes = [];
  const etiquette = (r, classe) => { const e = document.createElement(r.clic ? 'button' : 'span'); if (r.clic) { e.type = 'button'; e.onclick = r.clic; } e.className = classe; e.textContent = r.texte; if (r.nom) e.setAttribute('aria-label', r.nom); $('etiquettes').append(e); etiquettes.push({ ...r, e }); return e; };
  for (const p of postes) {
    const b = document.createElement('button'), s = document.createElement('span'), n = document.createElement('i'); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', p.nom); s.textContent = `Poste ${p.id}`; n.textContent = String(p.id); b.append(s, n); b.onclick = () => choisir(p.id, berge); $('postes').append(b);
    boutons.set(p.id, [b, etiquette({ texte: String(p.id), nom: p.nom, x: p.bord.x - p.dx * 4, y: sol(p.bord.x, p.bord.z) + 9, z: p.bord.z - p.dz * 4, clic: () => choisir(p.id, false), poste: p }, 'rep')]);
  }
  { const p = parId.get('accueil'), b = document.createElement('button'), c = enAccueil(7, -13); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.className = 'nom'; b.textContent = p.nom; b.onclick = () => choisir('accueil', berge); $('postes').prepend(b); boutons.set('accueil', [b, etiquette({ texte: p.nom, x: c.x, y: sol(c.x, c.z) + 9, z: c.z, clic: () => choisir('accueil', false), poste: p }, 'rep rep--nom')]); }
  reperes.forEach(r => etiquette(r, 'rep rep--petit'));
  const bulle = etiquette({ texte: '', sonde: true, x: 0, y: 0, z: 0 }, 'rep rep--sonde'), repSonde = etiquettes.at(-1); bulle.hidden = true;

  function noterAdresse() { history.replaceState(null, '', location.pathname + location.search + (choisi ? `#${choisi.accueil ? '' : 'poste-'}${choisi.id}${enJeu ? '-peche' : berge ? '-berge' : ''}` : '')); }
  function choisir(id, surBerge) {
    if (enJeu) { enJeu = false; jeu.arreter(); miroirPerime = true; }
    const p = parId.get(id) || null; choisi = p; berge = !!(p && surBerge); sonde = null; bulle.hidden = true; $('astuce').classList.add('fini');
    document.body.dataset.vue = berge ? 'berge' : 'ciel';
    const cle = p && p.accueil ? 'accueil' : id; boutons.forEach(([b, r], k) => { b.setAttribute('aria-pressed', String(k === cle)); r.setAttribute('aria-current', String(k === cle)); });
    if (p) boutons.get(cle)[0].scrollIntoView({ block: 'nearest', inline: 'center', behavior: calme ? 'auto' : 'smooth' });
    $('fiche').hidden = !p; dessinerZones(p);
    if (p) {
      $('fiche-nom').textContent = p.nom; const faits = $('fiche-faits'); faits.replaceChildren();
      (p.id === 'therycook' ? ['Au brasero de l\'accueil'] : p.accueil ? ['Chalet, grand abri, toilettes et douche, ponton des barques'] : [`Profondeur ${p.profondeur}`, `${p.capacite} pêcheurs maximum`]).forEach((t, i) => { const s = document.createElement('span'); s.textContent = t; if (i) faits.append(' · '); faits.append(s); });
      const im = $('fiche-photo'), vue = (p.images || [])[PHOTO_DU_LIEU[p.id] ?? 0]; im.hidden = berge || !vue; if (vue) { im.src = vue; im.alt = p.nom; }
      $('b-berge').textContent = berge ? 'Voir du ciel' : p.accueil ? 'Voir de près' : 'Voir depuis la berge';
      $('b-pecher').hidden = !!p.accueil;
      const r = $('b-reserver'); r.hidden = !!p.accueil; r.textContent = p.id <= 6 ? 'Réserver ce poste' : `Réserver au ${TELEPHONE}`; r.href = p.id <= 6 ? `peche.html?activite=carpe-batterie&poste=${p.id}#reservation` : 'tel:+33' + TELEPHONE.replace(/\D/g, '').slice(1);
      if (berge) { viserDepuis(p); const d = direction(); voler(p.oeil.clone(), p.oeil.clone().addScaledVector(d, 60), () => dire(tactile ? 'Glissez pour regarder autour de vous. Touchez l\'eau pour connaître la distance et la profondeur.' : 'Glissez pour regarder autour de vous. Cliquez sur l\'eau pour connaître la distance et la profondeur.')); chargerProfondeurs().catch(() => {}); } else { const c = duCiel(p); voler(c.de, c.vers, poserOrbite); }
    } else { const c = ensemble(); voler(c.de, c.vers, poserOrbite); }
    noterAdresse();
  }
  // ── Jeu de pêche au bouchon (peche.js, chargé au premier essai) ──
  let chargeJeu = null;
  async function pecher(id) {
    if (!choisi || choisi.id !== id || !berge) choisir(id, true); const p = choisi; dire('Préparation du matériel…', 20000);
    try {
      jeu = await (chargeJeu ||= import('./peche.js?v=20261226s').then(m => m.creerJeu({ scene, mat, GLSL, T, sol, postes, calme, zoneCarnassier: ZONE_TOUTES_PECHES.map(q => gps(...q)), versMaquette: (x, z) => ({ x: x * AXE[0] - z * AXE[1], z: x * AXE[1] + z * AXE[0] }), quitter: () => choisir(choisi.id, true) })));
    } catch (e) { chargeJeu = null; console.error(e); return dire('La simulation ne se charge pas pour le moment.'); }
    if (choisi !== p || !berge) return;
    enJeu = true; zoom = 1; sonde = null; bulle.hidden = true; $('astuce').classList.add('fini'); $('fiche').hidden = true; document.body.dataset.vue = 'peche'; jeu.demarrer(p);
    const { oeil, lacet: l, tangage: t } = jeu.vue; voler(oeil.clone(), oeil.clone().add(new Vector3(Math.cos(l) * Math.cos(t), Math.sin(t), Math.sin(l) * Math.cos(t)).multiplyScalar(60))); miroirPerime = true; noterAdresse();
  }
  $('b-pecher').onclick = () => choisi && pecher(choisi.id);
  $('fiche-fermer').onclick = () => choisir(null);
  $('b-berge').onclick = () => choisi && choisir(berge && choisi.accueil ? 'accueil' : choisi.id, !berge);
  const basculer = (b, etat) => { b.setAttribute('aria-pressed', String(etat)); return etat; }, actif = b => b.getAttribute('aria-pressed') === 'true';
  $('b-prof').onclick = async e => {
    const b = e.currentTarget, etat = basculer(b, !actif(b)); if (etat) { try { await chargerProfondeurs(); } catch { basculer(b, false); return dire('Les profondeurs ne se chargent pas pour le moment.'); } }
    const oui = actif(b); uEau.uProf.value = oui ? 1 : 0; $('echelle').hidden = !oui; if (oui) dire(tactile ? 'Touchez l\'eau pour connaître la profondeur.' : 'Cliquez sur l\'eau pour connaître la profondeur.', 4000);
    $('astuce').style.marginTop = oui && innerWidth < 640 ? '44px' : '';
  };
  $('b-camping').onclick = e => {
    const etat = basculer(e.currentTarget, !actif(e.currentTarget)); camping.forEach(o => { o.visible = etat; }); miroirPerime = true;
    if (etat && !choisi) { const m = cam.aspect < .8; voler(new Vector3(m ? -560 : -470, m ? 230 : 190, m ? 90 : 150), new Vector3(-310, 0, m ? -75 : -40), poserOrbite); dire('C : camping-car. T : tente.', 5000); }
  };

  // Sonder l'eau : distance depuis le bord du poste et profondeur
  async function sonder(ex, ey) {
    const r = toile.getBoundingClientRect(), d = new Vector3((ex - r.left) / r.width * 2 - 1, 1 - (ey - r.top) / r.height * 2, .5).unproject(cam).sub(cam.position).normalize();
    if (choisi && choisi.id === 'accueil') { const w = enAccueil(ACCUEIL.therycook.u, ACCUEIL.therycook.n), v = new Vector3(w.x, sol(w.x, w.z) + 1, w.z).sub(cam.position), l = v.length(); if (v.normalize().angleTo(d) < 1.1 / l) return choisir('therycook', true); }      // toucher Therycook : on s'approche
    if (d.y > -.002) return; const k = (T.lac - cam.position.y) / d.y, x = cam.position.x + d.x * k, z = cam.position.z + d.z * k; if (!surLac(x, z)) return;
    let prof; try { prof = (await chargerProfondeurs()).a(x, z); } catch { return dire('Les profondeurs ne se chargent pas pour le moment.'); }
    if (prof < .1) prof = T.lac - sol(x, z);
    const m = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), dist = choisi && !choisi.accueil && Math.round(Math.hypot(x - choisi.bord.x, z - choisi.bord.z));
    Object.assign(repSonde, { x, y: T.lac + .1, z }); bulle.textContent = choisi && !choisi.accueil ? `À ${dist} m du bord : ${m(prof)} m de fond` : `${m(prof)} m de fond`; bulle.hidden = false; sonde = true;
  }

  // Regarder autour de soi depuis la berge ; un geste court sonde l'eau
  const doigts = new Map(); let depart = null, ecartPince = 0;
  toile.addEventListener('pointerdown', e => { doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); depart = doigts.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; if (berge) toile.setPointerCapture(e.pointerId); $('astuce').classList.add('fini'); });
  toile.addEventListener('pointermove', e => {
    const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; if (!berge || vol) return;
    if (doigts.size === 2) { const [a, b] = [...doigts.values()], l = Math.hypot(a.x - b.x, a.y - b.y); if (ecartPince) zoomer(l / ecartPince); ecartPince = l; return; }
    const k = cam.fov * Math.PI / 180 / innerHeight; if (enJeu) return jeu.regarder(-dx * k, dy * k); lacet -= dx * k; tangage = borne(tangage + dy * k, -.9, .7);
  });
  for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, e => {
    doigts.delete(e.pointerId); ecartPince = 0;
    if (t === 'pointerup' && depart && !vol && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) < 7 && performance.now() - depart.t < 500) enJeu ? jeu.ferrer() : sonder(e.clientX, e.clientY); depart = null;
  });
  const zoomer = k => { zoom = borne(zoom * k, 1, 4); cam.fov = ouverture(); cam.updateProjectionMatrix(); };
  toile.addEventListener('wheel', e => { if (berge && !vol) { e.preventDefault(); zoomer(Math.exp(-e.deltaY * .0012)); } }, { passive: false });
  addEventListener('keydown', e => {
    if (enJeu && !vol && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('button,a')) { e.preventDefault(); return jeu.ferrer(); }
    if (e.key === 'Escape' && enJeu) return choisir(choisi.id, true);
    if (e.key === 'Escape' && choisi) return choisir(berge ? choisi.id : null, false);
    if (!berge || vol || e.target.closest('button,a')) return; const k = { ArrowLeft: [-.07, 0], ArrowRight: [.07, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key]; if (k && enJeu) { jeu.regarder(...k); e.preventDefault(); } else if (k) { lacet += k[0]; tangage = borne(tangage + k[1], -.9, .7); e.preventDefault(); }
  });

  // ── Rendu ────────────────────────────────────────────────────
  function dimensionner() {
    const l = innerWidth, h = innerHeight; rendu.setSize(l, h, false); cam.aspect = l / h; cam.fov = ouverture(); cam.updateProjectionMatrix();
    const t = rendu.getDrawingBufferSize(uEau.uEcran.value), k = Math.min(.5, 900 / t.x); cible.setSize(Math.round(t.x * k), Math.round(t.y * k)); miroirPerime = true;
  }
  const S = new Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * T.lac, 0, 0, 1, 0, 0, 0, 0, 1); miroir.matrixAutoUpdate = miroir.matrixWorldAutoUpdate = false;
  const camAvant = new Matrix4(), projAvant = new Matrix4();
  function reflet() {
    cam.updateMatrixWorld(); if (!miroirPerime && camAvant.equals(cam.matrixWorld) && projAvant.equals(cam.projectionMatrix)) return;
    camAvant.copy(cam.matrixWorld); projAvant.copy(cam.projectionMatrix); miroirPerime = false;
    miroir.matrixWorld.multiplyMatrices(S, cam.matrixWorld); miroir.matrixWorldInverse.copy(miroir.matrixWorld).invert(); miroir.projectionMatrix.copy(cam.projectionMatrix); miroir.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    U.uMiroir.value = 1; maillageLac.visible = false; if (enJeu) jeu.plateau.visible = false; rendu.setRenderTarget(cible); rendu.render(scene, miroir); rendu.setRenderTarget(null); maillageLac.visible = true; if (enJeu) jeu.plateau.visible = true; U.uMiroir.value = 0;
  }
  const pt = new Vector3();
  function placerEtiquettes() {
    const l = innerWidth, h = innerHeight, montrerCamping = actif($('b-camping'));
    for (const r of etiquettes) {
      if (r.sonde && !sonde) continue; const cachee = (r.poste && berge) || (r.camping && !montrerCamping); if (!r.sonde) r.e.hidden = cachee; if (cachee) continue;
      pt.set(r.x, r.y, r.z); const d = pt.distanceTo(cam.position); pt.project(cam); const vu = pt.z < 1 && Math.abs(pt.x) < 1.1 && Math.abs(pt.y) < 1.1 && !((r.camping || r.e.classList.contains('rep--nom')) && d > 520);
      r.e.style.visibility = vu ? '' : 'hidden'; if (vu) { r.e.style.transform = `translate(${((pt.x + 1) / 2 * l).toFixed(1)}px,${((1 - pt.y) / 2 * h).toFixed(1)}px) translate(-50%,calc(-100% - ${r.camping ? 10 : 16}px))`; r.e.style.zIndex = String(r.e.classList.contains('rep--nom') ? 1 : 10000 - Math.round(d)); }
    }
  }
  function image3d(dt) {
    if (!calme) U.uT.value += dt; if (enJeu) jeu.pas(vol ? 0 : dt);
    if (vol) { vol.t += dt; const k = vol.duree ? Math.min(1, vol.t / vol.duree) : 1; vol.pas(doux(k)); cam.lookAt(regard); if (k === 1) { const f = vol.fin; vol = null; if (f) f(); } }
    else if (berge) { if (enJeu) { cam.position.copy(jeu.vue.oeil); lacet = jeu.vue.lacet; tangage = jeu.vue.tangage; } else cam.position.copy(choisi.oeil); regard.copy(cam.position).addScaledVector(direction(), 60); cam.lookAt(regard); }
    else {
      const c = orbite.target, avant = c.clone(); c.x = borne(c.x, -520, 520); c.z = borne(c.z, -280, 320); c.y = 0; cam.position.add(c.clone().sub(avant)); orbite.update();
      cam.position.y = Math.max(cam.position.y, sol(cam.position.x, cam.position.z) + 26); cam.lookAt(c); regard.copy(c);
    }
    uGene.value = enJeu ? 5.5 : berge && !vol ? 4.6 : 0; cam.near = berge ? .25 : 2; cam.updateProjectionMatrix();
    trierArbres(); reflet(); rendu.render(scene, cam); placerEtiquettes();
  }
  addEventListener('resize', dimensionner); dimensionner();
  { const c = ensemble(); cam.position.copy(c.de).multiplyScalar(calme ? 1 : 1.25); regard.copy(c.vers); cam.lookAt(regard); }
  const suivre = () => { const m = /^#(?:poste-(\d+)|accueil|therycook)(-berge|-peche)?$/.exec(location.hash), n = m && (m[1] ? +m[1] : /^#accueil/.test(location.hash) ? 'accueil' : 'therycook'), id = parId.has(n) ? n : null, pres = !!(m && m[2]) || n === 'therycook'; if (m && m[2] === '-peche' && id && m[1]) { if (!enJeu || id !== choisi.id) pecher(id); return; } if (enJeu || id !== (choisi && choisi.id) || pres !== berge || !choisi) choisir(id, pres); };
  suivre(); addEventListener('hashchange', suivre);
  if (!choisi) dire(tactile ? 'Touchez un numéro pour voir le poste. Glissez pour tourner autour du lac.' : 'Cliquez sur un numéro pour voir le poste. Glissez pour tourner, molette pour zoomer.', 9000);
  if (new URLSearchParams(location.search).has('test')) window.maquette = { depuis(x, z, l, t = -.1) { choisir("accueil", true); vol = null; choisi = { ...choisi, oeil: new Vector3(x, sol(x, z) + OEIL, z) }; lacet = l; tangage = t; image3d(0); }, rendu, scene, cam, image: image3d, choisir, sonder, pecher, get jeu() { return jeu; }, postes, sol, T, tourner(l, t = tangage, z = 1) { lacet = l; tangage = t; zoomer(z); }, fin() { while (vol) image3d(.2); image3d(0); } };
  else {
    let avant = 0, dernier = 0, bougeait = new Matrix4(), lent = 0, suivies = 0, allege = 0;
    // Appareil qui peine : image un peu moins fine et arbres détaillés moins loin, deux fois au plus
    const surveiller = ms => {
      if (allege > 1 || ms > 1500) return; suivies++; lent += ms; if (suivies < 25) return;
      if (lent / suivies > 38) { allege++; pixels *= .72; rendu.setPixelRatio(pixels); PORTEE[0] *= .6; PORTEE[1] *= .55; dimensionner(); trierArbres(true); }
      suivies = lent = 0;
    };
    const boucle = t => {
      requestAnimationFrame(boucle); if (document.hidden) return;
      const immobile = !vol && !enJeu && !doigts.size && bougeait.equals(cam.matrixWorld); if (immobile && t - dernier < 45) return;      // au repos, une vingtaine d'images par seconde suffit à l'eau
      if (immobile) suivies = lent = 0; else if (avant) surveiller(t - avant);
      const dt = Math.min(.05, (t - avant) / 1000); avant = dernier = t; bougeait.copy(cam.matrixWorld); image3d(dt);
    };
    requestAnimationFrame(boucle);
  }
  $('attente').classList.add('fini'); setTimeout(() => $('attente').remove(), 900);
}
