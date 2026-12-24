// ================================================================
// Formulaire « Ma prise » : photo → contour → clone 3D → envoi.
// La photo est traitée dans le navigateur ; seules une copie réduite
// (sans position GPS) et la peau du poisson sont envoyées.
// ================================================================
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, ShaderMaterial, TextureLoader, Vector2, DoubleSide } from './carte-3d/three-r188.min.js?v=20261224e';
import { formeDe, fabriquerPrise, SOMMET_PRISE, couleurPrise } from './carte-3d/poissons.js?v=20261224f';
import { sensDuDos, ajusterContour, boutsDeQueue, contour, derouler } from './carte-3d/decoupe.js?v=20261224f';
import { silhouette, gabarit, queueType } from './carte-3d/clone.js?v=20261224f';
import { chargerRelief } from './carte-3d/relief.js?v=20261224f';
import { NOMS, CONDITION, nettoyer, nouvelId, presDe, envoyer, garder, mesPrises, oublier } from './carte-3d/clients.js?v=20261224f';

const $ = id => document.getElementById(id);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dire = (id, t) => { $(id).textContent = t || ''; $(id).hidden = !t; };

// ── 1. Photo ────────────────────────────────────────────────────
let photo = null, pixels = null, masque = null, mg = null;     // photo (≤ 1600 px), ses pixels, zones gommées
let pg = null, etape = '', outil = 'points', vue = null;       // points du contour, étape, outil, cadrage

$('mp-fichier').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  dire('mp-erreur-photo');
  try {
    const url = URL.createObjectURL(f), im = new Image();
    im.src = url; await im.decode();
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    photo = document.createElement('canvas'); photo.width = Math.round(im.naturalWidth * k); photo.height = Math.round(im.naturalHeight * k);
    const g = photo.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, photo.width, photo.height); URL.revokeObjectURL(url);
    pixels = g.getImageData(0, 0, photo.width, photo.height);
  } catch {
    photo = null;
    return dire('mp-erreur-photo', 'Cette photo ne s\'ouvre pas. Essayez avec une photo au format JPG ou PNG.');
  }
  commencer();
};
$('mp-espece').onchange = () => { if (pg && pg.hauts) { placerContour(); fabriquer(); } else commencer(); };

function commencer() {
  if (!photo) return;
  if (!$('mp-espece').value) return dire('mp-erreur-photo', 'Choisissez aussi l\'espèce : elle donne la forme du clone.');
  dire('mp-erreur-photo');
  masque = document.createElement('canvas'); masque.width = Math.ceil(photo.width / 2); masque.height = Math.ceil(photo.height / 2);
  mg = masque.getContext('2d', { willReadFrequently: true });
  pg = {}; choisirOutil('points');
  $('mp-atelier').hidden = false; $('mp-outils').hidden = true;
  vue = { x: 0, y: 0, l: photo.width, h: photo.height };
  dimensionner(); passer('nez');
  $('mp-atelier').scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'start' });
}
function passer(e) {
  etape = e;
  $('mp-consigne').textContent = {
    nez: 'Touchez le bout du nez du poisson.',
    queue: 'Touchez maintenant l\'endroit où le corps finit et où la nageoire de la queue commence.',
    contour: 'Ajustez les points pour que la ligne suive le dos, le ventre et la queue. Des doigts sur le poisson ? Gommez-les.',
  }[e];
  if (e === 'contour') $('mp-photo').setAttribute('aria-label', 'Votre photo avec le contour du poisson : faites glisser les points');
  dessiner();
}
const forme = () => formeDe($('mp-espece').value);
function placerContour() {
  const c = forme().coupe, dos = pg.dosForce ?? sensDuDos(pixels, pg.nez, pg.queue, c);
  const force = pg.dosForce;
  pg = ajusterContour(pixels, pg.nez, pg.queue, dos, c);
  if (force !== undefined) pg.dosForce = force;
  [pg.qh, pg.qb] = boutsDeQueue(pg, c, queueType($('mp-espece').value)).map(p => ({ x: borne(p.x, 0, photo.width - 1), y: borne(p.y, 0, photo.height - 1) }));
  const pts = points().map(p => p.p), xs = pts.map(p => p.x), ys = pts.map(p => p.y), m = Math.hypot(pg.queue.x - pg.nez.x, pg.queue.y - pg.nez.y) * .13;
  const x = Math.min(...xs) - m, y = Math.min(...ys) - m;                    // on se rapproche du poisson
  vue = { x, y, l: Math.max(...xs) + m - x, h: Math.max(...ys) + m - y };
  dimensionner();
}
const points = () => [
  { p: pg.nez, bout: 1 }, { p: pg.queue, bout: 1 }, ...pg.hauts.map(p => ({ p })), ...pg.bas.map(p => ({ p })), { p: pg.qh, nag: 1 }, { p: pg.qb, nag: 1 },
];

