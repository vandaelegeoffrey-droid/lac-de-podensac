// ================================================================
// Carte 3D des fonds du lac (carte-3d.html)
//  - « Carte 3D » : maquette du relief vue d'en haut
//  - « Sous l'eau » : visite dans la peau d'une carpe
// Relief : fonds.bin, fabriqué par outils/bathymetrie.py à partir du
// relevé bathymétrique. Repère : x = axe du lac (≈ est), z ≈ sud, y = haut.
// ================================================================
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, PlaneGeometry, ShaderMaterial,
  Vector2, Mesh, InstancedMesh, InstancedBufferAttribute, Points, Vector3, Matrix4, Quaternion, Euler,
  CatmullRomCurve3, DoubleSide, BackSide, SphereGeometry, OrbitControls, TextureLoader,
} from './three-r188.min.js?v=20261224e';
import { ESPECES, PEUPLEMENT, NOMS_LIEUX, MODELES, reglages, GLSL_BRUIT, trouverLieux, fabriquerPoisson, SOMMET_POISSON, couleurPoisson, fabriquerPrise, SOMMET_PRISE, couleurPrise } from './poissons.js?v=20261224n';
import { chargerRelief, couleurProf } from './relief.js?v=20261224f';
import { NOMS, presDe, mesPrises, lireLac, lireImage, lirePublic } from './clients.js?v=20261225d';
import { lireDecor, CASE_ESSAI } from './decor.js?v=20261225m';
import { creerDecor } from './decor-3d.js?v=20261225m';
import { creerFaune, FAUNE } from './faune.js?v=20261225x';
import { creerBancs, BANCS } from './bancs.js?v=20261225x';
import { creerTapis } from './tapis.js?v=20261225t';
import { creerPeche, PECHE } from './peche.js?v=20261225x';
import { creerSurface, SURFACE } from './surface.js?v=20261225x';
import { creerRepas, CARNASSIERS } from './repas.js?v=20261225x';
import { creerLimites } from './limites.js?v=20261225n';
import { silhouette, gabarit, remodeler } from './clone.js?v=20261225d';
import { PRISES, GROSSIR, faits } from './prises.js?v=20261224n';

const $ = id => document.getElementById(id);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const melange = (a, b, t) => a + (b - a) * t;
const metres = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m';
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tactile = matchMedia('(pointer: coarse)').matches;

const EXAG_POISSON = 2;     // sous l'eau, relief doublé pour que les cassures se voient
const VISI = 46;            // distance (m) où l'eau devient opaque
const LIMITE = 1.1;         // profondeur minimale où le poisson peut aller

const GLSL_EAU = `
  vec3 teinteEau(float dy, float camProf){
    vec3 mid = mix(vec3(.16,.42,.38), vec3(.07,.25,.26), clamp(camProf/8.,0.,1.));
    vec3 haut = mix(vec3(.56,.80,.68), vec3(.24,.52,.48), clamp(camProf/8.,0.,1.));
    vec3 basC = vec3(.03,.13,.14);
    return dy>0. ? mix(mid,haut,smoothstep(0.,.9,dy)) : mix(mid,basC,smoothstep(0.,.8,-dy)); }
  float brume(float d){ return 1.-exp(-pow(d/${(VISI * 0.55).toFixed(1)},1.6)); }`;

demarrer().catch(err => {
  console.error(err);
  const p = $('attente').firstElementChild;
  p.textContent = 'La carte 3D ne peut pas s\'afficher sur cet appareil. ';
  const a = document.createElement('a');
  a.href = '/images/bathymetrie-lac.jpg';
  a.textContent = 'Voir le relevé en image';
  p.append(a);
});

