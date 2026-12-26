// ================================================================
// Aperçu 3D d'une prise, hors du lac : formulaire « Ma prise » et
// validation dans l'admin. Le poisson nage sur place ; on le fait
// tourner en glissant. Un seul moteur 3D sert à tous les aperçus.
// ================================================================
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, ShaderMaterial, TextureLoader, Vector2, DoubleSide } from './three-r188.min.js?v=20261224e';
import { fabriquerPrise, reglages, GLSL_BRUIT, SOMMET_PRISE, couleurPrise } from './poissons.js?v=20261226s';
import { silhouette, gabarit } from './clone.js?v=20261226s';

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAUSSE_EAU = 'vec3 teinteEau(float a,float b){ return vec3(.1,.3,.28); } float brume(float d){ return 0.; }';
const nage = new Vector2(0, .5), vues = new Set();
let rendu = null, avant = 0;

function image(t) {
  if (!vues.size) { avant = 0; return; }
  requestAnimationFrame(image);
  const dt = Math.min(.05, (t - avant) / 1000); avant = t;
  if (!calme) nage.x += dt * 3.2;
  vues.forEach(v => {
    if (!v.toile.isConnected) return v.fermer();
    const r = v.toile.getBoundingClientRect();
    if (!v.poisson || !r.width || r.bottom < 0 || r.top > innerHeight) return;
    const k = Math.min(2, devicePixelRatio || 1), l = Math.round(r.width * k), h = Math.round(r.height * k);
    if (v.toile.width !== l || v.toile.height !== h) { v.toile.width = l; v.toile.height = h; }
    if (!calme && !v.tenu) v.temps += dt;
    v.poisson.rotation.y = v.angle + (calme ? -.3 : Math.sin(v.temps * .5) * .7);
    v.cam.aspect = l / h; v.cam.position.z = Math.max(1.4, 2.15 / v.cam.aspect); v.cam.updateProjectionMatrix();
    rendu.setSize(l, h, false); rendu.render(v.scene, v.cam);
    v.g.clearRect(0, 0, l, h); v.g.drawImage(rendu.domElement, 0, 0);
  });
}

/** Prépare un aperçu dans ce canvas. Renvoie null si l'appareil n'a pas de 3D. */
export function creerApercu(toile) {
  if (!rendu) {
    try { rendu = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return null; }
    rendu.setClearColor(0, 0); rendu.setPixelRatio(1);
  }
  const v = { toile, g: toile.getContext('2d'), scene: new Scene(), cam: new PerspectiveCamera(32, 1.5, .1, 20), poisson: null, angle: 0, temps: 0, tenu: null };
  v.cam.position.set(0, .06, 1.8);
  const vider = () => { if (!v.poisson) return; v.scene.remove(v.poisson); v.poisson.geometry.dispose(); v.poisson.material.uniforms.uRobe.value.dispose(); v.poisson.material.dispose(); v.poisson = null; };
  let numero = 0;
  /** Change la forme sans recharger la peau. modele : { forme (pour fabriquerPrise), large }. */
  v.former = modele => {
    if (!v.poisson) return;
    v.poisson.geometry.dispose(); v.poisson.geometry = fabriquerPrise(modele.forme);
    v.poisson.scale.z = modele.large; v.poisson.material.uniforms.uGain.value = modele.forme.gain || 1;
    v.poisson.material.defines = reglages(modele.forme.espece); v.poisson.material.needsUpdate = true;
  };
  v.montrer = (fiche, source, modele = { forme: silhouette(fiche), large: gabarit(fiche).large }) => new Promise((ok, non) => {
    const n = ++numero;
    new TextureLoader().load(source, robe => {
      if (n !== numero) { robe.dispose(); return ok(false); }
      robe.flipY = false; robe.anisotropy = 4; robe.needsUpdate = true; vider();
      v.poisson = new Mesh(fabriquerPrise(modele.forme), new ShaderMaterial({ side: DoubleSide, defines: reglages(modele.forme.espece), vertexShader: SOMMET_PRISE, fragmentShader: couleurPrise(GLSL_BRUIT + FAUSSE_EAU, 1000),
        uniforms: { uRobe: { value: robe }, uGain: { value: modele.forme.gain || 1 }, uNage: { value: nage }, uVise: { value: 0 }, uCamProf: { value: 0 } } }));
      v.poisson.scale.z = modele.large; v.poisson.frustumCulled = false; v.scene.add(v.poisson);
      if (!vues.size) requestAnimationFrame(image);
      vues.add(v); ok(true);
    }, undefined, () => non(new Error('Peau du poisson illisible')));
  });
  v.fermer = () => { vues.delete(v); vider(); };
  toile.style.touchAction = 'pan-y'; toile.style.cursor = 'grab';
  toile.addEventListener('pointerdown', e => { v.tenu = e.clientX; toile.setPointerCapture(e.pointerId); });
  toile.addEventListener('pointermove', e => { if (v.tenu !== null) { v.angle += (e.clientX - v.tenu) * .012; v.tenu = e.clientX; } });
  for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, () => { v.tenu = null; });
  return v;
}