// ── 2. Atelier : contour et gomme ───────────────────────────────
const toile = $('mp-photo'), g = toile.getContext('2d');
let ech = 1, tenu = null, doigt = null;
function dimensionner() {
  if (!vue) return;
  const l = toile.parentElement.clientWidth, dpr = Math.min(2, devicePixelRatio || 1), haut = Math.min(innerHeight * .68, l * borne(vue.h / vue.l, .5, 1.5));
  toile.style.height = haut + 'px'; toile.width = l * dpr; toile.height = haut * dpr;
  ech = Math.min(toile.width / vue.l, toile.height / vue.h);
  dessiner();
}
const versEcran = p => ({ x: (p.x - vue.x - vue.l / 2) * ech + toile.width / 2, y: (p.y - vue.y - vue.h / 2) * ech + toile.height / 2 });
function versPhoto(e) {
  const r = toile.getBoundingClientRect(), k = toile.width / r.width;
  return { x: ((e.clientX - r.left) * k - toile.width / 2) / ech + vue.x + vue.l / 2, y: ((e.clientY - r.top) * k - toile.height / 2) / ech + vue.y + vue.h / 2 };
}
function peindre(c, e) {
  const o = versEcran({ x: 0, y: 0 });
  c.drawImage(photo, o.x, o.y, photo.width * ech, photo.height * ech);
  c.globalAlpha = .55; c.drawImage(masque, o.x, o.y, photo.width * ech, photo.height * ech); c.globalAlpha = 1;
  if (!pg.hauts) { if (pg.nez) rond(c, pg.nez, '#f2a541', e); return; }
  const cp = forme().coupe, xq = cp[cp.length - 1][0], bord = contour(pg, cp);
  for (const [t, l] of [['rgba(8,24,19,.65)', 5], ['#fff', 2]]) {
    c.strokeStyle = t; c.lineWidth = l * e;
    for (const k of ['d', 'v']) { c.beginPath(); for (let i = 0; i <= 60; i++) { const p = versEcran(bord(.5 + (xq - .5) * i / 60)[k]); c.lineTo(p.x, p.y); } c.stroke(); }
    c.setLineDash([7 * e, 6 * e]); c.beginPath(); [bord(xq).d, pg.qh, pg.qb, bord(xq).v].forEach((p, i) => { const q = versEcran(p); if (i !== 2) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); }); c.stroke(); c.setLineDash([]);
  }
  if (outil === 'points') points().forEach(p => rond(c, p.p, p.nag ? '#7bb79e' : p.bout ? '#f2a541' : '#fff', e));
}
function rond(c, p, t, e) { const q = versEcran(p); c.beginPath(); c.arc(q.x, q.y, 8 * e, 0, 7); c.fillStyle = t; c.fill(); c.lineWidth = 2.5 * e; c.strokeStyle = '#12302a'; c.stroke(); }
function dessiner() {
  if (!photo || !vue) return;
  const e = toile.width / (toile.clientWidth || toile.width);
  g.clearRect(0, 0, toile.width, toile.height); peindre(g, e);
  if (doigt && tenu) {                        // loupe : le doigt cache ce qu'il déplace
    const q = versEcran(doigt), R = 62 * e, cx = q.x < toile.width / 2 ? toile.width - R - 8 * e : R + 8 * e, cy = R + 8 * e;
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.fillStyle = '#0c211c'; g.fill(); g.translate(cx, cy); g.scale(2, 2); g.translate(-q.x, -q.y);
    const o = outil; outil = 'aucun'; peindre(g, e / 2); outil = o; g.restore();
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.lineWidth = 3 * e; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(cx, cy, 4 * e, 0, 7); g.stroke();
  }
}
function pointSous(e) {
  const p = versPhoto(e), k = toile.width / toile.clientWidth, r = (e.pointerType === 'mouse' ? 16 : 30) * k / ech;
  return points().map(q => ({ q: q.p, d: Math.hypot(q.p.x - p.x, q.p.y - p.y) })).filter(q => q.d < r).sort((a, b) => a.d - b.d)[0];
}
toile.addEventListener('touchstart', e => {   // la page défile, sauf si l'on tient un point ou la gomme
  if (etape === 'contour' && (outil === 'gomme' || pointSous(e.touches[0]))) e.preventDefault();
}, { passive: false });
toile.addEventListener('click', e => {
  if (etape !== 'nez' && etape !== 'queue') return;
  const p = versPhoto(e); p.x = borne(p.x, 0, photo.width); p.y = borne(p.y, 0, photo.height);
  pg[etape] = p;
  if (etape === 'nez') return passer('queue');
  if (Math.hypot(p.x - pg.nez.x, p.y - pg.nez.y) < 60) return passer('queue');
  placerContour(); $('mp-outils').hidden = false; passer('contour'); fabriquer(); montrerInfos();
});
toile.addEventListener('pointerdown', e => {
  if (etape !== 'contour') return;
  const s = outil === 'points' ? pointSous(e) : null;
  if (outil === 'points' && !s) return;
  toile.setPointerCapture(e.pointerId); tenu = s ? s.q : 'gomme'; doigt = versPhoto(e);
  if (tenu === 'gomme') gommer(doigt, doigt);
  dessiner();
});
toile.addEventListener('pointermove', e => {
  if (!tenu) return;
  const p = versPhoto(e);
  if (tenu === 'gomme') gommer(doigt, p); else { tenu.x = p.x; tenu.y = p.y; }
  doigt = p; dessiner(); bientot();
});
for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, () => { if (tenu) { tenu = doigt = null; dessiner(); fabriquer(); } });
function gommer(a, b) {
  mg.strokeStyle = '#d64541'; mg.lineCap = 'round'; mg.lineWidth = 26 * toile.width / toile.clientWidth / ech / 2;
  mg.beginPath(); mg.moveTo(a.x / 2, a.y / 2); mg.lineTo(b.x / 2 + .01, b.y / 2); mg.stroke();
}
function choisirOutil(o) {
  outil = o; $('mp-points').setAttribute('aria-pressed', o === 'points'); $('mp-gomme').setAttribute('aria-pressed', o === 'gomme');
  if (etape === 'contour') $('mp-consigne').textContent = o === 'gomme' ? 'Passez sur les doigts : la peau voisine les remplace.' : 'Ajustez les points pour que la ligne suive le dos, le ventre et la queue.';
  dessiner();
}
$('mp-points').onclick = () => choisirOutil('points');
$('mp-gomme').onclick = () => choisirOutil('gomme');
$('mp-inverser').onclick = () => { pg.dosForce = -pg.dos; placerContour(); fabriquer(); };
$('mp-recommencer').onclick = commencer;
addEventListener('resize', dimensionner);

