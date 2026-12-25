// ================================================================
// Écrevisses, tortues et anguilles de la visite sous l'eau.
// Espèces : écrevisse de Louisiane et écrevisse américaine (celles du
// règlement), tortue de Floride et cistude, anguille (demandes de Geoffrey).
// Leur place dans le lac est imaginée, comme celle des poissons.
// Repère d'un animal : x vers la tête, y vers le haut ; carapace de
// longueur 1 pour les tortues, corps de longueur 1 pour les écrevisses.
// ================================================================
import { BufferAttribute, InstancedMesh, InstancedBufferAttribute, Matrix4, Quaternion, Euler, Vector3 } from './three-r188.min.js?v=20261224e';
import { maille, tube, hasard } from './decor-3d.js?v=20261225m';
import { anguille, SOMMET_ANGUILLE, couleurAnguille } from './anguille.js?v=20261225q';

// Tailles en mètres, grossies comme celles des poissons pour rester visibles
export const FAUNE = {
  louisiane: { nom: 'Écrevisse de Louisiane', genre: 'ecrevisse', robe: 0, taille: [.3, .42] },
  americaine: { nom: 'Écrevisse américaine', genre: 'ecrevisse', robe: 1, taille: [.26, .34] },
  floride: { nom: 'Tortue de Floride', genre: 'tortue', robe: 2, taille: [.46, .6] },
  cistude: { nom: 'Cistude d\'Europe', genre: 'tortue', robe: 3, taille: [.34, .42] },
  anguille: { nom: 'Anguille', genre: 'anguille', robe: 4, taille: [1.05, 1.5] },
};
const NB_FLORIDE = 7, NB_CISTUDE = 5, NB_ANGUILLES = 12;

// Matières (donnee.x) : 0 carapace, 1 plastron, 2 peau, 3 œil, 4 griffe | 10 tête et thorax, 11 abdomen, 12 pince, 13 patte, 14 œil, 15 antenne
// Membres (membre.w) : 1 patte avant, 2 patte arrière, 3 cou | 4 patte de marche, 5 pince, 6 antenne, 7 abdomen
function atelier() {
  const m = maille(), membres = [];
  return {
    m,
    /** Ajoute une pièce : matière, articulation [x, y, z, type] et construction. */
    piece(matiere, membre, faire) { const k = m.nb; faire(); m.marquer(k, matiere); for (let i = k; i < m.nb; i++) membres.push(...(membre || [0, 0, 0, 0])); },
    finir() { const g = m.finir(); g.setAttribute('membre', new BufferAttribute(new Float32Array(membres), 4)); return g; },
  };
}
/** Volume fermé à sections ovales [x, y, demi-hauteur, demi-largeur], posé en `o` et tourné de `cap` autour de la verticale. */
function volume(m, sections, cotes, o = [0, 0, 0], cap = 0) {
  const c = Math.cos(cap), s = Math.sin(cap);
  sections.forEach(([x, y, h, l], i) => {
    const a = sections[Math.max(0, i - 1)], b = sections[Math.min(sections.length - 1, i + 1)], pente = -((b[2] + b[3]) - (a[2] + a[3])) / 2 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    for (let j = 0; j <= cotes; j++) {
      const g = j / cotes * Math.PI * 2, u = Math.cos(g), v = Math.sin(g), z = v * l, n = new Vector3(pente, u / Math.max(h, .001), v / Math.max(l, .001));
      const r = Math.hypot(n.y, n.z); n.y /= r; n.z /= r; n.normalize();
      const k = m.point(o[0] + x * c - z * s, o[1] + y + u * h, o[2] + x * s + z * c, n.x * c - n.z * s, n.y, n.x * s + n.z * c);
      if (i && j) m.face(k - cotes - 2, k - cotes - 1, k - 1, k - 1, k - cotes - 1, k);
    }
  });
}
const bille = (m, x, y, z, r) => volume(m, [-1, -.7, 0, .7, 1].map(t => { const q = Math.sqrt(1 - t * t) * r; return [t * r, 0, q, q]; }), 8, [x, y, z]);

