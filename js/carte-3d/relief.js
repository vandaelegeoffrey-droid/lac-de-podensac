// ================================================================
// Relief du lac (fonds.bin) : partagé par la carte 3D et par le
// formulaire « Ma prise » (ma-prise.html).
// Repère : x = axe du lac (≈ est), z ≈ sud, en mètres, centre du lac en 0.
// ================================================================
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const melange = (a, b, t) => a + (b - a) * t;

// Couleurs du fond selon la profondeur (0 à 8,5 m), du sable au bleu profond
const RAMPE = [[0, '#f3e3b0'], [1.7, '#dcd98d'], [3.2, '#9fcf8c'], [4.7, '#4fb596'], [6.1, '#2389a0'], [7.4, '#1d5a93'], [8.6, '#1a2f6e']];
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export function couleurProf(p) {
  for (let i = 1; i < RAMPE.length; i++) {
    if (p <= RAMPE[i][0] || i === RAMPE.length - 1) {
      const t = borne((p - RAMPE[i - 1][0]) / (RAMPE[i][0] - RAMPE[i - 1][0]), 0, 1);
      const a = rvb(RAMPE[i - 1][1]), b = rvb(RAMPE[i][1]);
      return a.map((v, k) => melange(v, b[k], t));
    }
  }
}

async function lire(nom) {
  const r = await fetch(new URL(nom + '?v=20261224e', import.meta.url));
  if (!r.ok) throw new Error(nom + ' : HTTP ' + r.status);
  return r;
}

export async function chargerRelief() {
  const [meta, tampon] = await Promise.all([lire('fonds.json').then(r => r.json()), lire('fonds.bin').then(r => r.arrayBuffer())]);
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
  function axeMilieu(x) {
    let a = null, b = null;
    for (let z = -LZ / 2; z <= LZ / 2; z += pas) if (sol(x, z) < -.5) { if (a === null) a = z; b = z; }
    return a === null ? 0 : (a + b) / 2;
  }
  /** Avance du bord vers le large jusqu'à avoir assez d'eau. */
  function versLeLarge(x, z, prof, marge = 5) {
    const cx = borne(x, -LX * .36, LX * .36), cz = axeMilieu(cx);
    const n = Math.hypot(cx - x, cz - z) || 1, dx = (cx - x) / n, dz = (cz - z) / n;
    for (let r = 0; r < n; r += 1.5) if (-sol(x + dx * r, z + dz * r) >= prof) return { x: x + dx * (r + marge), z: z + dz * (r + marge), cap: Math.atan2(dz, dx) };
    return { x: cx, z: cz, cap: Math.atan2(dz, dx) };
  }
  /** Plan du lac vu du dessus, un pixel par point du relevé. */
  function plan() {
    const c = document.createElement('canvas'); c.width = nu; c.height = nv;
    const g = c.getContext('2d'), im = g.createImageData(nu, nv);
    for (let k = 0; k < nu * nv; k++) if (H[k] < -.05) { const t = couleurProf(-H[k]); im.data.set([t[0] * 255, t[1] * 255, t[2] * 255, 255], k * 4); }
    g.putImageData(im, 0, 0);
    return c;
  }
  return { meta, nu, nv, pas, H, LX, LZ, sol, depuisGPS, axeMilieu, versLeLarge, plan };
}