// ── Aperçu 3D ───────────────────────────────────────────────────
let rendu = null, scene, cam, poisson = null, g3 = [1, 1, 1], tour = 0;
const nage = new Vector2(0, .5);
function lancer3D() {
  if (rendu) return true;
  try { rendu = new WebGLRenderer({ canvas: $('mp-3d'), antialias: true, alpha: true }); } catch { $('mp-attente').textContent = 'L\'aperçu 3D ne marche pas sur cet appareil, mais vous pouvez envoyer votre prise.'; return false; }
  rendu.setClearColor(0, 0); rendu.setPixelRatio(Math.min(2, devicePixelRatio));
  scene = new Scene(); cam = new PerspectiveCamera(32, 4 / 3, .1, 20); cam.position.set(0, .1, 1.85); cam.lookAt(0, 0, 0);
  let avant = 0;
  const image = t => {
    requestAnimationFrame(image);
    const dt = Math.min(.05, (t - avant) / 1000); avant = t;
    if (!poisson || $('mp-atelier').hidden) return;
    const l = $('mp-3d').clientWidth, h = $('mp-3d').clientHeight;
    if (rendu.domElement.width !== Math.round(l * rendu.getPixelRatio())) rendu.setSize(l, h, false);
    tour += dt; nage.x += calme ? 0 : dt * 3.2;
    poisson.rotation.y = calme ? -.3 : Math.sin(tour * .5) * .75;
    rendu.render(scene, cam);
  };
  requestAnimationFrame(image);
  return true;
}
const FAUSSE_EAU = 'vec3 teinteEau(float a,float b){ return vec3(.1,.3,.28); } float brume(float d){ return 0.; }';
let numero = 0, attente = 0;
function fabriquer(fin = .5) {
  clearTimeout(attente); attente = 0;
  const peau = peler(fin); g3 = peau.g;
  if (!lancer3D()) return;
  const n = ++numero;
  new TextureLoader().load(peau.toile.toDataURL('image/jpeg', .85), robe => {
    if (n !== numero) return robe.dispose();
    robe.flipY = false; robe.anisotropy = 4; robe.needsUpdate = true;
    if (poisson) { scene.remove(poisson); poisson.geometry.dispose(); poisson.material.uniforms.uRobe.value.dispose(); poisson.material.dispose(); }
    const f = fiche();
    poisson = new Mesh(fabriquerPrise(silhouette(f)), new ShaderMaterial({ side: DoubleSide, vertexShader: SOMMET_PRISE, fragmentShader: couleurPrise(FAUSSE_EAU, 1000),
      uniforms: { uRobe: { value: robe }, uGain: { value: 1 }, uNage: { value: nage }, uVise: { value: 0 }, uCamProf: { value: 0 } } }));
    poisson.scale.z = gabarit(f).large; poisson.frustumCulled = false; scene.add(poisson);
    $('mp-attente').hidden = true;
  });
}
function bientot() { if (!attente) attente = setTimeout(() => fabriquer(.25), 220); }
function peler(fin) {
  const c = forme().coupe, m = mg.getImageData(0, 0, masque.width, masque.height), w = masque.width, h = masque.height;
  const gomme = (x, y) => { x = x / 2 | 0; y = y / 2 | 0; return x >= 0 && y >= 0 && x < w && y < h && m.data[(y * w + x) * 4 + 3] > 60; };
  return derouler(pixels, pg, c, queueType($('mp-espece').value), gomme, fin);
}

