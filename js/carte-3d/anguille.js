// ================================================================
// Anguille d'Europe : forme et couleurs (les déplacements sont dans faune.js).
// Repère : x vers la tête, corps de longueur 1 de x = -0,5 à 0,5.
// Matières (donnee.x) : 0 corps, 1 nageoire du dos, de la queue et du ventre, 2 nageoires de la tête
// ================================================================
import { maille } from './decor-3d.js?v=20261225m';

// [x, dos, ventre, demi-largeur] : museau pointu, mâchoire du bas un peu plus longue, queue aplatie
const COUPE = [[.5, -.002, -.006, .003], [.494, .003, -.011, .008], [.475, .010, -.016, .0125], [.445, .0175, -.021, .0165], [.41, .0225, -.025, .019], [.37, .025, -.028, .0215], [.3, .027, -.030, .024], [.15, .028, -.031, .025], [0, .027, -.030, .0235], [-.15, .025, -.027, .019], [-.28, .021, -.023, .0135], [-.39, .015, -.016, .008], [-.46, .008, -.009, .004], [-.485, .003, -.003, .0015]];
const lisser = x => {
  let i = 0; while (i < COUPE.length - 2 && COUPE[i + 1][0] > x) i++;
  const f = (COUPE[i][0] - x) / (COUPE[i][0] - COUPE[i + 1][0]), [a, b, c, d] = [-1, 0, 1, 2].map(k => COUPE[Math.min(COUPE.length - 1, Math.max(0, i + k))]);
  return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
};

export function anguille() {
  const m = maille(), N = 12, L = 44;
  for (let i = 0; i <= L; i++) {
    const t = i / L, X = .5 - .985 * (t < .2 ? t * t * 2.2 + t * .06 : .1 + (t - .2) * 1.125), [, h, b, l] = lisser(X);      // plus de détail à la tête
    for (let j = 0; j <= N; j++) {
      const g = j / N * Math.PI * 2, s = Math.sin(g), c = Math.cos(g), H = Math.max(.0008, s > 0 ? h : -b), W = Math.max(.0008, l), ny = s / H, nz = c / W, r = Math.hypot(ny, nz);
      const k = m.point(X, s * H, c * W, X > .47 ? .5 : 0, ny / r, nz / r, 0, s); if (i && j) m.face(k - N - 2, k - N - 1, k - 1, k - 1, k - N - 1, k);
    }
  }
  // une seule nageoire continue : elle part derrière la tête, fait le tour de la queue et revient sous le ventre
  const ruban = (debut, sens) => { for (let i = 0; i <= 30; i++) {
    const t = i / 30, x = debut + (-.485 - debut) * t, [, h, b] = lisser(x), base = (sens > 0 ? h : b) * .85, large = .021 * Math.sin(Math.min(1, t * 3) * Math.PI / 2) * (1 + .25 * t);
    const recul = .018 * t ** 6, k = m.point(x, base, 0, 0, 0, 1, 1, 0); m.point(x - .004 - recul, base + sens * large * (1 - .62 * t ** 8), 0, 0, 0, 1, 1, 1);
    if (i) { m.face(k - 2, k - 1, k); m.face(k, k - 1, k + 1); }
  } };
  ruban(.2, 1); ruban(.06, -1);
  for (const s of [1, -1]) {
    const o = m.point(.375, -.004, s * .019, 0, 0, 1, 2, 0);
    [[.372, .006], [.352, .017], [.33, .016], [.318, .004], [.327, -.01], [.35, -.016], [.37, -.012]].forEach(([x, y], i) => { const k = m.point(x, y - .004, s * (.02 + (.375 - x) * .5), 0, 0, 1, 2, 1); if (i) m.face(o, k - 1, k); });
  }
  return m.finir();
}

// nage = [phase, ampleur de l'ondulation, courbure du virage]
export const SOMMET_ANGUILLE = `attribute vec2 donnee; attribute vec3 nage; varying vec3 vP,vN,vL; varying vec2 vD;
  float onde(float q){ return sin(nage.x-q*10.5)*nage.y*(.012+.075*q)*smoothstep(-.1,.35,q)+nage.z*q*q; }
  void main(){ float q=.5-position.x, d=(onde(q+.01)-onde(q-.01))/.02, r=1./sqrt(1.+d*d); vec3 p=vec3(.5-q,position.y,onde(q)), n=normal;
    p.x+=d*r*position.z; p.z+=r*position.z; p.x+=.35*nage.z*nage.z*q*q*q; if(donnee.x>.5&&donnee.x<1.5) p.z+=sin(nage.x*1.6-q*46.)*.004*donnee.y;
    n=normalize(vec3(n.x*r+n.z*d*r,n.y,n.z*r-n.x*d*r));
    mat4 mo=modelMatrix*instanceMatrix; vec4 w=mo*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(mo)*n); vL=position; vD=donnee; gl_Position=projectionMatrix*viewMatrix*w; }`;

export const couleurAnguille = (glsl, exag) => `uniform float uT,uCamProf,uRobe; varying vec3 vP,vN,vL; varying vec2 vD; ${glsl}
  void main(){ vec3 n=normalize(vN), c, v=vP-cameraPosition; float r=length(v), h=vD.y, brille=0., b=bruit(vec2(vL.x*60.,vL.y*90.)), g=bruit(vec2(vL.x*240.,vL.y*300.));
    vec3 dos=vec3(.135,.14,.075), flanc=vec3(.42,.37,.17), ventre=vec3(.80,.74,.50);
    if(vD.x<.75){ c=mix(flanc,dos,smoothstep(-.05,.6,h+(b-.5)*.35)); c=mix(c,ventre,smoothstep(-.3,-.75,h+(b-.5)*.2)); c*=.86+.28*g*smoothstep(9.,2.,r); brille=.6;
      c*=1.-.22*smoothstep(.0022,.0008,abs(vL.y-.001))*step(vL.x,.36);      // ligne latérale
      float bouche=smoothstep(.0014,.0005,abs(vL.y+.0062-.05*(.5-vL.x)*(.5-vL.x)*8.))*step(.448,vL.x); c*=1.-.6*bouche;
      float ouie=length((vL.xy-vec2(.385,-.007))*vec2(1.,.55)); c*=1.-.5*smoothstep(.0045,.002,ouie);
      float o=length(vL.xy-vec2(.4665,.0032)); c=mix(c,vec3(.70,.58,.24),smoothstep(.0058,.0050,o)); if(o<.0062){ c=mix(c,vec3(.015),smoothstep(.0036,.0029,o)); brille=1.1; } }
    else if(vD.x<1.5){ c=mix(mix(flanc,dos,step(0.,vL.y)*.8+.1),vec3(.52,.44,.22),vD.y*.55); c*=.86+.18*sin(vL.x*620.)*smoothstep(5.,1.5,r); n=normalize(vec3(n.x,.5,n.z)); }
    else { c=vec3(.30,.27,.14)*(.8+.35*vD.y); n=vec3(0.,.8,0.); }
    float l=.54+.6*max(0.,n.y*.75+.25)+brille*.55*pow(max(0.,dot(n,normalize(vec3(-.2,.85,-.35)))),18.);
    c*=l*1.12; c*=exp(vP.y/${exag.toFixed(1)}*vec3(.05,.014,.024)); gl_FragColor=vec4(mix(c,teinteEau(v.y/r,uCamProf),brume(r)),1.); }`;
