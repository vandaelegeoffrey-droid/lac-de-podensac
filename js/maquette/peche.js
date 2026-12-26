// ================================================================
// Jeu de pêche au bouchon de la maquette 3D (bouton « Pêcher » d'un poste) :
// le personnage vient au bord de l'eau avec une canne à coup, le bouchon
// coule, on ferre, et on voit la photo d'une vraie prise du lac.
// Chargé à la demande par maquette.js. Repère du jeu : x = vers le large
// depuis le bord du poste, y = au-dessus de l'eau, z = vers la droite.
// ================================================================
import { BufferGeometry, BufferAttribute, Mesh, PlaneGeometry, TextureLoader, Vector2, Vector3 } from './three-r188.min.js?v=20261225';
import { creerPersonnage, creerPoisson, creerBouchon, tubeSouple, matiere } from './personnage.js?v=20261226b';
import { teinte } from './formes.js?v=20261226a';
import { PRISES, faits } from '../carte-3d/prises.js?v=20261226z';
import { NOMS, lireLac, lireImage, ficheDe, presDe, longueur } from '../carte-3d/clients.js?v=20261226z';
import { MODELES, GLSL_BRUIT, SOMMET_PRISE, couleurPrise, fabriquerPrise, reglages } from '../carte-3d/poissons.js?v=20261226z';
import { silhouette, gabarit, remodeler } from '../carte-3d/clone.js?v=20261226z';

const $ = id => document.getElementById(id), { sin, cos, PI, hypot, min, max } = Math;
const borne = (v, a, b) => min(b, max(a, v)), doux = t => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, mele = (a, b, t) => a + (b - a) * t;

