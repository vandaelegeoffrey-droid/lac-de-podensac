// ================================================================
// Se nourrir pendant la visite sous l'eau (demande de Geoffrey) : on
// touche une proie proche, le poisson file dessus et l'avale.
//  - carnassiers : petits poissons, selon leur propre taille ;
//  - carpes, amour et esturgeons : écrevisses et bouillettes d'amorçage.
// Les vraies prises et celles des clients ne sont jamais des proies :
// leurs pêcheurs viennent les y retrouver.
// ================================================================
import { BufferAttribute, BufferGeometry, Points, Vector3 } from './three-r188.min.js?v=20261224e';

export const CARNASSIERS = ['brochet', 'sandre', 'perche', 'bass', 'silure'];
const PORTEE = 13;           // distance (m) à laquelle on peut attaquer
const PART = .5;             // une proie fait au plus la moitié de son chasseur
const JAMAIS = ['baeri', 'noir'];      // esturgeons : jamais au menu
const NB = 48;
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const ecart = (a, b) => { const d = (b - a) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };

/**
 * Renvoie { vue, proieSous(x, y, marge), trop(x, y), attaquer(proie), chasser(P, dt), animer(dt), proche(P), enChasse }.
 * `moi()` : { espece, taille } du visiteur ; `mange(nom, nombre)` : appelé à chaque bouchée.
 */
