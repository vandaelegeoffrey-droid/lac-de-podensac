// ================================================================
// Formulaire « Ma prise » : photo → contour → clone 3D → envoi.
// La photo est traitée dans le navigateur ; seules une copie réduite
// (sans position GPS) et la peau du poisson sont envoyées.
// ================================================================
import { formeDe } from './carte-3d/poissons.js?v=20261224n';
import { sensDuDos, ajusterContour, contour, derouler, suivreTrace, aUneQueue, tourDeQueue, queueDuTrace, lisserTour } from './carte-3d/decoupe.js?v=20261225d';
import { queueType } from './carte-3d/clone.js?v=20261225d';
import { creerApercu } from './carte-3d/apercu.js?v=20261225d';
import { chargerRelief } from './carte-3d/relief.js?v=20261224f';
import { NOMS, CONDITION, nettoyer, nouvelId, presDe, envoyer, garder, mesPrises, oublier } from './carte-3d/clients.js?v=20261225d';

const $ = id => document.getElementById(id);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dire = (id, t) => { $(id).textContent = t || ''; $(id).hidden = !t; };

// ── 1. Photo ────────────────────────────────────────────────────
let photo = null, pixels = null, masque = null, mg = null;     // photo (≤ 1600 px), ses pixels, zones gommées
let pg = null, etape = '', outil = 'points', vue = null, vueTout = null;       // points du contour, étape, outil, cadrage (et celui du poisson entier)
let tour = null, trait = null, corpsTrace = false;              // poignées de la queue une fois ajustées, trait en cours, corps dessiné

/** Image dessinable et sa taille. Safari lit les .heic lui-même ; ailleurs, un décodeur est chargé à la demande. */
async function ouvrir(f) {
  const url = URL.createObjectURL(f), im = new Image();
  try { im.src = url; await im.decode(); return { im, l: im.naturalWidth, h: im.naturalHeight }; } catch (err) {
    if (new TextDecoder().decode(await f.slice(4, 8).arrayBuffer()) !== 'ftyp') throw err;     // ni HEIC ni HEIF : fichier vraiment illisible
    dire('mp-lecture', 'Photo d\'iPhone (HEIC) : conversion en cours, quelques secondes…');
    const { heicTo } = await import('./vendor/heic-to-1.6.7.min.js'), bm = await heicTo({ blob: f, type: 'bitmap' });
    return { im: bm, l: bm.width, h: bm.height };
  } finally { URL.revokeObjectURL(url); }
}
let lecture = 0;
$('mp-fichier').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  const n = ++lecture;                                          // une autre photo choisie entre-temps prend la place
  dire('mp-erreur-photo'); dire('mp-lecture');
  try {
    const { im, l, h } = await ouvrir(f);
    if (n !== lecture) return;
    const k = Math.min(1, 1600 / Math.max(l, h));
    photo = document.createElement('canvas'); photo.width = Math.round(l * k); photo.height = Math.round(h * k);
    const g = photo.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, photo.width, photo.height); if (im.close) im.close();
    pixels = g.getImageData(0, 0, photo.width, photo.height);
  } catch {
    if (n !== lecture) return;
    photo = null; dire('mp-lecture');
    return dire('mp-erreur-photo', 'Cette photo ne s\'ouvre pas. Essayez avec une photo au format JPG, PNG ou HEIC.');
  }
  dire('mp-lecture');
  commencer();
};
$('mp-espece').onchange = () => { if (pg && pg.hauts) { placerContour(); fabriquer(); } else commencer(); };