// ── 3. Informations et plan du lac ──────────────────────────────
let lac = null, fondPlan = null, marque = null, postes = [];
const plan = $('mp-plan'), gp = plan.getContext('2d');
async function montrerInfos() {
  $('mp-infos').hidden = false;
  const d = new Date(), z = v => String(v).padStart(2, '0'); $('mp-date').max = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  if (lac) return;
  try { lac = await chargerRelief(); } catch { $('mp-lieu').textContent = 'Le plan du lac ne se charge pas. Choisissez un poste dans la liste.'; return; }
  fondPlan = lac.plan(); plan.width = lac.nu * 2; plan.height = lac.nv * 2;
  postes = (typeof POSTES === 'undefined' ? [] : POSTES).filter(p => p.lat && p.lng).map(p => ({ id: p.id, nom: p.nom, ...lac.depuisGPS(p.lat, p.lng) }));
  if ($('mp-poste').options.length < 2) postes.forEach(p => $('mp-poste').add(new Option(p.nom, p.id)));
  dessinerPlan();
}
const surPlan = p => ({ x: (p.x + lac.LX / 2) / lac.pas * 2, y: (p.z + lac.LZ / 2) / lac.pas * 2 });
function dessinerPlan() {
  gp.clearRect(0, 0, plan.width, plan.height); gp.imageSmoothingQuality = 'high'; gp.drawImage(fondPlan, 0, 0, plan.width, plan.height);
  gp.textAlign = 'center'; gp.textBaseline = 'middle'; gp.font = '600 24px Inter, sans-serif'; gp.lineWidth = 3;
  postes.forEach(p => { const q = surPlan(p); gp.beginPath(); gp.arc(q.x, q.y, 19, 0, 7); gp.fillStyle = '#f6f0e4'; gp.fill(); gp.strokeStyle = '#12302a'; gp.stroke(); gp.fillStyle = '#14211d'; gp.fillText(p.id, q.x, q.y + 1); });
  if (!marque) return;
  const q = surPlan(marque);
  gp.beginPath(); gp.arc(q.x, q.y - 34, 20, Math.PI * .85, Math.PI * .15); gp.lineTo(q.x, q.y); gp.closePath(); gp.fillStyle = '#f2a541'; gp.fill(); gp.lineWidth = 4; gp.strokeStyle = '#12302a'; gp.stroke();
  gp.beginPath(); gp.arc(q.x, q.y - 34, 7, 0, 7); gp.fillStyle = '#12302a'; gp.fill();
}
function marquer(x, z) {
  marque = -lac.sol(x, z) > .8 ? { x, z } : lac.versLeLarge(x, z, 1, 1);
  const pr = postes.map(p => ({ p, d: Math.hypot(p.x - marque.x, p.z - marque.z) })).sort((a, b) => a.d - b.d)[0], prof = -lac.sol(marque.x, marque.z);
  $('mp-lieu').textContent = `${pr && pr.d < 70 ? presDe(pr.p.nom) : 'Au large'}, environ ${prof.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m de fond.`;
  dessinerPlan();
}
plan.addEventListener('click', e => {
  if (!lac) return;
  const r = plan.getBoundingClientRect(); $('mp-poste').value = '';
  marquer(((e.clientX - r.left) / r.width - .5) * lac.LX, ((e.clientY - r.top) / r.height - .5) * lac.LZ);
});
$('mp-poste').onchange = () => {
  const p = postes.find(q => String(q.id) === $('mp-poste').value);
  if (!p) return;
  const v = lac.versLeLarge(p.x, p.z, 1.8, 6); marquer(v.x, v.z);
  const d = $('mp-defile'); d.scrollLeft = surPlan(marque).x / plan.width * plan.clientWidth - d.clientWidth / 2;
};