function tortue(queue) {
  const A = atelier(), { m } = A, LR = 12, LG = 40;
  const bord = g => { const c = Math.cos(g), s = Math.sin(g); return [.5 * c, .38 * s * (1 - .09 * c)]; };      // un peu plus large à l'arrière
  const dome = r => .235 * Math.pow(Math.max(0, 1 - r * r * .97), .62) - .012;
  const nappe = (haut, sens) => { for (let i = 0; i <= LR; i++) for (let j = 0; j <= LG; j++) {
    const r = i / LR, g = j / LG * Math.PI * 2, [bx, bz] = bord(g), e = .012, n = new Vector3(Math.cos(g) * (haut(Math.max(0, r - e)) - haut(Math.min(1, r + e))) / (2 * e) * 2, .85, Math.sin(g) * (haut(Math.max(0, r - e)) - haut(Math.min(1, r + e))) / (2 * e) * 2.5).normalize();
    const k = m.point(bx * r, haut(r), bz * r, n.x * sens, n.y * sens, n.z * sens);
    if (i && j) m.face(k - LG - 2, k - LG - 1, k - 1, k - 1, k - LG - 1, k);
  } };
  A.piece(0, null, () => nappe(r => dome(r) + .012 * Math.max(0, r - .86) / .14, 1));
  A.piece(1, null, () => nappe(r => -.1 + .125 * Math.pow(Math.max(0, r - .72) / .28, 1.6), -1));
  // cou et tête : museau court, yeux sur les côtés
  const cou = [.4, 0, 0, 3];
  A.piece(2, cou, () => volume(m, [[.36, -.015, .062, .07], [.46, -.005, .056, .06], [.54, .012, .054, .056], [.6, .026, .062, .066], [.655, .032, .062, .068], [.71, .03, .052, .054], [.75, .024, .036, .036], [.768, .02, .014, .016], [.77, .02, .001, .001]], 16));
  for (const s of [-1, 1]) A.piece(3, cou, () => bille(m, .7, .046, s * .047, .017));
  // pattes palmées et griffues
  for (const s of [-1, 1]) for (const [px, pz, cap, L, type] of [[.3, .24, .75, .29, 1], [-.29, .23, 2.2, .3, 2]]) {
    const o = [px, -.045, s * pz], pivot = [px, -.045, s * pz, type];
    A.piece(2, pivot, () => volume(m, [[-.04, 0, .04, .045], [.05, 0, .043, .05], [.13, -.006, .032, .042], [.19, -.012, .018, .05], [.25, -.016, .012, .066], [L, -.018, .006, .06], [L + .012, -.018, .001, .045]], 12, o, s * cap));
    for (let d = -2; d <= 2; d++) A.piece(4, pivot, () => {
      const c = Math.cos(s * cap), q = Math.sin(s * cap), x = L - .012 - Math.abs(d) * .006, z = d * .024;
      volume(m, [[0, 0, .006, .007], [.03, -.003, .004, .004], [.05, -.008, .0008, .0008]], 5, [o[0] + x * c - z * q, o[1] - .018, o[2] + x * q + z * c], s * cap + d * .12);
    });
  }
  A.piece(2, null, () => tube(m, [0, 1, 2, 3, 4].map(i => new Vector3(-.42 - queue * i / 4, -.035 - .012 * i, .012 * i * i / 4)), [.035, .026, .017, .01, .002], 8));
  return A.finir();
}

