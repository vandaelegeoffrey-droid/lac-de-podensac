// ================================================================
// Carte 3D des fonds du lac (carte-3d.html)
//  - « Carte 3D » : maquette du relief vue d'en haut
//  - « Sous l'eau » : visite dans la peau d'une carpe
// Relief : fonds.bin, fabriqué par outils/bathymetrie.py à partir du
// relevé bathymétrique. Repère : x = axe du lac (≈ est), z ≈ sud, y = haut.
// ================================================================
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, PlaneGeometry, ShaderMaterial,
  Mesh, InstancedMesh, InstancedBufferAttribute, Points, Vector3, Matrix4, Quaternion, Euler,
  CatmullRomCurve3, DoubleSide, BackSide, SphereGeometry, OrbitControls,
} from './three-r188.min.js';

const $ = id => document.getElementById(id);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const melange = (a, b, t) => a + (b - a) * t;
const metres = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m';
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tactile = matchMedia('(pointer: coarse)').matches;

const EXAG_POISSON = 2;     // sous l'eau, relief doublé pour que les cassures se voient
const VISI = 46;            // distance (m) où l'eau devient opaque
const LIMITE = 1.1;         // profondeur minimale où le poisson peut aller

// Couleurs du fond selon la profondeur (0 à 8,5 m), du sable au bleu profond
const RAMPE = [[0, '#f3e3b0'], [1.7, '#dcd98d'], [3.2, '#9fcf8c'], [4.7, '#4fb596'], [6.1, '#2389a0'], [7.4, '#1d5a93'], [8.6, '#1a2f6e']];
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function couleurProf(p) {
  for (let i = 1; i < RAMPE.length; i++) {
    if (p <= RAMPE[i][0] || i === RAMPE.length - 1) {
      const t = borne((p - RAMPE[i - 1][0]) / (RAMPE[i][0] - RAMPE[i - 1][0]), 0, 1);
      const a = rvb(RAMPE[i - 1][1]), b = rvb(RAMPE[i][1]);
      return a.map((v, k) => melange(v, b[k], t));
    }
  }
}

const GLSL_BRUIT = `
  // tirage en entiers : la version flottante laissait des carreaux visibles sur certaines cartes graphiques (Adreno)
  float h21(vec2 p){ uvec2 q=uvec2(ivec2(floor(p+.5))); uint n=(q.x*1597334677u)^(q.y*3812015801u);
    n=(n^(n>>15u))*2246822519u; n^=n>>13u; return float(n&0xffffffu)/16777215.; }
  float bruit(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return bruit(p)*.5+bruit(p*2.03+7.)*.27+bruit(p*4.1+3.)*.15+bruit(p*8.3)*.08; }`;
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
  a.href = 'images/bathymetrie-lac.jpg';
  a.textContent = 'Voir le relevé en image';
  p.append(a);
});