// ── Les vraies prises du lac ─────────────────────────────────────
const PHOTOS = '/images/web/';
/** Photo entière d'une prise de prises.js, quand le site l'a ; sinon la photo recadrée sur le poisson. */
const ENTIERES = { 1: 'especes/esturgeon-nuit', 2: 'especes/brochet-float-tube', 4: 'galerie/carpe-miroir-ete', 10: 'galerie/sandre-barque', 20: 'especes/esturgeon-prise-lac', 22: 'especes/perche-barque', 23: 'especes/black-bass-barque' };
/** Autres prises déjà montrées sur le site (galerie et pages des espèces). */
const AUTRES = [['koi', 'galerie/carpe-koi-orange'], ['silure', 'galerie/silure'], ['miroir', 'galerie/carpe-miroir-automne'], ['miroir', 'galerie/carpe-miroir-soleil'], ['bass', 'especes/black-bass-ete'], ['bass', 'especes/black-bass-printemps'], ['brochet', 'especes/brochet-bateau'], ['perche', 'especes/perche-ete'], ['noir', 'especes/esturgeon-epuisette']];
const contient = (pts, x, z) => pts.reduce((c, a, i) => { const b = pts[(i + 1) % pts.length]; return (a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x ? !c : c; }, false);

/** Les poissons sont tous grossis du même facteur : une perche reste petite à côté d'une carpe ou d'un silure (demande de Geoffrey). */
const GROSSI = 1.6;
/** Taille courante de l'espèce (en cm) quand celle de la prise n'est pas connue. */
const TAILLES = { commune: 88, miroir: 85, lineaire: 85, koi: 75, brochet: 72, sandre: 70, perche: 25, bass: 50, silure: 165, baeri: 110, noir: 110 };

/** Les postes 7 à 10 partagent la zone carnassier. */
const memeZone = (a, b) => a === b || (a > 6 && b > 6);

export function creerJeu({ scene, mat, GLSL, T, sol, postes, zoneCarnassier, versMaquette, calme, quitter }) {
  // ── Quelles prises, et où ? ────────────────────────────────────
  const base = (fiches = {}) => PRISES.flatMap(p => { const f = fiches[p.id]; if (f && f.c) return []; const q = f || ficheDe(p); return [{ cle: 'p' + p.id, modele: p.id, espece: q.e, fiche: q, zone: q.l || 0, photo: `${PHOTOS}${ENTIERES[p.id] || 'prises/' + p.id}.jpg` }]; })
    .concat(AUTRES.map(([e, f]) => ({ cle: f, espece: e, fiche: { e }, zone: 0, photo: `${PHOTOS}${f}.jpg` })));
  let prises = base(), lues = null, lu = false;
  const lirePrises = () => (lues ||= lireLac().then(({ liste, fiches }) => {
    const doublon = liste.some(f => f.id === '9px3zeazpz4dkcm3') ? 'galerie/carpe-koi-orange' : '';      // la même koï, avec son modèle 3D
    prises = base(fiches).filter(p => p.cle !== doublon).concat(liste.map(f => {
      const q = versMaquette(f.x, f.z), pres = postes.map(p => [hypot(p.bord.x - q.x, p.bord.z - q.z), p]).sort((a, b) => a[0] - b[0])[0], dans = postes.find(p => p.zone && contient(p.zone, q.x, q.z));
      return { cle: f.id, espece: f.e, fiche: f, client: true, zone: f.l || (dans ? dans.id : contient(zoneCarnassier, q.x, q.z) ? 7 : 0), lieu: f.l ? '' : pres[0] < 70 ? presDe(pres[1].nom) : 'Au large' };
    })); lu = true;
  }).catch(e => { lues = null; console.warn('[Pêche] prises des clients indisponibles', e.message); }));
  const dejaPris = new Set(); let derniere = '';
  /** Prises rattachées à la zone du poste : poste choisi dans l'admin, sinon endroit indiqué par le pêcheur. */
  const deLaZone = poste => prises.filter(p => p.zone && memeZone(p.zone, poste.id));
  const auHasard = l => l[Math.random() * l.length | 0];
  /** Une prise de la zone du poste, chacune à son tour. Zone encore vide : une prise du lac dont l'endroit n'est pas connu, parmi les espèces du poste. */
  function tirer(poste) {
    const noms = new Set(poste.poissons), ici = deLaZone(poste), ailleurs = prises.filter(p => !p.zone), l = ici.length ? ici : [ailleurs.filter(p => noms.has(NOMS[p.espece])), ailleurs, prises].find(q => q.length);
    let libres = l.filter(p => !dejaPris.has(p.cle)); if (!libres.length) { l.forEach(p => dejaPris.delete(p.cle)); libres = l.length > 1 ? l.filter(p => p.cle !== derniere) : l; }
    if (ici.length) return auHasard(libres); const e = auHasard([...new Set(libres.map(p => p.espece))]); return auHasard(libres.filter(p => p.espece === e));      // zone vide : chaque espèce a sa chance
  }
  const charger = src => new Promise((ok, non) => { const im = new Image(); im.onload = () => ok(src); im.onerror = non; im.src = src; });
  async function photoDe(p) { const s = p.client ? await lireImage(p.cle, 'photo') : p.photo; if (!s) throw new Error('photo absente'); return charger(s); }
  function preparer() {      // le tirage attend la liste à jour des prises, puis la photo se charge pendant qu'on attend la touche
    const ou = poste, essai = { prise: null, src: null, corps: null, choisir() { essai.prise ||= tirer(ou); } };
    essai.pret = Promise.race([lirePrises(), new Promise(ok => setTimeout(ok, 2500))]).then(async () => {
      for (let i = 0; i < 4 && !essai.src; i++) { essai.choisir(); const p = essai.prise; try { essai.src = await photoDe(p); } catch (e) { if (i > 2 || essai.montre || prises.length < 2) return; prises = prises.filter(q => q !== p); essai.prise = null; } }
    });
    essai.vrai = essai.pret.then(() => vraiPoisson(essai.prise)).then(o => { essai.corps = o; }).catch(e => console.warn('[Pêche] poisson dessiné à la place du vrai', e.message));
    return essai;
  }

  // ── Le vrai poisson en 3D : le même que dans la visite sous l'eau (js/carte-3d), peau tirée de la photo de la prise ──
  let formes = null;
  const HORS_DE_L_EAU = 'vec3 teinteEau(float a,float b){ return vec3(.14,.30,.29); } float brume(float d){ return 0.; }', SOUS_L_EAU = '../carte-3d/', nage = new Vector2();
  const lireFormes = () => (formes ||= fetch(new URL(SOUS_L_EAU + 'prises-formes.json', import.meta.url)).then(q => { if (!q.ok) throw new Error('HTTP ' + q.status); return q.json(); }).catch(e => { formes = null; throw e; }));
  /** Poisson de cette prise ; pour une photo sans modèle, celui d'une autre prise de la même espèce. */
  async function vraiPoisson(p) {
    let f = p.fiche, id = p.modele || MODELES[p.espece], clone = p.client ? p : null;
    if (!clone && !id) { clone = prises.find(q => q.client && q.espece === p.espece); if (!clone) throw new Error('aucun modèle : ' + p.espece); f = clone.fiche; }
    const forme = clone ? silhouette(f) : remodeler({ ...(await lireFormes())[id], espece: p.espece }, p.modele && f.s), peau = clone ? await lireImage(clone.cle, 'texture') : new URL(`${SOUS_L_EAU}prises/${id}.jpg?v=20261224l`, import.meta.url).href;
    if (!peau) throw new Error('peau absente'); const robe = await new Promise((ok, non) => new TextureLoader().load(peau, ok, undefined, () => non(new Error('peau illisible')))); robe.flipY = false; robe.anisotropy = 4; robe.needsUpdate = true;
    const source = fabriquerPrise(forme), g = new BufferGeometry();      // la visite sous l'eau a sa propre copie de three : on recopie la forme dans la nôtre
    for (const [nom, a] of Object.entries(source.attributes)) g.setAttribute(nom, new BufferAttribute(a.array, a.itemSize)); g.setIndex(new BufferAttribute(source.index.array, 1));
    const o = new Mesh(g, mat({ defines: reglages(p.espece), uniforms: { uRobe: { value: robe }, uGain: { value: (forme.gain || 1) * 1.3 }, uNage: { value: nage }, uVise: { value: 0 }, uCamProf: { value: 0 } }, vertexShader: SOMMET_PRISE, fragmentShader: couleurPrise(GLSL_BRUIT + HORS_DE_L_EAU, 1000) }));
    const L = (longueur(p.fiche) || TAILLES[p.espece] || 70) / 100 * GROSSI; o.scale.set(L, L, L * (f.g || f.s ? gabarit(f).large : 1)); g.computeBoundingBox(); const m = g.boundingBox; o.userData.long = L; o.userData.haut = m.max.y * L; o.userData.bas = -m.min.y * L; o.userData.epais = m.max.z * o.scale.z; o.frustumCulled = false; o.visible = false; plateau.add(o); return o;
  }
  const jeter = o => { if (!o) return; plateau.remove(o); o.geometry.dispose(); o.material.uniforms.uRobe.value.dispose(); o.material.dispose(); };

  // ── Objets du jeu ──────────────────────────────────────────────
  const vide = new BufferGeometry(); vide.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const plateau = new Mesh(vide, matiere(mat, GLSL)); plateau.frustumCulled = false; plateau.visible = false; scene.add(plateau);
  const matP = matiere(mat, GLSL), elle = creerPersonnage(mat, GLSL), bouchon = creerBouchon(matP), poissons = new Map(); plateau.add(elle.racine, bouchon);
  const N = 18, canne = tubeSouple(N, 7, t => teinte(t < .16 ? '#2a2c30' : t < .19 ? '#e3b34a' : Math.floor(t * 9) % 2 ? '#2f6f63' : '#25574e'), matP), fil = tubeSouple(N, 4, () => [.93, .95, .95], matP); plateau.add(canne, fil);
  const ptsCanne = Array.from({ length: N + 1 }, () => new Vector3()), ptsFil = Array.from({ length: N + 1 }, () => new Vector3());
  const plat = (l, uniforms, frag, y) => { const o = new Mesh(new PlaneGeometry(l, l).rotateX(-PI / 2), mat({ transparent: true, depthWrite: false, uniforms, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv*2.-1.; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `${GLSL} varying vec2 vU; varying vec3 vP; ${frag}` })); o.frustumCulled = false; o.renderOrder = 3; o.position.y = y; plateau.add(o); return o; };
  const uOnde = { uAges: { value: [9, 9, 9, 9] }, uForces: { value: [0, 0, 0, 0] } };
  const ondes = plat(4, uOnde, 'uniform float uAges[4],uForces[4]; void main(){ float r=length(vU)*2., a=0.; for(int i=0;i<4;i++){ float t=uAges[i], R=.08+t*.62; a+=uForces[i]*exp(-pow((r-R)/(.030+t*.02),2.))*max(0.,1.-t/2.2); } a*=smoothstep(2.,1.6,r); if(a<.01) discard; gl_FragColor=vec4(.95,.98,.97,min(.75,a)); }', .03);
  const ombre = plat(.9, {}, 'void main(){ float a=.42*smoothstep(1.,.15,length(vU)); gl_FragColor=vec4(.10,.11,.07,a); }', 0);
  const G = 26, gouttes = (() => {      // gerbe d'eau quand le poisson sort
    const g = new PlaneGeometry(.05, .05), p = [], d = [], ix = []; for (let i = 0; i < G; i++) { const a = i * 2.4, v = .5 + (i * .37 % 1) * 1.1; for (const [x, y] of [[-1, 0], [0, -1], [1, 0], [0, 1.6]]) { p.push(x, y, 0); d.push(cos(a) * v, 2 + (i * .61 % 1) * 1.9, sin(a) * v); } const k = i * 4; ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('elan', new BufferAttribute(new Float32Array(d), 3)); g.setIndex(ix); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    const u = { uAge: { value: 9 } }, o = new Mesh(g, mat({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'uniform float uAge; attribute vec3 elan; varying float vA; void main(){ vec3 c=vec3(elan.x*uAge,elan.y*uAge-4.9*uAge*uAge,elan.z*uAge); vA=step(-.02,c.y)*step(uAge,1.2); vec4 p=viewMatrix*modelMatrix*vec4(c,1.); p.xy+=position.xy*.022*vA; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float vA; void main(){ if(vA<.5) discard; gl_FragColor=vec4(.93,.98,1.,.85); }' }));
    o.frustumCulled = false; o.renderOrder = 4; plateau.add(o); return { o, u };
  })();
  let nOnde = 0; const onde = (force = .5) => { uOnde.uAges.value[nOnde] = 0; uOnde.uForces.value[nOnde] = force; nOnde = (nOnde + 1) % 4; };

  // ── Déroulement ────────────────────────────────────────────────
  let poste = null, etat = '', t = 0, essai = null, plan = null, poisson = null, place = null, compte = 0, secousse = 0, retenue = 0, pas = 0, reprise = false;
  const vue = { oeil: new Vector3(), lacet: 0, tangage: 0, suivre: true };
  const flot = new Vector3(), voulu = new Vector3(), bout = new Vector3(), mains = [new Vector3(), new Vector3()], v = new Vector3(), w = new Vector3();
  const enMaquette = (f, c) => ({ x: poste.bord.x + poste.dx * f - poste.dz * c, z: poste.bord.z + poste.dz * f + poste.dx * c });
  const terre = (f, c) => { const q = enMaquette(f, c); return poste.ponton ? poste.ponton.y - T.lac : max(.05, sol(q.x, q.z) - T.lac); };
  const PORTRAIT = () => innerWidth / innerHeight < .8;

  const dire = (texte, alerte) => { $('jeu-texte').textContent = texte; $('jeu').classList.toggle('mord', !!alerte); };
  function passer(e) {
    etat = e; t = 0; vue.suivre = true;
    $('b-ferrer').hidden = !['attente', 'touche'].includes(e); $('prise').hidden = e !== 'photo'; $('jeu').hidden = e === 'photo';
    if (e === 'bonjour') dire('Suzanne prend sa canne à coup…');
    if (e === 'lancer') { dire('Et hop, le bouchon à l\'eau !'); if (poisson) poisson.visible = false; if (essai) { const vieux = essai; vieux.vrai.then(() => jeter(vieux.corps)); } poisson = null; essai = preparer(); }
    if (e === 'attente') { dire('Surveillez le bouchon…'); const n = Math.random() < .7 ? 1 + (Math.random() * 2 | 0) : 0, d = 3 + Math.random() * 5 + n; plan = { touche: d, petites: Array.from({ length: n }, (_, i) => d * (.3 + .33 * i)) }; }
    if (e === 'touche') { dire('Ça mord, ferrez !', true); onde(1); if (navigator.vibrate && !calme) navigator.vibrate(90); }
    if (e === 'tot') { dire('Trop tôt ! Attendez que le bouchon coule.'); onde(.7); }
    if (e === 'rate') dire('Trop tard, le poisson est reparti.');
    if (e === 'sortie') { dire('Bravo, il est au bout !'); onde(1); gouttes.u.uAge.value = 0; montrerPoisson(essai); }
    if (e === 'photo') montrerPhoto();
  }
  /** Le vrai poisson s'il est chargé, sinon un poisson dessiné de la même espèce en attendant. */
  function montrerPoisson(essai) {
    if (!essai.prise) essai.choisir(); essai.montre = true; const { espece } = essai.prise; let o = essai.corps; if (!o) { if (!poissons.has(espece)) { const d = creerPoisson(espece, matP); plateau.add(d); poissons.set(espece, d); } o = poissons.get(espece); }
    if (poisson && poisson !== o) poisson.visible = false; poisson = o; o.visible = true;
  }
  async function montrerPhoto() {
    const mien = essai, voir = () => {
      const p = mien.prise, f = p.fiche, im = $('prise-photo'); im.hidden = !mien.src; im.onload = () => im.classList.toggle('entiere', im.naturalHeight > im.naturalWidth * 1.02); if (mien.src) im.src = mien.src; im.alt = NOMS[p.espece];
      $('prise-nom').textContent = NOMS[p.espece]; $('prise-ou').textContent = p.zone && memeZone(p.zone, poste.id) ? 'Une vraie prise de cette zone' : lu && !deLaZone(poste).length ? 'Pas encore de prise dans cette zone : en voici une du lac' : 'Une vraie prise du lac';
      const nom = f.l && (postes.find(q => q.id === f.l) || {}).nom, l = faits({ cm: f.t, estime: (PRISES.find(q => q.id === p.modele) || {}).estime, kg: f.p, date: f.d, pecheur: f.n, appat: f.a, lieu: p.lieu }, nom); if (f.m) l.push(['Message', `« ${f.m} »`]);
      $('prise-faits').replaceChildren(...l.flatMap(([a, b]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; return [dt, dd]; })); $('prise-faits').hidden = !l.length;
      $('prise-compte').textContent = compte > 1 ? `${compte} poissons attrapés` : 'Premier poisson !';
    };
    compte++; dejaPris.add(derniere = mien.prise.cle); voir(); $('b-relancer').focus({ preventScroll: true }); if (mien.src) return;
    await mien.pret; if (essai === mien && etat === 'photo') { dejaPris.add(derniere = mien.prise.cle); voir(); }
  }

  /** Où elle se tient, où flotte le bouchon, d'où on regarde. */
  function installer(p) {
    poste = p; const f = p.ponton ? p.ponton.f : -.55, c = 0;
    plateau.position.set(p.bord.x, T.lac, p.bord.z); plateau.rotation.y = -p.cap; plateau.visible = true; plateau.updateMatrixWorld(true);
    place = { f, c, y: terre(f, c), depart: f - 1.15, sol: terre(f + .2, c - .95), flot: [f + (p.ponton ? 4.3 : 3.3), c + .5] }; compte = 0; reprise = false;
    flot.set(place.flot[0], 0, place.flot[1]); if (p.cannes) p.cannes.visible = false;
    if (calme) passer('lancer'); else { elle.racine.position.set(place.depart, 0, c); passer('bonjour'); } cadrer(true); pas_(0);
  }
  /** Caméra : derrière elle pendant la pêche, tout près quand elle montre sa prise. */
  function cadrer(net) {
    const P = PORTRAIT(), pres = etat === 'photo' || (etat === 'sortie' && t > 1), { f, c, y } = place, sien = terre(elle.racine.position.x, c);
    if (pres) { cadrerPrise(P, f, c, y); if (net) poserVue(); return; }
    const o = P ? [f - 2.9, c + 1.05, y + (poste.ponton ? 1.95 : 1.65)] : [f - 2.5, c + 1.4, y + (poste.ponton ? 1.7 : 1.38)], debut = etat === 'bonjour' || etat === 'marche', q = debut ? [elle.racine.position.x + (P ? .1 : .3), c + (P ? 0 : .25), sien + (P ? .3 : .52)] : [f + (P ? 1.5 : 1.2), c + (P ? .22 : .35), y + (P ? .1 : .22)];
    const m = enMaquette(o[0], o[1]), n = enMaquette(q[0], q[1]), h = max(T.lac + o[2], sol(m.x, m.z) + .7); voulu.set(m.x, h, m.z);
    vue.lacetVoulu = Math.atan2(n.z - m.z, n.x - m.x); vue.tangageVoulu = Math.atan2(T.lac + q[2] - h, hypot(n.x - m.x, n.z - m.z)); if (net) poserVue();
  }
  const poserVue = () => { vue.oeil.copy(voulu); vue.lacet = vue.lacetVoulu; vue.tangage = vue.tangageVoulu; };
  /** Au plus près : elle et son poisson remplissent la place laissée libre par la fiche, quelle que soit la taille du poisson. */
  function cadrerPrise(P, f, c, y) {
    const W = innerWidth, H = innerHeight, focale = H / 2 / Math.tan((P ? 54 : 48) * PI / 360), long = poisson ? poisson.userData.long : 1;      // mêmes ouvertures que maquette.js
    const fiche = $('prise'), large = P ? W : fiche.offsetWidth ? fiche.offsetLeft : W - min(440, W * .44) - max(16, W * .05), haut = P ? H - 44 - (fiche.offsetHeight || H * .48) : H - 36, dessus = P ? 56 : 48;
    const D = max(1.5, (P ? .98 : 1.13) * long * focale / large + .2 + long * .12, 1.18 * focale / max(120, haut - dessus)), [a, b] = P ? [-.92, .39] : [-.88, .48], x0 = f, bas = T.lac + y + .02;
    let h = T.lac + y + .6 + .16 * D; for (const l of [-.42 * long, 0, .42 * long]) for (let s = .2; s < 1.01; s += .1) { const e = l * (1 - s), m = enMaquette(x0 + a * D * s - b * e, c + b * D * s + a * e); h = max(h, bas + (sol(m.x, m.z) + .06 - bas) / s); }      // la berge ne doit pas cacher le poisson
    const m = enMaquette(x0 + a * D, c + b * D), n = enMaquette(x0, c); h = max(h, sol(m.x, m.z) + .7); voulu.set(m.x, h, m.z);
    vue.lacetVoulu = Math.atan2(n.z - m.z, n.x - m.x) - Math.atan((large * (P ? .5 : .545) - W / 2) / focale); vue.tangageVoulu = Math.atan2(T.lac + y + .54 - h, D) + Math.atan(((haut + dessus) / 2 - H / 2) / focale);
  }
  const versCamera = () => { const m = v.copy(vue.oeil); plateau.worldToLocal(m); return Math.atan2(-(m.z - elle.racine.position.z), m.x - elle.racine.position.x); };      // angle pour qu'elle se tourne vers nous

  function pas_(dt) {
    t += dt; secousse += dt; uOnde.uAges.value = uOnde.uAges.value.map(a => a + dt); gouttes.u.uAge.value += dt;
    // enchaînements
    if (etat === 'bonjour' && t > 1.5) passer('marche'); else if (etat === 'marche' && t > 2) passer('lancer');
    else if (etat === 'lancer' && t > 1.15) { onde(.8); passer('attente'); }
    else if (etat === 'attente') { while (plan.petites.length && t > plan.petites[0]) { plan.petites.shift(); plan.petite = t; onde(.45); dire('Une petite touche… pas encore !'); } if (plan.petite && t - plan.petite > 1.4) { plan.petite = 0; dire('Surveillez le bouchon…'); } if (t > plan.touche) passer('touche'); }
    else if (etat === 'touche') { if (t > .5 && t - dt <= .5) onde(.6); if (t > 2.8) passer('rate'); }
    else if ((etat === 'tot' || etat === 'rate') && t > 1.9) passer('lancer');
    else if (etat === 'sortie' && t > (calme ? 1.2 : 2.6)) passer('photo');

    // elle
    const R = elle.racine, camera = versCamera(), fete = etat === 'photo' || (etat === 'sortie' && t > .95), tourne = etat === 'sortie' ? doux((t - .95) / .5) : fete ? 1 : 0;
    let marche = null, saut = 0, lacet = 0, penche = .02, regard = [0, -.10], balance = 0; R.position.set(place.f, place.y, place.c);
    if (etat === 'bonjour') { R.position.x = place.depart; R.position.y = terre(place.depart, place.c); lacet = camera; regard = [0, .16]; balance = sin(t * 5) * .05; }
    if (etat === 'marche') { const k = doux(t / 2) * .5 + t / 4, x = mele(place.depart, place.f, min(1, k)); pas = t * 9; marche = t < 1.95 ? pas : null; R.position.x = x; R.position.y = terre(x, place.c); lacet = camera * (1 - doux(t / .5)); regard = [0, 0]; }
    if (etat === 'touche') { regard = [-.05, -.16]; penche = .10; }
    if (etat === 'rate') { regard = [sin(t * 8) * .28 * (1 - doux(t / 1.4)), -.22]; }
    if (etat === 'sortie' && !fete) penche = -.14 * doux(t / .3);
    if (fete) { lacet = camera * tourne; saut = calme ? 0 : etat === 'sortie' ? Math.abs(sin((t - .95) * 5.6)) * .085 * tourne : max(0, sin(t * 7)) * .05 * max(0, 1 - t / 1.4); regard = [0, .13]; penche = -.03; balance = sin(secousse * 2.2) * .03; }
    R.rotation.y = lacet;

    // mains : canne tenue à deux mains, salut, ou poisson présenté
    let leve = .20; if (etat === 'bonjour' || etat === 'marche') leve = 1.22; else if (etat === 'lancer') { const k = t / 1.15; leve = k < .4 ? mele(reprise ? .2 : 1.22, 1.32, doux(k / .4)) : mele(1.32, .20, doux((k - .4) / .42)); } else if (etat === 'touche') leve = .20 - .05 * doux(t / .3); else if (etat === 'tot') leve = .2 + .55 * sin(PI * min(1, t / 1.9)); else if (etat === 'sortie') leve = mele(.2, 1.18, doux(t / .75));
    if (etat === 'attente') leve += sin(secousse * 1.3) * .008;
    if (etat === 'attente' || etat === 'touche') reprise = true;
    mains[1].set(.205, .125 + leve * .05, .018); mains[0].set(.115, .055 + leve * .015, .008);
    if (etat === 'bonjour') { mains[0].set(.06, .42 + sin(t * 10) * .012, -.245 + sin(t * 10) * .045); mains[1].set(.12, .10, .13); }
    if (fete) { const k = tourne, l = min(.95, poisson.userData.long); mains[0].lerp(w.set(.175, .10, -l * .20), k); mains[1].lerp(w.set(.175, .10, l * .17), k); }
    elle.poser({ marche, saut, mains, regard, penche, balance }, dt); plateau.updateMatrixWorld(true);

    // canne : du talon au scion, plus ou moins pliée
    const L = 3.7, plie = etat === 'sortie' ? .75 * sin(PI * borne(t / 1.05, 0, 1)) + .06 : etat === 'touche' ? .20 + .05 * sin(t * 20) : etat === 'lancer' ? .20 * sin(t * 9) * (1 - t / 1.15) + .05 : .05, posee = fete;
    v.copy(mains[1]); elle.corps.localToWorld(v); plateau.worldToLocal(v);
    if (posee) v.set(place.f - .1, place.sol + .07, place.c - .95); const cap = posee ? -.12 : etat === 'bonjour' ? -.35 : .10; let a = posee ? -.02 : leve;
    const ds = L / N, talon = posee ? .3 : etat === 'bonjour' || etat === 'marche' ? .32 : .15; ptsCanne[0].set(v.x - cos(a) * cos(cap) * talon, v.y - sin(a) * talon, v.z - cos(a) * sin(cap) * talon);
    for (let i = 1; i <= N; i++) { a = (posee ? -.02 : leve) - plie * (i / N) ** 2 * 1.6; ptsCanne[i].copy(ptsCanne[i - 1]); ptsCanne[i].x += cos(a) * cos(cap) * ds; ptsCanne[i].y += sin(a) * ds; ptsCanne[i].z += cos(a) * sin(cap) * ds; }
    canne.userData.suivre(ptsCanne, s => mele(.0155, .0035, s)); bout.copy(ptsCanne[N]);

    // bouchon
    const F = place.flot; let enfonce = 0, dehors = false;
    if (etat === 'bonjour' || etat === 'marche') { flot.set(bout.x + sin(secousse * 3) * .05, bout.y - 1.5, bout.z); dehors = true; }
    else if (etat === 'lancer') { const k = t / 1.15; if (k < .45) { flot.set(mele(flot.x, bout.x - .3, min(1, dt * 9)), mele(flot.y, bout.y - 1.6, min(1, dt * 9)), mele(flot.z, bout.z, min(1, dt * 9))); retenue = 0; } else { if (!retenue) { retenue = 1; w.copy(flot); depart.copy(flot); } const q = (k - .45) / .55; flot.set(mele(depart.x, F[0], q), mele(depart.y, 0, q) + sin(q * PI) * .9, mele(depart.z, F[1], q)); } dehors = true; }
    else if (etat === 'attente') { const d = plan.petite ? t - plan.petite : 9; enfonce = d < 1.1 ? .10 * Math.abs(sin(d * 8.5)) * (1 - d / 1.1) : 0; flot.set(F[0] + sin(secousse * .4) * .05, sin(secousse * 1.9) * .010 - enfonce, F[1] + cos(secousse * .33) * .05); }
    else if (etat === 'touche') flot.set(F[0] + doux(t / 1.5) * .3, -.45 * doux(t / .45), F[1] + sin(t * 5) * .06);
    else if (etat === 'rate') flot.set(F[0], mele(-.4, 0, doux(t / .4)) + Math.abs(sin(t * 7)) * .03 * max(0, 1 - t), F[1]);
    else if (etat === 'tot') { flot.set(F[0] - .5 * sin(PI * min(1, t / 1.9)), .6 * sin(PI * min(1, t / 1.9)), F[1]); dehors = true; }
    else if (etat === 'sortie' || etat === 'photo') { flot.set(place.f + .4, place.sol + .06, place.c - 1.05); dehors = true; }
    bouchon.scale.setScalar(fete ? 1 : 1.6); bouchon.position.copy(flot); bouchon.rotation.set(sin(secousse * 1.6) * .06, 0, etat === 'touche' ? .5 * doux(t / .4) : sin(secousse * 1.2) * .06); bouchon.visible = !(etat === 'sortie' && !fete);
    ondes.position.x = etat === 'sortie' ? F[0] + .3 : F[0]; ondes.position.z = F[1]; gouttes.o.position.set(F[0] + .3, 0, F[1]);

    if (essai && essai.corps && poisson && poisson !== essai.corps) montrerPoisson(essai);
    nage.x += dt * (etat === 'sortie' ? 17 : 5); nage.y = etat === 'sortie' ? .8 : .22;
    // poisson : il jaillit, vole vers elle, puis elle le présente
    let accroche = flot;
    if (poisson && (etat === 'sortie' || etat === 'photo')) {
      const l = poisson.userData.long, k = doux(t / 1.0); elle.corps.localToWorld(v.set(max(.20 + l * .035, .13 + (poisson.userData.epais || 0)), max(min(.17, .37 - (poisson.userData.haut || 0)), (poisson.userData.bas || 0) - .37), 0));      // assez en avant pour ne pas la traverser, assez bas pour voir son visage
      plateau.worldToLocal(v);
      if (!fete) { const x = mele(F[0] + .3, v.x + .25, k), y = mele(-.25, v.y, k) + sin(k * PI) * .95, z = mele(F[1], v.z, k); poisson.position.set(x, y, z); poisson.rotation.set(0, PI, 0); poisson.rotation.z = -1.35 + .35 * sin(t * 22) + k * 1.2; accroche = w.set(x - l * .1, y + l * .42 * (1 - k), z); }
      else {
        let y = v.y; for (const q of [-.4, -.2, 0, .2, .4]) y = max(y, terre(v.x + sin(lacet) * q * l, v.z + cos(lacet) * q * l) + (poisson.userData.bas || 0) * (1 - 1.5 * Math.abs(q)) + .02);  // un très long poisson ne s'enfonce pas dans la berge
        v.y = min(y, v.y + (l > 2 ? .3 : .1)); poisson.position.copy(v); poisson.rotation.set(0, lacet + PI / 2, sin(secousse * 9) * .05 * (etat === 'sortie' ? 1 : .4)); poisson.rotation.y = lacet - PI / 2; }
    } else if (poisson) poisson.visible = false;
    fil.visible = !fete; if (!fete) {
      const y0 = accroche === flot ? flot.y + (dehors ? .38 : .08) : accroche.y, tendu = etat === 'touche' || etat === 'sortie' ? .02 : etat === 'attente' ? .28 : .12;
      for (let i = 0; i <= N; i++) { const s = i / N; ptsFil[i].set(mele(bout.x, accroche.x, s), mele(bout.y, y0, s) - sin(PI * s) * tendu * (bout.y > .4 ? 1 : .3), mele(bout.z, accroche.z, s)); } fil.userData.suivre(ptsFil, () => .0032);
    }
    ombre.position.set(R.position.x, R.position.y + .035, R.position.z);

    // caméra : elle suit l'action, sauf si le joueur regarde ailleurs
    cadrer(false); const k = 1 - Math.exp(-dt * 3.2); vue.oeil.lerp(voulu, k); if (vue.suivre) { let d = vue.lacetVoulu - vue.lacet; d = Math.atan2(sin(d), cos(d)); vue.lacet += d * k; vue.tangage += (vue.tangageVoulu - vue.tangage) * k; }
  }
  const depart = new Vector3();

  const jeu = {
    vue, plateau, get actif() { return !!poste; }, get etat() { return etat; }, get poste() { return poste; },
    /** Prépare la partie ; la caméra de départ est dans vue. */
    demarrer(p) { lirePrises(); installer(p); $('jeu').hidden = false; },
    arreter() { if (!poste) return; if (poste.cannes) poste.cannes.visible = true; poste = null; etat = ''; if (essai) { const vieux = essai; vieux.vrai.then(() => jeter(vieux.corps)); } essai = poisson = null; poissons.forEach(o => { o.visible = false; }); plateau.visible = false; $('jeu').hidden = $('prise').hidden = true; },
    ferrer() { if (etat === 'touche') passer('sortie'); else if (etat === 'attente' && t > .35) passer('tot'); },
    relancer() { if (etat === 'photo') passer('lancer'); },
    pas: dt => { if (poste) pas_(min(dt, .1)); },
    regarder(dl, dt) { vue.suivre = false; vue.lacet += dl; vue.tangage = borne(vue.tangage + dt, -.9, .7); },
    /** Pour les essais : aller droit à une étape, avec une espèce donnée. */
    async essayer(e, espece) { if (espece) { const p = prises.find(q => q.cle === espece) || prises.find(q => q.espece === espece); essai = { prise: p, src: p.client ? await lireImage(p.cle, 'photo') : p.photo, pret: Promise.resolve(), corps: await vraiPoisson(p), vrai: Promise.resolve() }; } passer(e); }, tirer, get prises() { return prises; }, lirePrises, get plan() { return plan; },
  };
  $('b-ferrer').onclick = () => jeu.ferrer(); $('b-relancer').onclick = () => jeu.relancer(); $('b-arreter').onclick = $('b-finir').onclick = quitter;
  return jeu;
}