function ecrevisse() {
  const A = atelier(), { m } = A;
  A.piece(10, null, () => volume(m, [[-.02, .1, .068, .07], [.03, .107, .078, .083], [.12, .112, .082, .088], [.17, .11, .077, .084], [.185, .108, .072, .078], [.2, .11, .074, .078], [.28, .11, .062, .063], [.34, .112, .044, .045], [.38, .12, .02, .024], [.43, .128, .007, .009], [.46, .132, .001, .001]], 18));
  // abdomen : six anneaux qui se chevauchent, puis l'éventail de la queue
  const pli = [0, .09, 0, 7];
  A.piece(11, pli, () => {
    const s = []; for (let i = 0; i < 6; i++) { const x = .005 - i * .058, k = 1 - i * .075; s.push([x, .095 - i * .004, .056 * k, .066 * k], [x - .012, .096 - i * .004, .064 * k, .076 * k], [x - .046, .095 - i * .004, .062 * k, .073 * k], [x - .054, .095 - i * .004, .053 * k, .062 * k]); }
    volume(m, s, 16);
  });
  for (const [cap, L, l] of [[Math.PI, .17, .036], [Math.PI - .42, .165, .036], [Math.PI + .42, .165, .036], [Math.PI - .85, .15, .034], [Math.PI + .85, .15, .034]])
    A.piece(11, pli, () => volume(m, [[0, 0, .012, .016], [L * .35, -.004, .01, l * .85], [L * .75, -.012, .006, l], [L * .95, -.016, .004, l * .75], [L, -.018, .001, l * .3]], 10, [-.325, .078 + (cap === Math.PI ? .008 : 0), 0], cap));
  for (const s of [-1, 1]) {
    A.piece(14, null, () => bille(m, .355, .142, s * .042, .015));
    // grandes pinces
    const pivot = [.27, .085, s * .06, 5];
    A.piece(12, pivot, () => {
      tube(m, [new Vector3(.27, .08, s * .05), new Vector3(.31, .08, s * .12), new Vector3(.37, .1, s * .165), new Vector3(.44, .105, s * .17)], [.018, .024, .03, .024], 9);
      const o = [.43, .1, s * .17], cap = -s * .13;
      volume(m, [[0, 0, .018, .02], [.03, 0, .034, .042], [.09, 0, .042, .058], [.15, 0, .038, .056], [.19, 0, .03, .046], [.2, 0, .016, .03]], 14, o, cap);
      const c = Math.cos(cap), q = Math.sin(cap);
      for (const [z, d] of [[s * .026, -s * .05], [-s * .026, s * .16]]) volume(m, [[0, 0, .026, .022], [.05, .002, .021, .018], [.11, .002, .013, .011], [.15, 0, .006, .005], [.165, 0, .001, .001]], 9, [o[0] + .18 * c - z * q, o[1], o[2] + .18 * q + z * c], cap + d);
    });
    // quatre paires de pattes
    for (let i = 0; i < 4; i++) {
      const x = .22 - i * .062, g = .55 - i * .5, dx = Math.sin(g);
      A.piece(13, [x, .06, s * .05, 4], () => tube(m, [new Vector3(x, .06, s * .045), new Vector3(x + dx * .05, .1, s * .12), new Vector3(x + dx * .1, .085, s * .18), new Vector3(x + dx * .15, .004, s * .235)], [.014, .012, .009, .003], 6));
    }
    A.piece(15, [.36, .11, s * .025, 6], () => tube(m, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new Vector3(.36 + .3 * Math.sin(t * 2.4), .115 + .16 * t - .1 * t * t, s * (.026 + .42 * t * t)); }), Array.from({ length: 9 }, (_, i) => .0065 * (1 - i / 9)), 4));
    A.piece(15, [.38, .12, s * .012, 6], () => tube(m, [new Vector3(.39, .12, s * .012), new Vector3(.46, .14, s * .03), new Vector3(.53, .15, s * .055)], [.005, .003, .001], 4));
  }
  return A.finir();
}

const SOMMET = `attribute vec2 donnee; attribute vec4 membre; attribute vec3 nage; varying vec3 vP,vN,vL; varying float vM,vG;
  vec3 rx(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); }
  vec3 ry(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); }
  vec3 rz(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z); }
  void main(){ vec3 p=position, n=normal, o=membre.xyz; float k=membre.w, s=o.z<0.?-1.:1., f=nage.x;
    if(k>6.5){ float a=-min(0.,p.x)*nage.z*4.6; p=o+rz(p-o,a); n=rz(n,a); p.y+=nage.z*.08; }
    else if(k>.5){ float a=0.,b=0.; vec3 q=p-o;
      if(k<2.5){ f+=(s>0.?0.:3.14)+(k>1.5?3.14:0.); a=s*sin(f)*.62*nage.y; b=s*cos(f)*.4*nage.y; }
      else if(k<3.5) a=sin(f*.31)*.22;
      else if(k<4.5){ f=f*2.+o.x*32.+(s>0.?0.:3.14); a=sin(f)*.3*nage.y; b=-s*max(0.,cos(f))*.22*nage.y; }
      else if(k<5.5){ a=s*(sin(f*.4+s)*.07-nage.z*.25); q=rz(q,.05*sin(f*.3+s)+.3*max(0.,nage.y-1.)); }
      else { a=sin(f*.7+s*2.)*.2; b=sin(f*.5+s)*.12; }
      p=o+ry(rx(q,b),a); n=ry(rx(n,b),a); }
    mat4 mo=modelMatrix*instanceMatrix; vec4 w=mo*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(mo)*n); vL=position; vM=donnee.x; vG=fract(length(instanceMatrix[0].xyz)*37.);
    gl_Position=projectionMatrix*viewMatrix*w; }`;