async function demarrer() {
  const { meta, nu, nv, pas, H, LX, LZ, sol, depuisGPS, axeMilieu, versLeLarge, plan } = await chargerRelief();

  // ── Scène ────────────────────────────────────────────────────
  const toile = $('scene');
  const rendu = new WebGLRenderer({ canvas: toile, antialias: true, alpha: true, powerPreference: 'high-performance' });
  rendu.setPixelRatio(Math.min(devicePixelRatio, tactile ? 1.6 : 2));
  rendu.setClearColor(0, 0);
  const scene = new Scene();
  const cam = new PerspectiveCamera(45, 1, 0.1, 4000);

  const U = {   // variables communes à tous les shaders
    uT: { value: 0 }, uExag: { value: 5 }, uSous: { value: 0 }, uLignes: { value: 1 }, uCamProf: { value: 0 },
  };
  const mat = (o) => new ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) } });

  // ── Fond du lac ──────────────────────────────────────────────
  const geo = new BufferGeometry();
  {
    const pos = new Float32Array(nu * nv * 3), pente = new Float32Array(nu * nv * 2), coul = new Float32Array(nu * nv * 3);
    for (let j = 0, k = 0; j < nv; j++) for (let i = 0; i < nu; i++, k++) {
      pos.set([i * pas - LX / 2, H[k], j * pas - LZ / 2], k * 3);
      pente[k * 2] = (H[j * nu + Math.min(i + 1, nu - 1)] - H[j * nu + Math.max(i - 1, 0)]) / (2 * pas);
      pente[k * 2 + 1] = (H[Math.min(j + 1, nv - 1) * nu + i] - H[Math.max(j - 1, 0) * nu + i]) / (2 * pas);
      coul.set(couleurProf(Math.max(0, -H[k])), k * 3);
    }
    const idx = new Uint32Array((nu - 1) * (nv - 1) * 6);
    for (let j = 0, q = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = j * nu + i;
      idx[q++] = a; idx[q++] = a + nu; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = a + nu; idx[q++] = a + nu + 1;
    }
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('pente', new BufferAttribute(pente, 2));
    geo.setAttribute('coul', new BufferAttribute(coul, 3));
    geo.setIndex(new BufferAttribute(idx, 1));
  }
  const fond = new Mesh(geo, mat({
    vertexShader: `
      attribute vec2 pente; attribute vec3 coul; uniform float uExag;
      varying float vH; varying vec3 vC, vN, vP;
      void main(){ vH=position.y; vC=coul; vN=normalize(vec3(-pente.x*uExag,1.,-pente.y*uExag));
        vP=vec3(position.x,position.y*uExag,position.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `
      uniform float uT,uSous,uLignes,uExag,uCamProf; varying float vH; varying vec3 vC,vN,vP;
      ${GLSL_BRUIT}${GLSL_EAU}
      float ligne(float p, float ep){ float w=fwidth(p); return 1.-smoothstep(ep*w*.5,(ep+1.2)*w*.5,abs(fract(p-.5)-.5)); }
      float caust(vec2 p){ vec2 q=p+vec2(bruit(p*.7+uT*.35),bruit(p*.7-uT*.3))*1.5;
        float a=abs(bruit(q+uT*.25)-.5), b=abs(bruit(q*1.6-uT*.3+9.)-.5); return pow(1.-min(1.,(a+b)*1.9),5.); }
      void main(){
        vec3 n=normalize(vN); float d=-vH; vec3 c;
        if(uSous<.5){
          float l=.42+.72*max(0.,dot(n,normalize(vec3(-.45,.75,-.5))));
          if(vH>.03){ float g=fbm(vP.xz*.09); c=mix(vec3(.36,.47,.28),vec3(.52,.58,.36),g)*l; }
          else { c=vC*l;
            if(uLignes>.5){ float fin=ligne(d*2.,1.), gros=ligne(d*.5,1.8);
              float loin=1.-smoothstep(.25,.7,fwidth(d*2.)); c=mix(c,vec3(.03,.12,.14),max(fin*.42*loin,gros*.55)); } }
        } else {
          float g=fbm(vP.xz*.55), f=bruit(vP.xz*6.), galet=smoothstep(.62,.8,bruit(vP.xz*2.6))*smoothstep(4.5,1.5,d);
          vec3 sable=vec3(.66,.60,.42), vase=vec3(.33,.32,.22);
          c=mix(sable,vase,smoothstep(1.5,6.5,d+g*2.-1.)); c*=.72+.42*g+.16*f; c=mix(c,vec3(.62,.61,.55)*(.7+.5*f),galet*.6);
          vec3 n2=normalize(n+vec3(bruit(vP.xz*2.)-.5,0.,bruit(vP.xz*2.+31.)-.5)*.5);
          float l=.34+.8*max(0.,dot(n2,normalize(vec3(-.3,.9,-.25))));
          c*=l; c+=vec3(.55,.62,.42)*caust(vP.xz*.42)*exp(-d*.24)*.75;
          c*=exp(-d*vec3(.13,.05,.065)*.7);
          vec3 v=vP-cameraPosition; float r=length(v);
          c=mix(c,teinteEau(v.y/r,uCamProf),brume(r));
        }
        gl_FragColor=vec4(c,1.); }`,
  }));
  fond.frustumCulled = false;
  scene.add(fond);

  // Tranche de terre autour de la maquette
  const socle = new BufferGeometry();
  {
    const p = [], ix = [], bord = [];
    for (let i = 0; i < nu; i++) bord.push([i, 0]);
    for (let j = 1; j < nv; j++) bord.push([nu - 1, j]);
    for (let i = nu - 2; i >= 0; i--) bord.push([i, nv - 1]);
    for (let j = nv - 2; j >= 0; j--) bord.push([0, j]);
    bord.forEach(([i, j], k) => {
      p.push(i * pas - LX / 2, H[j * nu + i], j * pas - LZ / 2, i * pas - LX / 2, -11, j * pas - LZ / 2);
      if (k) ix.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k, 2 * k - 1, 2 * k + 1);
    });
    socle.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    socle.setIndex(ix);
  }
  const tranche = new Mesh(socle, mat({
    side: DoubleSide,
    vertexShader: 'uniform float uExag; varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,position.y*uExag,position.z,1.); }',
    fragmentShader: `varying vec3 vP; ${GLSL_BRUIT}
      void main(){ float s=vP.y+bruit(vec2((vP.x+vP.z)*.03,1.))*1.6; float b=bruit(vec2(floor(s*1.1),3.));
        vec3 c=mix(vec3(.34,.27,.19),vec3(.47,.38,.27),b); if(vP.y>.55) c=vec3(.38,.47,.28);
        gl_FragColor=vec4(c*(.62+.3*smoothstep(-11.,1.,vP.y)),1.); }`,
  }));
  tranche.frustumCulled = false;
  scene.add(tranche);

  // Surface vue d'en haut, puis vue de dessous
  const eau = new Mesh(new PlaneGeometry(LX, LZ).rotateX(-Math.PI / 2), mat({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP; ${GLSL_BRUIT}
      void main(){ vec3 v=normalize(cameraPosition-vP); float r=bruit(vP.xz*.12+uT*.25)+bruit(vP.xz*.21-uT*.2)-1.;
        float f=pow(1.-max(0.,v.y),3.); gl_FragColor=vec4(mix(vec3(.25,.62,.66),vec3(.82,.93,.9),f+r*.12),.2+.4*f+r*.05); }`,
  }));
  scene.add(eau);
  const plafond = new Mesh(new PlaneGeometry(260, 260, 1, 1).rotateX(Math.PI / 2), mat({
    side: DoubleSide,
    vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT,uCamProf; varying vec3 vP; ${GLSL_BRUIT}${GLSL_EAU}
      void main(){ vec3 v=vP-cameraPosition; float r=length(v); vec3 d=v/r; vec2 p=vP.xz;
        float a=bruit(p*.55+vec2(uT*.7,uT*.3)), b=bruit(p*1.25-vec2(uT*.5,uT*.8)), o=(a+b*.6)-.8;
        float fen=smoothstep(.58,.78,d.y+o*.22);
        vec3 c=mix(vec3(.10,.33,.31)+o*.16,vec3(.80,.95,.88)+o*.25,fen); c+=pow(max(0.,a*b*1.7),4.)*.7;
        gl_FragColor=vec4(mix(c,teinteEau(d.y,uCamProf),brume(r*.8)),1.); }`,
  }));
  const dome = new Mesh(new SphereGeometry(900, 24, 16), mat({
    side: BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uCamProf; varying vec3 vD; ${GLSL_EAU} void main(){ gl_FragColor=vec4(teinteEau(normalize(vD).y,uCamProf),1.); }`,
  }));
  dome.renderOrder = -1;

  // Particules en suspension
  const NP = tactile ? 500 : 900, BOITE = 26;
  const gp = new BufferGeometry();
  gp.setAttribute('position', new BufferAttribute(Float32Array.from({ length: NP * 3 }, () => Math.random() * BOITE), 3));
  const plancton = new Points(gp, mat({
    transparent: true, depthWrite: false, uniforms: { uPx: { value: 1 } },
    vertexShader: `uniform float uT,uPx; varying float vA;
      void main(){ vec3 p=position+vec3(sin(uT*.2+position.y),uT*.05,cos(uT*.17+position.x))*.6;
        p=mod(p-cameraPosition,${BOITE}.)-${BOITE / 2}.; float r=length(p); p+=cameraPosition;
        vA=(1.-smoothstep(5.,13.,r))*smoothstep(.6,2.,r)*step(p.y,-.05); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=uPx*clamp(22./r,1.,5.); }`,
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.85,.92,.75,vA*.45*smoothstep(.5,.1,d)); }',
  }));
  plancton.frustumCulled = false;

  // ── Poissons ─────────────────────────────────────────────────
  const lieux = trouverLieux(sol, LX, LZ);
  const NB_ESCORTE = tactile ? 8 : 12;      // carpes de passage, qui restent autour du visiteur
  const habitants = [];
  const naitre = (espece, plus) => {
    const E = ESPECES[espece], h = Math.random(), k = .9 + Math.random() * .2;
    return { espece, E, x: 0, y: 0, z: 0, cap: Math.random() * 6.3, vire: 0, vit: E.vit, taille: melange(E.taille[0], E.taille[1], h * h), phase: Math.random() * 9, ne: false,
      teinte: E.teintes[Math.random() * E.teintes.length | 0].map(v => v * k), ...plus };
  };
  {
    const rang = {};
    lieux.forEach(l => {
      const choix = PEUPLEMENT[l.type], groupe = choix[(rang[l.type] = (rang[l.type] ?? -1) + 1) % choix.length];
      groupe.forEach(([espece, n, alt, r]) => { for (let i = 0; i < n; i++) habitants.push(naitre(espece, { lieu: l, alt: alt * (.7 + Math.random() * .7), r })); });
    });
    for (let i = 0; i < NB_ESCORTE; i++) habitants.push(naitre(['commune', 'miroir', 'commune', 'lineaire', 'commune', 'koi'][i % 6], { lieu: null, alt: .5 + Math.random() * 2.2 }));
  }
  function banc(espece, n) {
    const E = ESPECES[espece], g = fabriquerPoisson(E.forme, E.motif);
    g.setAttribute('teinte', new InstancedBufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('nage', new InstancedBufferAttribute(new Float32Array(n * 2), 2));
    const m = new InstancedMesh(g, mat({ side: DoubleSide, uniforms: { uMotif: { value: E.motif } }, vertexShader: SOMMET_POISSON,
      fragmentShader: couleurPoisson(GLSL_BRUIT + GLSL_EAU, EXAG_POISSON) }), n);
    m.frustumCulled = false; m.count = 0;
    return m;
  }
  const bancs = {};
  Object.keys(ESPECES).forEach(e => { const n = habitants.filter(h => h.espece === e).length; if (n) bancs[e] = banc(e, n); });
  // Le visiteur : une belle miroir linéaire, ou le poisson de son choix. [allure de croisière, pointe et démarrage, caractère]
  const ALLURES = {
    lineaire: [1, 1, 'Bonne nageuse'], miroir: [1, 1, 'Bonne nageuse'], commune: [1.1, 1.05, 'Bonne nageuse'], koi: [1, .95, 'Bonne nageuse'], amour: [1.2, 1.1, 'Rapide et endurant'],
    brochet: [.8, 1.7, 'Lent, puis démarre comme une flèche'], sandre: [1, 1.1, 'Chasseur des fonds'], perche: [1.05, .9, 'Petite et vive'], bass: [1.1, 1.15, 'Vif et nerveux'],
    silure: [.7, .8, 'Lent et énorme'], baeri: [.85, .8, 'Tranquille, au ras du fond'], noir: [.85, .8, 'Tranquille, au ras du fond'],
  };
  const CASE_POISSON = 'lac_mon_poisson';
  let monEspece = 'lineaire', moi, formesPrises = null;
  try { const e = localStorage.getItem(CASE_POISSON); if (Object.hasOwn(ALLURES, e)) monEspece = e; } catch { /* stockage refusé */ }
  const maTaille = () => (monEspece === 'silure' ? 3 : ESPECES[monEspece].taille[1]);
  function incarner() {
    const m = banc(monEspece, 1); m.count = 1; m.geometry.attributes.teinte.array.set(monEspece === 'lineaire' ? [.74, .5, .24] : ESPECES[monEspece].teintes[0]);
    if (formesPrises) habiller(monEspece, m);
    return m;
  }
  moi = incarner();

  /** Donne aux habitants la silhouette et la robe d'un vrai poisson du lac, dès qu'elles sont chargées. */
  function habiller(espece, m) {
    const id = MODELES[espece], forme = formesPrises[id];
    if (!forme) return;
    new TextureLoader().load(new URL(`prises/${id}.jpg?v=20261224l`, import.meta.url).href, robe => {
      robe.flipY = false; robe.anisotropy = 4; robe.needsUpdate = true;
      const g = fabriquerPrise({ ...forme, espece }), avant = m.geometry;
      for (const a of ['teinte', 'nage']) g.setAttribute(a, avant.attributes[a]);
      m.geometry = g;
      m.material = mat({ side: DoubleSide, defines: { TROUPE: 1 }, uniforms: { uRobe: { value: robe }, uGain: { value: forme.gain }, uVise: { value: 0 } }, vertexShader: SOMMET_PRISE, fragmentShader: couleurPrise(GLSL_BRUIT + GLSL_EAU, EXAG_POISSON) });
    });
  }

  // ── Herbiers (décor) : seulement en eau peu profonde ─────────
  const herbes = (() => {
    const p = [], ix = [], NB = 7, ET = 5;
    for (let b = 0; b < NB; b++) {
      const a = b * 2.4, r = .12 + (b % 3) * .13, ox = Math.cos(a) * r, oz = Math.sin(a) * r, h = .6 + ((b * 37) % 10) / 22;
      for (let e = 0; e <= ET; e++) {
        const t = e / ET, l = .055 * (1 - t * t * .9), k = p.length / 3;
        for (const s of [-1, 1]) p.push(ox * (1 + t * .8) + Math.cos(a + 1.5) * l * s, t * h, oz * (1 + t * .8) + Math.sin(a + 1.5) * l * s);
        if (e) ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setIndex(ix);
    const N = tactile ? 1500 : 2600, m = new InstancedMesh(g, mat({
      side: DoubleSide,
      vertexShader: `uniform float uT; varying vec3 vP; varying float vY,vR;
        void main(){ vec4 w=instanceMatrix*vec4(position,1.); float y=position.y; vR=fract(instanceMatrix[3].x*3.7);
          w.x+=sin(uT*.9+instanceMatrix[3].x*.6+y*2.)*y*y*.35; w.z+=cos(uT*.7+instanceMatrix[3].z*.5+y*2.)*y*y*.28;
          vP=w.xyz; vY=y; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uCamProf; varying vec3 vP; varying float vY,vR; ${GLSL_EAU}
        void main(){ vec3 c=mix(vec3(.10,.17,.07),mix(vec3(.42,.55,.20),vec3(.50,.48,.20),vR),vY); vec3 v=vP-cameraPosition; float r=length(v);
          c*=exp(vP.y/${EXAG_POISSON}.*vec3(.10,.03,.05)); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`,
    }), N);
    const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), V = new Vector3(), E = new Euler();
    const amas = (x, z) => Math.sin(x * .061) * Math.cos(z * .083 + x * .02) + Math.sin(x * .19 + z * .13) * .5;
    let n = 0;
    for (let essai = 0; essai < 90000 && n < N; essai++) {
      const x = (Math.random() - .5) * LX, z = (Math.random() - .5) * LZ, d = -sol(x, z);
      if (d < 1 || d > 4.6 || amas(x, z) < .35) continue;
      const h = Math.min(1.1 + Math.random() * 2.2, d * EXAG_POISSON * .75);
      M.compose(V.set(x, -d * EXAG_POISSON - .4, z), Q.setFromEuler(E.set(0, Math.random() * 6.3, 0)), S.set(1.2 + Math.random(), h, 1.2 + Math.random()));
      m.setMatrixAt(n++, M);
    }
    m.count = n;
    m.frustumCulled = false;
    return m;
  })();
  const sousEau = [dome, plafond, plancton, ...Object.values(bancs), moi, herbes];
  const tapis = creerTapis({ sol, mat, glsl: GLSL_BRUIT + GLSL_EAU, exag: EXAG_POISSON, LX, LZ, tactile }); sousEau.push(...tapis.vues);
  sousEau.forEach(o => { o.visible = false; scene.add(o); });

  // ── Décor placé dans l'admin : arbres, algues, pontons… ──────
  let decor = null, decorDemande = null;
  const essai = new URLSearchParams(location.search).has('essai');      // brouillon de l'admin, sur cet appareil seulement
  function chargerDecor() {
    return decorDemande ||= (async () => {
      let brut = '[]';
      try { brut = essai ? localStorage.getItem(CASE_ESSAI) : (await lirePublic('decor')).liste; } catch (e) { console.warn('[Décor]', e.message); }
      const d = creerDecor(lireDecor(brut), { sol, depuisGPS, mat, glsl: GLSL_BRUIT + GLSL_EAU, exag: EXAG_POISSON, tactile, axe: Math.atan2(meta.axe[1], meta.axe[0]) });
      d.objets.forEach(o => {
        o.vues.forEach(v => scene.add(v));
        if (o.n) { o.el = document.createElement('span'); o.el.className = 'espece'; o.el.textContent = o.n; o.el.style.visibility = 'hidden'; $('etiquettes').append(o.el); }
      });
      faune.abriter(d.solides);
      decor = d;
    })();
  }
  /** Écarte la carpe des troncs, pierres et épaves. */
  function contourner() {
    if (decor) decor.solides.forEach(s => {
      const dx = P.x - s.x, dz = P.z - s.z, d = Math.hypot(dx, dz);
      if (d >= s.r || P.y > s.haut + .4) return;
      const a = d > .01 ? Math.atan2(dz, dx) : P.cap + 1.57, x = s.x + Math.cos(a) * s.r, z = s.z + Math.sin(a) * s.r;
      if (sol(x, z) < -LIMITE) { P.x = x; P.z = z; } else P.y = Math.min(-.5, s.haut + .4);
    });
  }
  function nommerDecor() {
    if (decor) decor.objets.forEach(o => {
      if (!o.el) return;
      let vu = mode === 'poisson' && !epinglee && o.d < 26;
      if (vu) { V1.set(o.x, Math.min(sol(o.x, o.z) * EXAG_POISSON + o.hauteur * .8 + .4, -.7), o.z).project(cam); vu = V1.z < 1 && Math.abs(V1.x) < .95 && Math.abs(V1.y) < .9; }
      o.ecran = vu ? { x: (V1.x + 1) * innerWidth / 2, y: (1 - V1.y) * innerHeight / 2 } : null;
      o.el.style.visibility = vu ? 'visible' : 'hidden';
      if (vu) { o.el.style.transform = `translate(${o.ecran.x.toFixed(1)}px,${o.ecran.y.toFixed(1)}px) translate(-50%,-100%)`; o.el.style.opacity = borne((26 - o.d) / 6, 0, 1); }
    });
  }
  /** Se place face à un élément, à bonne distance pour le voir en entier. */
  function devantDecor(o) {
    const R = borne(o.k * 1.1, 5, 13); let best = null;
    for (let a = 0; a < 6.28; a += .26) {      // le côté où l'eau est la plus profonde
      const x = o.x + Math.cos(a) * R, z = o.z + Math.sin(a) * R, p = -Math.max(sol(x, z), sol(x + Math.cos(a) * 4, z + Math.sin(a) * 4));
      if (!best || p > best.p) best = { p, x, z, cap: a + Math.PI };
    }
    const m = -sol(best.x, best.z) > LIMITE + .2 ? best : versLeLarge(best.x, best.z, LIMITE + .4, 0), h = sol(o.x, o.z) * EXAG_POISSON;
    const y = ['ponton', 'nenuphars'].includes(o.t) ? -2.6 : h + borne(o.hauteur * .5, .8, 3.5);
    return { ...m, y: Math.min(-.9, Math.max(y, sol(m.x, m.z) * EXAG_POISSON + .6)) };
  }

  // ── Postes ───────────────────────────────────────────────────
  const postes = (typeof POSTES === 'undefined' ? [] : POSTES).filter(p => p.lat && p.lng).map(p => {
    const { x, z } = depuisGPS(p.lat, p.lng);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'poste'; b.textContent = p.id;
    b.setAttribute('aria-label', p.nom);
    const o = { id: p.id, nom: p.nom.replace(' — ', ' · '), prof: p.profondeur, x, z, el: b, mise: versLeLarge(x, z, 2.4) };
    b.addEventListener('click', () => ouvrirPoste(o));
    $('etiquettes').append(b);
    return o;
  });

  // ── Vue du dessus ────────────────────────────────────────────
  const orbite = new OrbitControls(cam, toile);
  Object.assign(orbite, { enableDamping: true, dampingFactor: .08, minDistance: 60, maxDistance: 1900, maxPolarAngle: 1.45, autoRotateSpeed: .35, autoRotate: !calme, zoomToCursor: true });
  orbite.addEventListener('start', () => { orbite.autoRotate = false; $('astuce-carte').classList.add('finie'); });
  function cadrer() {
    const portrait = innerWidth < innerHeight;
    cam.fov = 45; cam.updateProjectionMatrix();
    if (portrait) { orbite.target.set(-120, -20, 0); cam.position.set(-960, 860, 60); }
    else { const k = borne(1.78 / cam.aspect, .85, 1.5); orbite.target.set(0, -20, 25); cam.position.set(-80 * k, 680 * k, 640 * k); }
    orbite.update();
  }

  const O = new Vector3(), D = new Vector3(), V1 = new Vector3();
  /** Point du relief sous le pointeur (marche le long du rayon). */
  function viser(px, py) {
    V1.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(cam);
    O.copy(cam.position); D.copy(V1).sub(O).normalize();
    if (D.y >= 0) return null;
    const ex = U.uExag.value; let t = Math.max(0, (1.3 * ex - O.y) / D.y), fin = (-9 * ex - O.y) / D.y;
    const dt = (fin - t) / 260;
    for (; t < fin; t += dt) {
      const x = O.x + D.x * t, z = O.z + D.z * t;
      if (Math.abs(x) > LX / 2 || Math.abs(z) > LZ / 2) continue;
      if (O.y + D.y * t <= sol(x, z) * ex) return { x, z, h: sol(x, z) };
    }
    return null;
  }

  let choisi = null, appui = null;
  toile.addEventListener('pointerdown', e => { appui = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  toile.addEventListener('pointermove', e => {
    if (mode !== 'carte' || e.pointerType === 'touch') return;
    const p = e.buttons ? null : viser(e.clientX, e.clientY), b = $('survol');
    b.hidden = !p || p.h > -.05;
    if (!b.hidden) { b.textContent = metres(-p.h); b.style.left = e.clientX + 'px'; b.style.top = e.clientY + 'px'; }
  });
  toile.addEventListener('pointerleave', () => { $('survol').hidden = true; });
  toile.addEventListener('pointerup', e => {
    if (mode !== 'carte' || !appui || Math.hypot(e.clientX - appui.x, e.clientY - appui.y) > 7 || performance.now() - appui.t > 500) return;
    const p = viser(e.clientX, e.clientY);
    if (!p || p.h > -.05) return fermerFiche();
    const v = versLeLarge(p.x, p.z, LIMITE + .3), ok = -p.h > LIMITE + .3;
    ouvrirFiche(metres(-p.h) + ' de fond', p.h < -7.5 ? 'Une des zones les plus profondes du lac.' : 'Profondeur à cet endroit, d\'après le relevé.',
      ok ? { x: p.x, z: p.z, cap: v.cap } : v, null);
  });
  function ouvrirFiche(titre, texte, mise, poste) {
    postes.forEach(p => p.el.classList.toggle('choisi', p === poste));
    choisi = mise;
    $('fiche-titre').textContent = titre; $('fiche-texte').textContent = texte; $('fiche').hidden = false; document.body.classList.add('fiche-ouverte');
    $('astuce-carte').classList.add('finie'); orbite.autoRotate = false;
  }
  function ouvrirPoste(p) {
    ouvrirFiche(p.nom, `Profondeur annoncée sur ce poste : ${p.prof.replace('–', ' à ').replace('m', ' m')}.`, p.mise, p);
  }
  function fermerFiche() { $('fiche').hidden = true; document.body.classList.remove('fiche-ouverte'); choisi = null; postes.forEach(p => p.el.classList.remove('choisi')); }
  $('fiche-fermer').onclick = fermerFiche;
  $('fiche-plonger').onclick = () => { const c = choisi; fermerFiche(); changerMode('poisson', c); };

  $('exag').oninput = e => { U.uExag.value = +e.target.value; $('exag-val').textContent = '×' + e.target.value; };
  $('c-eau').onchange = e => { eau.visible = e.target.checked; };
  $('c-lignes').onchange = e => { U.uLignes.value = e.target.checked ? 1 : 0; };
  {
    const c = $('legende'), g = c.getContext('2d');
    for (let i = 0; i < c.width; i++) { g.fillStyle = css(couleurProf(i / c.width * 8.5)); g.fillRect(i, 0, 1, c.height); }
  }

  // ── Le poisson ───────────────────────────────────────────────
  const P = { x: 0, y: -4, z: 0, cap: 0, tang: 0, vit: 0, phase: 0, roulis: 0 };   // y en unités de la scène (accentué)
  const camP = new Vector3(), viseP = new Vector3();
  let mode = 'carte', oeil = false, guide = null, camPrete = false;

  // Visite guidée : une boucle qui passe devant chaque poste, puis par les fosses
  const circuit = (() => {
    const par = id => postes.find(p => p.id === id);
    const pts = [10, 9, 8, 7, null, 1, 2, 3, 4, 5, 6].map(id => {
      if (id === null) return { x: LX * .2, z: axeMilieu(LX * .2) + 12 };
      const p = par(id); return p && versLeLarge(p.x, p.z, 2.2, 13);
    }).filter(Boolean);
    if (pts.length < 4) pts.splice(0, 9, ...[-.35, -.1, .15, .35, .1, -.15].map((k, i) => ({ x: LX * k, z: axeMilieu(LX * k) + (i < 3 ? 22 : -22) })));
    pts.push({ x: -LX * .2, z: axeMilieu(-LX * .2) });
    // petit détour par les hauts-fonds, fosses et cassures proches du trajet
    const libres = new Set(lieux);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ab = Math.hypot(b.x - a.x, b.z - a.z);
      const vus = [...libres].map(l => ({ l, t: ((l.x - a.x) * (b.x - a.x) + (l.z - a.z) * (b.z - a.z)) / (ab * ab), det: Math.hypot(l.x - a.x, l.z - a.z) + Math.hypot(l.x - b.x, l.z - b.z) - ab }))
        .filter(v => v.t > .12 && v.t < .88 && v.det < 22 && -v.l.d < -2.2).sort((u, v) => u.t - v.t);
      let dernier = -1; const ajout = [];
      vus.forEach(v => { if ((v.t - dernier) * ab > 38) { dernier = v.t; ajout.push({ x: v.l.x, z: v.l.z }); libres.delete(v.l); } });
      pts.splice(i + 1, 0, ...ajout); i += ajout.length;
    }
    const c = new CatmullRomCurve3(pts.map(p => new Vector3(p.x, 0, p.z)), true, 'centripetal');
    c.arcLengthDivisions = 600;
    return c;
  })();
  const longueur = circuit.getLength();

  // ── Écrevisses et tortues ────────────────────────────────────
  const faune = creerFaune({ sol, mat, glsl: GLSL_BRUIT + GLSL_EAU, exag: EXAG_POISSON, lieux, circuit, visi: VISI });
  const menuFretin = creerBancs({ sol, mat, glsl: GLSL_BRUIT + GLSL_EAU, exag: EXAG_POISSON, lieux, circuit, visi: VISI, tactile });
  const peche = creerPeche({ sol, mat, glsl: GLSL_BRUIT + GLSL_EAU, exag: EXAG_POISSON, postes, circuit, tactile });
  const surface = creerSurface({ sol, mat, glsl: GLSL_BRUIT + GLSL_EAU, exag: EXAG_POISSON, postes, circuit, tactile });
  [...faune.vues, ...menuFretin.vues, ...peche.vues, ...surface.vues].forEach(o => { o.visible = false; scene.add(o); sousEau.push(o); });
  // ── Limites des postes : paroi transparente que l'on traverse ──
  const zones = typeof ZONES_COORDS === 'undefined' ? [] : [
    ...Object.entries(ZONES_COORDS).map(([id, trace]) => ({ id, nom: `Poste ${id}`, plus: '', ici: `Ici commence le Poste ${id}`, entre: `Vous entrez dans le Poste ${id}`, trace })),
    { id: 'carnassier', nom: 'Zone carnassier', plus: 'Postes 7 à 10', ici: 'Ici commence la zone carnassier', entre: 'Vous entrez dans la zone carnassier', trace: ZONE_TOUTES_PECHES },
  ].map(z => ({ ...z, pts: z.trace.map(([a, o]) => depuisGPS(a, o)) }));
  const limites = creerLimites(zones, { sol, mat, glsl: GLSL_BRUIT + GLSL_EAU, exag: EXAG_POISSON });
  scene.add(limites.paroi); sousEau.push(limites.paroi); limites.paroi.visible = false;
  const panneau = document.createElement('span'); panneau.className = 'espece limite'; panneau.style.visibility = 'hidden'; $('etiquettes').append(panneau);
  let zoneIci = null, ecranLimite = null;
  /** Dit dans quel poste on nage, et prévient quand on passe chez le voisin. */
  function situerZone(saut) {
    const z = limites.dans(P.x, P.z, zoneIci); if (!z || z === zoneIci) return;
    const avant = zoneIci; zoneIci = z;
    $('m-zone-nom').textContent = z.nom; $('m-zone-plus').textContent = z.plus; $('r-zone').textContent = z.nom; $('r-plus').textContent = z.plus;
    const carna = z.id === 'carnassier';
    $('b-reserver').textContent = carna ? 'Réserver en zone carnassier' : 'Réserver ce poste';
    $('b-reserver').href = `peche.html?activite=${carna ? 'carnassier-bord' : 'carpe-batterie&poste=' + z.id}#reservation`;
    if (!avant || saut) return;
    for (const e of [$('m-zone'), $('b-bord')]) { e.classList.remove('change'); void e.offsetWidth; e.classList.add('change'); }
    if (!guide && !epinglee) astucePoisson(z.entre, 3500);
  }
  function annoncerLimite() {
    const l = mode === 'poisson' && !epinglee ? limites.proche(P.x, P.z) : null; ecranLimite = null;
    if (l && l.d < 20) {
      V1.set(l.x, borne(P.y + 1.3, sol(l.x, l.z) * EXAG_POISSON + 1, -.8), l.z).project(cam);
      if (V1.z < 1 && Math.abs(V1.x) < .8 && Math.abs(V1.y) < .75) ecranLimite = { x: (V1.x + 1) * innerWidth / 2, y: (1 - V1.y) * innerHeight / 2 };
    }
    panneau.style.visibility = ecranLimite ? 'visible' : 'hidden';
    if (!ecranLimite) return;
    const z = l.zones[0] === zoneIci ? l.zones[1] : l.zones[0]; if (panneau.textContent !== z.ici) panneau.textContent = z.ici;
    const demi = panneau.offsetWidth / 2 + 8; ecranLimite.x = borne(ecranLimite.x, demi, innerWidth - demi);
    panneau.style.transform = `translate(${ecranLimite.x.toFixed(1)}px,${ecranLimite.y.toFixed(1)}px) translate(-50%,-100%)`; panneau.style.opacity = borne((20 - l.d) / 5, 0, 1);
  }
  /** Se place à quelques mètres d'un animal, tourné vers lui. */
  function devantBete(espece) {
    const b = [...faune.betes, ...menuFretin.betes].find(q => q.espece === espece), R = BANCS[espece] ? 7 : b.E.genre === 'tortue' ? 4 : 3.2, h = sol(b.x, b.z) * EXAG_POISSON;
    let best = null;
    for (let a = 0; a < 6.28; a += .26) { const x = b.x + Math.cos(a) * R, z = b.z + Math.sin(a) * R, p = -sol(x, z); if (!best || p > best.p) best = { p, x, z, cap: a + Math.PI }; }
    best.cap += .3;      // un peu de côté : la carpe du visiteur ne doit pas cacher l'animal
    return { ...best, y: Math.min(-.7, Math.max(b.y + .3, h + .6)) };
  }

  // ── Vraies prises : poissons modélisés d'après leur photo ────
  const PRISE_VUE = 34;       // distance (m) où leur nom apparaît
  const GOUTS = { brochet: ['cassure', 'bordure'], sandre: ['cassure', 'fosse'], baeri: ['fosse', 'cassure'], noir: ['fosse', 'cassure'] };
  const preparer = p => {
    const E = ESPECES[p.espece], poste = p.poste && postes.find(q => q.id === p.poste);
    const el = document.createElement('span'); el.className = 'espece prise-nom'; el.textContent = p.titre || p.nom; el.style.visibility = 'hidden'; $('etiquettes').append(el);
    return { ...p, E, el, posteNom: poste ? poste.nom : '', mise: poste, taille: p.taille || (p.cm ? p.cm / 100 * GROSSIR : (E.taille[0] + E.taille[1]) / 2), rayon: 3, phase: p.id, ang: p.id * 2.4, lent: 1, d: 1e9 };
  };
  const prises = PRISES.map(preparer);
  const parPoste = {};
  function mettreAuPoste(p) {
    const n = parPoste[p.mise.id] = (parPoste[p.mise.id] ?? -1) + 1, v = versLeLarge(p.mise.x, p.mise.z, 2.4, 9), c = v.cap + (n % 2 ? 1 : -1) * 1.57, r = Math.ceil(n / 2) * 9;
    const q = { x: v.x + Math.cos(c) * r, z: v.z + Math.sin(c) * r };
    Object.assign(p, profond(q.x, q.z) ? q : { x: v.x + Math.cos(v.cap) * n * 7, z: v.z + Math.sin(v.cap) * n * 7 });
  }
  const profond = (x, z) => { for (let a = 0; a < 6.3; a += .8) if (sol(x + Math.cos(a) * 3.4, z + Math.sin(a) * 3.4) > -1.7) return false; return true; };
  {
    // au poste indiqué, sinon dans un coin qui convient à l'espèce, près de la visite guidée et loin des autres prises
    const trace = Array.from({ length: 400 }, (_, i) => circuit.getPointAt(i / 400)), pris = new Set();
    [...prises].sort((a, b) => !!b.mise - !!a.mise).forEach(p => {
      if (p.mise) mettreAuPoste(p); else {
        const gouts = GOUTS[p.espece] || ['hautfond', 'bordure'];
        const note = l => {
          const seul = Math.min(90, ...prises.filter(q => q.x !== undefined).map(q => Math.hypot(q.x - l.x, q.z - l.z)));
          const loin = Math.min(...trace.map(t => Math.hypot(t.x - l.x, t.z - l.z)));
          return seul - Math.max(0, loin - 12) * 2 - (gouts.includes(l.type) ? gouts.indexOf(l.type) * 15 : 60);
        };
        const l = lieux.filter(q => !pris.has(q) && profond(q.x, q.z)).map(q => [note(q), q]).sort((a, b) => b[0] - a[0])[0][1];
        pris.add(l); p.x = l.x; p.z = l.z;
      }
      p.cx = p.x; p.cz = p.z;
    });
  }
  // ── Prises envoyées par les clients (ma-prise.html) : à l'endroit qu'ils ont indiqué ──
  /** Corrections faites dans l'admin sur un poisson de prises.js. */
  function corriger(p, f) {
    if (f.c) { prises.splice(prises.indexOf(p), 1); p.el.remove(); return; }
    const poste = f.l && postes.find(q => q.id === f.l), change = poste && poste !== p.mise, g = gabarit(f);
    Object.assign(p, { cm: f.t, kg: f.p, date: f.d || (/^\d{4}-/.test(p.date) ? '' : p.date), pecheur: f.n, appat: f.a, mot: f.m, reglages: f.s, taille: g.taille, large: f.s ? f.s[3] : 1 });
    if (f.e !== p.espece) { p.espece = f.e; p.E = ESPECES[f.e]; p.nom = NOMS[f.e]; }
    p.titre = p.pecheur ? `${p.nom} de ${p.pecheur}` : p.nom; p.el.textContent = p.titre;
    if (!f.l) { p.mise = null; p.posteNom = ''; }
    if (change) { p.mise = poste; p.posteNom = poste.nom; mettreAuPoste(p); p.cx = p.x; p.cz = p.z; p.y = undefined; }
  }
  function ajouterClient(f, plus = {}) {
    const choisi = f.l && postes.find(q => q.id === f.l);
    if (choisi) f = { ...f, ...(({ x, z }) => ({ x, z }))(versLeLarge(choisi.x, choisi.z, 2.4, 9)) };
    let v = profond(f.x, f.z) ? f : versLeLarge(f.x, f.z, 2.4, 5), lieu = v;
    for (let k = 0; k < 60; k++) {         // au plus près du point donné, sans gêner les poissons déjà là
      const r = 4.2 * Math.sqrt(k), x = v.x + Math.cos(k * 2.4) * r, z = v.z + Math.sin(k * 2.4) * r;
      if (profond(x, z) && prises.every(q => Math.hypot(q.cx - x, q.cz - z) > 8)) { lieu = { x, z }; break; }
    }
    const pr = postes.map(q => ({ q, d: Math.hypot(q.x - f.x, q.z - f.z) })).sort((a, b) => a.d - b.d)[0], g = gabarit(f);
    prises.push(Object.assign(preparer({
      id: prises.length + 40, client: f, espece: f.e, nom: NOMS[f.e], titre: `${NOMS[f.e]} de ${f.n}`, cm: f.t, kg: f.p, date: f.d, pecheur: f.n, mot: f.m, appat: f.a, taille: g.taille, ...plus,
      lieu: choisi ? presDe(choisi.nom) : pr && pr.d < 70 ? presDe(pr.q.nom) : 'Au large',
    }), { x: lieu.x, z: lieu.z, cx: lieu.x, cz: lieu.z, large: g.large }));
  }
  let clients = null, fichesLues = false;
  function chargerClients() {
    return clients ||= (async () => {
      const miennes = mesPrises();
      let liste = [], fiches = {};
      setTimeout(() => { fichesLues = true; }, 4000);      // base muette : on montre les poissons quand même
      try { ({ liste, fiches } = await lireLac()); } catch (e) { console.warn('[Prises]', e.message); }
      [...prises].forEach(p => { if (!p.client && fiches[p.id]) corriger(p, fiches[p.id]); });
      fichesLues = true;
      miennes.filter(m => !liste.some(f => f.id === m.fiche.id)).forEach(m => ajouterClient(m.fiche, { peau: m.texture, photo: m.photo, attente: true }));
      liste.forEach(f => ajouterClient(f));
      remplirListe();
    })();
  }
  let survolee = null, epinglee = null, souris = null;
  function garnir(p) {      // la robe d'un poisson n'est chargée qu'à son approche
    p.demande = true;
    const rate = () => { setTimeout(() => { p.demande = false; }, 20000); };
    const vetir = src => new TextureLoader().load(src, robe => {
      robe.anisotropy = 4;
      const forme = p.client ? silhouette(p.client) : remodeler({ ...formesPrises[p.id], espece: p.espece }, p.reglages);
      robe.flipY = false; robe.needsUpdate = true;
      p.mesh = new Mesh(fabriquerPrise(forme), mat({ side: DoubleSide, defines: reglages(p.espece), uniforms: { uRobe: { value: robe }, uGain: { value: forme.gain }, uNage: { value: p.nage = new Vector2() }, uVise: { value: 0 } },
        vertexShader: SOMMET_PRISE, fragmentShader: couleurPrise(GLSL_BRUIT + GLSL_EAU, EXAG_POISSON) }));
      p.mesh.scale.set(p.taille, p.taille, p.taille * (p.large || 1)); p.mesh.rotation.order = 'YZX'; p.mesh.frustumCulled = false; p.mesh.visible = false;
      scene.add(p.mesh);
    }, undefined, rate);
    if (!p.client) vetir(new URL(`prises/${p.id}.jpg?v=20261224l`, import.meta.url).href);
    else if (p.peau) vetir(p.peau);
    else lireImage(p.client.id, 'texture').then(t => (t ? vetir(t) : null)).catch(rate);
  }
  function chargerPrises() {
    if (formesPrises) return;
    formesPrises = {};
    lire('prises-formes.json').then(r => r.json()).then(f => { formesPrises = f; Object.keys(bancs).forEach(e => habiller(e, bancs[e])); habiller(monEspece, moi); }).catch(e => { console.error(e); formesPrises = null; });
  }
  function animerPrises(dt) {
    prises.forEach(p => {
      p.d = Math.hypot(p.x - P.x, p.z - P.z);
      const ici = p.d < VISI + 12;
      if (p.d < VISI + 40 && !p.demande && (p.client || (fichesLues && formesPrises && formesPrises[p.id]))) garnir(p);
      if (p.mesh) p.mesh.visible = ici;
      if (!ici && p.y !== undefined) return;
      // ronde lente autour de son coin ; il s'arrête quand on le regarde
      p.lent += ((p === survolee || p === epinglee ? 0 : 1) - p.lent) * Math.min(1, dt * 3);
      const v = .55 * p.lent;
      p.ang += v / p.rayon * dt; p.x = p.cx + Math.cos(p.ang) * p.rayon; p.z = p.cz + Math.sin(p.ang) * p.rayon; p.cap = p.ang + Math.PI / 2;
      const h = sol(p.x, p.z) * EXAG_POISSON, but = Math.min(h + (p.E.forme === 'esturgeon' ? 1 : 1.5), -.8);
      p.y = p.y === undefined ? but : p.y + (but - p.y) * Math.min(1, dt); p.phase += dt * (1.5 + v) / Math.sqrt(p.taille);
      if (!p.mesh) return;
      p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.y = -p.cap; p.nage.set(p.phase, .55);
      p.mesh.material.uniforms.uVise.value = p === survolee || p === epinglee ? 1 : 0;
    });
  }
  /** Position à l'écran, étiquettes, et poisson sous le pointeur. */
  function situerPrises() {
    const sous = mode === 'poisson';
    prises.forEach(p => {
      p.ecran = null;
      if (sous && p.mesh && p.d < PRISE_VUE) {
        const c = Math.cos(p.cap) * p.taille / 2, s = Math.sin(p.cap) * p.taille / 2;
        const [a, m, b, h] = [[c, 0, s], [0, 0, 0], [-c, 0, -s], [0, p.taille * .26 + .1, 0]].map(([x, y, z]) => {
          V1.set(p.x + x, p.y + y, p.z + z).project(cam); return { x: (V1.x + 1) * innerWidth / 2, y: (1 - V1.y) * innerHeight / 2, z: V1.z };
        });
        if (m.z < 1 && a.z < 1 && b.z < 1 && m.x > -40 && m.x < innerWidth + 40 && m.y > 0 && m.y < innerHeight) p.ecran = { a, b, h, e: Math.max(16, (m.y - h.y) * .9) };
      }
      p.el.style.visibility = p.ecran && p !== epinglee ? 'visible' : 'hidden';
      if (p.ecran) { p.el.style.transform = `translate(${p.ecran.h.x.toFixed(1)}px,${(p.ecran.h.y - 4).toFixed(1)}px) translate(-50%,-100%)`; p.el.style.opacity = borne((PRISE_VUE - p.d) / 8, 0, 1); }
    });
    const vue = sous && souris && !epinglee ? priseSous(souris.x, souris.y) : null;
    if (vue !== survolee) { survolee = vue; if (!epinglee) montrerPrise(vue, souris); }
    toile.style.cursor = vue ? 'help' : sous && souris && !epinglee && repas.proieSous(souris.x, souris.y) ? 'pointer' : '';
  }
  function priseSous(x, y, marge = 0) {
    let best = null;
    prises.forEach(p => {
      if (!p.ecran) return;
      const { a, b, h, e } = p.ecran, dx = b.x - a.x, dy = b.y - a.y, t = borne(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const surNom = Math.abs(x - h.x) < 70 && y < h.y + 4 && y > h.y - 32;
      if ((surNom || Math.hypot(a.x + dx * t - x, a.y + dy * t - y) < e + marge) && (!best || p.d < best.d)) best = p;
    });
    return best;
  }
  function montrerPrise(p, ou) {
    const c = $('prise');
    c.hidden = !p; c.classList.toggle('epinglee', !!p && p === epinglee);
    if (!p) return;
    $('prise-nom').textContent = p.nom;
    const im = $('prise-photo'), src = p.client ? p.photo : `/images/web/prises/${p.id}.jpg`;
    im.hidden = !src;
    if (src && im.getAttribute('src') !== src) { im.src = src; im.alt = p.nom + ' pris au lac de Podensac'; }
    if (!src && !p.photoDemandee) {      // photo d'un client : lue seulement quand on ouvre sa fiche
      p.photoDemandee = true;
      lireImage(p.client.id, 'photo').then(t => { p.photo = t; if (t && (p === epinglee || p === survolee)) montrerPrise(p, p === epinglee ? null : souris); }).catch(() => { p.photoDemandee = false; });
    }
    $('prise-resume').textContent = faits(p, p.posteNom).filter(([t]) => ['Taille', 'Poids', 'Pêcheur'].includes(t)).map(f => f[1]).join(' · ');
    $('prise-mot').textContent = p.mot ? `« ${p.mot} »` : ''; $('prise-mot').hidden = !p.mot;
    $('prise-source').textContent = p.attente ? 'Visible par vous seul, en attendant la validation par le lac.' : p.client ? 'Clone 3D fabriqué à partir de la photo du pêcheur.' : 'Modélisé d\'après cette photo, prise au lac.';
    $('prise-faits').replaceChildren(...faits(p, p.posteNom).flatMap(([t, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t; b.textContent = v; return [a, b]; }));
    if (p === epinglee || !ou) { c.style.left = c.style.top = ''; return; }
    const l = c.offsetWidth, h = c.offsetHeight, { a, b } = p.ecran, d = Math.max(a.x, b.x, ou.x) + 24, x = d + l < innerWidth - 12 ? d : Math.min(a.x, b.x, ou.x) - 24 - l;
    c.style.left = Math.max(12, x) + 'px'; c.style.top = borne(ou.y - h / 2, 74, Math.max(74, innerHeight - h - 40)) + 'px';
  }
  function epingler(p) {
    epinglee = p; survolee = null; tPrise = 0;
    if (p && p.y !== undefined) {   // le côté le plus dégagé, sinon celui où l'on se trouve
      const libre = c => { gros(p, c); return Math.min(p.y - sol(V1.x, V1.z) * EXAG_POISSON, .8) - Math.hypot(V1.x - cam.position.x, V1.z - cam.position.z) * .001; };
      cotePrise = libre(1) >= libre(-1) ? 1 : -1;
    }
    $('prise').classList.toggle('epinglee', !!p); document.body.classList.toggle('devant-prise', !!p);
    deplier(false); montrerPrise(p);
  }
  function deplier(oui) {       // petit écran : la fiche complète à la demande
    $('prise').classList.toggle('ouverte', oui); $('prise').scrollTop = 0;
    $('prise-plus').setAttribute('aria-expanded', oui); $('prise-plus').textContent = oui ? 'Réduire' : 'Voir la fiche';
  }
  /** Se place à côté d'une prise, le poisson de profil devant soi. */
  function allerVoir(p) {
    guide = null; $('b-visite').setAttribute('aria-pressed', 'false');
    vise.tenu = null; vise.fin = 0;
    const portrait = innerWidth < innerHeight, R = portrait ? 4.6 : 3.6, C = portrait ? .5 : 1.7;
    let vu = null;
    for (let k = 0; k < 16 && !vu; k++) {   // tourne autour de la ronde jusqu'à trouver de l'eau libre
      const ang = p.ang + k * .4, x = p.cx + Math.cos(ang) * p.rayon, z = p.cz + Math.sin(ang) * p.rayon;
      for (const g of [ang + Math.PI, ang]) {
        const m = { x: x - Math.cos(g) * R - Math.sin(g) * C, z: z - Math.sin(g) * R + Math.cos(g) * C };
        if (sol(m.x, m.z) < -1.6 && sol(m.x - Math.cos(g) * 4, m.z - Math.sin(g) * 4) < -1.3) { vu = { ...m, cap: g, ang }; break; }
      }
    }
    if (!vu) vu = { x: p.cx, z: p.cz, cap: 0, ang: p.ang };
    p.ang = vu.ang; p.y = undefined; p.lent = 0;
    placer(vu); chargerPrises();
    const h = sol(p.cx + Math.cos(p.ang) * p.rayon, p.cz + Math.sin(p.ang) * p.rayon) * EXAG_POISSON;
    p.x = p.cx + Math.cos(p.ang) * p.rayon; p.z = p.cz + Math.sin(p.ang) * p.rayon; p.cap = p.ang + Math.PI / 2; p.y = Math.min(h + (p.E.forme === 'esturgeon' ? 1 : 1.5), -.8);
    P.y = borne(Math.min(h + (p.E.forme === 'esturgeon' ? 1 : 1.5), -.8) - (portrait ? 1 : .55), sol(P.x, P.z) * EXAG_POISSON + .55, -.6);
    epingler(p);
    $('astuce-poisson').classList.add('finie');
  }
  // ── Liste des prises, avec recherche par nom de pêcheur ou espèce ──
  const parDate = () => [...prises].sort((a, b) => !!b.attente - !!a.attente || !!b.client - !!a.client || (b.date || '').localeCompare(a.date || ''));
  const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function remplirListe() {
    const mot = simple($('liste-cherche').value.trim());
    const vues = parDate().filter(p => !mot || simple([p.nom, p.pecheur, p.lieu, p.posteNom].join(' ')).includes(mot));
    $('liste-corps').replaceChildren(...vues.map(p => {
      const b = document.createElement('button'), t = document.createElement('strong'), d = document.createElement('span');
      b.type = 'button'; t.textContent = p.titre || p.nom;
      d.textContent = [p.attente && 'En attente de validation', ...faits({ ...p, pecheur: '' }, p.posteNom).map(f => f[1])].filter(Boolean).join(' · ') || 'Photographiée au lac';
      b.append(t, d); b.onclick = () => { ouvrirListe(false); allerVoir(p); };
      return b;
    }));
    $('liste-vide').hidden = vues.length > 0;
  }
  function ouvrirListe(oui) {
    $('liste').hidden = !oui; $('b-prises').setAttribute('aria-expanded', oui);
    if (oui) { ouvrirChoix(false); epingler(null); arreterVisite(); remplirListe(); chargerClients(); if (!tactile) $('liste-cherche').focus(); }
  }
  $('b-prises').onclick = () => ouvrirListe($('liste').hidden);
  $('liste-fermer').onclick = () => ouvrirListe(false);
  $('liste-cherche').oninput = remplirListe;
  // Changer de poisson : le choix est retenu pour la prochaine visite
  function changerPoisson(espece) {
    monEspece = espece; try { localStorage.setItem(CASE_POISSON, espece); } catch { /* stockage refusé */ }
    const avant = moi; moi = incarner(); moi.visible = avant.visible;
    repas.attaquer(null); sousEau[sousEau.indexOf(avant)] = moi; scene.remove(avant); scene.add(moi); avant.geometry.dispose(); avant.material.dispose(); camPrete = false;
  }
  function ouvrirChoix(oui) {
    $('choix').hidden = !oui; $('b-choix').setAttribute('aria-expanded', oui);
    if (oui) { epingler(null); ouvrirListe(false); [...$('choix-corps').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.espece === monEspece)); }
  }
  $('choix-corps').append(...Object.entries(ALLURES).map(([espece, [, , caractere]]) => {
    const b = document.createElement('button'), t = document.createElement('strong'), d = document.createElement('span');
    b.type = 'button'; b.dataset.espece = espece; t.textContent = ESPECES[espece].nom; d.textContent = caractere;
    b.append(t, d); b.onclick = () => { ouvrirChoix(false); if (oeil) $('b-oeil').click(); arreterVisite(); changerPoisson(espece); };
    return b;
  }));
  $('b-choix').onclick = () => ouvrirChoix($('choix').hidden);
  $('choix-fermer').onclick = () => ouvrirChoix(false);
  $('prise-suivante').onclick = () => { const l = parDate(); allerVoir(l[(l.indexOf(epinglee) + 1) % l.length]); };
  $('prise-plus').onclick = () => deplier(!$('prise').classList.contains('ouverte'));
  $('prise-fermer').onclick = () => epingler(null);

  function placer(m) {
    P.x = m.x; P.z = m.z; P.cap = m.cap || 0; P.tang = 0; P.vit = 0; P.roulis = 0;
    P.y = m.y || melange(sol(P.x, P.z), 0, .4) * EXAG_POISSON;
    camPrete = false; situerZone(true);
    habitants.forEach(a => { a.ne = a.mange = a.vise = false; }); repas.attaquer(null);
  }
  function lancerVisite(depuisIci) {
    epingler(null);
    let s = 0;
    if (depuisIci) {   // rejoint le circuit au plus près
      let best = 1e9;
      for (let i = 0; i < 300; i++) { circuit.getPointAt(i / 300, V1); const d = (V1.x - P.x) ** 2 + (V1.z - P.z) ** 2; if (d < best) { best = d; s = i / 300; } }
    }
    guide = { s: s * longueur, accroche: depuisIci ? 0 : 1 };
    $('b-visite').setAttribute('aria-pressed', 'true');
    if (!depuisIci) { circuit.getPointAt(0, V1); circuit.getTangentAt(0, D); placer({ x: V1.x, z: V1.z, cap: Math.atan2(D.z, D.x) }); }
  }
  function arreterVisite() {
    if (!guide) return;
    guide = null; $('b-visite').setAttribute('aria-pressed', 'false');
    astucePoisson('À vous de nager !', 2500);
  }
  // Se nourrir : toucher une proie proche
  let repasFaits = 0, conseille = null;
  const repas = creerRepas({ mat, cam, habitants, menuFretin, faune, peche, moi: () => ({ espece: monEspece, taille: maTaille() }), mange(nom, n) {
    repasFaits += n;
    const bouts = ['Miam !', nom, n > 1 ? `× ${n}` : '', `Repas : ${repasFaits}`].filter(Boolean).map(t => { const s = document.createElement('span'); s.textContent = t; return s; });
    astucePoisson('', 2600); $('astuce-poisson').replaceChildren(...bouts.flatMap((s, i, l) => (i ? [i === l.length - 1 ? ' · ' : ' ', s] : [s])));
  } });
  repas.vue.visible = false; scene.add(repas.vue);
  /** Au premier passage près d'une proie, dit comment la manger. */
  function conseiller() {
    if (conseille === monEspece || guide || epinglee || !$('astuce-poisson').classList.contains('finie') || !repas.proche(P)) return;
    conseille = monEspece; astucePoisson(CARNASSIERS.includes(monEspece) ? 'Touchez un petit poisson pour le croquer' : 'Touchez une écrevisse ou une bouillette pour la manger', 4500);
  }
  let minuterie;
  function astucePoisson(texte, duree) {
    const a = $('astuce-poisson'); a.textContent = texte; a.classList.remove('finie');
    clearTimeout(minuterie); minuterie = setTimeout(() => a.classList.add('finie'), duree);
  }

  const vueCarte = { pos: new Vector3(), cible: new Vector3(), ok: false };
  function changerMode(m, mise, prise) {
    if (m === mode) return;
    $('fondu').classList.add('plein');
    setTimeout(() => {
      if (mode === 'carte') { vueCarte.pos.copy(cam.position); vueCarte.cible.copy(orbite.target); vueCarte.ok = true; }
      mode = m; document.body.dataset.mode = m;
      const sous = m === 'poisson';
      $('b-carte').setAttribute('aria-pressed', !sous); $('b-poisson').setAttribute('aria-pressed', sous);
      sousEau.forEach(o => { o.visible = sous; });
      moi.visible = sous && !oeil;
      tranche.visible = !sous; eau.visible = !sous && $('c-eau').checked;
      orbite.enabled = !sous; $('survol').hidden = true;
      U.uSous.value = sous ? 1 : 0;
      U.uExag.value = sous ? EXAG_POISSON : +$('exag').value;
      cam.near = sous ? .08 : 2; cam.far = sous ? 1200 : 4000;
      epingler(null); survolee = souris = null; ouvrirListe(false); ouvrirChoix(false); if (sous) { chargerPrises(); chargerClients(); } else prises.forEach(p => { if (p.mesh) p.mesh.visible = false; });
      touches.clear(); vise.tenu = null; vise.fin = 0; turbo = false;
      if (sous) {
        cam.fov = innerWidth < innerHeight ? 76 : 64;
        if (prise) allerVoir(prise); else if (mise) placer(mise); else if (calme) { placer(postes[0] ? postes[0].mise : { x: 0, z: 0 }); } else lancerVisite(false);
        if (!prise) {
        const aide = tactile ? 'Appuyez à gauche, à droite, en haut ou en bas pour nager par là' : 'Cliquez à gauche, à droite, en haut ou en bas (ou flèches du clavier) pour nager par là, Maj pour accélérer';
        astucePoisson(guide ? 'Visite guidée en cours. ' + aide : aide, 8000);
        }
      } else {
        guide = null; $('b-visite').setAttribute('aria-pressed', 'false');
        cam.fov = 45;
        if (vueCarte.ok) { cam.position.copy(vueCarte.pos); orbite.target.copy(vueCarte.cible); } else cadrer();
        orbite.update();
      }
      cam.updateProjectionMatrix();
      decaleX = decaleY = 0; cam.clearViewOffset();
      history.replaceState(null, '', prise ? (prise.client ? '#clone-' + prise.client.id : '#prise-' + prise.id) : sous ? '#poisson' : location.pathname + location.search);
      setTimeout(() => $('fondu').classList.remove('plein'), 60);
    }, 360);
  }
  // sur téléphone, le panneau et le menu sont repliés : un seul ouvert à la fois
  const ouvrir = (boite, bouton, oui) => { $(boite).classList.toggle('ouvert', oui); $(bouton).setAttribute('aria-expanded', oui); };
  $('b-bord').onclick = () => { ouvrir('bord', 'b-bord', !$('bord').classList.contains('ouvert')); ouvrir('actions', 'b-menu', false); };
  $('b-menu').onclick = () => { ouvrir('actions', 'b-menu', !$('actions').classList.contains('ouvert')); ouvrir('bord', 'b-bord', false); };
  $('actions').addEventListener('click', e => { if (e.target.closest('button') !== $('b-menu')) ouvrir('actions', 'b-menu', false); });
  toile.addEventListener('pointerdown', () => ouvrir('actions', 'b-menu', false));      // le plan, lui, reste ouvert pendant la nage
  $('b-carte').onclick = () => changerMode('carte');
  $('b-poisson').onclick = () => changerMode('poisson');
  $('b-visite').onclick = () => (guide ? arreterVisite() : lancerVisite(true));
  $('b-oeil').onclick = () => { oeil = !oeil; moi.visible = !oeil; camPrete = false; $('b-oeil').setAttribute('aria-pressed', oeil); };

  // Commandes : appui sur l'image ou sur les flèches, clavier (touches physiques, donc ZQSD en AZERTY)
  const touches = new Set();
  let turbo = false;
  const UTILES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'];
  addEventListener('keydown', e => {
    if (mode !== 'poisson' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && !$('liste').hidden) return ouvrirListe(false);
    if (e.target.closest && e.target.closest('input')) return;
    if (e.code === 'Space' && e.target.closest && e.target.closest('button')) return;
    if (e.key === 'Escape') return epinglee ? epingler(null) : changerMode('carte');
    if (e.key === 'Shift') turbo = true;
    if (UTILES.includes(e.code)) { e.preventDefault(); if (epinglee) epingler(null); touches.add(e.code); arreterVisite(); }
  });
  addEventListener('keyup', e => { touches.delete(e.code); if (e.key === 'Shift') turbo = false; });
  addEventListener('blur', () => { touches.clear(); turbo = false; });
  // Appuyer sur l'image : la carpe nage vers l'endroit touché (gauche, droite, haut, bas), tant qu'on appuie
  const vise = { x: 0, y: 0, tenu: null, fin: 0 };
  const versPointeur = e => {
    const zone = v => Math.sign(v) * borne((Math.abs(v) - .07) / .6, 0, 1);
    vise.x = zone((e.clientX / innerWidth - .5) * 2); vise.y = zone((.5 - e.clientY / innerHeight) * 2);
  };
  const lacher = id => { if (vise.tenu === id) { vise.tenu = null; vise.fin = Math.max(performance.now(), vise.debut + 600); } };   // un simple clic suffit à donner un coup de nageoire
  toile.addEventListener('pointerdown', e => {
    if (mode !== 'poisson' || vise.tenu !== null) return;
    const p = priseSous(e.clientX, e.clientY, e.pointerType === 'touch' ? 14 : 0);   // sur une vraie prise : sa fiche ; ailleurs : on nage
    if (p) return epingler(p);
    if (epinglee) epingler(null);
    if (!$('liste').hidden) ouvrirListe(false);
    const proie = repas.proieSous(e.clientX, e.clientY, e.pointerType === 'touch' ? 12 : 0);
    if (proie) { arreterVisite(); return repas.attaquer(proie); }
    if (repas.trop(e.clientX, e.clientY)) astucePoisson('Trop gros pour vous !', 1800);
    toile.setPointerCapture(e.pointerId); arreterVisite(); versPointeur(e); vise.tenu = e.pointerId; vise.debut = performance.now();
  });
  toile.addEventListener('pointermove', e => { if (vise.tenu === e.pointerId) versPointeur(e); souris = e.pointerType === 'touch' || vise.tenu !== null ? null : { x: e.clientX, y: e.clientY }; });
  toile.addEventListener('pointerleave', () => { souris = null; });
  for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, e => lacher(e.pointerId));
  document.querySelectorAll('#fleches button').forEach(b => {
    const [x, y] = b.dataset.dir.split(',').map(Number);
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); if (epinglee) epingler(null); arreterVisite(); Object.assign(vise, { x, y, tenu: 'f' + e.pointerId, debut: performance.now() }); });
    for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, e => lacher('f' + e.pointerId));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); arreterVisite(); Object.assign(vise, { x, y, tenu: null, fin: performance.now() + 700 }); } });
  });
  {
    const v = $('b-turbo');
    v.addEventListener('pointerdown', e => { v.setPointerCapture(e.pointerId); arreterVisite(); turbo = true; });
    for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, () => { turbo = false; });
    v.addEventListener('contextmenu', e => e.preventDefault());
  }

  // Plan du lac, avec la position du poisson
  const mini = $('mini'), gm = mini.getContext('2d'), fondMini = plan();
  mini.width = nu; mini.height = nv;
  mini.addEventListener('click', e => {
    const r = mini.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - .5) * LX, z = ((e.clientY - r.top) / r.height - .5) * LZ;
    arreterVisite(); placer(-sol(x, z) > LIMITE + .4 ? { x, z, cap: P.cap } : versLeLarge(x, z, 2));
  });
  function dessinerMini() {
    gm.clearRect(0, 0, nu, nv); gm.drawImage(fondMini, 0, 0);
    limites.tracer(gm, p => [(p.x + LX / 2) / pas, (p.z + LZ / 2) / pas], zoneIci);
    if (decor) { gm.fillStyle = '#4d7a2c'; decor.objets.forEach(o => { gm.beginPath(); gm.arc((o.x + LX / 2) / pas, (o.z + LZ / 2) / pas, 5, 0, 7); gm.fill(); }); }
    gm.fillStyle = '#f6f0e4'; gm.strokeStyle = '#12302a';
    postes.forEach(p => { gm.beginPath(); gm.arc((p.x + LX / 2) / pas, (p.z + LZ / 2) / pas, 8, 0, 7); gm.fill(); gm.lineWidth = 3; gm.stroke(); });
    gm.fillStyle = '#f2a541'; prises.forEach(p => { gm.beginPath(); gm.arc((p.cx + LX / 2) / pas, (p.cz + LZ / 2) / pas, 6, 0, 7); gm.fill(); });
    limites.numeroter(gm, p => [(p.x + LX / 2) / pas, (p.z + LZ / 2) / pas], zoneIci);
    gm.save(); gm.translate((P.x + LX / 2) / pas, (P.z + LZ / 2) / pas); gm.rotate(P.cap);
    gm.beginPath(); gm.moveTo(30, 0); gm.lineTo(-18, -18); gm.lineTo(-9, 0); gm.lineTo(-18, 18); gm.closePath();
    gm.fillStyle = '#f2a541'; gm.lineWidth = 5; gm.fill(); gm.stroke(); gm.restore();
  }

  function ecartAngle(a, b) { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }

  function nager(dt) {
    const k = c => (touches.has(c) ? 1 : 0);
    let vire = 0;
    if (guide) {
      const v = epinglee || survolee ? 0 : turbo ? 15 : 7.5;   // la visite s'arrête devant la prise qu'on regarde
      guide.s = (guide.s + v * dt) % longueur; guide.accroche = Math.min(1, guide.accroche + dt / 6);
      circuit.getPointAt(guide.s / longueur, V1);
      const f = guide.accroche >= 1 ? 1 : 1 - Math.pow(1 - guide.accroche, 8 * dt);
      const ax = P.x, az = P.z;
      P.x = melange(P.x, V1.x, f); P.z = melange(P.z, V1.z, f);
      circuit.getPointAt(((guide.s + 7) % longueur) / longueur, V1);
      const cap = Math.atan2(V1.z - P.z, V1.x - P.x); vire = ecartAngle(P.cap, cap);
      P.cap += vire * Math.min(1, dt * 2.2);
      const s0 = sol(P.x, P.z), s1 = sol(V1.x, V1.z), h = Math.max(s0, s1), onde = .5 + .5 * Math.sin(guide.s * .021);
      const but = Math.min(melange(h, 0, .16 + .26 * onde) * EXAG_POISSON, -1.1), avant = P.y;
      P.y += (but - P.y) * Math.min(1, dt * .8);
      const av = Math.hypot(P.x - ax, P.z - az) || 1e-3;
      P.tang += (borne(Math.atan2(P.y - avant, av), -.5, .5) - P.tang) * Math.min(1, dt * 2);
      P.vit = v;
    } else {
      const appuie = vise.tenu !== null || performance.now() < vise.fin;
      const h = k('ArrowRight') - k('ArrowLeft'), v = k('ArrowUp') - k('ArrowDown');
      vire = borne(h + k('KeyD') - k('KeyA') + (appuie ? vise.x : 0), -1, 1);
      const monte = borne(v + (appuie ? vise.y : 0), -1, 1);
      if (repas.enChasse) vire = repas.chasser(P, dt, ALLURES[monEspece][1]);
      else {
        P.cap += vire * dt * 1.45 * Math.min(1.15, ALLURES[monEspece][0]);
        P.tang += (monte * .8 - P.tang) * Math.min(1, dt * (monte ? 3 : 1.6));
        const av = appuie || h || v ? 1 : k('KeyW') - k('KeyS') * .5;
        const [allure, pointe] = ALLURES[monEspece], but = turbo ? 16 * pointe : av * 6.5 * allure;
        P.vit += (but - P.vit) * Math.min(1, dt * 2.6 * pointe);
      }
      const ct = Math.cos(P.tang), dx = Math.cos(P.cap) * ct * P.vit * dt, dz = Math.sin(P.cap) * ct * P.vit * dt;
      const libre = (x, z) => sol(x, z) < -LIMITE;
      if (libre(P.x + dx, P.z + dz)) { P.x += dx; P.z += dz; }        // sinon, glisse le long de la berge
      else if (libre(P.x + dx, P.z)) P.x += dx;
      else if (libre(P.x, P.z + dz)) P.z += dz;
      P.y += Math.sin(P.tang) * P.vit * dt + (k('Space') - k('KeyC')) * 3 * dt;
    }
    const b = sol(P.x, P.z) * EXAG_POISSON;
    P.y = Math.max(b + .55, Math.min(P.y, -.5));
    contourner();
    P.roulis += (borne(vire, -1, 1) * .3 - P.roulis) * Math.min(1, dt * 3);
    P.phase += dt * (2.6 + Math.abs(P.vit) * .75);
  }

  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YZX'), S = new Vector3();
  function poser(m, i, x, y, z, cap, tang, roulis, taille, phase, ampl, teinte) {
    E.set(roulis, -cap, tang); Q.setFromEuler(E);
    m.setMatrixAt(i, M.compose(V1.set(x, y, z), Q, S.setScalar(taille)));
    const a = m.geometry.attributes.nage.array; a[i * 2] = phase; a[i * 2 + 1] = ampl;
    if (teinte) m.geometry.attributes.teinte.array.set(teinte, i * 3);
  }
  function animerAutres(dt) {
    for (const e in bancs) bancs[e].count = 0;
    habitants.forEach(a => {
      const l = a.lieu;
      if (l && Math.hypot(l.x - P.x, l.z - P.z) > VISI + 26) { a.ne = a.mange = a.vise = false; return; }
      if (a.mange && l) return;      // avalé : sa place reste vide jusqu'au prochain passage
      let d = Math.hypot(a.x - P.x, a.z - P.z);
      if (!a.ne || (!l && d > VISI + 14)) {
        const premier = !a.ne && !a.mange;
        a.ne = false;
        for (let e = 0; e < 8 && !a.ne; e++) {   // les habitants naissent chez eux, les carpes de passage dans la brume
          const g = l ? Math.random() * 6.3 : P.cap + (Math.random() - .5) * (premier ? 5 : 2.4);
          const r = l ? Math.sqrt(Math.random()) * a.r : premier ? 9 + Math.random() * 36 : VISI - 4 + Math.random() * 14;
          const x = (l || P).x + Math.cos(g) * r, z = (l || P).z + Math.sin(g) * r;
          if (sol(x, z) < -1.5) { a.x = x; a.z = z; a.y = Math.min(sol(x, z) * EXAG_POISSON + a.alt, -.6); a.ne = true; a.mange = a.vise = false; }
        }
        if (!a.ne) return;
        d = Math.hypot(a.x - P.x, a.z - P.z);
      }
      a.vire += (Math.random() - .5) * dt * 2.4; a.vire *= 1 - dt * .6; a.cap += a.vire * dt;
      if (l) {   // rentre vers son coin quand il s'en éloigne
        const loin = Math.hypot(a.x - l.x, a.z - l.z) / a.r;
        if (loin > .7) a.cap += ecartAngle(a.cap, Math.atan2(l.z - a.z, l.x - a.x)) * dt * borne(loin - .4, 0, 1.4);
      }
      if (epinglee && Math.hypot(a.x - epinglee.x, a.z - epinglee.z) < 3.2) a.cap += ecartAngle(a.cap, Math.atan2(a.z - epinglee.z, a.x - epinglee.x)) * dt * 3;
      const peur = d < 2.6 && !a.vise;
      if (peur) a.cap += ecartAngle(a.cap, Math.atan2(a.z - P.z, a.x - P.x)) * dt * 2.5;
      const v = peur ? 4 : a.E.vit * (.75 + .35 * Math.sin(a.phase * .11 + a.taille * 9)); a.vit += (v - a.vit) * dt * 2;
      const nx = a.x + Math.cos(a.cap) * a.vit * dt, nz = a.z + Math.sin(a.cap) * a.vit * dt;
      if (sol(a.x + Math.cos(a.cap) * 5, a.z + Math.sin(a.cap) * 5) > -1.6) a.cap += dt * 1.6;
      if (sol(nx, nz) < -1.3) { a.x = nx; a.z = nz; }
      const h = sol(a.x, a.z) * EXAG_POISSON, avant = a.y;
      a.y += (Math.min(h + a.alt, -.6) - a.y) * dt; a.y = Math.max(a.y, h + .16 * a.taille);
      const tang = borne((a.y - avant) / Math.max(.3, a.vit) / Math.max(dt, .001), -.35, .35);
      a.tang = (a.tang || 0) + (tang - (a.tang || 0)) * Math.min(1, dt * 2);
      a.phase += dt * (1.6 + a.vit * 1.5) / Math.sqrt(a.taille); a.d = d;
      if (epinglee && Math.hypot(a.x - epinglee.x, a.z - epinglee.z) < 4.5) return;   // dégage la vue
      const m = bancs[a.espece];
      poser(m, m.count++, a.x, a.y, a.z, a.cap, a.tang, 0, a.taille, a.phase, .8, a.teinte);
    });
    for (const e in bancs) { const m = bancs[e]; m.instanceMatrix.needsUpdate = m.geometry.attributes.nage.needsUpdate = m.geometry.attributes.teinte.needsUpdate = true; }
  }

  // Nom des espèces les plus proches, une étiquette par espèce
  const noms = Array.from({ length: 3 }, () => { const s = document.createElement('span'); s.className = 'espece'; s.style.visibility = 'hidden'; $('etiquettes').append(s); return s; });
  function nommer() {
    const proches = {};
    if (mode === 'poisson' && !epinglee) [...habitants, ...faune.betes, ...menuFretin.betes, ...peche.betes, ...surface.betes].forEach(a => { if (a.ne && a.d < 13 && (!proches[a.espece] || a.d < proches[a.espece].d)) proches[a.espece] = a; });
    const places = [], vus = Object.values(proches).sort((a, b) => a.d - b.d).filter(a => {
      V1.set(a.x, a.y + a.taille * .24 + .12, a.z).project(cam);
      a.px = (V1.x + 1) * innerWidth / 2; a.py = (1 - V1.y) * innerHeight / 2;
      return V1.z < 1 && Math.abs(V1.x) < .92 && V1.y < .6 && V1.y > -.8 && !prises.some(p => p.ecran && Math.abs(p.ecran.h.x - a.px) < 110 && Math.abs(p.ecran.h.y - 6 - a.py) < 26) && !(decor && decor.objets.some(o => o.ecran && Math.abs(o.ecran.x - a.px) < 120 && Math.abs(o.ecran.y - a.py) < 24)) && !(ecranLimite && Math.abs(ecranLimite.x - a.px) < 150 && Math.abs(ecranLimite.y - a.py) < 24) && !places.some(q => Math.abs(q.px - a.px) < 120 && Math.abs(q.py - a.py) < 20) && places.push(a);
    });
    noms.forEach((s, i) => {
      const a = vus[i];
      s.style.visibility = a ? 'visible' : 'hidden';
      if (a) { s.textContent = a.E.nom; s.style.transform = `translate(${a.px.toFixed(1)}px,${a.py.toFixed(1)}px) translate(-50%,-100%)`; s.style.opacity = borne((13 - a.d) / 3, 0, 1); }
    });
  }

  /** Devant une prise : gros plan de profil, avec un léger va-et-vient pour voir son volume. */
  let cotePrise = 1, decaleX = 0, decaleY = 0, tPrise = 0;
  const petit = matchMedia('(max-width:640px), (max-height:480px)');
  function gros(p, cote, a = 0) {
    const g = p.cap + cote * (Math.PI / 2 + a), D = p.taille * (innerWidth < innerHeight ? 1.4 : 1.08) + .15;
    return V1.set(p.x + Math.cos(g) * D, p.y + p.taille * .12, p.z + Math.sin(g) * D);
  }
  function cameraPoisson(dt) {
    const cap = P.cap, tang = P.tang, ct = Math.cos(tang);
    const fx = Math.cos(cap) * ct, fy = Math.sin(tang), fz = Math.sin(cap) * ct;
    const W = innerWidth, H = innerHeight, fiche = epinglee && petit.matches && W < H ? $('prise').getBoundingClientRect().top : 0;
    // le poisson se place au milieu de l'espace que laisse la fiche
    const bx = epinglee && W >= H ? W * .1 : 0, by = !epinglee || W >= H ? 0 : fiche ? H / 2 - (70 + fiche) / 2 : H * .12;
    if (decaleX !== bx || decaleY !== by) {
      const k = camPrete ? 1 - Math.exp(-dt * 5) : 1, vers = (v, b) => (Math.abs(b - v) < .5 ? b : melange(v, b, k));
      decaleX = vers(decaleX, bx); decaleY = vers(decaleY, by);
      if (decaleX || decaleY) cam.setViewOffset(W, H, decaleX, decaleY, W, H); else cam.clearViewOffset();
    }
    if (epinglee) {
      const p = epinglee; tPrise += dt;
      gros(p, cotePrise, calme ? .25 : Math.sin(tPrise * .45) * .55);
      V1.y = Math.max(V1.y, sol(V1.x, V1.z) * EXAG_POISSON + .3);
      if (!camPrete) camP.copy(V1); else camP.lerp(V1, 1 - Math.exp(-dt * 4));
      cam.position.copy(camP);
      viseP.lerp(V1.set(p.x, p.y, p.z), camPrete ? 1 - Math.exp(-dt * 6) : 1);
    } else if (oeil) {
      cam.position.set(P.x + Math.cos(P.cap) * .7, P.y + .12, P.z + Math.sin(P.cap) * .7);
      viseP.set(cam.position.x + fx, cam.position.y + fy, cam.position.z + fz);
    } else {
      const R = 3.9 * borne(maTaille() / 1.7, .72, 1.5);
      V1.set(P.x - fx * R, P.y - fy * R + 1.05, P.z - fz * R);
      V1.y = borne(V1.y, sol(V1.x, V1.z) * EXAG_POISSON + .6, Math.max(-.22, sol(V1.x, V1.z) * EXAG_POISSON + .6));
      if (!camPrete) camP.copy(V1); else camP.lerp(V1, 1 - Math.exp(-dt * 9));
      cam.position.copy(camP);
      viseP.set(P.x + fx * 3, P.y + fy * 3 + .35, P.z + fz * 3);
    }
    camPrete = true;
    cam.lookAt(viseP);
    U.uCamProf.value = Math.max(0, -cam.position.y / EXAG_POISSON);
    dome.position.copy(cam.position);
    plafond.position.set(cam.position.x, 0, cam.position.z);
  }

  let dernierHud = 0;
  function tableau(t) {
    if (t - dernierHud < .12) return;
    dernierHud = t;
    $('m-prof').textContent = $('r-prof').textContent = metres(-P.y / EXAG_POISSON);
    $('m-fond').textContent = metres(-sol(P.x, P.z));
    let pr = null, dm = 60;
    postes.forEach(p => { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < dm) { dm = d; pr = p; } });
    const ici = lieux.find(l => Math.hypot(l.x - P.x, l.z - P.z) < 16);
    $('m-lieu').textContent = [ici && NOMS_LIEUX[ici.type], pr ? `${pr.nom}, à ${Math.round(dm)} m` : ici ? '' : 'Au large'].filter(Boolean).join(' · ');
    dessinerMini();
  }

  function etiquettes() {
    const sous = mode === 'poisson';
    postes.forEach(p => {
      const y = sous ? -1.2 : 1.4 * U.uExag.value + 4;
      const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z);
      V1.set(p.x, y, p.z).project(cam);
      const vu = V1.z < 1 && Math.abs(V1.x) < 1.05 && Math.abs(V1.y) < 1.05 && (!sous || d < VISI);
      p.el.style.visibility = vu ? 'visible' : 'hidden';
      if (vu) p.el.style.transform = `translate(${((V1.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - V1.y) * innerHeight / 2).toFixed(1)}px) translate(-50%,-50%)`;
      if (p.sous !== sous) { p.sous = sous; p.el.textContent = sous ? p.nom : p.id; p.el.tabIndex = sous ? -1 : 0; }
      p.el.style.opacity = sous ? borne((VISI - d) / 14, 0, 1) : 1;
    });
  }

  function taille() {
    rendu.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight;
    if (mode === 'poisson') cam.fov = innerWidth < innerHeight ? 76 : 64;
    cam.updateProjectionMatrix();
    plancton.material.uniforms.uPx.value = rendu.getPixelRatio();
  }
  let orient = innerWidth < innerHeight;
  addEventListener('resize', () => { taille(); const o = innerWidth < innerHeight; if (o !== orient) { orient = o; vueCarte.ok = false; if (mode === 'carte') cadrer(); } });

  function image(dt, t) {
    U.uT.value = t;
    if (mode === 'carte') orbite.update(dt);
    else {
      nager(dt); tapis.animer(P); animerAutres(dt); { const gene = epinglee && ((x, z) => Math.hypot(x - epinglee.x, z - epinglee.z) < 4.5); faune.animer(dt, P, gene); menuFretin.animer(dt, P, gene); peche.animer(dt, P, gene); surface.animer(dt, P); } animerPrises(dt); repas.animer(dt); cameraPoisson(dt);
      moi.visible = !oeil && !epinglee;
      poser(moi, 0, P.x, P.y, P.z, P.cap, P.tang, P.roulis, maTaille(), P.phase, (.55 + Math.min(.6, Math.abs(P.vit) / 14)) * (ALLURES[monEspece][0] < .9 ? .6 : 1));   // les longs poissons ondulent moins
      moi.instanceMatrix.needsUpdate = true; moi.geometry.attributes.nage.needsUpdate = true;
      situerZone(); tableau(t); conseiller();
    }
    cam.updateMatrixWorld();
    if (decor) decor.montrer(mode === 'poisson', P.x, P.z, VISI, U.uExag.value);
    etiquettes(); annoncerLimite(); nommer(); situerPrises(); nommerDecor();
    rendu.render(scene, cam);
  }

  /** Planche des espèces, de profil (contrôle visuel, page ouverte avec ?test). */
  function figer(liste) {
    for (const e in bancs) bancs[e].count = 0;
    U.uCamProf.value = 1; cam.position.set(0, -1, 0); cam.position.y = -2.3; cam.lookAt(0, -2.3, -10); cam.updateMatrixWorld(); moi.visible = fond.visible = herbes.visible = false;
    liste.forEach((e, i) => poser(bancs[e], bancs[e].count++, (i % 3 - 1) * 1.9, -1.1 - (i / 3 | 0) * .8, -3.3, -.25, 0, 0, 1.6, 1.2, .5, ESPECES[e].teintes[0]));
    for (const e in bancs) for (const a of [bancs[e].instanceMatrix, bancs[e].geometry.attributes.nage, bancs[e].geometry.attributes.teinte]) a.needsUpdate = true;
    rendu.render(scene, cam);
  }

  taille(); cadrer();
  $('astuce-carte').textContent = tactile ? 'Un doigt pour tourner, deux pour zoomer. Touchez le fond pour lire la profondeur.' : 'Glissez pour tourner, molette pour zoomer. Cliquez sur le fond pour y plonger.';
  let avant = performance.now(), t = 0;
  let lent = 0, vues = 0;     // si l'appareil peine (moins de 40 images/s), on baisse la finesse de l'image
  function boucle(ms) {
    const ecoule = ms - avant, dt = Math.min(.05, ecoule / 1000); avant = ms; t += dt;
    if (ecoule < 250) { lent += ecoule; vues++; }
    if (vues === 45) {
      const pr = rendu.getPixelRatio();
      if (lent / vues > 25 && pr > .7) { rendu.setPixelRatio(Math.max(.7, pr * .8)); taille(); }
      lent = vues = 0;
    }
    image(dt, t);
    requestAnimationFrame(boucle);
  }
  chargerDecor();
  const suivre = () => {
    const el = /^#decor-([a-z0-9]{6})$/.exec(location.hash);      // lien direct vers un élément du décor
    if (el) {
      chargerDecor().then(() => {
        const o = decor.objets.find(q => q.id === el[1]), ici = o && devantDecor(o);
        if (mode === 'poisson') { if (ici) { arreterVisite(); placer(ici); } } else changerMode('poisson', ici);
      });
      return;
    }
    const an = /^#animal-([a-z]+)$/.exec(location.hash);      // lien direct vers une écrevisse, une tortue, une anguille ou un banc
    if (an && Object.hasOwn({ ...FAUNE, ...BANCS }, an[1])) { const ici = devantBete(an[1]); if (mode === 'poisson') { arreterVisite(); placer(ici); } else changerMode('poisson', ici); return; }
    const pe = /^#(peche|surface)-([a-z]+)$/.exec(location.hash);      // lien direct vers une scène de pêche ou la vie en surface
    if (pe && Object.hasOwn(pe[1] === 'peche' ? PECHE : SURFACE, pe[2])) { const ici = (pe[1] === 'peche' ? peche : surface).devant(pe[2]); if (mode === 'poisson') { arreterVisite(); placer(ici); } else changerMode('poisson', ici); return; }
    const c = /^#(?:clone-([a-z0-9]{16})|prise-(\d+))$/.exec(location.hash);      // lien direct vers une prise
    if (c) {
      chargerClients().then(() => {
        const p = prises.find(q => (c[1] ? q.client && q.client.id === c[1] : !q.client && q.id === +c[2]));
        if (p && mode === 'poisson') allerVoir(p); else changerMode('poisson', null, p);
        if (!p) setTimeout(() => astucePoisson('Cette prise n\'est pas encore en ligne : elle apparaîtra dès que le lac l\'aura validée.', 9000), 800);
      });
      return;
    }
    const veut = location.hash === '#poisson' ? 'poisson' : 'carte'; if (veut !== mode) changerMode(veut); };
  addEventListener('hashchange', suivre);
  if (new URLSearchParams(location.search).has('test')) window.lac3d = { surface, peche, tapis, faune, menuFretin, limites, get decor() { return decor; }, devantDecor, prises, bancs, repas, get moi() { return moi; }, changerPoisson, allerVoir, priseSous, image, figer, lieux, habitants, vise, pas: nager, P, sol, postes, circuit, changerMode, placer, arreterVisite, cam, get guide() { return guide; } };
  else requestAnimationFrame(boucle);
  suivre();
  $('attente').classList.add('fini');
}

async function lire(nom) {
  const r = await fetch(new URL(nom + '?v=20261224l', import.meta.url));
  if (!r.ok) throw new Error(nom + ' : HTTP ' + r.status);
  return r;
}
function css(c) { return `rgb(${c.map(v => Math.round(v * 255)).join(',')})`; }