export function creerRepas({ mat, cam, habitants, menuFretin, faune, peche, moi, mange }) {
  const V = new Vector3();
  let cible = null, reste = 0;

  // ── Ce qui se mange ─────────────────────────────────────────
  function* poissons() {
    for (const a of habitants) if (a.ne && !a.mange && !JAMAIS.includes(a.espece)) yield { bete: a, nom: a.E.nom, taille: a.taille, robe: 0 };
    for (const b of menuFretin.betes) if (b.ne) for (const p of b.poissons) if (!p.mange) yield { bete: p, nom: b.E.nom, taille: p.taille, robe: 0 };
    for (const b of faune.betes) if (b.ne && !b.mange && b.E.genre === 'anguille') yield { bete: b, nom: b.E.nom, taille: b.taille, robe: 0 };
  }
  function* fond() {
    for (const b of faune.betes) if (b.ne && !b.mange && b.E.genre === 'ecrevisse') yield { bete: b, nom: b.E.nom, taille: b.taille, robe: 1 };
    for (const b of peche.auSol()) yield { bete: b, nom: 'Bouillette', taille: .1, robe: 2, bille: true };
  }
  const chasseur = () => CARNASSIERS.includes(moi().espece);
  function* menu() {
    if (!chasseur()) return yield* fond();
    const max = moi().taille * PART; for (const p of poissons()) if (p.taille <= max) yield p;
  }

  // ── Viser ───────────────────────────────────────────────────
  function sous(liste, x, y, marge) {
    let best = null, note = 1e9;
    for (const p of liste) {
      const b = p.bete, d = V.set(b.x, b.y, b.z).distanceTo(cam.position); if (d > PORTEE + 4) continue;
      V.project(cam); if (V.z > 1) continue;
      const rayon = p.taille / d / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 4;      // demi-longueur à l'écran
      const e = Math.hypot((V.x + 1) / 2 * innerWidth - x, (1 - V.y) / 2 * innerHeight - y) - Math.max(rayon, 14) - marge;
      if (e < 0 && e + d < note) { note = e + d; best = p; }
    }
    return best;
  }

  // ── Bulles et miettes de la bouchée ─────────────────────────
  const grains = Array.from({ length: NB }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 9 })), g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(NB * 3), 3)); g.setAttribute('etat', new BufferAttribute(new Float32Array(NB * 2), 2));
  const vue = new Points(g, mat({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute vec2 etat; varying vec2 vE; void main(){ vE=etat; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=etat.x>0.?clamp((etat.y<.5?70.:46.)/max(.3,-v.z),2.,26.):0.; }',
    fragmentShader: `varying vec2 vE; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.||vE.x<=0.) discard;
      vec3 c=vE.y<.5?vec3(.82,.95,.93):vE.y<1.5?vec3(.86,.90,.88):vE.y<2.5?vec3(.55,.14,.07):vec3(.62,.38,.16);
      float a=vE.y<.5?smoothstep(.55,.95,d)*.8+.18+smoothstep(.35,.0,length(gl_PointCoord-vec2(.35,.32))*2.)*.6:smoothstep(1.,.6,d); gl_FragColor=vec4(c,a*vE.x); }`,
  }));
  vue.frustumCulled = false;
  let suivant = 0;
  function gerbe(b, robe) {
    for (let i = 0; i < 22; i++) {
      const q = grains[suivant = (suivant + 1) % NB], bulle = i < 10, a = Math.random() * 6.28, v = .3 + Math.random() * .7;
      Object.assign(q, { x: b.x, y: b.y + .05, z: b.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: bulle ? .6 + Math.random() : (Math.random() - .3) * .9, t: 0, sorte: bulle ? 0 : robe + 1 });
    }
  }

  function avaler() {
    const c = cible; cible = null; gerbe(c.bete, c.robe);
    mange(c.nom, c.bille ? peche.aspirer(c.bete, .6) : (c.bete.mange = true, 1));
  }
  return {
    vue,
    get enChasse() { return !!cible; },
    /** Proie que le visiteur peut attaquer sous ce point de l'écran. */
    proieSous: (x, y, marge = 0) => sous(menu(), x, y, marge),
    /** Vrai si un carnassier vise un poisson trop gros pour lui. */
    trop: (x, y) => chasseur() && !!sous(poissons(), x, y, 0),
    /** Une proie est-elle à portée de nage ? */
    proche(P) { for (const { bete: b } of menu()) if (Math.hypot(b.x - P.x, b.y - P.y, b.z - P.z) < 8) return true; return false; },
    attaquer(p) { if (cible) cible.bete.vise = false; cible = p; if (p) { p.bete.vise = true; reste = 3; } },
    /** Fonce sur la proie : oriente et lance le poisson `P`. */
    chasser(P, dt, pointe) {
      const b = cible.bete, L = moi().taille; reste -= dt;
      if (reste < 0 || b.mange || (cible.bille && !peche.existe(b))) { b.vise = false; cible = null; return 0; }
      const dx = b.x - P.x, dy = b.y - P.y, dz = b.z - P.z, plat = Math.hypot(dx, dz), e = ecart(P.cap, Math.atan2(dz, dx)), ct = Math.cos(P.tang);
      const gueule = Math.hypot(dx - Math.cos(P.cap) * ct * L * .42, dy - Math.sin(P.tang) * L * .42, dz - Math.sin(P.cap) * ct * L * .42);
      if (gueule < .32 + cible.taille * .3 || (plat < .55 && Math.abs(dy) < .9)) { avaler(); P.vit *= .4; return 0; }
      const vire = borne(e, -7 * dt, 7 * dt); P.cap += vire;
      P.tang += (borne(Math.atan2(dy, Math.max(plat, .4)), -1, 1) - P.tang) * Math.min(1, dt * 8);
      const but = (chasseur() ? 13 * pointe : 7) * Math.max(.12, Math.cos(e)) * borne(plat / 2.5, .35, 1);
      P.vit += (but - P.vit) * Math.min(1, dt * 8);
      return vire / Math.max(dt, .001) / 4;
    },
    animer(dt) {
      if (grains.every(q => q.t > 1.6)) { vue.visible = false; return; }
      vue.visible = true; const p = g.attributes.position.array, a = g.attributes.etat.array;
      grains.forEach((q, i) => {
        q.t += dt; const f = Math.exp(-dt * 2.2); q.vx *= f; q.vz *= f; if (q.sorte) q.vy = q.vy * f - dt * .25;
        q.x += q.vx * dt; q.y = Math.min(-.03, q.y + q.vy * dt); q.z += q.vz * dt;
        p.set([q.x, q.y, q.z], i * 3); a[i * 2] = q.t > 1.6 ? 0 : Math.min(1, (1.6 - q.t) * 1.6); a[i * 2 + 1] = q.sorte || 0;
      });
      g.attributes.position.needsUpdate = g.attributes.etat.needsUpdate = true;
    },
  };
}