const couleur = (glsl, exag) => `uniform float uT,uCamProf,uRobe; varying vec3 vP,vN,vL; varying float vM,vG; ${glsl}
  float trait(float x,float l){ float w=fwidth(x); return 1.-smoothstep(l,l+w+.004,abs(x)); }
  void main(){ vec3 n=normalize(vN), c; float brille=.25, b=bruit(vL.xz*38.+vL.y*21.), fin=bruit(vL.xz*110.+vL.y*70.); bool flo=uRobe<2.5;
    if(vM<.5){ // écailles de la carapace : cinq au milieu, quatre de chaque côté, une rangée au bord
      float z=abs(vL.z), r=length(vec2(vL.x/.5,vL.z/(.38*(1.-.18*vL.x)))), g=atan(vL.z,vL.x)*24./6.2832;
      float u=(vL.x+.425)/.17, zig=.105+.022*abs(fract(u)-.5)*2., joint, creux; vec2 ec;
      if(r>.83){ ec=vec2(fract(g)-.5,(r-.915)*6.); joint=max(trait(.5-abs(ec.x),.03),trait((r-.83)*4.,.03)); }
      else if(z<zig){ ec=vec2(fract(u)-.5,vL.z/zig*.5); joint=max(trait(.5-abs(ec.x),.02),trait((zig-z)*6.,.02)); }
      else { float v=(vL.x+.34)/.17-sign(vL.x)*(z-.105)*.8; ec=vec2(fract(v)-.5,(z-.21)*4.); joint=max(trait(.5-abs(ec.x),.02),trait((z-zig)*6.,.02)); }
      if(flo){ c=mix(vec3(.20,.24,.11),vec3(.36,.37,.17),b); float raie=r>.83?trait(ec.x,.06):z<zig?trait(abs(ec.y)-.22,.012):trait(ec.x+.14*sin(ec.y*5.),.045);
        c=mix(c,vec3(.80,.70,.26),raie*(.3+.35*b)); c=mix(c,vec3(.10,.11,.06),.55*smoothstep(.2,.5,abs(ec.x+.1))*b); }
      else { c=mix(vec3(.055,.055,.04),vec3(.13,.12,.075),b); vec2 e=ec-vec2(.0,r>.83?.4:-.35*step(zig,z)); float an=atan(e.y,e.x)*3.2, l=length(e);      // fins rayons jaunes sur fond presque noir
        float ray=smoothstep(.27,.1,abs(fract(an)-.5))*smoothstep(.10,.16,l)*step(.42,bruit(vec2(floor(an)*7.,l*17.+floor(an)*3.))); c=mix(c,vec3(.83,.70,.24),ray*.7); }
      c*=1.-.6*joint; c=mix(c,vec3(.25,.30,.12),smoothstep(.62,.85,bruit(vL.xz*9.+vG*9.))*.35); brille=.45; }
    else if(vM<1.5){ float z=abs(vL.z); c=flo?vec3(.86,.74,.34):vec3(.72,.62,.33); float j=max(trait(vL.z,.004),trait(fract((vL.x+.42)/.165)-.5,.02));
      if(flo) c=mix(c,vec3(.14,.14,.09),smoothstep(.4,.3,length(vec2(fract((vL.x+.42)/.165+.5)-.5,(z-.14)*4.)))*.85); else c=mix(c,vec3(.10,.09,.06),smoothstep(.35,.75,b)*.7); c*=1.-.5*j; }
    else if(vM<2.5){ float tete=step(.34,vL.x)*step(abs(vL.z),.09), g=atan(vL.z,vL.y-.02);
      if(flo){ c=mix(vec3(.13,.19,.09),vec3(.22,.29,.13),b); float raie=tete>.5?trait(fract(g*2.4+vL.x*.8)-.5,.08):trait(fract((abs(vL.x)-abs(vL.z))*13.)-.5,.07); c=mix(c,vec3(.74,.68,.27),raie*.7);
        float rouge=tete*smoothstep(.055,.035,abs(vL.x-.615))*smoothstep(.013,.007,abs(vL.y-.046))*step(.02,abs(vL.z)); c=mix(c,vec3(.68,.10,.05),rouge); }      // la tache rouge derrière l'œil
      else { c=mix(vec3(.06,.06,.04),vec3(.13,.12,.08),b); vec2 q=vec2(vL.x*46.,tete>.5?g*7.:vL.z*46.); vec2 i=floor(q), e=fract(q)-.5; c=mix(c,vec3(.88,.75,.25),smoothstep(.36,.2,length(e))*step(.45,h21(i+7.))); }
      if(tete>.5&&vL.x>.7) c*=1.-.55*trait(vL.y-.012,.0015); }
    else if(vM<3.5){ vec2 e=vec2(vL.x-.7,vL.y-.046); float d=length(e); c=flo?vec3(.62,.70,.20):vec3(.80,.62,.15); c=mix(vec3(.02),c,smoothstep(.006,.0075,d)); if(flo) c=mix(vec3(.02),c,smoothstep(.0,.0035,abs(e.y))); brille=1.4; }
    else if(vM<4.5) c=vec3(.16,.14,.10);
    else if(vM>13.5&&vM<14.5){ c=vec3(.02); brille=1.6; }
    else { bool rouge=uRobe<.5; brille=.55; float dos=smoothstep(-.3,.9,n.y);
      c=rouge?mix(vec3(.50,.10,.045),vec3(.24,.035,.025),dos):mix(vec3(.55,.46,.28),vec3(.27,.24,.13),dos); c*=.75+.5*b;
      if(vM<10.5){ c*=1.-.5*trait(vL.x-.185+.5*pow(abs(vL.z),1.5),.004); c=mix(c,rouge?vec3(.72,.18,.09):vec3(.62,.54,.33),step(.72,fin)*.4); }
      else if(vM<11.5){ float a=fract((.005-vL.x)/.058); if(vL.x>-.33){ c*=1.-.5*smoothstep(.75,.98,a); c=mix(c,rouge?vec3(.10,.02,.02):vec3(.42,.12,.07),smoothstep(.07,.03,abs(vL.z))*smoothstep(.1,.3,a)*smoothstep(.85,.6,a)*.8); }
        else c*=.85+.3*step(.5,fract(length(vL.xz-vec2(-.325,0.))*22.)); }      // une bande sombre sur le dos pour l'une, des taches brun-rouge pour l'autre
      else if(vM<12.5){ c=mix(c,rouge?vec3(.86,.16,.07):vec3(.70,.56,.30),step(.66,fin)*.6); float bout=smoothstep(.66,.76,vL.x); c=mix(c,rouge?vec3(.62,.07,.04):vec3(.82,.42,.12),bout*.75); }
      else if(vM<13.5) c=mix(c,rouge?vec3(.55,.13,.06):vec3(.50,.45,.27),.5); else c=rouge?vec3(.50,.14,.08):vec3(.45,.33,.18); }
    float l=.50+.62*max(0.,n.y*.75+.25)+brille*pow(max(0.,dot(n,normalize(vec3(-.3,.8,-.4)))),14.);
    c*=l*1.1; c*=exp(vP.y/${exag.toFixed(1)}*vec3(.05,.014,.024)); vec3 v=vP-cameraPosition; float r=length(v);
    gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`;