function commencer() {
  if (!photo) return;
  if (!$('mp-espece').value) return dire('mp-erreur-photo', 'Choisissez aussi l\'espèce : elle donne la forme du clone.');
  dire('mp-erreur-photo');
  masque = document.createElement('canvas'); masque.width = Math.ceil(photo.width / 2); masque.height = Math.ceil(photo.height / 2);
  mg = masque.getContext('2d', { willReadFrequently: true });
  pg = {}; tour = trait = null; corpsTrace = false; etape = ''; vueTout = null; choisirOutil('points');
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
    contour: CONSIGNES.points + ' Passez ensuite aux « Points de la queue ».',
  }[e];
  if (e === 'contour') $('mp-photo').setAttribute('aria-label', 'Votre photo avec le contour du poisson : faites glisser les points');
  dessiner();
}
const CONSIGNES = {
  points: 'Glissez les points pour que la ligne suive le dos et le ventre.',
  queue: 'Glissez les points pour suivre la nageoire de la queue. Touchez la ligne entre deux points pour en ajouter un.',
  corps: 'Faites le tour du poisson d\'un seul trait, sans les nageoires du dos et du ventre. Vous pouvez inclure la queue.',
  dessin: 'Faites le tour de la nageoire de la queue d\'un seul trait. Vous pourrez ensuite l\'affiner.',
  gomme: 'Passez sur les doigts : la peau voisine les remplace.',
};
const forme = () => formeDe($('mp-espece').value);
function placerContour() {
  const c = forme().coupe, dos = pg.dosForce ?? sensDuDos(pixels, pg.nez, pg.queue, c);
  const force = pg.dosForce;
  pg = ajusterContour(pixels, pg.nez, pg.queue, dos, c);
  if (force !== undefined) pg.dosForce = force;
  corpsTrace = false;
  proposerQueue(); pg.tour = tour;
  const pts = points().map(p => p.p), xs = pts.map(p => p.x), ys = pts.map(p => p.y), m = Math.hypot(pg.queue.x - pg.nez.x, pg.queue.y - pg.nez.y) * .13;
  const x = Math.min(...xs) - m, y = Math.min(...ys) - m;                    // on se rapproche du poisson
  vueTout = { x, y, l: Math.max(...xs) + m - x, h: Math.max(...ys) + m - y };
  cadrer();
}
/** Tour de queue de l'espèce, tant que le pêcheur n'a pas touché à la queue. */
function proposerQueue(vite) {
  pg.propose = tourDeQueue(pg, forme().coupe, queueType($('mp-espece').value), vite ? null : pixels);
  [pg.qh, pg.qb] = [4, 10].map(i => ({ x: borne(pg.propose[i].x, 0, photo.width - 1), y: borne(pg.propose[i].y, 0, photo.height - 1) }));
}
const queueVue = () => pg.tour || pg.propose;
const surQueue = () => outil === 'queue' || outil === 'dessin';
/** Tout le poisson, ou la queue en gros plan quand on la dessine. */
function cadrer() {
  if (!vueTout) return;
  if (!surQueue()) vue = vueTout;
  else {                                  // la queue et la fin du corps remplissent la vue
    const T = lisserTour(queueVue()), xs = T.map(p => p.x), ys = T.map(p => p.y), L = Math.hypot(pg.queue.x - pg.nez.x, pg.queue.y - pg.nez.y), r = toile.parentElement.clientWidth < 520 ? 1 : .8, m = L * (pg.tour ? .1 : .14);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), l = Math.max(x1 - x0 + 2 * m, (y1 - y0 + 2 * m) / r);
    const caler = (v, t, max) => (t < max ? borne(v, 0, max - t) : (max - t) / 2);      // sans sortir de la photo
    vue = { x: caler((x0 + x1 - l) / 2, l, photo.width), y: caler((y0 + y1 - l * r) / 2, l * r, photo.height), l, h: l * r };
  }
  $('mp-auto').hidden = !tour && !corpsTrace;
  dimensionner();
}
const points = () => (outil === 'queue' ? queueVue().map((p, i, T) => ({ p, bout: i === 0 || i === T.length - 1, nag: 1 })) : [
  { p: pg.nez, bout: 1 }, { p: pg.queue, bout: 1 }, ...pg.hauts.map(p => ({ p })), ...pg.bas.map(p => ({ p })),
]);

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
    if (!(trait && outil === 'dessin')) { c.beginPath(); lisserTour(queueVue()).forEach(p => { const q = versEcran(p); c.lineTo(q.x, q.y); }); c.stroke(); }
    if (trait) { c.save(); if (l === 2) c.strokeStyle = '#f2a541'; c.lineWidth = (l + 1) * e; c.lineJoin = 'round'; c.beginPath(); trait.forEach(p => { const q = versEcran(p); c.lineTo(q.x, q.y); }); c.stroke(); c.restore(); }
  }
  if (outil === 'points' || outil === 'queue') points().forEach(p => rond(c, p.p, p.bout ? '#f2a541' : p.nag ? '#7bb79e' : '#fff', e));
}
function rond(c, p, t, e) { const q = versEcran(p); c.beginPath(); c.arc(q.x, q.y, (t === '#f2a541' ? 8 : 6.5) * e, 0, 7); c.fillStyle = t; c.fill(); c.lineWidth = 2.5 * e; c.strokeStyle = '#12302a'; c.stroke(); }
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
  const p = versPhoto(e), k = toile.width / toile.clientWidth, r = (e.pointerType === 'mouse' ? 16 : 30) * (outil === 'queue' ? .72 : 1) * k / ech;
  return points().map(q => ({ q: q.p, d: Math.hypot(q.p.x - p.x, q.p.y - p.y) })).filter(q => q.d < r).sort((a, b) => a.d - b.d)[0];
}
/** Endroit de la ligne de queue sous le doigt : y ajouter un point. */
function ligneSous(e) {
  if (outil !== 'queue' || queueVue().length >= 26) return null;
  const p = versPhoto(e), k = toile.width / toile.clientWidth, r = (e.pointerType === 'mouse' ? 9 : 16) * k / ech, L = lisserTour(queueVue());
  let i = 0; L.forEach((q, j) => { if (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(L[i].x - p.x, L[i].y - p.y)) i = j; });
  return Math.hypot(L[i].x - p.x, L[i].y - p.y) < r ? { rang: Math.min(queueVue().length - 1, (i / 6 | 0) + 1), p } : null;
}
toile.addEventListener('touchstart', e => {   // la page défile, sauf si l'on tient un point ou la gomme
  if (etape === 'contour' && ((outil !== 'points' && outil !== 'queue') || pointSous(e.touches[0]) || ligneSous(e.touches[0]))) e.preventDefault();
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
  const poignee = outil === 'points' || outil === 'queue';
  let s = poignee ? pointSous(e) : null;
  if (outil === 'queue') {
    const l = s ? null : ligneSous(e);
    if (s || l) { pg.tour = tour = queueVue(); $('mp-auto').hidden = false; }
    if (l) { tour.splice(l.rang, 0, l.p); s = { q: l.p }; }
  }
  if (poignee && !s) return;
  toile.setPointerCapture(e.pointerId); tenu = s ? s.q : outil; doigt = versPhoto(e);
  if (tenu === 'corps' || tenu === 'dessin') trait = [doigt];
  if (tenu === 'gomme') gommer(doigt, doigt);
  dessiner();
});
toile.addEventListener('pointermove', e => {
  if (!tenu) return;
  const p = versPhoto(e);
  if (trait) {
    if (Math.hypot(p.x - trait.at(-1).x, p.y - trait.at(-1).y) * ech > 3) trait.push(p);
    doigt = p; return dessiner();
  }
  if (tenu === 'gomme') gommer(doigt, p); else { tenu.x = p.x; tenu.y = p.y; if (outil === 'points' && !pg.tour) proposerQueue(true); }
  doigt = p; dessiner(); bientot();
});
for (const t of ['pointerup', 'pointercancel']) toile.addEventListener(t, () => {
  if (!tenu) return;
  const fini = t === 'pointerup' && trait, o = tenu; tenu = doigt = trait = null;
  if (fini) tracer(fini, o); else if (outil === 'points' && !pg.tour) proposerQueue();
  dessiner(); fabriquer();
});
/** Le trait dessiné au doigt devient le contour du corps ou de la queue ; il se referme tout seul. */
function tracer(T, quoi) {
  const c = forme().coupe, L = Math.hypot(pg.queue.x - pg.nez.x, pg.queue.y - pg.nez.y), xs = T.map(p => p.x), ys = T.map(p => p.y);
  const grand = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), avecQueue = aUneQueue(pg, c, T);
  if (T.length < 8 || grand < L * (quoi === 'dessin' ? .08 : .5) || (quoi === 'dessin' && !avecQueue)) {
    $('mp-consigne').textContent = 'Le trait est trop court. ' + CONSIGNES[quoi]; return;
  }
  if (quoi === 'corps') { Object.assign(pg, suivreTrace(pg, c, T)); corpsTrace = true; }
  if (avecQueue) pg.tour = tour = queueDuTrace(pg, c, T); else if (!pg.tour) proposerQueue();
  if (quoi === 'dessin') { choisirOutil('queue'); $('mp-consigne').textContent = 'Queue enregistrée. Affinez-la avec les points.'; return; }
  $('mp-consigne').textContent = 'Contour enregistré. Affinez-le avec « Points du corps » et « Points de la queue ».';
  $('mp-auto').hidden = false;
}
function gommer(a, b) {
  mg.strokeStyle = '#d64541'; mg.lineCap = 'round'; mg.lineWidth = 26 * toile.width / toile.clientWidth / ech / 2;
  mg.beginPath(); mg.moveTo(a.x / 2, a.y / 2); mg.lineTo(b.x / 2 + .01, b.y / 2); mg.stroke();
}
const OUTILS = ['points', 'queue', 'corps', 'dessin', 'gomme'];
function choisirOutil(o) {
  outil = o; for (const n of OUTILS) $('mp-' + n).setAttribute('aria-pressed', o === n);
  if (etape === 'contour') { $('mp-consigne').textContent = CONSIGNES[o]; cadrer(); }
}
for (const n of OUTILS) $('mp-' + n).onclick = () => choisirOutil(n);
$('mp-auto').onclick = () => { tour = null; placerContour(); fabriquer(); };
$('mp-inverser').onclick = () => { pg.dosForce = -pg.dos; if (tour) tour.reverse(); placerContour(); fabriquer(); };
$('mp-recommencer').onclick = commencer;
addEventListener('resize', dimensionner);

// ── Aperçu 3D ───────────────────────────────────────────────────
let apercu, g3 = [], q3, attente = 0;
function fabriquer(fin = .5) {
  clearTimeout(attente); attente = 0;
  const peau = peler(fin); g3 = peau.g; q3 = peau.q;
  if (apercu === undefined) apercu = creerApercu($('mp-3d'));
  if (!apercu) { $('mp-attente').textContent = 'L\'aperçu 3D ne marche pas sur cet appareil, mais vous pouvez envoyer votre prise.'; return; }
  apercu.montrer(fiche(), peau.toile.toDataURL('image/jpeg', .85)).then(() => { $('mp-attente').hidden = true; });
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
const fiche = () => nettoyer({ id, n: $('mp-nom').value, e: $('mp-espece').value, d: $('mp-date').value, p: nombre('mp-poids'), t: nombre('mp-taille'), m: $('mp-mot').value, a: $('mp-appat').value, x: marque ? marque.x : 0, z: marque ? marque.z : 0, g: g3, q: q3 });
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
  const peau = peler(1); g3 = peau.g; q3 = peau.q;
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