// ── Envoi ───────────────────────────────────────────────────────
const nombre = id => { const t = $(id).value.replace(/\s|kg|cm/gi, '').replace(',', '.'); return t === '' ? 0 : Number(t); };
let id = nouvelId();
const fiche = () => nettoyer({ id, n: $('mp-nom').value, e: $('mp-espece').value, d: $('mp-date').value, p: nombre('mp-poids'), t: nombre('mp-taille'), m: $('mp-mot').value, x: marque ? marque.x : 0, z: marque ? marque.z : 0, g: g3 });
function verifier() {
  const p = nombre('mp-poids'), t = nombre('mp-taille');
  const cas = [
    [!$('mp-nom').value.trim(), 'mp-nom', 'Indiquez votre nom ou un surnom.'],
    [!$('mp-date').value || $('mp-date').value > $('mp-date').max || $('mp-date').value < $('mp-date').min, 'mp-date', 'Indiquez la date de la prise.'],
    [!(p >= 0 && p <= 150), 'mp-poids', 'Le poids doit être un nombre de kilos, par exemple 12,5.'],
    [!(t >= 0 && t <= 300), 'mp-taille', 'La longueur doit être un nombre de centimètres, par exemple 82.'],
    [!p && !t, 'mp-poids', 'Indiquez au moins le poids ou la longueur : ils donnent la taille du clone.'],
    [p && t && Math.abs(Math.log(p * 1e5 / t ** 3 / CONDITION[$('mp-espece').value])) > 1.4, 'mp-poids', 'Le poids et la longueur ne vont pas ensemble. Vérifiez les kilos et les centimètres.'],
    [!marque, 'mp-poste', 'Montrez sur le plan où vous l\'avez pêché.'],
    [!$('mp-accord').checked, 'mp-accord', 'Cochez l\'accord de publication pour envoyer votre prise.'],
  ].find(c => c[0]);
  if (!cas) return true;
  dire('mp-erreur', cas[2]); $(cas[1]).focus(); return false;
}
function image(c, max, taille, q) {       // photo réduite, sous la limite de taille de la base
  for (;; max *= .85, q = Math.max(.55, q - .05)) {
    const k = Math.min(1, max / Math.max(c.width, c.height)), t = document.createElement('canvas'); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
    const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, t.width, t.height);
    const s = t.toDataURL('image/jpeg', q); if (s.length < taille || max < 200) return s;
  }
}
$('ma-prise').onsubmit = async e => {
  e.preventDefault(); dire('mp-erreur');
  if (!pg || !pg.hauts || !verifier()) return;
  const b = $('mp-envoyer'), t = b.textContent; b.disabled = true; b.textContent = 'Envoi en cours…';
  await new Promise(r => setTimeout(r, 30));
  const peau = peler(1); g3 = peau.g;
  const f = fiche(), prise = { fiche: f, texture: image(peau.toile, 1024, 240000, .82), photo: image(photo, 900, 380000, .76), envoyee: false };
  try {
    await envoyer(f, prise.texture, prise.photo);
    prise.envoyee = true;
    if (window.lacTrack) window.lacTrack('prise_envoyee');
  } catch (err) { console.warn('[Ma prise]', err.message); }
  b.disabled = false; b.textContent = t;
  const gardee = garder(prise);
  if (!prise.envoyee) {
    dire('mp-erreur', 'L\'envoi n\'a pas marché. ' + (gardee ? 'Votre poisson est gardé sur cet appareil : vous pouvez déjà le voir dans « Vos prises », en haut de la page. ' : '') + 'Réessayez dans un moment.');
    return lister();
  }
  $('mp-voir').href = 'carte-3d.html#clone-' + f.id; $('mp-voir').hidden = !gardee;
  $('mp-fini-texte').textContent = gardee ? 'Vous pouvez déjà le retrouver dans le lac depuis cet appareil. Les autres visiteurs le verront dès que nous aurons validé votre prise.' : 'Il apparaîtra dans le lac dès que nous aurons validé votre prise.';
  $('ma-prise').hidden = true; $('mp-miennes').hidden = true; $('mp-fini').hidden = false; $('mp-fini').focus(); $('mp-fini').scrollIntoView({ block: 'center' });
};
$('mp-autre').onclick = () => location.reload();

function lister() {
  const l = mesPrises(); $('mp-miennes').hidden = !l.length;
  $('mp-miennes').querySelector('ul').replaceChildren(...l.map(({ fiche: f, envoyee }) => {
    const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('button');
    a.href = 'carte-3d.html#clone-' + f.id; a.textContent = `Voir nager : ${NOMS[f.e]}${f.d ? ' du ' + new Date(f.d + 'T12:00').toLocaleDateString('fr-FR') : ''}`;
    b.type = 'button'; b.textContent = 'Retirer de cet appareil'; b.onclick = () => { oublier(f.id); lister(); };
    li.append(a, envoyee ? '' : 'Pas encore envoyée', b); return li;
  }));
}
lister();