const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const tourner = (a, b) => { const d = (b - a) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };

/**
 * Peuple le lac. `lieux` : coins remarquables du relief ; `circuit` : trajet de la visite guidée, pour qu'on croise les tortues.
 * Renvoie { vues, betes, abriter(solides), animer(dt, P) } ; une bête a `ne` à vrai quand elle est dessinée.
 */
export function creerFaune({ sol, mat, glsl, exag, lieux, circuit, visi }) {
  const al = hasard('faune-du-lac'), betes = [], vues = {};
  const creer = (espece, x, z, r) => {
    const F = FAUNE[espece], a = al() * 6.28, d = Math.sqrt(al()) * r * .7, taille = F.taille[0] + (F.taille[1] - F.taille[0]) * al();
    let px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (sol(px, pz) > -1.3) { px = x; pz = z; }
    const b = { espece, E: F, taille, lx: x, lz: z, r, x: px, z: pz, y: 0, cap: al() * 6.28, vit: 0, phase: al() * 40, elan: 0, repli: 0, calme: 0, vire: 0, ampl: 0, etat: 'nage', reste: al() * 9, tang: 0, roulis: 0, d: 1e9, ne: false };
    b.y = sol(px, pz) * exag + (F.genre === 'tortue' ? 1 + al() * 2 : 0);
    betes.push(b); return b;
  };
  // écrevisses : par petits groupes, sur les bordures, cassures et hauts-fonds
  lieux.filter(l => l.type !== 'fosse').forEach((l, i) => { if (i % 2 === 0) for (let n = 0; n < 3; n++) creer(i % 10 < 6 ? 'louisiane' : 'americaine', l.x, l.z, 5); });
  // tortues : en eau peu profonde, réparties le long de la visite guidée
  const N = NB_FLORIDE + NB_CISTUDE, V = new Vector3();
  for (let i = 0; i < N; i++) {
    let mieux = null;
    for (let e = 0; e < 60; e++) {
      circuit.getPointAt(((i + .2 + e / 60 * .7) / N) % 1, V);
      const g = al() * 6.28, r = 3 + al() * 11, x = V.x + Math.cos(g) * r, z = V.z + Math.sin(g) * r, p = -sol(x, z), note = Math.abs(p - 2.8) + (p < 1.7 ? 9 : 0);
      if (!mieux || note < mieux.note) mieux = { x, z, note };
    }
    creer(i % 12 % 5 % 2 || i % 12 === 10 ? 'cistude' : 'floride', mieux.x, mieux.z, 9);
  }
  // anguilles : le long de la visite guidée, chacune près du coin remarquable le plus proche encore libre
  const pris = new Set();
  for (let i = 0; i < NB_ANGUILLES; i++) {
    circuit.getPointAt((i + .5) / NB_ANGUILLES, V);
    const l = lieux.filter(q => !pris.has(q)).sort((a, b) => Math.hypot(a.x - V.x, a.z - V.z) - Math.hypot(b.x - V.x, b.z - V.z))[0]; if (!l) break;
    pris.add(l); creer('anguille', l.x, l.z, 9);
  }
  const formes = {};
  const fabriquer = () => {
    for (const espece in FAUNE) {
      const F = FAUNE[espece], n = betes.filter(b => b.espece === espece).length; if (!n) continue;
      if (vues[espece]) { vues[espece].instanceMatrix = new InstancedBufferAttribute(new Float32Array(n * 16), 16); vues[espece].geometry.setAttribute('nage', new InstancedBufferAttribute(new Float32Array(n * 3), 3)); continue; }
      const ang = F.genre === 'anguille', g = ang ? anguille() : F.genre === 'tortue' ? tortue(espece === 'cistude' ? .3 : .17) : (formes.ecrevisse ||= ecrevisse()).clone();
      g.setAttribute('nage', new InstancedBufferAttribute(new Float32Array(n * 3), 3));
      const m = new InstancedMesh(g, mat({ side: 2, uniforms: { uRobe: { value: F.robe } }, vertexShader: ang ? SOMMET_ANGUILLE : SOMMET, fragmentShader: (ang ? couleurAnguille : couleur)(glsl, exag) }), n);
      m.frustumCulled = false; m.count = 0; vues[espece] = m;
    }
  };
  fabriquer();

  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YZX'), S = new Vector3(), O = new Vector3();
  const eau = (x, z) => sol(x, z) < -1.2;
  function marcher(b, dt, P) {
    b.reste -= dt;
    if (b.reste < 0) { b.etat = b.etat === 'marche' ? 'pause' : 'marche'; b.reste = 2 + Math.random() * 6; b.vire = (Math.random() - .5) * 1.4; }
    const pres = !b.vise && b.d < 2.4 && P.y - b.y < 2.6;
    if (pres && b.elan <= 0 && !(b.calme > 0)) { b.elan = .8; b.calme = 5; b.cap = Math.atan2(P.z - b.z, P.x - b.x); }      // face à la carpe, elle recule à coups de queue
    b.calme = Math.max(0, b.calme - dt); b.elan = Math.max(0, b.elan - dt);
    b.repli += ((b.elan > 0 ? .35 + .65 * Math.abs(Math.sin(b.elan * 12)) : 0) - b.repli) * Math.min(1, dt * 14);
    const marche = b.etat === 'marche' && !b.elan && b.calme < 1;
    const v = b.elan > 0 ? -2.6 : marche ? .16 : 0; b.vit += (v - b.vit) * Math.min(1, dt * 9);
    if (marche) { b.cap += b.vire * dt * .5; if (Math.hypot(b.x - b.lx, b.z - b.lz) > b.r) b.cap += tourner(b.cap, Math.atan2(b.lz - b.z, b.lx - b.x)) * dt * .9; }
    const nx = b.x + Math.cos(b.cap) * b.vit * dt, nz = b.z + Math.sin(b.cap) * b.vit * dt; if (eau(nx, nz)) { b.x = nx; b.z = nz; }
    // posée sur le fond, elle en suit la pente
    const c = Math.cos(b.cap) * .25, s = Math.sin(b.cap) * .25, h = (x, z) => sol(x, z) * exag;
    b.tang = Math.atan2(h(b.x + c, b.z + s) - h(b.x - c, b.z - s), .5); b.roulis = -Math.atan2(h(b.x - s, b.z + c) - h(b.x + s, b.z - c), .5);
    b.y = h(b.x, b.z) + .01 + (b.elan > 0 ? .12 : 0) * b.repli;
    b.phase += dt * (marche ? 4 : 1); b.ampl = marche ? 1 : b.calme > 1 ? 2 : 0;
  }
  function onduler(b, dt, P) {      // l'anguille glisse au ras du fond, s'arrête souvent, file quand la carpe approche
    b.reste -= dt;
    if (b.reste < 0) { b.etat = b.etat === 'nage' ? 'pause' : 'nage'; b.reste = b.etat === 'nage' ? 7 + Math.random() * 9 : 3 + Math.random() * 5; }
    const peur = !b.vise && b.d < 2.2 && Math.abs(P.y - b.y) < 2.5, nage = peur || b.etat === 'nage';
    b.vit += ((peur ? 2.2 : nage ? .55 : 0) - b.vit) * Math.min(1, dt * (peur ? 4 : 1.2));
    b.vire = (b.vire + (Math.random() - .5) * dt * 2.2) * (1 - dt * .6); const avant = b.cap, elan = Math.min(1, b.vit * 2);
    b.cap += b.vire * elan * dt;
    if (peur) b.cap += borne(tourner(b.cap, Math.atan2(b.z - P.z, b.x - P.x)), -1, 1) * dt * 2.2;
    else if (Math.hypot(b.x - b.lx, b.z - b.lz) > b.r) b.cap += borne(tourner(b.cap, Math.atan2(b.lz - b.z, b.lx - b.x)), -1, 1) * elan * dt * .8;
    const nx = b.x + Math.cos(b.cap) * b.vit * dt, nz = b.z + Math.sin(b.cap) * b.vit * dt; if (eau(nx, nz)) { b.x = nx; b.z = nz; } else b.cap += dt * 1.5;
    // couchée sur la pente : le corps suit le fond, sans y entrer au milieu
    const c = Math.cos(b.cap) * b.taille * .5, s = Math.sin(b.cap) * b.taille * .5, h = (x, z) => sol(x, z) * exag, A = h(b.x + c, b.z + s), B = h(b.x - c, b.z - s);
    b.tang += (Math.atan2(A - B, b.taille) - b.tang) * Math.min(1, dt * 5);
    const but = Math.max((A + B) / 2, h(b.x, b.z), h(b.x + c / 2, b.z + s / 2) - Math.sin(b.tang) * b.taille / 4, h(b.x - c / 2, b.z - s / 2) + Math.sin(b.tang) * b.taille / 4) + b.taille * .045 + .12 * elan;
    b.y += (but - b.y) * Math.min(1, dt * 5);
    b.phase += dt * (.7 + b.vit * 6.5); b.ampl += ((nage ? 1 : .35) - b.ampl) * Math.min(1, dt * 1.5);
    b.repli += (borne((b.cap - avant) / Math.max(dt, .001) * .22, -.4, .4) - b.repli) * Math.min(1, dt * 2);
  }
  function nager(b, dt, P) {
    b.reste -= dt;
    if (b.reste < 0) {      // nage, monte respirer, se pose parfois sur le fond
      const t = Math.random(); b.etat = b.etat !== 'nage' ? 'nage' : t < .45 ? 'souffle' : t < .65 ? 'repos' : 'nage';
      b.reste = { nage: 9 + Math.random() * 12, souffle: 9, repos: 7 + Math.random() * 7 }[b.etat]; b.alt = .25 + Math.random() * .5;
    }
    const fond = sol(b.x, b.z) * exag, bas = fond + b.taille * .13, peur = b.d < 2;
    const but = peur ? Math.min(bas + 2, -.5) : b.etat === 'souffle' ? -.1 : b.etat === 'repos' ? bas : fond * (1 - (b.alt || .5));
    const avant = b.y, pose = b.etat === 'repos' && !peur && b.y - bas < .06;
    b.y += borne(but - b.y, -1, 1) * dt * (peur ? 1.2 : .55); b.y = Math.max(b.y, bas);
    const v = peur ? 1.8 : pose ? 0 : b.etat === 'souffle' && b.y > -.3 ? .15 : .55; b.vit += (v - b.vit) * Math.min(1, dt * 2);
    b.vire = (b.vire + (Math.random() - .5) * dt * 1.6) * (1 - dt * .5); if (!pose) b.cap += b.vire * dt;
    if (peur) b.cap += tourner(b.cap, Math.atan2(b.z - P.z, b.x - P.x)) * dt * 2.4;
    else if (Math.hypot(b.x - b.lx, b.z - b.lz) > b.r) b.cap += tourner(b.cap, Math.atan2(b.lz - b.z, b.lx - b.x)) * dt * .8;
    const nx = b.x + Math.cos(b.cap) * b.vit * dt, nz = b.z + Math.sin(b.cap) * b.vit * dt; if (eau(nx, nz)) { b.x = nx; b.z = nz; } else b.cap += dt * 2;
    const pente = pose ? 0 : borne((b.y - avant) / Math.max(dt, .001) / Math.max(.35, b.vit), -.6, .6); b.tang += (pente - b.tang) * Math.min(1, dt * 1.6);
    b.roulis = borne(b.vire, -.4, .4) * .4; b.phase += dt * (pose ? .5 : 1.4 + b.vit * 3.2); b.ampl += ((pose ? .08 : .75 + b.vit * .2) - b.ampl) * Math.min(1, dt * 2);
  }
  return {
    vues: Object.values(vues), betes,
    /** Installe aussi des écrevisses au pied des pierres, souches et épaves placées dans l'admin. */
    abriter(solides) {
      solides.slice(0, 30).forEach((s, i) => { for (let n = 0; n < 2; n++) { const g = al() * 6.28, x = s.x + Math.cos(g) * (s.r + .4), z = s.z + Math.sin(g) * (s.r + .4); if (eau(x, z)) Object.assign(creer(i % 3 ? 'louisiane' : 'americaine', x, z, .8), { x, z }); } });
      fabriquer();
    },
    /** `gene(x, z)` : vrai là où une bête cacherait la prise regardée. */
    animer(dt, P, gene) {
      for (const e in vues) vues[e].count = 0;
      betes.forEach(b => {
        b.d = Math.hypot(b.x - P.x, b.z - P.z); const genre = b.E.genre;
        if (b.mange) { b.ne = false; if (b.d < visi + 4) return; b.mange = b.vise = false; }      // avalée par le visiteur : une autre prend sa place une fois le coin perdu de vue
        b.ne = b.d < (genre === 'tortue' ? visi : genre === 'anguille' ? 34 : 26) && !(gene && gene(b.x, b.z)); if (!b.ne) return;      // au-delà, une écrevisse ne fait plus que quelques points à l'écran
        ({ tortue: nager, anguille: onduler }[genre] || marcher)(b, dt, P);
        const m = vues[b.espece], i = m.count++, a = m.geometry.attributes.nage.array;
        E.set(b.roulis, -b.cap, b.tang); m.setMatrixAt(i, M.compose(O.set(b.x, b.y, b.z), Q.setFromEuler(E), S.setScalar(b.taille)));
        a[i * 3] = b.phase; a[i * 3 + 1] = b.ampl; a[i * 3 + 2] = b.repli;
      });
      for (const e in vues) vues[e].instanceMatrix.needsUpdate = vues[e].geometry.attributes.nage.needsUpdate = true;
    },
  };
}
