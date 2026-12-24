// Coefficients de marée (référence Brest, valables pour toute la côte atlantique).
// - Mois présents dans PUBLIES : valeurs officielles publiées (source SHOM, relevées le 24/12/2026).
// - Autres mois : calcul harmonique ajusté sur ces valeurs, juste à 1 ou 2 points près.
//   Aucune connexion ni lecture Firestore n'est nécessaire.
// Usage : Marees.duJour('2027-02-22') → { coefs: [110, 110], max: 110, estime: false }
(function () {
  // Un jour par groupe : « matin/soir », ou une seule valeur s'il n'y a qu'une pleine mer.
  const PUBLIES = {
    '2026-12': '58/55 53 52/53 54/57 59/62 64/66 69/70 72/73 74/74 74/73 72/71 69/67 65/63 60/57 55/52 49/47 45/44 44/45 48 51/55 61/66 72/77 83/87 91/95 97/99 99/98 96/93 89/84 78/73 67/61 55/51',
    '2027-01': '47 45/44 45/46 49/52 55/59 62/65 68/70 72/74 75/76 77/77 76/75 74/72 69/66 63/60 56/53 50/47 45 45/47 51/56 63/69 77/84 91/96 101/104 106/107 106/103 99/94 87/80 72/65 57/49 43/37 33',
    '2027-02': '32/33 37/41 46/52 57/62 67/71 75/78 81/84 85/86 87/87 86/84 81/78 74/69 64/58 53/47 43/40 40 44/50 59/67 77/85 93/99 105/108 110/110 109/106 102/96 89/82 74/65 57/49 40/33',
    '2027-03': '28/25 25 29/35 41/48 54/61 67/72 77/82 85/89 91/93 93/93 92/90 88/84 79/73 67/60 53/46 41/38 39 44/51 60/69 78/86 93/98 103/105 106/106 104/101 97/92 85/79 71/64 56/48 40/34 28 24/24',
    '2027-04': '27/32 38/44 51/58 64/70 76/81 85/89 91/94 95/95 94/92 89/85 80/74 67/60 54/48 44 43/45 50/56 63/70 76/82 87/90 93/94 95/94 93/90 87/83 79/74 68/62 56/50 44/39 34/31 29 30/32',
    '2027-05': '36/42 47/53 59/65 70/76 80/84 87/90 92/92 92/91 88/85 81/76 71/66 61/57 54 53/53 55/58 61/65 69/72 75/77 79/80 80/80 80/79 77/75 73/70 66/63 59/55 51/48 45/42 40/39 39 40/42 45/49',
    '2027-06': '53/58 63/68 73/77 81/85 88/90 91/91 91/89 87/84 81/77 73/68 65/61 58 56/55 55/56 57/59 61/63 65/67 68/70 71/71 72/72 71/71 70/68 66/65 62/60 57/55 52/50 47/46 45 45/46 48/51',
    '2027-07': '55/60 66/71 77/82 87/91 94/97 98/99 98/96 93/88 83/77 71/65 59/54 49 46/45 45/46 48/51 55/58 62/65 68/70 72/74 75/76 77/76 76/75 73/71 69/66 62/59 55/51 48/45 43 43/45 49/54 61/69',
    '2027-08': '76/84 90/97 101/105 107/108 107/104 100/95 88/80 73/64 57/49 42 37/34 34/36 40/45 51/56 61/65 70/73 77/79 81/83 84/84 84/83 82/80 77/73 69/64 59/54 48/44 40 39/41 46/53 62/71 80/89 96/102',
    '2027-09': '107/110 112/111 109/106 101/94 87/79 70/61 53/44 37/31 28 28/31 36/42 49/55 61/66 71/76 79/83 85/87 89/89 89/88 87/84 81/77 72/66 60/54 47/42 39 38/42 48/57 65/75 83/91 97/102 106/108',
    '2027-10': '108/107 104/100 95/89 82/74 67/58 51/43 36/30 27 26/29 34/39 45/51 58/63 69/74 78/82 85/87 89/90 90/89 88/85 82/78 73/67 61/56 50/46 44 44/48 53/60 67/74 80/86 91/94 96/97 97/96 94/91',
    '2027-11': '87/82 77/71 65/59 53/46 41/36 33/31 31 33/36 40/45 51/56 62/67 72/76 80/83 85/87 88/89 88/87 84/81 77/73 69/64 60/57 54/54 54 56/59 63/67 71/74 77/80 82/83 84/84 83/82 80/77',
  };

  // Composantes semi-diurnes : multiples de s, h, p, ps ; type de correction nodale ; amplitude complexe.
  const ONDES = [
    [-2, 2, 0, 0, 'm', -19.8968, -63.8613], // M2
    [0, 0, 0, 0, '0', -20.5565, -13.8485], // S2
    [-3, 2, 1, 0, 'm', 0.1045, -13.3960], // N2
    [0, 2, 0, 0, 'k', -5.6155, -4.2510], // K2
    [-3, 4, -1, 0, 'm', 0.1391, -2.6754], // nu2
    [-4, 4, 0, 0, 'm', -0.5865, -2.1872], // mu2
    [-4, 2, 2, 0, 'm', 0.5500, -1.9278], // 2N2
    [-1, 2, -1, 0, 'l', 0.6607, 2.0486], // L2
    [0, -1, 0, 1, '0', -1.0168, -1.1178], // T2
    [-1, 0, 1, 0, 'm', -0.1602, 0.9218], // la2
    [0, 1, 0, -1, '0', 0.0135, -0.0803], // R2
    [2, -2, 0, 0, 'm-', 0.2721, 0.4926], // 2SM2
    [-5, 4, 1, 0, 'm', 0.0405, -0.5683], // MNS2
    [1, 2, -1, 0, 'k', -0.2096, -0.0601], // eta2
    [1, 0, -1, 0, '0', 0.1061, 0.5038], // MSN2
  ];
  const RAD = Math.PI / 180;
  const JOUR = 86400000;
  const J2000 = Date.UTC(2000, 0, 1, 12);
  const CYCLES_PAR_JOUR = 1.9323; // pleines mers par jour

  // Marée semi-diurne à l'instant t (jours depuis J2000, UT), sous forme complexe.
  function signal(t) {
    const T = ((t + 0.5) % 1) * 360;
    const s = 218.3165 + 13.17639648 * t;
    const h = 280.4665 + 0.98564736 * t;
    const p = 83.3532 + 0.11140353 * t;
    const ps = 282.9373 + 0.0000470935 * t;
    const N = (125.0445 - 0.05295377 * t) * RAD;
    let re = 0, im = 0;
    for (const [a, b, c, d, type, xr, xi] of ONDES) {
      let f = 1, u = 0;
      if (type === 'm' || type === 'm-') {
        f = 1 - 0.05 * Math.cos(N); // calé sur les grandes marées record 1997-2073
        u = (type === 'm' ? -2.1 : 2.1) * Math.sin(N);
      } else if (type === 'k') {
        f = 1.024 + 0.286 * Math.cos(N);
        u = -17.7 * Math.sin(N);
      }
      if (type === 'l') {
        const P = 2 * p * RAD;
        const x = 1 - 0.2505 * Math.cos(P) - 0.1102 * Math.cos(P - N) - 0.0156 * Math.cos(P - 2 * N) - 0.037 * Math.cos(N);
        const y = -0.2505 * Math.sin(P) - 0.1102 * Math.sin(P - N) - 0.0156 * Math.sin(P - 2 * N) - 0.037 * Math.sin(N);
        f = Math.hypot(x, y);
        u = Math.atan2(y, x) / RAD;
      }
      const ang = RAD * (2 * T + a * s + b * h + c * p + d * ps + u);
      const cos = f * Math.cos(ang), sin = f * Math.sin(ang);
      re += cos * xr - sin * xi;
      im += cos * xi + sin * xr;
    }
    return { re, im };
  }

  // Coefficients des pleines mers comprises dans la journée (heure locale).
  function calcule(annee, mois, jour) {
    const debut = (new Date(annee, mois - 1, jour).getTime() - J2000) / JOUR;
    const fin = (new Date(annee, mois - 1, jour + 1).getTime() - J2000) / JOUR;
    const pleinesMers = [];
    for (let t0 = debut - 0.25; t0 < fin + 0.25; t0 += 0.25) {
      let t = t0;
      for (let i = 0; i < 6; i++) {
        const z = signal(t);
        t -= Math.atan2(z.im, z.re) / (2 * Math.PI) / CYCLES_PAR_JOUR;
      }
      if (t < debut || t >= fin || pleinesMers.some(x => Math.abs(x - t) < 0.1)) continue;
      pleinesMers.push(t);
    }
    return pleinesMers.sort((a, b) => a - b).map(t => Math.round(signal(t).re));
  }

  const cache = {};
  function duJour(dateStr) {
    if (cache[dateStr]) return cache[dateStr];
    const [a, m, j] = dateStr.split('-').map(Number);
    const mois = PUBLIES[dateStr.slice(0, 7)];
    const coefs = mois ? mois.split(' ')[j - 1].split('/').map(Number) : calcule(a, m, j);
    return (cache[dateStr] = { coefs, max: Math.max(...coefs), estime: !mois });
  }

  window.Marees = { SEUIL: 90, duJour, calcule };
})();
