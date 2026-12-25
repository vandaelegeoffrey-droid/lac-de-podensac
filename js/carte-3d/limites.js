// ================================================================
// Limites des postes dans la visite sous l'eau : une paroi transparente
// que l'on traverse, du fond à la surface, entre deux zones voisines.
// Tracés : js/zones.js. Le long des berges, il n'y a pas de paroi.
// ================================================================
import { BufferGeometry, BufferAttribute, Mesh } from './three-r188.min.js?v=20261224e';

const surSegment = (x, z, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), px = a.x + dx * t, pz = a.z + dz * t;
  return { x: px, z: pz, d: Math.hypot(x - px, z - pz) };
};
const cotes = pts => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
const auBord = (pts, x, z) => Math.min(...cotes(pts).map(([a, b]) => surSegment(x, z, a, b).d));
const contient = (pts, x, z) => cotes(pts).reduce((c, [a, b]) => ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x ? !c : c), false);

/** `zones` : [{ pts: contour en mètres, … }], voisines l'une de l'autre dans l'ordre de la liste. */
export function creerLimites(zones, { sol, mat, glsl, exag }) {
  const parois = [];
  for (let i = 1; i < zones.length; i++) {
    const A = zones[i - 1], B = zones[i];
    // la limite commune : les côtés de l'une qui longent l'autre
    const seg = cotes(A.pts).filter(([a, b]) => [a, b, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }].every(p => auBord(B.pts, p.x, p.z) < 4));
    if (!seg.length) continue;
    const ligne = [...seg[0]];
    for (let n = seg.length; n--;) seg.forEach(([a, b]) => { if (ligne[ligne.length - 1] === a && !ligne.includes(b)) ligne.push(b); else if (ligne[0] === b && !ligne.includes(a)) ligne.unshift(a); });
    // les contours s'arrêtent parfois un peu avant la rive : on prolonge jusqu'à la terre
    const prolonger = (p, q) => { const n = Math.hypot(p.x - q.x, p.z - q.z), dx = (p.x - q.x) / n, dz = (p.z - q.z) / n; let r = 0; while (r < 40 && sol(p.x + dx * r, p.z + dz * r) < -.05) r++; return { x: p.x + dx * r, z: p.z + dz * r }; };
    const k = ligne.length - 1, debut = prolonger(ligne[0], ligne[1]), fin = prolonger(ligne[k], ligne[k - 1]);
    parois.push({ zones: [A, B], ligne: [debut, ...ligne, fin] });
  }

  const p = [], u = [], ix = [];
  parois.forEach(({ ligne }) => {
    let long = 0, suite = false;
    for (let i = 1; i < ligne.length; i++) {
      const a = ligne[i - 1], b = ligne[i], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / 1.5));
      for (let e = 0; e <= n; e++) {
        const x = a.x + (b.x - a.x) * e / n, z = a.z + (b.z - a.z) * e / n, h = sol(x, z) * exag, k = p.length / 3;
        if (h > -.1) { suite = false; continue; }
        p.push(x, h - .1, z, x, 0, z); u.push(long + L * e / n, 0, long + L * e / n, -h);
        if (suite) ix.push(k - 2, k, k - 1, k - 1, k, k + 1);
        suite = true;
      }
      long += L;
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('trame', new BufferAttribute(new Float32Array(u), 2)); g.setIndex(ix);
  const paroi = new Mesh(g, mat({
    transparent: true, depthWrite: false, side: 2,
    vertexShader: 'attribute vec2 trame; varying vec2 vT; varying vec3 vP; void main(){ vT=trame; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT,uCamProf; varying vec2 vT; varying vec3 vP; ${glsl}
      float fil(float x){ float w=fwidth(x); return (1.-smoothstep(.02,.02+w*1.5,abs(fract(x-.5)-.5)))*smoothstep(.45,.1,w); }
      void main(){ vec3 v=vP-cameraPosition; float r=length(v);
        float maille=max(fil((vT.x+vT.y)*.5),fil((vT.x-vT.y)*.5)), vague=.5+.5*sin(vT.y*1.3-uT*1.1+bruit(vT*.35+uT*.15)*5.);
        float bord=smoothstep(.45,.0,vT.y)+smoothstep(.5,.0,-vP.y);      // un liseré au fond et sous la surface
        float a=.13+.07*vague+.22*maille+.4*min(1.,bord);
        a*=mix(.25,1.,smoothstep(.6,4.5,r))*(1.-brume(r)*.92);              // elle s'efface quand on la traverse
        vec3 c=mix(vec3(1.,.72,.34),vec3(1.,.90,.68),maille*.5+.5*min(1.,bord)); c=mix(c,teinteEau(v.y/r,uCamProf),brume(r)*.6);
        gl_FragColor=vec4(c,a); }`,
  }));
  paroi.frustumCulled = false; paroi.renderOrder = 2;

  const contour = (g2, vers, pts) => { pts.forEach((q, i) => { const [x, y] = vers(q); if (i) g2.lineTo(x, y); else g2.moveTo(x, y); }); };
  const centre = z => (z.centre ||= { x: z.pts.reduce((s, q) => s + q.x, 0) / z.pts.length, z: (Math.min(...z.pts.map(q => q.z)) + Math.max(...z.pts.map(q => q.z))) / 2 });
  return {
    paroi, parois,
    /** Zone où l'on se trouve ; près des berges, la plus proche. Sur la limite même, on garde la zone `avant`. */
    dans(x, z, avant) {
      if (avant && auBord(avant.pts, x, z) < .6) return avant;
      const dedans = zones.find(q => contient(q.pts, x, z)); if (dedans) return dedans;
      return zones.map(q => [auBord(q.pts, x, z), q]).sort((a, b) => a[0] - b[0])[0]?.[1] || null;
    },
    /** Point de paroi le plus proche : { x, z, d, zones }. */
    proche(x, z) {
      let mieux = null;
      parois.forEach(q => { for (let i = 1; i < q.ligne.length; i++) { const s = surSegment(x, z, q.ligne[i - 1], q.ligne[i]); if (!mieux || s.d < mieux.d) mieux = { ...s, zones: q.zones }; } });
      return mieux;
    },
    /** Sur le plan du lac : les autres zones assombries, les limites en clair. */
    tracer(g2, vers, ici) {
      if (!zones.length) return;
      g2.save(); g2.globalCompositeOperation = 'source-atop';
      if (ici) { g2.beginPath(); g2.rect(0, 0, g2.canvas.width, g2.canvas.height); contour(g2, vers, ici.pts); g2.closePath(); g2.fillStyle = 'rgba(8,26,22,.42)'; g2.fill('evenodd'); }
      g2.lineCap = 'round'; g2.lineJoin = 'round';
      for (const [l, c] of [[9, 'rgba(8,26,22,.75)'], [4.5, '#fff1d6']]) { g2.beginPath(); parois.forEach(q => contour(g2, vers, q.ligne)); g2.lineWidth = l; g2.strokeStyle = c; g2.stroke(); }
      g2.restore();
    },
    numeroter(g2, vers, ici) {
      g2.save(); g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round';
      zones.forEach(z => { if (!/^\d+$/.test(z.id)) return; const [x, y] = vers(centre(z)); g2.font = `700 ${z === ici ? 50 : 38}px Inter, sans-serif`; g2.lineWidth = 9; g2.strokeStyle = 'rgba(8,26,22,.85)'; g2.strokeText(z.id, x, y); g2.fillStyle = z === ici ? '#ffc56e' : '#fff'; g2.fillText(z.id, x, y); });
      g2.restore();
    },
  };
}