async function demarrer() {
  const [meta, tampon] = await Promise.all([
    lire('fonds.json').then(r => r.json()), lire('fonds.bin').then(r => r.arrayBuffer()),
  ]);
  const { nu, nv, pas } = meta;
  const brut = new Int16Array(tampon);
  if (brut.length !== nu * nv) throw new Error('fonds.bin ne correspond pas à fonds.json');
  const H = Float32Array.from(brut, v => v / 100);
  const LX = (nu - 1) * pas, LZ = (nv - 1) * pas;

  /** Altitude du sol en mètres (négative sous l'eau), sans accentuation. */
  function sol(x, z) {
    const u = borne((x + LX / 2) / pas, 0, nu - 1.001), v = borne((z + LZ / 2) / pas, 0, nv - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nu + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + nu] * (1 - a) + H[k + nu + 1] * a) * b;
  }
  function depuisGPS(lat, lng) {
    const e = (lng - meta.lng0) * meta.kx, s = -(lat - meta.lat0) * meta.ky, [ax, ay] = meta.axe;
    return { x: e * ax + s * ay - meta.u0 - LX / 2, z: -e * ay + s * ax - meta.v0 - LZ / 2 };
  }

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
          c*=exp(-d*vec3(.13,.05,.065)*.75);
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

  // ── Carpes ───────────────────────────────────────────────────
  const geoCarpe = fabriquerCarpe();
  const matCarpe = mat({
    side: DoubleSide,
    vertexShader: `
      attribute vec3 teinte; attribute vec2 nage; attribute float nageoire; uniform float uT;
      varying vec3 vL,vN,vP,vTe; varying float vF;
      void main(){ vec3 p=position; float q=.5-p.x; p.z+=sin(nage.x-q*4.6)*nage.y*q*q*.34;
        vL=position; vF=nageoire; vTe=teinte; vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vP=w.xyz;
        vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uCamProf; varying vec3 vL,vN,vP,vTe; varying float vF; ${GLSL_BRUIT}${GLSL_EAU}
      void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
        vec3 c=mix(vTe*vec3(1.35,1.3,1.1)+.1,vTe*.5,smoothstep(-.09,.13,vL.y));
        if(vF<.5){ vec2 e=vec2(vL.x*34.,vL.y*34.); e.x+=.5*mod(floor(e.y),2.); vec2 g=fract(e)-.5;
            float ecaille=smoothstep(.2,.62,length(g+vec2(.12,0.))); c*=1.-.32*ecaille*smoothstep(.31,.24,vL.x);
            c*=1.-.35*smoothstep(.012,.0,abs(vL.x-.265+vL.y*vL.y*3.))*step(abs(vL.y),.1);
            float o=length(vec2(vL.x-.395,vL.y-.028)); c=mix(c,vec3(.75,.62,.28),smoothstep(.02,.016,o)); c=mix(c,vec3(.02),smoothstep(.013,.010,o));
        } else c*=.78+.07*sin(vL.y*130.+vL.x*60.);
        float l=.45+.65*max(0.,n.y*.75+.25)+.25*pow(max(0.,dot(n,normalize(vec3(-.3,.8,-.4)))),8.);
        c*=l; vec3 v=vP-cameraPosition; float r=length(v);
        c*=exp(vP.y/${EXAG_POISSON}.*vec3(.10,.03,.045)); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`,
  });
  const NC = tactile ? 26 : 40;
  const bancs = new InstancedMesh(geoCarpe.clone(), matCarpe, NC);
  const moi = new InstancedMesh(geoCarpe, matCarpe, 1);
  for (const [m, n] of [[bancs, NC], [moi, 1]]) {
    m.frustumCulled = false;
    m.geometry.setAttribute('teinte', new InstancedBufferAttribute(new Float32Array(n * 3), 3));
    m.geometry.setAttribute('nage', new InstancedBufferAttribute(new Float32Array(n * 2), 2));
  }
  moi.geometry.attributes.teinte.array.set([.80, .55, .24]);
  const TEINTES = [[.48, .40, .22], [.42, .37, .24], [.55, .45, .22], [.36, .34, .24], [.60, .50, .28], [.45, .38, .2]];
  const autres = Array.from({ length: NC }, (_, i) => {
    const koi = i % 13 === 5;
    bancs.geometry.attributes.teinte.array.set(koi ? [.92, .42, .14] : TEINTES[i % TEINTES.length], i * 3);
    return { x: 0, y: 0, z: 0, cap: 0, vire: 0, vit: 1, taille: .8 + Math.random() * 1, phase: Math.random() * 9, alt: .5 + Math.random() * 2.5, ne: false };
  });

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
  const sousEau = [dome, plafond, plancton, bancs, moi, herbes];
  sousEau.forEach(o => { o.visible = false; scene.add(o); });

  // ── Postes ───────────────────────────────────────────────────
  /** Avance du bord vers le large jusqu'à avoir assez d'eau. */
  function versLeLarge(x, z, prof, marge = 5) {
    const cx = borne(x, -LX * .36, LX * .36), cz = axeMilieu(cx);
    const n = Math.hypot(cx - x, cz - z) || 1, dx = (cx - x) / n, dz = (cz - z) / n;
    for (let r = 0; r < n; r += 1.5) if (-sol(x + dx * r, z + dz * r) >= prof) return { x: x + dx * (r + marge), z: z + dz * (r + marge), cap: Math.atan2(dz, dx) };
    return { x: cx, z: cz, cap: Math.atan2(dz, dx) };
  }
  function axeMilieu(x) {
    let a = null, b = null;
    for (let z = -LZ / 2; z <= LZ / 2; z += pas) if (sol(x, z) < -.5) { if (a === null) a = z; b = z; }
    return a === null ? 0 : (a + b) / 2;
  }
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
  const regard = { cap: 0, tang: 0, t: 0 };       // coup d'œil pendant la visite guidée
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
    const c = new CatmullRomCurve3(pts.map(p => new Vector3(p.x, 0, p.z)), true, 'centripetal');
    c.arcLengthDivisions = 600;
    return c;
  })();
  const longueur = circuit.getLength();

  function placer(m) {
    P.x = m.x; P.z = m.z; P.cap = m.cap || 0; P.tang = 0; P.vit = 0; P.roulis = 0;
    P.y = melange(sol(P.x, P.z), 0, .4) * EXAG_POISSON;
    regard.cap = regard.tang = 0; camPrete = false;
    autres.forEach(a => { a.ne = false; });
  }
  function lancerVisite(depuisIci) {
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
    P.cap += regard.cap; P.tang = borne(P.tang + regard.tang, -1.1, 1.1); regard.cap = regard.tang = 0;
    astucePoisson('À vous de nager !', 2500);
  }
  let minuterie;
  function astucePoisson(texte, duree) {
    const a = $('astuce-poisson'); a.textContent = texte; a.classList.remove('finie');
    clearTimeout(minuterie); minuterie = setTimeout(() => a.classList.add('finie'), duree);
  }

  const vueCarte = { pos: new Vector3(), cible: new Vector3(), ok: false };
  function changerMode(m, mise) {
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
      touches.clear(); manche.x = manche.y = 0; turbo = false;
      if (sous) {
        cam.fov = innerWidth < innerHeight ? 76 : 64;
        if (mise) placer(mise); else if (calme) { placer(postes[0] ? postes[0].mise : { x: 0, z: 0 }); } else lancerVisite(false);
        const aide = tactile ? 'Manette pour nager, glissez le doigt pour tourner' : 'Flèches ou ZQSD pour nager, souris glissée pour tourner, Maj pour accélérer';
        astucePoisson(guide ? 'Visite guidée en cours. ' + aide : aide, 8000);
      } else {
        guide = null; $('b-visite').setAttribute('aria-pressed', 'false');
        cam.fov = 45;
        if (vueCarte.ok) { cam.position.copy(vueCarte.pos); orbite.target.copy(vueCarte.cible); } else cadrer();
        orbite.update();
      }
      cam.updateProjectionMatrix();
      history.replaceState(null, '', sous ? '#poisson' : location.pathname + location.search);
      setTimeout(() => $('fondu').classList.remove('plein'), 60);
    }, 360);
  }
  $('b-carte').onclick = () => changerMode('carte');
  $('b-poisson').onclick = () => changerMode('poisson');
  $('b-visite').onclick = () => (guide ? arreterVisite() : lancerVisite(true));
  $('b-oeil').onclick = () => { oeil = !oeil; moi.visible = !oeil; camPrete = false; $('b-oeil').setAttribute('aria-pressed', oeil); };

  // Commandes : clavier (touches physiques, donc ZQSD en AZERTY), manette, glisser
  const touches = new Set(), manche = { x: 0, y: 0 };
  let turbo = false;
  const UTILES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'];
  addEventListener('keydown', e => {
    if (mode !== 'poisson' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' && e.target.closest && e.target.closest('button')) return;
    if (e.key === 'Escape') return changerMode('carte');
    if (e.key === 'Shift') turbo = true;
    if (UTILES.includes(e.code)) { e.preventDefault(); touches.add(e.code); arreterVisite(); }
  });
  addEventListener('keyup', e => { touches.delete(e.code); if (e.key === 'Shift') turbo = false; });
  addEventListener('blur', () => { touches.clear(); turbo = false; });
  let glisse = null;
  toile.addEventListener('pointerdown', e => { if (mode === 'poisson') { glisse = { id: e.pointerId, x: e.clientX, y: e.clientY }; toile.setPointerCapture(e.pointerId); } });
  toile.addEventListener('pointermove', e => {
    if (!glisse || glisse.id !== e.pointerId || mode !== 'poisson') return;
    const k = tactile ? .0055 : .0042, dx = (e.clientX - glisse.x) * k, dy = (e.clientY - glisse.y) * k;
    glisse.x = e.clientX; glisse.y = e.clientY;
    if (guide) { regard.cap += dx; regard.tang = borne(regard.tang - dy, -1, 1); regard.t = 2; }
    else { P.cap += dx; P.tang = borne(P.tang - dy, -1.1, 1.1); }
  });
  for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, e => { if (glisse && glisse.id === e.pointerId) glisse = null; });
  {
    const el = $('manche'), bouton = el.firstElementChild;
    const bouge = e => {
      const r = el.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const n = Math.max(1, Math.hypot(x, y));
      x /= n; y /= n; manche.x = x; manche.y = -y; bouton.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`;
    };
    const lache = () => { manche.x = manche.y = 0; bouton.style.transform = ''; };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); arreterVisite(); bouge(e); });
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) bouge(e); });
    el.addEventListener('pointerup', lache); el.addEventListener('pointercancel', lache);
    const v = $('b-turbo');
    v.addEventListener('pointerdown', e => { v.setPointerCapture(e.pointerId); arreterVisite(); turbo = true; });
    for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, () => { turbo = false; });
    v.addEventListener('contextmenu', e => e.preventDefault());
  }

  // Plan du lac, avec la position du poisson
  const mini = $('mini'), gm = mini.getContext('2d'), fondMini = document.createElement('canvas');
  mini.width = nu; mini.height = nv; fondMini.width = nu; fondMini.height = nv;
  {
    const g = fondMini.getContext('2d'), im = g.createImageData(nu, nv);
    for (let k = 0; k < nu * nv; k++) if (H[k] < -.05) { const c = couleurProf(-H[k]); im.data.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], k * 4); }
    g.putImageData(im, 0, 0);
  }
  mini.addEventListener('click', e => {
    const r = mini.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - .5) * LX, z = ((e.clientY - r.top) / r.height - .5) * LZ;
    arreterVisite(); placer(-sol(x, z) > LIMITE + .4 ? { x, z, cap: P.cap } : versLeLarge(x, z, 2));
  });
  function dessinerMini() {
    gm.clearRect(0, 0, nu, nv); gm.drawImage(fondMini, 0, 0);
    gm.fillStyle = '#f6f0e4'; gm.strokeStyle = '#12302a';
    postes.forEach(p => { gm.beginPath(); gm.arc((p.x + LX / 2) / pas, (p.z + LZ / 2) / pas, 8, 0, 7); gm.fill(); gm.lineWidth = 3; gm.stroke(); });
    gm.save(); gm.translate((P.x + LX / 2) / pas, (P.z + LZ / 2) / pas); gm.rotate(P.cap);
    gm.beginPath(); gm.moveTo(30, 0); gm.lineTo(-18, -18); gm.lineTo(-9, 0); gm.lineTo(-18, 18); gm.closePath();
    gm.fillStyle = '#f2a541'; gm.lineWidth = 5; gm.fill(); gm.stroke(); gm.restore();
  }

  function ecartAngle(a, b) { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }

  function nager(dt) {
    const k = c => (touches.has(c) ? 1 : 0);
    let vire = 0;
    if (guide) {
      const v = turbo ? 15 : 7.5;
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
      regard.t -= dt; if (regard.t < 0 && !glisse) { const r = Math.exp(-dt * 1.5); regard.cap *= r; regard.tang *= r; }
    } else {
      vire = borne(k('ArrowRight') + k('KeyD') - k('ArrowLeft') - k('KeyA'), -1, 1) + manche.x * Math.abs(manche.x);
      P.cap += vire * dt * 1.5;
      const av = borne(k('ArrowUp') + k('KeyW') - (k('ArrowDown') + k('KeyS')) * .5, -.5, 1) + (manche.y > 0 ? manche.y : manche.y * .5);
      const but = turbo ? 16 : av * 7.5;
      P.vit += (but - P.vit) * Math.min(1, dt * 2.6);
      const ct = Math.cos(P.tang), dx = Math.cos(P.cap) * ct * P.vit * dt, dz = Math.sin(P.cap) * ct * P.vit * dt;
      const libre = (x, z) => sol(x, z) < -LIMITE;
      if (libre(P.x + dx, P.z + dz)) { P.x += dx; P.z += dz; }        // sinon, glisse le long de la berge
      else if (libre(P.x + dx, P.z)) P.x += dx;
      else if (libre(P.x, P.z + dz)) P.z += dz;
      P.y += Math.sin(P.tang) * P.vit * dt + (k('Space') - k('KeyC')) * 3 * dt;
    }
    const b = sol(P.x, P.z) * EXAG_POISSON;
    P.y = Math.max(b + .55, Math.min(P.y, -.5));
    P.roulis += (borne(vire, -1, 1) * .3 - P.roulis) * Math.min(1, dt * 3);
    P.phase += dt * (2.6 + Math.abs(P.vit) * .75);
  }

  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YZX'), S = new Vector3();
  function poser(m, i, x, y, z, cap, tang, roulis, taille, phase, ampl) {
    E.set(roulis, -cap, tang); Q.setFromEuler(E);
    m.setMatrixAt(i, M.compose(V1.set(x, y, z), Q, S.setScalar(taille)));
    const a = m.geometry.attributes.nage.array; a[i * 2] = phase; a[i * 2 + 1] = ampl;
  }
  function animerAutres(dt) {
    autres.forEach((a, i) => {
      const d = Math.hypot(a.x - P.x, a.z - P.z);
      if (!a.ne || d > VISI + 14) {   // réapparaît plus loin, dans la brume
        const premier = !a.ne;
        a.ne = false;
        for (let e = 0; e < 8 && !a.ne; e++) {
          const g = P.cap + (Math.random() - .5) * (premier ? 5 : 2.4), r = premier ? 9 + Math.random() * 36 : VISI - 4 + Math.random() * 14;
          const x = P.x + Math.cos(g) * r, z = P.z + Math.sin(g) * r;
          if (sol(x, z) < -1.8) { a.x = x; a.z = z; a.cap = Math.random() * 6.3; a.y = sol(x, z) * EXAG_POISSON + a.alt; a.ne = true; }
        }
        if (!a.ne) { poser(bancs, i, 0, 500, 0, 0, 0, 0, .001, 0, 0); return; }
      }
      a.vire += (Math.random() - .5) * dt * 2.4; a.vire *= 1 - dt * .6; a.cap += a.vire * dt;
      if (d < 4) a.cap += ecartAngle(a.cap, Math.atan2(a.z - P.z, a.x - P.x)) * dt * 2.5;
      const v = (d < 4 ? 4.2 : 1.5) / Math.sqrt(a.taille); a.vit += (v - a.vit) * dt * 2;
      const nx = a.x + Math.cos(a.cap) * a.vit * dt, nz = a.z + Math.sin(a.cap) * a.vit * dt;
      if (sol(a.x + Math.cos(a.cap) * 5, a.z + Math.sin(a.cap) * 5) > -1.8) a.cap += dt * 1.6;
      if (sol(nx, nz) < -1.4) { a.x = nx; a.z = nz; }
      const h = sol(a.x, a.z) * EXAG_POISSON;
      const but = Math.min(h + a.alt, -.7); a.y += (but - a.y) * dt; a.y = Math.max(a.y, h + .3 * a.taille);
      a.phase += dt * (1.6 + a.vit * 1.5);
      poser(bancs, i, a.x, a.y, a.z, a.cap, 0, 0, a.taille, a.phase, .8);
    });
    bancs.instanceMatrix.needsUpdate = true; bancs.geometry.attributes.nage.needsUpdate = true;
  }

  function cameraPoisson(dt) {
    const cap = P.cap + regard.cap, tang = borne(P.tang + regard.tang, -1.2, 1.2), ct = Math.cos(tang);
    const fx = Math.cos(cap) * ct, fy = Math.sin(tang), fz = Math.sin(cap) * ct;
    if (oeil) {
      cam.position.set(P.x + Math.cos(P.cap) * .7, P.y + .12, P.z + Math.sin(P.cap) * .7);
      viseP.set(cam.position.x + fx, cam.position.y + fy, cam.position.z + fz);
    } else {
      const R = 4.4;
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
    $('m-prof').textContent = metres(-P.y / EXAG_POISSON);
    $('m-fond').textContent = metres(-sol(P.x, P.z));
    let pr = null, dm = 60;
    postes.forEach(p => { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < dm) { dm = d; pr = p; } });
    $('m-lieu').textContent = pr ? `${pr.nom}, à ${Math.round(dm)} m` : 'Au large';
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
      nager(dt); animerAutres(dt); cameraPoisson(dt);
      poser(moi, 0, P.x, P.y, P.z, P.cap, P.tang, P.roulis, 1.5, P.phase, .55 + Math.min(.6, Math.abs(P.vit) / 14));
      moi.instanceMatrix.needsUpdate = true; moi.geometry.attributes.nage.needsUpdate = true;
      tableau(t);
    }
    cam.updateMatrixWorld();
    etiquettes();
    rendu.render(scene, cam);
  }

  taille(); cadrer();
  $('astuce-carte').textContent = tactile ? 'Un doigt pour tourner, deux pour zoomer. Touchez le fond pour lire la profondeur.' : 'Glissez pour tourner, molette pour zoomer. Cliquez sur le fond pour y plonger.';
  let avant = performance.now(), t = 0;
  function boucle(ms) {
    const dt = Math.min(.05, (ms - avant) / 1000); avant = ms; t += dt;
    image(dt, t);
    requestAnimationFrame(boucle);
  }
  const suivre = () => { const veut = location.hash === '#poisson' ? 'poisson' : 'carte'; if (veut !== mode) changerMode(veut); };
  addEventListener('hashchange', suivre);
  if (new URLSearchParams(location.search).has('test')) window.lac3d = { image, pas: nager, P, sol, postes, circuit, changerMode, placer, arreterVisite, cam, get guide() { return guide; } };
  else requestAnimationFrame(boucle);
  suivre();
  $('attente').classList.add('fini');
}

async function lire(nom) {
  const r = await fetch(new URL(nom + '?v=20261224', import.meta.url));
  if (!r.ok) throw new Error(nom + ' : HTTP ' + r.status);
  return r;
}
function css(c) { return `rgb(${c.map(v => Math.round(v * 255)).join(',')})`; }

/** Carpe d'un mètre de long, tête vers +x. */
function fabriquerCarpe() {
  const p = [], f = [], ix = [];
  // [x, haut, bas, demi-largeur]
  const coupe = [[.5, .008, -.012, .012], [.47, .032, -.034, .03], [.42, .062, -.054, .046], [.35, .092, -.076, .06], [.26, .124, -.098, .072], [.14, .146, -.112, .078], [0, .138, -.106, .07], [-.12, .108, -.084, .054], [-.22, .072, -.058, .036], [-.30, .048, -.042, .022], [-.35, .044, -.04, .014]];
  const N = 14;
  coupe.forEach(([x, h, b, l], i) => {
    for (let k = 0; k < N; k++) {
      const a = k / N * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      p.push(x, s > 0 ? s * h : -s * b, c * l); f.push(0);
      if (i) { const q = (i - 1) * N, k2 = (k + 1) % N; ix.push(q + k, q + k2, q + N + k, q + k2, q + N + k2, q + N + k); }
    }
  });
  const voile = (pts, tri) => { const o = p.length / 3; pts.forEach(v => { p.push(...v); f.push(1); }); tri.forEach(v => ix.push(o + v)); };
  voile([[-.34, .04, 0], [-.34, -.038, 0], [-.42, .1, 0], [-.52, .15, 0], [-.45, .0, 0], [-.52, -.14, 0], [-.42, -.09, 0]], [0, 2, 4, 2, 3, 4, 0, 4, 1, 1, 4, 6, 6, 4, 5]);           // queue
  voile([[.15, .14, 0], [.11, .215, 0], [.02, .195, 0], [-.1, .16, 0], [-.17, .125, 0], [-.15, .09, 0], [0, .13, 0]], [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 5, 6, 3, 4, 5]);                    // dorsale
  voile([[-.16, -.07, 0], [-.24, -.05, 0], [-.27, -.115, 0], [-.21, -.125, 0]], [0, 1, 3, 1, 2, 3]);                                                                                       // anale
  for (const s of [-1, 1]) {
    voile([[.27, -.065, .055 * s], [.21, -.08, .058 * s], [.13, -.115, .15 * s], [.2, -.095, .165 * s]], [0, 1, 3, 1, 2, 3]);                                                              // pectorales
    voile([[.05, -.1, .035 * s], [-.01, -.1, .035 * s], [-.06, -.15, .085 * s], [0, -.155, .09 * s]], [0, 1, 3, 1, 2, 3]);                                                                  // ventrales
    voile([[.475, -.018, .02 * s], [.462, -.022, .026 * s], [.448, -.062, .04 * s]], [0, 1, 2]);                                                                                            // barbillons
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('nageoire', new BufferAttribute(new Float32Array(f), 1));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
